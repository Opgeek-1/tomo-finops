import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getMonthlySummary } from "@/lib/analytics";
import TransactionIngest from "@/components/TransactionIngest";
import EditableTransactionsTable from "@/components/EditableTransactionsTable";
import AppShell from "@/components/AppShell";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";
import styles from "./transactions.module.css";

export const dynamic = "force-dynamic";

type DbTransaction = {
  id: string;
  date: string;
  amount: number | string;
  amount_usd?: number | string | null;
  category: string | null;
  type: string | null;
  currency: string | null;
  account?: string | null;
  service_name?: string | null;
  project?: string | null;
  description?: string | null;
  payment_rail?: "crypto" | "fiat" | null;
  tx_hash?: string | null;
  receipt_text?: string | null;
  receipt_image_url?: string | null;
};

export default async function TransactionsPage() {
  const locale = await getLocale();
  const t = getMessages(locale);
  const thisMonth = new Date().toISOString().slice(0, 7);
  const nextMonthDate = new Date(`${thisMonth}-01T00:00:00.000Z`);
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const nextMonth = nextMonthDate.toISOString().slice(0, 7);

  let rows: DbTransaction[] = [];
  let loadError: string | null = null;
  let thisMonthExpenseUsd = 0;
  let thisMonthIncomeUsd = 0;
  let topCategory: [string, number] | undefined;

  try {
    const supabase = getSupabaseAdmin();
    const [{ data: txs, error }, summary, { data: incomeTxs }] = await Promise.all([
      supabase.from("transactions").select("*").order("date", { ascending: false }).limit(50),
      getMonthlySummary(thisMonth),
      supabase
        .from("transactions")
        .select("amount_usd,amount")
        .gte("date", `${thisMonth}-01T00:00:00.000Z`)
        .lt("date", `${nextMonth}-01T00:00:00.000Z`)
        .eq("type", "income"),
    ]);

    if (error) throw error;

    rows = (txs as DbTransaction[] | null) ?? [];
    thisMonthExpenseUsd = summary.total_usd;
    topCategory = Object.entries(summary.byCategory_usd).sort((a, b) => b[1] - a[1])[0];
    thisMonthIncomeUsd = ((incomeTxs ?? []) as Array<Record<string, unknown>>).reduce((sum, r) => {
      return sum + (r.amount_usd != null ? Number(r.amount_usd) : Number(r.amount || 0));
    }, 0);
  } catch (e) {
    rows = [];
    loadError = e instanceof Error ? e.message : t.transactions.loadFailed;
  }

  const serviceNameOptions = Array.from(
    new Set(
      rows
        .map((row) => String(row.service_name || "").trim())
        .filter((x) => x && x.toLowerCase() !== "unknown service")
    )
  ).sort((a, b) => a.localeCompare(b, "en"));

  const lastUpdatedAt = new Date().toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <AppShell current="/transactions">
      <div className={`${styles.page} pageContainer`} style={{ marginTop: -4 }}>
        <div className={styles.header}>
          <div>
            <h1 style={{ margin: 0 }}>{t.transactions.title}</h1>
            <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>{t.transactions.subtitle}</p>
          </div>
          <Link href="/import">
            <Button>{t.transactions.add}</Button>
          </Link>
        </div>

        <div className={styles.split}>
          <div className={`cardContainer ${styles.overviewColumn}`} style={{ padding: 0, overflow: "hidden" }}>
            <div className="innerContainer" style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%", padding: 16 }}>
              <h2 className={styles.overviewSectionTitle}>{t.transactions.overviewTitle}</h2>
              <div className={styles.overviewCards}>
                <div className={styles.overviewCard}>
                  <div className={styles.overviewLabel}>{t.transactions.totalCount}</div>
                  <div className={styles.overviewValue}>{rows.length}</div>
                </div>
                <div className={styles.overviewCard}>
                  <div className={styles.overviewLabel}>{t.transactions.thisMonthExpense}</div>
                  <div className={styles.overviewValue}>${thisMonthExpenseUsd.toFixed(0)}</div>
                </div>
                <div className={styles.overviewCard}>
                  <div className={styles.overviewLabel}>{t.transactions.topExpenseCategory}</div>
                  <div className={styles.overviewValueSm}>{topCategory?.[0] || "—"}</div>
                  <div className={styles.overviewHint}>
                    {topCategory ? `$${topCategory[1].toFixed(0)}` : "$0"} · {t.transactions.incomeShort}{" "}
                    ${thisMonthIncomeUsd.toFixed(0)}
                  </div>
                </div>
                <div className={styles.overviewCard}>
                  <div className={styles.overviewLabel}>{t.transactions.lastUpdated}</div>
                  <div className={styles.overviewValueSm} style={{ fontSize: 16, fontWeight: 600 }}>
                    {lastUpdatedAt}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className={`cardContainer ${styles.ingestColumn}`}>
            <div className="innerContainer">
              {loadError ? (
                <p style={{ color: "rgba(255,80,80,0.95)", fontWeight: 600 }}>
                  {t.transactions.loadFailed} {loadError}
                </p>
              ) : null}
              {!loadError && rows.length === 0 ? <p style={{ opacity: 0.8 }}>{t.transactions.empty}</p> : null}
              <TransactionIngest serviceNameOptions={serviceNameOptions} copy={t.transactionIngest} />
            </div>
          </div>
        </div>

        <div className="cardContainer">
          <div className="innerContainer">
            <EditableTransactionsTable
              initialRows={rows.map((row) => ({
                id: row.id,
                date: new Date(row.date).toISOString(),
                amount: Number(row.amount),
                amountUsd: row.amount_usd != null ? Number(row.amount_usd) : null,
                category: String(row.category ?? "Data & API"),
                type: String(row.type ?? "expense"),
                currency: String(row.currency ?? "USD"),
                account: String(row.account ?? "default"),
                serviceName: row.service_name ?? null,
                project: row.project ?? null,
                description: row.description ?? null,
                paymentRail: row.payment_rail ?? "fiat",
                txHash: row.tx_hash ?? null,
                receiptText: row.receipt_text ?? null,
                receiptImageUrl: row.receipt_image_url ?? null,
              }))}
              copy={t.editableTable}
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
