"use client";

import { useState } from "react";
import type { CSSProperties } from "react";

async function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsText(file, "utf-8");
  });
}

export default function CsvImportPanel() {
  const [flowFile, setFlowFile] = useState<File | null>(null);
  const [balanceFile, setBalanceFile] = useState<File | null>(null);
  const [devFile, setDevFile] = useState<File | null>(null);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const importFlows = async () => {
    if (!flowFile) return;
    setLoading(true);
    setStatus("正在导入流水...");
    try {
      const csv = await fileToText(flowFile);
      const res = await fetch("/api/import/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "导入失败");
      setStatus(`流水导入完成：${data.inserted} 条`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "导入失败";
      setStatus(`流水导入失败：${message}`);
    } finally {
      setLoading(false);
    }
  };

  const importDevCosts = async () => {
    if (!devFile) return;
    setLoading(true);
    setStatus("正在导入开发月度费用...");
    try {
      const csv = await fileToText(devFile);
      const res = await fetch("/api/import/dev-costs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, year: Number(year) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "导入失败");
      setStatus(`开发费用导入完成：${data.inserted} 条`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "导入失败";
      setStatus(`开发费用导入失败：${message}`);
    } finally {
      setLoading(false);
    }
  };

  const importBalance = async () => {
    if (!balanceFile) return;
    setLoading(true);
    setStatus("正在导入总余额快照...");
    try {
      const csv = await fileToText(balanceFile);
      const res = await fetch("/api/import/balances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "导入失败");
      setStatus("总余额快照导入完成");
    } catch (e) {
      const message = e instanceof Error ? e.message : "导入失败";
      setStatus(`总余额导入失败：${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={box}>
        <h3 style={{ marginTop: 0 }}>导入流水（Google Sheet 到 CSV）</h3>
        <input type="file" accept=".csv,text/csv" onChange={(e) => setFlowFile(e.target.files?.[0] || null)} />
        <div style={{ marginTop: 10 }}>
          <button disabled={!flowFile || loading} onClick={importFlows}>
            {loading ? "处理中..." : "导入流水"}
          </button>
        </div>
      </section>

      <section style={box}>
        <h3 style={{ marginTop: 0 }}>导入总余额快照</h3>
        <input type="file" accept=".csv,text/csv" onChange={(e) => setBalanceFile(e.target.files?.[0] || null)} />
        <div style={{ marginTop: 10 }}>
          <button disabled={!balanceFile || loading} onClick={importBalance}>
            {loading ? "处理中..." : "导入总余额"}
          </button>
        </div>
      </section>

      <section style={box}>
        <h3 style={{ marginTop: 0 }}>导入开发月度费用矩阵（图二）</h3>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <label>
            年份：
            <input value={year} onChange={(e) => setYear(e.target.value)} style={{ marginLeft: 6, width: 100 }} />
          </label>
          <input type="file" accept=".csv,text/csv" onChange={(e) => setDevFile(e.target.files?.[0] || null)} />
        </div>
        <div style={{ marginTop: 10 }}>
          <button disabled={!devFile || loading} onClick={importDevCosts}>
            {loading ? "处理中..." : "导入开发费用"}
          </button>
        </div>
      </section>

      {status ? <p style={{ margin: 0 }}>{status}</p> : null}
    </div>
  );
}

const box: CSSProperties = {
  border: "1px solid rgba(120, 120, 255, 0.25)",
  borderRadius: 12,
  padding: 14,
};

