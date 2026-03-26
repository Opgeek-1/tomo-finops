import Link from "next/link";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getMonthlySummary } from "@/lib/analytics";
import styles from "./dashboard.module.css";
import Button from "@/components/ui/Button";
import AppShell from "@/components/AppShell";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n";
import { ACCOUNTS, isAccount } from "@/lib/accounts";

function accountLabel(key: string, d: Messages["dashboard"]) {
  const labelMap: Record<string, string> = {
    wage: d.tabWage,
    dev: d.tabDev,
    pushcar: d.tabPushcar,
    fiat: d.tabFiat,
  };
  return labelMap[key] ?? key;
}

export default async function AppDashboardPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const m = getMessages(locale);
  const d = m.dashboard;

  let networkOk = true;
  let txRows: Array<{
    date: string;
    amount: number;
    amountUsd: number | null;
    type: string;
    category: string;
    account: string;
  }> = [];
  const params = (await searchParams) || {};
  const tabRaw = params.account;
  const tab = Array.isArray(tabRaw) ? tabRaw[0] : tabRaw;
  const activeAccount = isAccount(tab) ? tab : "all";

  const nowYm = new Date().toISOString().slice(0, 7);
  const prevMonthDate = new Date(`${nowYm}-01T00:00:00.000Z`);
  prevMonthDate.setUTCMonth(prevMonthDate.getUTCMonth() - 1);
  const prevYm = `${prevMonthDate.getUTCFullYear()}-${String(prevMonthDate.getUTCMonth() + 1).padStart(2, "0")}`;

  // Run all queries in parallel: raw rows + monthly summaries
  let currentSummary: Awaited<ReturnType<typeof getMonthlySummary>> | null = null;
  let prevSummary: Awaited<ReturnType<typeof getMonthlySummary>> | null = null;

  try {
    const supabase = getSupabaseAdmin();
    const [{ data }, cs, ps] = await Promise.all([
      supabase
        .from("transactions")
        .select("date,amount,amount_usd,type,category,account")
        .order("date", { ascending: false })
        .limit(1000),
      getMonthlySummary(nowYm),
      getMonthlySummary(prevYm),
    ]);
    currentSummary = cs;
    prevSummary = ps;
    txRows = ((data || []) as Array<Record<string, unknown>>).map((r) => ({
      date: String(r.date),
      amount: Number(r.amount || 0),
      amountUsd: r.amount_usd == null ? null : Number(r.amount_usd),
      type: String(r.type || "expense"),
      category: String(r.category || "Uncategorized"),
      account: String(r.account || "default"),
    }));
  } catch {
    networkOk = false;
  }

  const scopedRows = activeAccount === "all" ? txRows : txRows.filter((row) => row.account === activeAccount);

  // Balance and trend are always computed from raw rows (all-time, account-scoped)
  let balance = 0;
  const byCategory: Record<string, number> = {};
  const trendMap: Record<string, number> = {};
  for (const row of scopedRows) {
    const usd = row.amountUsd ?? row.amount;
    if (row.type === "income") balance += usd;
    else balance -= usd;
    if (row.type === "expense") {
      byCategory[row.category || "Uncategorized"] = (byCategory[row.category || "Uncategorized"] || 0) + usd;
      const day = new Date(row.date).toISOString().slice(0, 10);
      trendMap[day] = (trendMap[day] || 0) + usd;
    }
  }

  // Monthly metrics: use getMonthlySummary for "all accounts" (accurate beyond 1000-row limit),
  // fall back to raw-row computation for account-specific views.
  let monthIncome = 0;
  let monthExpense = 0;
  let prevMonthExpense = 0;
  if (activeAccount === "all" && currentSummary && prevSummary) {
    monthExpense = currentSummary.total_usd;
    prevMonthExpense = prevSummary.total_usd;
    // Income is not in getMonthlySummary (it only aggregates expenses), compute from raw rows
    for (const row of txRows) {
      if (row.type === "income" && row.date.slice(0, 7) === nowYm) {
        monthIncome += row.amountUsd ?? row.amount;
      }
    }
  } else {
    for (const row of scopedRows) {
      const usd = row.amountUsd ?? row.amount;
      const ym = row.date.slice(0, 7);
      if (ym === nowYm) {
        if (row.type === "income") monthIncome += usd;
        else monthExpense += usd;
      } else if (ym === prevYm && row.type === "expense") {
        prevMonthExpense += usd;
      }
    }
  }

  const breakdownSorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const top5 = breakdownSorted.slice(0, 5);
  const others = breakdownSorted.slice(5).reduce((sum, [, v]) => sum + v, 0);
  const breakdown = others > 0 ? [...top5, ["Others", others] as [string, number]] : top5;
  const totalExpense = breakdownSorted.reduce((sum, [, v]) => sum + v, 0);

  const trendKeys = Object.keys(trendMap).sort();
  const last30Keys = trendKeys.slice(-30);
  const trendSeries = last30Keys.map((day) => ({ date: day, value: trendMap[day] || 0 }));
  const trendMax = Math.max(...trendSeries.map((i) => i.value), 0);

  const uncategorizedUsd = byCategory["Uncategorized"] || 0;
  const uncategorizedShare = totalExpense > 0 ? uncategorizedUsd / totalExpense : 0;
  const momDelta = prevMonthExpense > 0 ? (monthExpense - prevMonthExpense) / prevMonthExpense : null;

  const momPct = momDelta == null ? "" : Math.abs(momDelta * 100).toFixed(1);
  const momText =
    momDelta == null
      ? d.insightNoCompare
      : momDelta >= 0
        ? d.insightMomRise.replace("{pct}", momPct)
        : d.insightMomFall.replace("{pct}", momPct);

  const uncatText =
    uncategorizedShare >= 0.2
      ? d.insightUncatHigh.replace("{pct}", (uncategorizedShare * 100).toFixed(1))
      : d.insightUncatOk;

  const focusText =
    activeAccount === "all"
      ? d.insightAllAccounts
      : d.insightFocused.replace("{account}", accountLabel(activeAccount, d));

  return (
    <AppShell current="/app">
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.brand}>{d.brand}</div>
          <nav className={styles.tabs}>
            <Link href="/transactions">
              <Button variant="secondary">{d.btnTransactions}</Button>
            </Link>
            <Link href="/chat">
              <Button variant="secondary">{d.btnChat}</Button>
            </Link>
            <Link href="/import">
              <Button variant="secondary">{d.btnImport}</Button>
            </Link>
          </nav>
        </header>

        {!networkOk ? <p className={styles.warn}>{d.vpnWarn}</p> : null}

        <section className={styles.dashboardStack}>
          <div className={styles.accountTabs}>
            <Link href="/app">
              <Button variant={activeAccount === "all" ? "primary" : "secondary"}>{d.tabAll}</Button>
            </Link>
            {ACCOUNTS.map((acc) => (
              <Link key={acc} href={`/app?account=${acc}`}>
                <Button variant={activeAccount === acc ? "primary" : "secondary"}>
                  {accountLabel(acc, d)}
                </Button>
              </Link>
            ))}
          </div>

          <div className={styles.metricsRow}>
            <article className={styles.metricCard}>
              <p className={styles.metricTitle}>{d.metricBalance}</p>
              <p className={styles.metricValue}>${balance.toFixed(0)}</p>
            </article>
            <article className={styles.metricCard}>
              <p className={styles.metricTitle}>{d.metricIncome}</p>
              <p className={styles.metricValue}>${monthIncome.toFixed(0)}</p>
            </article>
            <article className={styles.metricCard}>
              <p className={styles.metricTitle}>{d.metricExpense}</p>
              <p className={`${styles.metricValue} ${styles.expenseValue}`}>${monthExpense.toFixed(0)}</p>
            </article>
          </div>

          <article className={styles.card}>
            <h2 className={styles.sectionTitle}>{d.sectionBreakdown}</h2>
            <div className={styles.breakdownList}>
              {breakdown.length === 0 ? (
                <p className={styles.empty}>{d.emptyBreakdown}</p>
              ) : (
                breakdown.map(([category, value]) => {
                  const ratio = totalExpense > 0 ? value / totalExpense : 0;
                  const label = category === "Others" ? d.others : category;
                  return (
                    <div key={category} className={styles.breakdownItem}>
                      <div className={styles.breakdownHeader}>
                        <span>{label}</span>
                        <span>
                          ${value.toFixed(0)} {totalExpense > 0 ? `(${(ratio * 100).toFixed(1)}%)` : ""}
                        </span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div className={styles.progressBar} style={{ width: `${Math.max(4, ratio * 100)}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>

          <article className={styles.card}>
            <h2 className={styles.sectionTitle}>{d.sectionTrend}</h2>
            {trendSeries.length === 0 ? (
              <p className={styles.empty}>{d.emptyTrend}</p>
            ) : (
              <div className={styles.trendChart}>
                {trendSeries.map((p) => {
                  const h = trendMax > 0 ? Math.max(6, (p.value / trendMax) * 120) : 6;
                  return (
                    <div key={p.date} className={styles.trendBarWrap} title={`${p.date}: $${p.value.toFixed(2)}`}>
                      <div className={styles.trendBar} style={{ height: `${h}px` }} />
                    </div>
                  );
                })}
              </div>
            )}
          </article>

          <article className={styles.card}>
            <h2 className={styles.sectionTitle}>{d.sectionInsights}</h2>
            <ul className={styles.insightList}>
              <li>{momText}</li>
              <li>{uncatText}</li>
              <li>{focusText}</li>
            </ul>
          </article>
        </section>
      </div>
    </AppShell>
  );
}
