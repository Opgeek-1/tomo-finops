"use client";

import { useMemo, useState } from "react";
import { FIXED_CATEGORIES } from "@/lib/financeTaxonomy";
import type { Messages } from "@/lib/i18n";

type Row = {
  id: string;
  date: string;
  category: string;
  serviceName: string;
  description: string;
  amount: number;
  amountUsd: number | null;
  currency: string;
  type: string;
  account: string;
};

export default function CategoriesManager({
  initialRows,
  copy,
}: {
  initialRows: Row[];
  copy: Messages["categoriesManager"];
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [activeCategory, setActiveCategory] = useState<(typeof FIXED_CATEGORIES)[number]>("Data & API");
  const [status, setStatus] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const categoryStats = useMemo(() => {
    const stats: Record<string, { expenseUsd: number; count: number }> = {};
    for (const c of FIXED_CATEGORIES) stats[c] = { expenseUsd: 0, count: 0 };
    for (const r of rows) {
      const c = FIXED_CATEGORIES.includes(r.category as (typeof FIXED_CATEGORIES)[number]) ? r.category : "Data & API";
      const usd = r.amountUsd != null ? r.amountUsd : r.amount;
      if (r.type === "expense") stats[c].expenseUsd += usd;
      stats[c].count += 1;
    }
    const total = Object.values(stats).reduce((acc, v) => acc + v.expenseUsd, 0);
    return { stats, total };
  }, [rows]);

  const filtered = useMemo(
    () => rows.filter((r) => (r.category || "Data & API") === activeCategory),
    [rows, activeCategory]
  );

  const moveCategory = async (id: string, nextCategory: string) => {
    setSavingId(id);
    setStatus("");
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: nextCategory }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || copy.updateFailed);
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, category: String(data.category || nextCategory) } : r)));
      setStatus(copy.updated);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : copy.updateFailed);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="cardContainer">
      <div className="innerContainer" style={{ display: "grid", gap: 12 }}>
        <p style={{ color: "var(--muted)", marginTop: 0, marginBottom: 0 }}>{copy.intro}</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8 }}>
          {FIXED_CATEGORIES.map((cat) => {
            const item = categoryStats.stats[cat];
            const pct = categoryStats.total > 0 ? (item.expenseUsd / categoryStats.total) * 100 : 0;
            const line = copy.statsLine
              .replace("{amount}", item.expenseUsd.toFixed(2))
              .replace("{pct}", pct.toFixed(1))
              .replace("{count}", String(item.count));
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                style={{
                  textAlign: "left",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: "10px 12px",
                  background: activeCategory === cat ? "var(--primary-soft)" : "var(--surface)",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700 }}>{cat}</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{line}</div>
              </button>
            );
          })}
        </div>
        <div style={{ fontWeight: 700 }}>
          {copy.listTitle.replace("{category}", activeCategory).replace("{count}", String(filtered.length))}
        </div>
        {status ? <div style={{ color: "var(--muted)", fontSize: 13 }}>{status}</div> : null}
        <div style={{ border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden", background: "var(--surface)" }}>
          <table width="100%" cellPadding={10} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--surface-soft)" }}>
                <th align="left">{copy.tableDate}</th>
                <th align="left">{copy.tableService}</th>
                <th align="left">{copy.tableDesc}</th>
                <th align="left">{copy.tableAccount}</th>
                <th align="right">{copy.tableAmount}</th>
                <th align="left">{copy.tableAdjust}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 120).map((r) => (
                <tr key={r.id} style={{ borderTop: "1px solid var(--border)" }}>
                  <td>{new Date(r.date).toLocaleDateString()}</td>
                  <td>{r.serviceName || "-"}</td>
                  <td style={{ color: "var(--muted)" }}>{r.description || "-"}</td>
                  <td>{r.account}</td>
                  <td align="right">
                    {r.amount.toFixed(2)} {r.currency}
                  </td>
                  <td>
                    <select
                      value={r.category}
                      onChange={(e) => moveCategory(r.id, e.target.value)}
                      disabled={savingId === r.id}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    >
                      {FIXED_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ color: "var(--muted)" }}>
                    {copy.emptyCategory}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
