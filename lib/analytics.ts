import { getSupabaseAdmin } from "@/lib/supabaseServer";

export async function getMonthlySummary(month: string) {
  // month format: YYYY-MM
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);

  const supabase = getSupabaseAdmin();

  // Prefer USD-unified columns; if they don't exist yet, fall back to raw `amount`.
  const wantUsdColumns = "amount,amount_usd,currency,category,project,date,service_name";
  const wantRawColumns = "amount,currency,category,project,date,service_name";

  const { data: txs, error } = await supabase
    .from("transactions")
    .select(wantUsdColumns)
    .gte("date", start.toISOString())
    .lt("date", end.toISOString())
    .eq("type", "expense");

  let txList = (txs ?? []) as Array<Record<string, unknown>>;

  let total_usd = 0;
  const byCategory_usd: Record<string, number> = {};
  const byProject_usd: Record<string, number> = {};
  const byService_usd: Record<string, number> = {};
  const byCurrency: Record<string, number> = {};
  let missingFx = 0;

  if (error) {
    const { data: rawTxs, error: rawErr } = await supabase
      .from("transactions")
      .select(wantRawColumns)
      .gte("date", start.toISOString())
      .lt("date", end.toISOString())
      .eq("type", "expense");
    if (rawErr) throw rawErr;
    txList = (rawTxs ?? []) as Array<Record<string, unknown>>;

    total_usd = txList.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    for (const t of txList) {
      const cat = String(t.category || "Uncategorized");
      const proj = String(t.project || "Unassigned");
      const svc = String(t.service_name || "Unknown Service");
      const currency = String(t.currency || "USD");
      const amount = Number(t.amount || 0);
      byCurrency[currency] = (byCurrency[currency] || 0) + amount;
      byCategory_usd[cat] = (byCategory_usd[cat] || 0) + amount;
      byProject_usd[proj] = (byProject_usd[proj] || 0) + amount;
      byService_usd[svc] = (byService_usd[svc] || 0) + amount;
    }
  } else {
    total_usd = txList.reduce((sum, t) => {
      const usd = t.amount_usd != null ? Number(t.amount_usd) : null;
      return sum + (usd ?? 0);
    }, 0);

    for (const t of txList) {
      const cat = String(t.category || "Uncategorized");
      const proj = String(t.project || "Unassigned");
      const svc = String(t.service_name || "Unknown Service");
      const currency = String(t.currency || "USD");
      const amount = Number(t.amount || 0);
      const usd = t.amount_usd != null ? Number(t.amount_usd) : null;

      byCurrency[currency] = (byCurrency[currency] || 0) + amount;

      if (usd == null) missingFx += 1;

      byCategory_usd[cat] = (byCategory_usd[cat] || 0) + (usd ?? 0);
      byProject_usd[proj] = (byProject_usd[proj] || 0) + (usd ?? 0);
      byService_usd[svc] = (byService_usd[svc] || 0) + (usd ?? 0);
    }
  }

  const count = (txList || []).length;
  return {
    month,
    total_usd,
    byCategory_usd,
    byProject_usd,
    byService_usd,
    byCurrency,
    count,
    missingFx,
  };
}
