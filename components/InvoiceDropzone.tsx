"use client";

import { useCallback, useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import styles from "@/app/import/import.module.css";
import { FIXED_CATEGORIES } from "@/lib/financeTaxonomy";
import type { Messages } from "@/lib/i18n";
import type { PaymentRail } from "@/lib/paymentRail";

type PreviewItem = {
  date: string | null;
  amount: number;
  currency: "USD" | "USDT" | "CNY";
  type: "expense" | "income";
  category: (typeof FIXED_CATEGORIES)[number];
  service_name: string;
  account: "wage" | "dev" | "pushcar" | "fiat";
  description: string | null;
  project: string | null;
  payment_rail: PaymentRail;
  tx_hash: string | null;
  receipt_text: string | null;
  receipt_image_url: string | null;
};

export default function InvoiceDropzone({ copy }: { copy: Messages["invoiceDropzone"] }) {
  const [dragOver, setDragOver] = useState(false);
  const [hover, setHover] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [lastFile, setLastFile] = useState<string>("");
  const [previewItems, setPreviewItems] = useState<PreviewItem[]>([]);

  const accept = useMemo(() => "image/png,image/jpeg,image/webp,application/pdf", []);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 2200);
  };

  const uploadFile = useCallback(async (file: File) => {
    setLoading(true);
    setLastFile(file.name);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("action", "preview");
      const res = await fetch("/api/import/invoice", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || copy.submitFailed);
      const items = Array.isArray(data?.items) ? (data.items as PreviewItem[]) : [];
      if (!items.length) throw new Error(copy.ocrNoRecord);
      setPreviewItems(items);
      showToast("success", copy.ocrCompleted);
    } catch (e) {
      const message = e instanceof Error ? e.message : copy.submitFailed;
      showToast("error", `${copy.failedToProcess} ${message}`);
    } finally {
      setLoading(false);
      setDragOver(false);
    }
  }, [copy.failedToProcess, copy.ocrCompleted, copy.ocrNoRecord, copy.submitFailed]);

  const submitConfirmed = useCallback(async () => {
    if (!previewItems.length) return;
    if (previewItems.some((x) => !String(x.service_name || "").trim())) {
      showToast("error", copy.serviceRequired);
      return;
    }
    if (previewItems.some((x) => x.payment_rail === "crypto" && !String(x.tx_hash || "").trim())) {
      showToast("error", copy.txHashRequired);
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      form.append("action", "commit");
      form.append("items", JSON.stringify(previewItems));
      const res = await fetch("/api/import/invoice", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || copy.submitFailed);
      showToast("success", copy.submitted.replace("{n}", String(Number(data?.inserted || 0))));
      setPreviewItems([]);
    } catch (e) {
      const message = e instanceof Error ? e.message : copy.submitFailed;
      showToast("error", `${copy.failedToSubmit} ${message}`);
    } finally {
      setLoading(false);
    }
  }, [previewItems, copy.failedToSubmit, copy.serviceRequired, copy.submitFailed, copy.submitted, copy.txHashRequired]);

  const onDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    await uploadFile(f);
  };

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    await uploadFile(f);
  };

  return (
    <section className={styles.dropzoneWrap}>
      <div
        className={[
          styles.dropzone,
          hover ? styles.dropzoneHover : "",
          dragOver ? styles.dropzoneActive : "",
          loading ? styles.dropzoneLoading : "",
        ].join(" ")}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <div className={styles.dropzoneInner}>
          <h2 className={styles.dropzoneTitle}>
            {loading ? copy.processingInvoice : dragOver ? copy.releaseToUpload : copy.dropTitle}
          </h2>
          <p className={styles.dropzoneSubtitle}>
            {copy.subtitle}
          </p>
          <p className={styles.dropzoneHint}>{copy.flowHint}</p>
          <div className={styles.dropzoneAction}>
            <label>
              <input type="file" accept={accept} onChange={onPick} style={{ display: "none" }} />
              <Button loading={loading} loadingText={copy.processingInvoice}>
                {copy.chooseFile}
              </Button>
            </label>
          </div>
          <p className={styles.dropzoneMeta}>{copy.supports}</p>
          {lastFile ? <p className={styles.dropzoneMeta}>{copy.lastFile} {lastFile}</p> : null}
        </div>
      </div>
      {toast ? (
        <div className={toast.type === "success" ? styles.toastSuccess : styles.toastError}>{toast.text}</div>
      ) : null}
      {loading ? <div className={styles.spinner} aria-label="loading" /> : null}
      {previewItems.length ? (
        <div className={styles.manualCard} style={{ marginTop: 12 }}>
          <p className={styles.dropzoneMeta} style={{ marginTop: 0 }}>
            {copy.aiFilled}
          </p>
          <div style={{ display: "grid", gap: 10 }}>
            {previewItems.map((item, idx) => (
              <div key={`${idx}-${item.amount}-${item.currency}`} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8 }}>
                <input value={item.date || ""} onChange={(e) => setPreviewItems((prev) => prev.map((p, i) => (i === idx ? { ...p, date: e.target.value } : p)))} placeholder={copy.datePlaceholder} />
                <select value={item.category} onChange={(e) => setPreviewItems((prev) => prev.map((p, i) => (i === idx ? { ...p, category: e.target.value as PreviewItem["category"] } : p)))}>
                  {FIXED_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input value={item.service_name} onChange={(e) => setPreviewItems((prev) => prev.map((p, i) => (i === idx ? { ...p, service_name: e.target.value } : p)))} placeholder={copy.servicePlaceholder} />
                <select value={item.account} onChange={(e) => setPreviewItems((prev) => prev.map((p, i) => (i === idx ? { ...p, account: e.target.value as PreviewItem["account"] } : p)))}>
                  <option value="wage">{copy.accountWage}</option>
                  <option value="dev">{copy.accountDev}</option>
                  <option value="pushcar">{copy.accountPushcar}</option>
                  <option value="fiat">{copy.accountFiat}</option>
                </select>
                <select
                  value={item.payment_rail}
                  onChange={(e) =>
                    setPreviewItems((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, payment_rail: e.target.value as PaymentRail } : p))
                    )
                  }
                >
                  <option value="fiat">{copy.railFiat}</option>
                  <option value="crypto">{copy.railCrypto}</option>
                </select>
                <input
                  value={item.tx_hash || ""}
                  onChange={(e) => setPreviewItems((prev) => prev.map((p, i) => (i === idx ? { ...p, tx_hash: e.target.value } : p)))}
                  placeholder={copy.txHashPlaceholder}
                />
                <input
                  value={item.receipt_text || ""}
                  onChange={(e) =>
                    setPreviewItems((prev) => prev.map((p, i) => (i === idx ? { ...p, receipt_text: e.target.value } : p)))
                  }
                  placeholder={copy.receiptPlaceholder}
                />
              </div>
            ))}
          </div>
          <div className={styles.manualAction}>
            <Button loading={loading} loadingText={copy.submitting} onClick={submitConfirmed}>
              {copy.confirmSubmit}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

