"use client";

import { useMemo, useState } from "react";

export default function ExchangeRateForm() {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [date, setDate] = useState(today);
  const [rate, setRate] = useState<string>("0.00");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string>("");

  const submit = async () => {
    const r = Number(rate);
    if (!date || !Number.isFinite(r)) {
      setResult("请填写正确的日期与汇率（例如 0.14）");
      return;
    }
    setLoading(true);
    setResult("");
    try {
      const res = await fetch("/api/exchange-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, rate: r }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "提交失败");
      setResult(`已保存：${date}，CNY->USD = ${data.rate}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "提交失败";
      setResult(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section style={{ marginTop: 16, padding: 14, border: "1px solid rgba(120, 120, 255, 0.25)", borderRadius: 12 }}>
      <h3 style={{ marginTop: 0 }}>CNY 到 USD 汇率补充</h3>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          日期
          <input value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          汇率（1 CNY = ? USD）
          <input value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button onClick={submit} disabled={loading}>
            {loading ? "保存中..." : "保存"}
          </button>
        </div>
      </div>
      {result ? <p style={{ marginTop: 10 }}>{result}</p> : null}
      <p style={{ marginTop: 8, opacity: 0.7, fontSize: 12 }}>
        为了让“统一视图（USD）”准确，CNY 交易在计入当月统计前需要对应日期的汇率。
      </p>
    </section>
  );
}

