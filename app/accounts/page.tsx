import { getSupabaseAdmin } from "@/lib/supabaseServer";
import AppShell from "@/components/AppShell";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

type Row = {
  id: string;
  account: string | null;
  amount: number | string;
  currency?: string | null;
  amount_usd?: number | string | null;
  category?: string | null;
  service_name?: string | null;
  description?: string | null;
  type: string | null;
  date: string;
};

const ACCOUNT_OPTIONS = ["all", "wage", "dev", "pushcar", "fiat"] as const;
type AccountFilter = (typeof ACCOUNT_OPTIONS)[number];

function fmtUsd(v: number): string {
  return `$${v.toFixed(2)}`;
}

export default async function AccountsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = getMessages(await getLocale());
  const a = t.accounts;

  const supabase = getSupabaseAdmin();
  const sp = (await searchParams) || {};
  const selectedRaw = Array.isArray(sp.account) ? sp.account[0] : sp.account;
  const selected = ACCOUNT_OPTIONS.includes((selectedRaw || "all") as AccountFilter)
    ? ((selectedRaw || "all") as AccountFilter)
    : "all";

  const { data } = await supabase
    .from("transactions")
    .select("id,account,amount,amount_usd,currency,category,service_name,description,type,date")
    .order("date", { ascending: false })
    .limit(3000);
  const rows = (data || []) as Row[];
  const filteredRows = selected === "all" ? rows : rows.filter((r) => String(r.account || "dev") === selected);

  const now = new Date();
  const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const prevDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const prevMonth = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;

  let balance = 0;
  let thisMonthExpense = 0;
  let prevMonthExpense = 0;
  for (const r of filteredRows) {
    const usd = r.amount_usd != null ? Number(r.amount_usd) : Number(r.amount || 0);
    if (r.type === "income") balance += usd;
    else balance -= usd;
    const ym = String(r.date).slice(0, 7);
    if (r.type === "expense" && ym === thisMonth) thisMonthExpense += usd;
    if (r.type === "expense" && ym === prevMonth) prevMonthExpense += usd;
  }
  const expenseMoM =
    prevMonthExpense <= 0 ? null : ((thisMonthExpense - prevMonthExpense) / Math.abs(prevMonthExpense)) * 100;

  function labelForAccount(filter: AccountFilter): string {
    if (filter === "all") return a.tabAll;
    if (filter === "wage") return a.tabWage;
    if (filter === "dev") return a.tabDev;
    if (filter === "pushcar") return a.tabPushcar;
    return a.tabFiat;
  }

  const expenseLine = a.expenseLine
    .replace("{this}", fmtUsd(thisMonthExpense))
    .replace("{prev}", fmtUsd(prevMonthExpense));

  return (
    <AppShell current="/accounts">
      <div className="pageContainer">
        <h1>{a.title}</h1>
        <div className="cardContainer">
          <div className="innerContainer" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {ACCOUNT_OPTIONS.map((acc) => (
                <Link
                  key={acc}
                  href={`/accounts?account=${acc}`}
                  style={{
                    textDecoration: "none",
                    border: "1px solid var(--border)",
                    borderRadius: 999,
                    padding: "6px 12px",
                    background: selected === acc ? "var(--primary-soft)" : "var(--surface)",
                    color: selected === acc ? "var(--primary)" : "inherit",
                    fontWeight: selected === acc ? 600 : 500,
                  }}
                >
                  {labelForAccount(acc)}
                </Link>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
              <article className="cardContainer">
                <div style={{ fontSize: 13, color: "var(--muted)" }}>{a.balance}</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{fmtUsd(balance)}</div>
              </article>
              <article className="cardContainer">
                <div style={{ fontSize: 13, color: "var(--muted)" }}>{a.momTitle}</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>
                  {expenseMoM == null ? a.momNa : `${expenseMoM >= 0 ? "+" : ""}${expenseMoM.toFixed(1)}%`}
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{expenseLine}</div>
              </article>
            </div>

            <div style={{ border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden", background: "var(--surface)" }}>
              <table width="100%" cellPadding={10} style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--surface-soft)" }}>
                    <th align="left">{a.thDate}</th>
                    <th align="left">{a.thAccount}</th>
                    <th align="left">{a.thCategory}</th>
                    <th align="left">{a.thService}</th>
                    <th align="left">{a.thDesc}</th>
                    <th align="left">{a.thType}</th>
                    <th align="right">{a.thAmount}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.slice(0, 100).map((r) => (
                    <tr key={r.id} style={{ borderTop: "1px solid var(--border)" }}>
                      <td>{new Date(r.date).toLocaleDateString()}</td>
                      <td>{String(r.account || "dev")}</td>
                      <td>{String(r.category || "-")}</td>
                      <td>{String(r.service_name || "-")}</td>
                      <td style={{ color: "var(--muted)" }}>{String(r.description || "-")}</td>
                      <td>{String(r.type || "expense")}</td>
                      <td align="right">
                        {Number(r.amount).toFixed(2)} {String(r.currency || "USD")}
                      </td>
                    </tr>
                  ))}
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ color: "var(--muted)" }}>
                        {a.empty}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
