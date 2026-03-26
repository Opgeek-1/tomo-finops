"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FIXED_CATEGORIES } from "@/lib/financeTaxonomy";
import type { Messages } from "@/lib/i18n";
import { defaultRailForAccount, type PaymentRail } from "@/lib/paymentRail";

type Props = {
  serviceNameOptions?: string[];
  copy: Messages["transactionIngest"];
};

type PreviewItem = {
  date?: string | null;
  amount?: number;
  currency?: "USD" | "USDT" | "CNY";
  type?: "expense" | "income";
  category?: string;
  service_name?: string;
  account?: string | null;
  project?: string | null;
  description?: string | null;
  payment_rail?: PaymentRail;
  tx_hash?: string | null;
  receipt_text?: string | null;
  receipt_image_url?: string | null;
};

export default function TransactionIngest({ serviceNameOptions = [], copy }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState("");
  const [account, setAccount] = useState("dev");
  const [paymentRail, setPaymentRail] = useState<PaymentRail>(defaultRailForAccount("dev"));
  const [txHash, setTxHash] = useState("");
  const [receiptText, setReceiptText] = useState("");
  const [receiptImageRef, setReceiptImageRef] = useState("");
  const [previewItem, setPreviewItem] = useState<PreviewItem | null>(null);
  const [category, setCategory] = useState<(typeof FIXED_CATEGORIES)[number]>("Data & API");
  const [serviceOptions, setServiceOptions] = useState<string[]>(serviceNameOptions);
  const [serviceChoice, setServiceChoice] = useState<string>(serviceNameOptions[0] || "__new__");
  const [newServiceName, setNewServiceName] = useState("");
  const [loading, setLoading] = useState(false);
  const [pasteLoading, setPasteLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const resolvedServiceName = useMemo(() => {
    return serviceChoice === "__new__" ? newServiceName.trim() : serviceChoice.trim();
  }, [serviceChoice, newServiceName]);

  const submit = async () => {
    const t = text.trim();
    if (!t) return;
    if (!resolvedServiceName) {
      setError(copy.serviceRequired);
      return;
    }
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      let res: Response;
      if (previewItem) {
        const form = new FormData();
        form.append("action", "commit");
        form.append(
          "items",
          JSON.stringify([
            {
              date: previewItem.date ?? null,
              amount: previewItem.amount ?? 0,
              currency: previewItem.currency ?? "USD",
              type: previewItem.type ?? "expense",
              category,
              service_name: resolvedServiceName,
              account,
              project: previewItem.project ?? null,
              description: t,
              payment_rail: paymentRail,
              tx_hash: txHash.trim() || null,
              receipt_text: receiptText.trim() || null,
              receipt_image_url: receiptImageRef || null,
            },
          ])
        );
        res = await fetch("/api/import/invoice", { method: "POST", body: form });
      } else {
        const payload = {
          text: t,
          account,
          category,
          serviceName: resolvedServiceName,
          paymentRail,
          txHash: txHash.trim() || undefined,
          receiptText: receiptText.trim() || undefined,
          receiptImageUrl: receiptImageRef || undefined,
        };
        res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      const raw = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      } catch {
        data = { error: raw.slice(0, 180) || copy.nonJson };
      }
      if (!res.ok) throw new Error(String(data?.error || copy.writeFailed));
      setText("");
      setTxHash("");
      setReceiptText("");
      setReceiptImageRef("");
      setPreviewItem(null);
      if (serviceChoice === "__new__") {
        setServiceOptions((prev) =>
          prev.includes(resolvedServiceName)
            ? prev
            : [...prev, resolvedServiceName].sort((a, b) => a.localeCompare(b, "en"))
        );
        setServiceChoice(resolvedServiceName);
        setNewServiceName("");
      }
      setStatus(copy.statusCreated);
      router.refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : copy.writeFailed;
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const previewReceiptFile = async (file: File) => {
    setError(null);
    setStatus(copy.pasteParsing);
    setPasteLoading(true);
    try {
      const form = new FormData();
      form.append("action", "preview");
      form.append("file", file);
      form.append("account", account);
      form.append("category", category);
      form.append("serviceName", resolvedServiceName || "Unknown Service");
      form.append("paymentRail", paymentRail);
      if (txHash.trim()) form.append("txHash", txHash.trim());
      if (receiptText.trim()) form.append("receiptText", receiptText.trim());
      const res = await fetch("/api/import/invoice", { method: "POST", body: form });
      const raw = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      } catch {
        data = { error: raw.slice(0, 180) || copy.nonJson };
      }
      if (!res.ok) throw new Error(String(data?.error || copy.invoiceFail));
      const items = Array.isArray(data?.items) ? (data.items as PreviewItem[]) : [];
      const first = items[0];
      if (first) {
        setPreviewItem(first);
        if (first.category && FIXED_CATEGORIES.includes(first.category as (typeof FIXED_CATEGORIES)[number])) {
          setCategory(first.category as (typeof FIXED_CATEGORIES)[number]);
        }
        if (first.payment_rail === "crypto" || first.payment_rail === "fiat") {
          setPaymentRail(first.payment_rail);
        }
        if (typeof first.tx_hash === "string" && first.tx_hash.trim()) {
          setTxHash(first.tx_hash.trim());
        }
        if (typeof first.receipt_text === "string" && first.receipt_text.trim()) {
          setReceiptText(first.receipt_text.trim());
        } else {
          setReceiptText(copy.uploadedReceiptFallback.replace("{name}", file.name));
        }
        if (typeof first.receipt_image_url === "string" && first.receipt_image_url.trim()) {
          setReceiptImageRef(first.receipt_image_url.trim());
        }
        if (typeof first.description === "string" && first.description.trim()) {
          setText(first.description.trim());
        }
        if (typeof first.service_name === "string" && first.service_name.trim()) {
          const parsedService = first.service_name.trim();
          setServiceOptions((prev) =>
            prev.includes(parsedService)
              ? prev
              : [...prev, parsedService].sort((a, b) => a.localeCompare(b, "en"))
          );
          setServiceChoice(parsedService);
        }
      }
      if (!first?.receipt_image_url) {
        setReceiptImageRef("");
      }
      setStatus(copy.uploadReady.replace("{n}", String(items.length || 1)));
    } catch (err) {
      const message = err instanceof Error ? err.message : copy.invoiceFail;
      setError(message);
    } finally {
      setPasteLoading(false);
    }
  };

  const onPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = e.clipboardData?.files;
    if (!files || files.length === 0) return;
    const image = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (!image) return;
    e.preventDefault();
    await previewReceiptFile(image);
  };

  const onDrop = async (e: React.DragEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    await previewReceiptFile(file);
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await previewReceiptFile(file);
    e.target.value = "";
  };

  return (
    <section style={{ marginTop: 16, padding: 14, border: "1px solid rgba(120, 120, 255, 0.25)", borderRadius: 12 }}>
      <h3 style={{ marginTop: 0 }}>{copy.aiTitle}</h3>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={onPaste}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        placeholder={copy.placeholderText}
        style={{
          width: "100%",
          minHeight: 120,
          padding: 10,
          border: "1px solid var(--border)",
          borderRadius: 10,
          background: "var(--surface)",
          outline: "none",
        }}
      />
      <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp"
          onChange={onPickFile}
          style={{ display: "none" }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={pasteLoading}
          style={{
            border: "1px solid var(--border)",
            borderRadius: 8,
            background: "var(--surface)",
            padding: "6px 10px",
          }}
        >
          {pasteLoading ? copy.pasteRecognizing : copy.chooseFile}
        </button>
        <span style={{ color: "var(--muted)", fontSize: 12 }}>{copy.fileHint}</span>
      </div>
      <div style={{ marginTop: 10 }}>
        <label style={{ display: "grid", gap: 6, maxWidth: 220 }}>
          <span style={{ fontSize: 13, opacity: 0.85 }}>{copy.account}</span>
          <select
            value={account}
            onChange={(e) => {
              const nextAccount = e.target.value;
              setAccount(nextAccount);
              setPaymentRail(defaultRailForAccount(nextAccount));
            }}
            style={{ border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
          >
            <option value="wage">{copy.accountWage}</option>
            <option value="dev">{copy.accountDev}</option>
            <option value="pushcar">{copy.accountPushcar}</option>
            <option value="fiat">{copy.accountFiat}</option>
          </select>
        </label>
      </div>
      <div style={{ marginTop: 10, display: "grid", gap: 10, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 13, opacity: 0.85 }}>{copy.paymentRail}</span>
          <select
            value={paymentRail}
            onChange={(e) => setPaymentRail(e.target.value as PaymentRail)}
            style={{ border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
          >
            <option value="fiat">{copy.railFiat}</option>
            <option value="crypto">{copy.railCrypto}</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 13, opacity: 0.85 }}>{copy.category}</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as (typeof FIXED_CATEGORIES)[number])}
            style={{ border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
          >
            {FIXED_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 13, opacity: 0.85 }}>{copy.service}</span>
          <select
            value={serviceChoice}
            onChange={(e) => setServiceChoice(e.target.value)}
            style={{ border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
          >
            {serviceOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value="__new__">{copy.newServiceOption}</option>
          </select>
          {serviceChoice === "__new__" ? (
            <input
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              placeholder={copy.placeholderService}
              style={{ border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
            />
          ) : null}
        </label>
      </div>
      <div style={{ marginTop: 10, display: "grid", gap: 10, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        {paymentRail === "crypto" ? (
          <label style={{ display: "grid", gap: 6 }}>
            <span style={{ fontSize: 13, opacity: 0.85 }}>{copy.txHash}</span>
            <input
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder={copy.txHashPlaceholder}
              style={{ border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
            />
          </label>
        ) : (
          <label style={{ display: "grid", gap: 6, gridColumn: "1 / -1" }}>
            <span style={{ fontSize: 13, opacity: 0.85 }}>{copy.receiptText}</span>
            <textarea
              value={receiptText}
              onChange={(e) => setReceiptText(e.target.value)}
              placeholder={copy.receiptPlaceholder}
              style={{ minHeight: 72, border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)", padding: "6px 8px" }}
            />
          </label>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10 }}>
        <button
          type="button"
          onClick={submit}
          disabled={loading || !text.trim() || (paymentRail === "crypto" && !txHash.trim())}
          style={{
            border: "1px solid var(--border)",
            borderRadius: 8,
            background: "var(--surface)",
            padding: "6px 10px",
          }}
        >
          {loading ? copy.parsing : copy.submit}
        </button>
        {error ? <span style={{ color: "rgba(255,80,80,0.95)" }}>{error}</span> : null}
        {!error && status ? <span style={{ color: "var(--muted)" }}>{status}</span> : null}
        <span style={{ marginLeft: "auto", opacity: 0.7, fontSize: 12 }}>
          {pasteLoading ? copy.pasteRecognizing : copy.pasteHint}
        </span>
      </div>
    </section>
  );
}
