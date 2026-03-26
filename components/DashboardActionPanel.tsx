"use client";

import { useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import type { Messages } from "@/lib/i18n";

type Tx = {
  id: string;
  date: string;
  amount: number;
  amountUsd: number | null;
  currency: string;
  type: string;
  category: string;
  account: string;
  project: string | null;
  description: string | null;
};

type Anomaly = {
  category: string;
  current_usd: number;
  prev_usd: number;
  mom: number | null;
};

export default function DashboardActionPanel({
  totalUsd: initialTotalUsd,
  byCategoryUsd: initialByCategoryUsd,
  anomalies,
  transactions,
  copy,
}: {
  totalUsd: number;
  byCategoryUsd: Record<string, number>;
  anomalies: Anomaly[];
  transactions: Tx[];
  copy: Messages["dashboardActionPanel"];
}) {
  const [localTxs, setLocalTxs] = useState<Tx[]>(transactions);
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"date_desc" | "amount_desc" | "amount_asc">("date_desc");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchCategory, setBatchCategory] = useState("");
  const [batchSaving, setBatchSaving] = useState(false);

  const { liveByCategory, liveTotalUsd } = useMemo(() => {
    const byCategory: Record<string, number> = {};
    let total = 0;
    for (const t of localTxs) {
      if (t.type !== "expense") continue;
      const usd = t.amountUsd ?? t.amount;
      total += usd;
      const cat = t.category || "Uncategorized";
      byCategory[cat] = (byCategory[cat] || 0) + usd;
    }
    // network fallback: keep server summary if local tx empty
    if (localTxs.length === 0) {
      return { liveByCategory: initialByCategoryUsd, liveTotalUsd: initialTotalUsd };
    }
    return { liveByCategory: byCategory, liveTotalUsd: total };
  }, [localTxs, initialByCategoryUsd, initialTotalUsd]);

  const list = useMemo(
    () =>
      Object.entries(liveByCategory)
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => ({
          category,
          amount,
          pct: liveTotalUsd > 0 ? (amount / liveTotalUsd) * 100 : 0,
        })),
    [liveByCategory, liveTotalUsd]
  );

  const drawerRows = useMemo(() => {
    const base = localTxs.filter((t) => t.category === openCategory);
    const filtered = base.filter((t) => {
      const s = search.trim().toLowerCase();
      if (!s) return true;
      return `${t.description || ""} ${t.project || ""} ${t.account || ""}`.toLowerCase().includes(s);
    });
    const sorted = [...filtered];
    if (sortBy === "date_desc") sorted.sort((a, b) => +new Date(b.date) - +new Date(a.date));
    if (sortBy === "amount_desc") sorted.sort((a, b) => b.amount - a.amount);
    if (sortBy === "amount_asc") sorted.sort((a, b) => a.amount - b.amount);
    return sorted;
  }, [localTxs, openCategory, search, sortBy]);

  const categoryOptions = useMemo(
    () =>
      Object.keys(liveByCategory)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "zh-CN")),
    [liveByCategory]
  );

  async function saveOne(id: string, category: string, description: string) {
    const nextCategory = category.trim();
    if (!nextCategory) return;
    setSavingId(id);
    try {
      const resp = await fetch(`/api/transactions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: nextCategory,
          description: description.trim() || null,
        }),
      });
      if (!resp.ok) throw new Error("SAVE_FAILED");
      setLocalTxs((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, category: nextCategory, description: description.trim() || null } : t
        )
      );
      setEditingId(null);
      setSelectedIds((prev) => prev.filter((x) => x !== id));
    } finally {
      setSavingId(null);
    }
  }

  async function applyBatchCategory() {
    const nextCategory = batchCategory.trim();
    if (!nextCategory || selectedIds.length === 0) return;
    setBatchSaving(true);
    try {
      await Promise.all(
        selectedIds.map(async (id) => {
          const resp = await fetch(`/api/transactions/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category: nextCategory }),
          });
          if (!resp.ok) throw new Error("BATCH_SAVE_FAILED");
        })
      );
      setLocalTxs((prev) => prev.map((t) => (selectedIds.includes(t.id) ? { ...t, category: nextCategory } : t)));
      setSelectedIds([]);
      setBatchCategory("");
    } finally {
      setBatchSaving(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card>
        <h2 style={{ margin: 0 }}>{copy.spendBreakdown}</h2>
        <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
          {list.map((row) => (
            <button
              key={row.category}
              onClick={() => setOpenCategory(row.category)}
              onMouseEnter={() => setHoveredCategory(row.category)}
              onMouseLeave={() => setHoveredCategory(null)}
              style={{
                border: "1px solid var(--border)",
                background: hoveredCategory === row.category ? "var(--surface-soft)" : "var(--surface)",
                borderRadius: 12,
                padding: 10,
                textAlign: "left",
                cursor: "pointer",
                transition: "background .15s ease",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div>
                  {row.category} - ${row.amount.toFixed(0)} ({row.pct.toFixed(1)}%)
                </div>
                <span style={{ opacity: hoveredCategory === row.category ? 0.8 : 0, transition: "opacity .15s ease" }}>
                  →
                </span>
              </div>
              <div
                style={{
                  marginTop: 8,
                  height: 8,
                  borderRadius: 999,
                  background: "color-mix(in srgb, var(--primary) 15%, white)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.max(2, row.pct)}%`,
                    height: "100%",
                    background: "var(--primary)",
                  }}
                />
              </div>
            </button>
          ))}
        </div>
      </Card>

      <Card variant="danger">
        <h2 style={{ marginTop: 0 }}>{copy.anomalyTitle}</h2>
        {anomalies.length === 0 ? (
          <p style={{ margin: 0 }}>{copy.noAnomaly}</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {anomalies.slice(0, 3).map((a) => (
              <div key={a.category} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  {a.category} {copy.increased} {a.mom == null ? "-" : `+${((a.mom - 1) * 100).toFixed(2)}%`}
                </div>
                <Button variant="danger" onClick={() => setOpenCategory(a.category)}>
                  {copy.investigate}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {openCategory ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,0.25)",
            display: "grid",
            justifyItems: "end",
            zIndex: 50,
          }}
          onClick={() => setOpenCategory(null)}
        >
          <aside
            style={{
              width: "min(720px, 92vw)",
              height: "100%",
              background: "var(--surface)",
              borderLeft: "1px solid var(--border)",
              padding: 16,
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>{copy.transactionsTitle.replace("{category}", openCategory)}</h3>
              <Button variant="ghost" onClick={() => setOpenCategory(null)}>
                {copy.close}
              </Button>
            </div>
            <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                style={{ flex: 1, minWidth: 240, border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "date_desc" | "amount_desc" | "amount_asc")}
                style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}
              >
                <option value="date_desc">{copy.sortDate}</option>
                <option value="amount_desc">{copy.sortAmountHigh}</option>
                <option value="amount_asc">{copy.sortAmountLow}</option>
              </select>
            </div>
            <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={drawerRows.length > 0 && drawerRows.every((t) => selectedIds.includes(t.id))}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(Array.from(new Set([...selectedIds, ...drawerRows.map((t) => t.id)])));
                    } else {
                      const cur = new Set(drawerRows.map((t) => t.id));
                      setSelectedIds((prev) => prev.filter((id) => !cur.has(id)));
                    }
                  }}
                />
                {copy.selectAll}
              </label>
              <input
                list="category-options"
                value={batchCategory}
                onChange={(e) => setBatchCategory(e.target.value)}
                placeholder={copy.batchSetCategory}
                style={{ minWidth: 180, border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}
              />
              <Button variant="secondary" onClick={applyBatchCategory} loading={batchSaving}>
                {copy.applyTo.replace("{n}", String(selectedIds.length))}
              </Button>
            </div>
            <datalist id="category-options">
              {categoryOptions.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {drawerRows.map((t) => (
                <div key={t.id} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong>
                      {t.type === "income" ? "+" : "-"}${t.amount.toFixed(2)} {t.currency}
                    </strong>
                    <span style={{ color: "var(--muted)" }}>{new Date(t.date).toLocaleDateString()}</span>
                  </div>
                  <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(t.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedIds((prev) => Array.from(new Set([...prev, t.id])));
                          else setSelectedIds((prev) => prev.filter((id) => id !== t.id));
                        }}
                      />
                      {copy.select}
                    </label>
                    {String(t.category).toLowerCase() === "uncategorized" ? (
                      <span
                        style={{
                          fontSize: 12,
                          borderRadius: 999,
                          border: "1px solid color-mix(in srgb, var(--danger) 35%, white)",
                          color: "var(--danger)",
                          padding: "2px 8px",
                        }}
                      >
                        {copy.uncategorized}
                      </span>
                    ) : null}
                    <span style={{ fontSize: 13, color: "var(--muted)" }}>{t.account}</span>
                    {t.project ? <span style={{ fontSize: 13, color: "var(--muted)" }}>{t.project}</span> : null}
                  </div>

                  {editingId === t.id ? (
                    <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
                      <input
                        list="category-options"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        placeholder={copy.categoryPlaceholder}
                        style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}
                      />
                      <input
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder={copy.descOptional}
                        style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}
                      />
                      <div style={{ display: "flex", gap: 8 }}>
                        <Button
                          variant="primary"
                          onClick={() => saveOne(t.id, editCategory, editDescription)}
                          loading={savingId === t.id}
                        >
                          {copy.save}
                        </Button>
                        <Button variant="ghost" onClick={() => setEditingId(null)}>
                          {copy.cancel}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: 8, display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <div style={{ fontSize: 13, color: "var(--muted)" }}>{t.description || copy.noDescription}</div>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setEditingId(t.id);
                          setEditCategory(t.category || "");
                          setEditDescription(t.description || "");
                        }}
                      >
                        {copy.edit}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {drawerRows.length === 0 ? <p style={{ color: "var(--muted)" }}>{copy.noMatched}</p> : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

