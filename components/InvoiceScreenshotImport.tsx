"use client";

import { useState } from "react";

export default function InvoiceScreenshotImport() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");

  const submit = async () => {
    if (!file) return;
    setLoading(true);
    setResult("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import/invoice-screenshot", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "识别失败");
      setResult(
        `识别成功：${data.parsed?.category || "-"} ${data.parsed?.amount || 0} ${
          data.parsed?.currency || "USD"
        }，已写入交易表`
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "识别失败";
      setResult(`识别失败：${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section style={{ border: "1px solid rgba(120,120,255,0.25)", borderRadius: 12, padding: 14 }}>
      <h3 style={{ marginTop: 0 }}>发票截图识别入库（先做截图）</h3>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
      />
      <div style={{ marginTop: 10 }}>
        <button disabled={!file || loading} onClick={submit}>
          {loading ? "识别中..." : "识别并写入"}
        </button>
      </div>
      {result ? <p style={{ marginTop: 8 }}>{result}</p> : null}
    </section>
  );
}

