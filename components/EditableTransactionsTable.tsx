"use client";

import { useEffect, useMemo, useState } from "react";
import { FIXED_CATEGORIES } from "@/lib/financeTaxonomy";
import type { Messages } from "@/lib/i18n";
import type { PaymentRail } from "@/lib/paymentRail";

export type TxRow = {
  id: string;
  date: string;
  amount: number;
  amountUsd?: number | null;
  category: string;
  type: string;
  currency: string;
  account?: string;
  serviceName?: string | null;
  project?: string | null;
  description?: string | null;
  paymentRail?: PaymentRail;
  txHash?: string | null;
  receiptText?: string | null;
  receiptImageUrl?: string | null;
};

type Props = {
  initialRows: TxRow[];
  copy: Messages["editableTable"];
};

export default function EditableTransactionsTable({ initialRows, copy: c }: Props) {
  const [rows, setRows] = useState<TxRow[]>(initialRows);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<TxRow>>({});
  const [status, setStatus] = useState<string>("");
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [railFilter, setRailFilter] = useState<"all" | PaymentRail>("all");
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");

  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  const editingRow = useMemo(
    () => rows.find((r) => r.id === editingId) || null,
    [rows, editingId]
  );
  const detailRow = useMemo(
    () => rows.find((r) => r.id === detailId) || null,
    [rows, detailId]
  );

  const accountOptions = useMemo(() => Array.from(new Set(rows.map((r) => String(r.account || "default")))), [rows]);
  const categoryOptions = FIXED_CATEGORIES;
  const serviceOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      const s = (r.serviceName || "").trim();
      if (s) set.add(s);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const usdAmount = (r: TxRow) => (r.amountUsd != null ? Number(r.amountUsd) : Number(r.amount || 0));

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minN = amountMin.trim() === "" ? null : Number(amountMin);
    const maxN = amountMax.trim() === "" ? null : Number(amountMax);
    const minOk = minN == null || !Number.isFinite(minN);
    const maxOk = maxN == null || !Number.isFinite(maxN);

    return rows.filter((r) => {
      if (accountFilter !== "all" && String(r.account || "default") !== accountFilter) return false;
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (serviceFilter !== "all" && String(r.serviceName || "").trim() !== serviceFilter) return false;
      if (railFilter !== "all" && (r.paymentRail || "fiat") !== railFilter) return false;

      const rowDay = String(r.date).slice(0, 10);
      if (dateFrom && rowDay < dateFrom) return false;
      if (dateTo && rowDay > dateTo) return false;

      if (!minOk) {
        const v = usdAmount(r);
        if (v < (minN as number)) return false;
      }
      if (!maxOk) {
        const v = usdAmount(r);
        if (v > (maxN as number)) return false;
      }

      if (!q) return true;
      return `${r.description || ""} ${r.serviceName || ""} ${r.category} ${r.account || ""}`.toLowerCase().includes(q);
    });
  }, [
    rows,
    search,
    accountFilter,
    categoryFilter,
    typeFilter,
    dateFrom,
    dateTo,
    serviceFilter,
    railFilter,
    amountMin,
    amountMax,
  ]);

  const startEdit = (row: TxRow) => {
    setEditingId(row.id);
    setDraft({
      ...row,
      date: row.date.slice(0, 10),
    });
    setStatus("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft({});
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setStatus(c.saving);
    try {
      const payload = {
        date: draft.date,
        amount: Number(draft.amount || 0),
        currency: String(draft.currency || "USD"),
        type: String(draft.type || "expense"),
        category: String(draft.category || "Data & API"),
        service_name: String(draft.serviceName || "").trim(),
        account: String(draft.account || "default"),
        project: draft.project ?? null,
        description: draft.description ?? null,
        payment_rail: (draft.paymentRail || "fiat") as PaymentRail,
        tx_hash: draft.txHash ?? null,
        receipt_text: draft.receiptText ?? null,
        receipt_image_url: draft.receiptImageUrl ?? null,
      };
      if (!payload.service_name) throw new Error(c.serviceRequired);
      const res = await fetch(`/api/transactions/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(String(data?.error || "save failed"));

      setRows((prev) =>
        prev.map((r) =>
          r.id === editingId
            ? {
                ...r,
                date: data.date,
                amount: Number(data.amount),
                amountUsd: data.amount_usd != null ? Number(data.amount_usd) : null,
                currency: String(data.currency),
                type: String(data.type),
                category: String(data.category),
                serviceName: data.service_name ? String(data.service_name) : null,
                account: String(data.account || "default"),
                project: data.project ?? null,
                description: data.description ?? null,
                paymentRail: (data.payment_rail || "fiat") as PaymentRail,
                txHash: data.tx_hash ? String(data.tx_hash) : null,
                receiptText: data.receipt_text ? String(data.receipt_text) : null,
                receiptImageUrl: data.receipt_image_url ? String(data.receipt_image_url) : null,
              }
            : r
        )
      );

      setStatus(c.saved);
      cancelEdit();
    } catch (e) {
      const message = e instanceof Error ? e.message : c.saveFailed;
      setStatus(`${c.saveFailed}${message}`);
    }
  };

  const removeRow = async (id: string) => {
    if (!confirm(c.confirmDelete)) return;
    setStatus(c.deleting);
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || c.deleteFailed);
      setRows((prev) => prev.filter((r) => r.id !== id));
      setStatus(c.deleted);
    } catch (e) {
      const message = e instanceof Error ? e.message : c.deleteFailed;
      setStatus(`${c.deleteFailed}${message}`);
    }
  };

  const summaryText = c.summary.replace("{count}", String(filteredRows.length));
  const tableBaseCellStyle: React.CSSProperties = {
    verticalAlign: "top",
    overflow: "hidden",
  };
  const longTextCellStyle: React.CSSProperties = {
    ...tableBaseCellStyle,
    maxWidth: 160,
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    wordBreak: "break-word",
    lineHeight: 1.3,
  };
  const hashCellStyle: React.CSSProperties = {
    ...tableBaseCellStyle,
    maxWidth: 140,
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    wordBreak: "break-all",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 12,
    lineHeight: 1.3,
  };
  const compactCellStyle: React.CSSProperties = {
    ...tableBaseCellStyle,
    whiteSpace: "nowrap",
  };
  const actionsCellStyle: React.CSSProperties = {
    verticalAlign: "top",
    whiteSpace: "nowrap",
    overflow: "visible",
    paddingRight: 12,
    width: "1%",
  };
  const rowStyle: React.CSSProperties = {
    borderTop: "1px solid var(--border)",
    cursor: "pointer",
  };

  const getReceiptLinkLabel = (url: string) => {
    try {
      const parsed = new URL(url, window.location.origin);
      return parsed.searchParams.get("download") || decodeURIComponent(parsed.pathname.split("/").pop() || "receipt");
    } catch {
      return url.split("/").pop() || "receipt";
    }
  };

  const clearAdvanced = () => {
    setCategoryFilter("all");
    setDateFrom("");
    setDateTo("");
    setServiceFilter("all");
    setRailFilter("all");
    setAmountMin("");
    setAmountMax("");
  };

  const inputStyle: React.CSSProperties = {
    border: "1px solid var(--border)",
    borderRadius: 8,
    padding: 8,
    background: "var(--surface)",
    width: "100%",
    boxSizing: "border-box",
  };

  return (
    <section style={{ marginTop: 16 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr)",
          gap: 10,
          marginBottom: 10,
          alignItems: "stretch",
        }}
      >
        <input placeholder={c.search} value={search} onChange={(e) => setSearch(e.target.value)} style={inputStyle} />
        <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} style={inputStyle}>
          <option value="all">{c.allAccounts}</option>
          {accountOptions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={inputStyle}>
          <option value="all">{c.allTypes}</option>
          <option value="income">{c.typeIncome}</option>
          <option value="expense">{c.typeExpense}</option>
        </select>
      </div>

      <details style={{ marginBottom: 12, border: "1px solid var(--border)", borderRadius: 10, padding: "8px 12px", background: "var(--surface-soft)" }}>
        <summary style={{ cursor: "pointer", fontWeight: 600, userSelect: "none" }}>{c.advancedSummary}</summary>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 10,
            marginTop: 12,
          }}
        >
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.category}
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={inputStyle}>
              <option value="all">{c.allCategories}</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.date} · {c.dateFrom}
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.date} · {c.dateTo}
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.service}
            <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} style={inputStyle}>
              <option value="all">{c.allServices}</option>
              {serviceOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.paymentRail}
            <select value={railFilter} onChange={(e) => setRailFilter(e.target.value as "all" | PaymentRail)} style={inputStyle}>
              <option value="all">{c.allRails}</option>
              <option value="fiat">{c.railFiat}</option>
              <option value="crypto">{c.railCrypto}</option>
            </select>
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.amountMin}
            <input
              inputMode="decimal"
              placeholder="0"
              value={amountMin}
              onChange={(e) => setAmountMin(e.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
            {c.amountMax}
            <input
              inputMode="decimal"
              placeholder="∞"
              value={amountMax}
              onChange={(e) => setAmountMax(e.target.value)}
              style={inputStyle}
            />
          </label>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button type="button" onClick={clearAdvanced} style={{ ...inputStyle, cursor: "pointer", fontWeight: 600 }}>
              {c.clearAdvanced}
            </button>
          </div>
        </div>
      </details>
      <div style={{ marginBottom: 8, opacity: 0.8 }}>{summaryText}</div>
      {status ? <p style={{ marginTop: 0 }}>{status}</p> : null}
      <div style={{ maxWidth: "100%", overflowX: "auto", WebkitOverflowScrolling: "touch", paddingBottom: 4 }}>
        <table
          width="100%"
          cellPadding={8}
          style={{
            borderCollapse: "collapse",
            border: "1px solid var(--border)",
            borderRadius: 10,
            width: "100%",
            minWidth: 960,
            tableLayout: "fixed",
            fontSize: 14,
          }}
        >
          <colgroup>
            <col style={{ width: "11%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "168px" }} />
          </colgroup>
          <thead>
          <tr style={{ background: "var(--surface-soft)" }}>
            <th align="left">{c.date}</th>
            <th align="left">{c.account}</th>
            <th align="left">{c.category}</th>
            <th align="left">{c.service}</th>
            <th align="left">{c.description}</th>
            <th align="left">{c.type}</th>
            <th align="left">{c.paymentRail}</th>
            <th align="right">{c.amount}</th>
            <th align="right">{c.actions}</th>
          </tr>
          </thead>
          <tbody>
          {filteredRows.map((r) => {
            const isEditing = r.id === editingId;
            return (
              <tr
                key={r.id}
                style={isEditing ? { borderTop: "1px solid var(--border)" } : rowStyle}
                onClick={() => {
                  if (!isEditing) setDetailId(r.id);
                }}
              >
                <td style={compactCellStyle}>
                  {isEditing ? (
                    <input
                      value={String(draft.date || "")}
                      onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    />
                  ) : (
                    new Date(r.date).toLocaleDateString()
                  )}
                </td>
                <td style={compactCellStyle}>
                  {isEditing ? (
                    <input
                      value={String(draft.account || "")}
                      onChange={(e) => setDraft((d) => ({ ...d, account: e.target.value }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    />
                  ) : (
                    r.account || "default"
                  )}
                </td>
                <td>
                  {isEditing ? (
                    <select
                      value={String(draft.category || "Data & API")}
                      onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    >
                      {FIXED_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  ) : (
                    r.category
                  )}
                </td>
                <td style={longTextCellStyle} title={r.serviceName || "-"}>
                  {isEditing ? (
                    <input
                      value={String(draft.serviceName || "")}
                      onChange={(e) => setDraft((d) => ({ ...d, serviceName: e.target.value }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    />
                  ) : (
                    r.serviceName || "-"
                  )}
                </td>
                <td style={longTextCellStyle} title={r.description || "-"}>
                  {isEditing ? (
                    <input
                      value={String(draft.description || "")}
                      onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    />
                  ) : (
                    <span style={{ color: "var(--muted)" }}>{r.description || "-"}</span>
                  )}
                </td>
                <td>
                  {isEditing ? (
                    <select
                      value={String(draft.type || "expense")}
                      onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    >
                      <option value="expense">{c.typeExpense}</option>
                      <option value="income">{c.typeIncome}</option>
                    </select>
                  ) : (
                    r.type
                  )}
                </td>
                <td>
                  {isEditing ? (
                    <select
                      value={String(draft.paymentRail || "fiat")}
                      onChange={(e) => setDraft((d) => ({ ...d, paymentRail: e.target.value as PaymentRail }))}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    >
                      <option value="fiat">{c.railFiat}</option>
                      <option value="crypto">{c.railCrypto}</option>
                    </select>
                  ) : (
                    r.paymentRail || "fiat"
                  )}
                </td>
                <td align="right" style={compactCellStyle}>
                  {isEditing ? (
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      <input
                        style={{ width: 90, border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                        value={String(draft.amount ?? "")}
                        onChange={(e) => setDraft((d) => ({ ...d, amount: Number(e.target.value) }))}
                      />
                      <select
                        value={String(draft.currency || "USD")}
                        onChange={(e) => setDraft((d) => ({ ...d, currency: e.target.value }))}
                        style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                      >
                        <option value="USD">USD</option>
                        <option value="USDT">USDT</option>
                        <option value="CNY">CNY</option>
                      </select>
                    </div>
                  ) : (
                    <>
                      {r.amount.toFixed(2)} {r.currency}
                      {r.amountUsd != null ? (
                        <div style={{ fontSize: 12, opacity: 0.8 }}>({r.amountUsd.toFixed(2)} USD)</div>
                      ) : null}
                    </>
                  )}
                </td>
                <td style={actionsCellStyle}>
                  {isEditing ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "nowrap", justifyContent: "flex-end" }}>
                      <button type="button" onClick={(e) => { e.stopPropagation(); saveEdit(); }} style={{ borderRadius: 8, border: "1px solid var(--border)", padding: "6px 10px" }}>
                        {c.save}
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); cancelEdit(); }} style={{ borderRadius: 8, border: "1px solid var(--border)", padding: "6px 10px" }}>
                        {c.cancel}
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 8, flexWrap: "nowrap", justifyContent: "flex-end" }}>
                      <button type="button" onClick={(e) => { e.stopPropagation(); startEdit(r); }} style={{ borderRadius: 8, border: "1px solid var(--border)", padding: "6px 10px" }}>
                        {c.edit}
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); removeRow(r.id); }} style={{ borderRadius: 8, border: "1px solid var(--border)", padding: "6px 10px" }}>
                        {c.delete}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
          </tbody>
        </table>
      </div>
      {editingRow ? (
        <p style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>
          {c.editing}
          {editingRow.id}
        </p>
      ) : null}
      {detailRow ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailId(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "grid",
            placeItems: "center",
            padding: 24,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(760px, 100%)",
              maxHeight: "80vh",
              overflow: "auto",
              background: "var(--surface)",
              borderRadius: 18,
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-md)",
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0 }}>{c.detailTitle}</h3>
                <div style={{ marginTop: 4, color: "var(--muted)", fontSize: 12 }}>{detailRow.id}</div>
              </div>
              <button
                type="button"
                onClick={() => setDetailId(null)}
                style={{ border: "1px solid var(--border)", borderRadius: 999, background: "var(--surface)", padding: "6px 12px" }}
              >
                {c.close}
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              <div><strong>{c.date}</strong><div style={{ marginTop: 4 }}>{new Date(detailRow.date).toLocaleString()}</div></div>
              <div><strong>{c.amount}</strong><div style={{ marginTop: 4 }}>{detailRow.amount.toFixed(2)} {detailRow.currency}{detailRow.amountUsd != null ? ` (${detailRow.amountUsd.toFixed(2)} USD)` : ""}</div></div>
              <div><strong>{c.account}</strong><div style={{ marginTop: 4 }}>{detailRow.account || "-"}</div></div>
              <div><strong>{c.category}</strong><div style={{ marginTop: 4 }}>{detailRow.category || "-"}</div></div>
              <div><strong>{c.service}</strong><div style={{ marginTop: 4 }}>{detailRow.serviceName || "-"}</div></div>
              <div><strong>{c.type}</strong><div style={{ marginTop: 4 }}>{detailRow.type || "-"}</div></div>
              <div><strong>{c.paymentRail}</strong><div style={{ marginTop: 4 }}>{detailRow.paymentRail || "-"}</div></div>
              <div><strong>{c.project}</strong><div style={{ marginTop: 4 }}>{detailRow.project || c.emptyValue}</div></div>
              <div style={{ gridColumn: "1 / -1" }}>
                <strong>{c.description}</strong>
                <div style={{ marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{detailRow.description || c.emptyValue}</div>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <strong>{c.receiptText}</strong>
                <div style={{ marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {detailRow.receiptImageUrl ? (
                    <a href={detailRow.receiptImageUrl} download style={{ color: "var(--primary)", textDecoration: "underline" }}>
                      {getReceiptLinkLabel(detailRow.receiptImageUrl)}
                    </a>
                  ) : detailRow.receiptText ? (
                    detailRow.receiptText
                  ) : (
                    c.emptyValue
                  )}
                </div>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <strong>{c.txHash}</strong>
                <div style={{ marginTop: 4, ...hashCellStyle }}>{detailRow.txHash || c.emptyValue}</div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
