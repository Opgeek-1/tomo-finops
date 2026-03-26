"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import styles from "@/app/import/import.module.css";
import { FIXED_CATEGORIES } from "@/lib/financeTaxonomy";
import type { Messages } from "@/lib/i18n";

export default function ManualCostEntry({ copy }: { copy: Messages["manualCostEntry"] }) {
  const [open, setOpen] = useState(false);
  const [yearMonth, setYearMonth] = useState("");
  const [amount, setAmount] = useState("");
  const [tag, setTag] = useState<(typeof FIXED_CATEGORIES)[number]>("Data & API");
  const [serviceName, setServiceName] = useState("");
  const [account, setAccount] = useState("dev");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");

  const submit = async () => {
    setLoading(true);
    setResult("");
    try {
      const res = await fetch("/api/import/manual-cost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          yearMonth,
          amount: Number(amount),
          tag,
          serviceName: serviceName.trim(),
          account,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || copy.submitFailed);
      setResult(copy.saved);
      setAmount("");
      setTag("Data & API");
      setServiceName("");
    } catch (e) {
      const message = e instanceof Error ? e.message : copy.submitFailed;
      setResult(`${copy.failedPrefix}${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={styles.manualWrap}>
      <button className={styles.manualToggle} onClick={() => setOpen((v) => !v)}>
        {copy.toggle}
      </button>
      {open ? (
        <div className={styles.manualCard}>
          <div className={styles.manualGrid}>
            <label className={styles.inputLabel}>
              {copy.dateMonth}
              <input value={yearMonth} onChange={(e) => setYearMonth(e.target.value)} placeholder="2026-03" />
            </label>
            <label className={styles.inputLabel}>
              {copy.amount}
              <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
            </label>
            <label className={styles.inputLabel}>
              {copy.category}
              <select value={tag} onChange={(e) => setTag(e.target.value as (typeof FIXED_CATEGORIES)[number])}>
                {FIXED_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.inputLabel}>
              {copy.serviceName}
              <input value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="ec2-prod" />
            </label>
            <label className={styles.inputLabel}>
              {copy.account}
              <select value={account} onChange={(e) => setAccount(e.target.value)}>
                <option value="wage">{copy.accountWage}</option>
                <option value="dev">{copy.accountDev}</option>
                <option value="pushcar">{copy.accountPushcar}</option>
              </select>
            </label>
          </div>
          <div className={styles.manualAction}>
            <Button loading={loading} loadingText={copy.saving} onClick={submit}>
              {copy.save}
            </Button>
          </div>
          {result ? <p className={styles.manualResult}>{result}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

