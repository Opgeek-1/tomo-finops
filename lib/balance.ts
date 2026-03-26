import { getSupabaseAdmin } from "@/lib/supabaseServer";

type Bucket = "wage" | "dev" | "pushcar";

function toBucket(text: string): Bucket {
  const s = text.toLowerCase();

  if (s.includes("pushcar") || s.includes("kyc")) return "pushcar";

  if (
    s.includes("工资") ||
    s.includes("salary") ||
    s.includes("报销") ||
    s.includes("离职") ||
    s.includes("外汇") ||
    s.includes("赔偿") ||
    s.includes("ab打来") ||
    s.includes("ryan")
  ) {
    return "wage";
  }

  return "dev";
}

export async function getAccountBalances() {
  const supabase = getSupabaseAdmin();

  // 1) Prefer latest imported balance snapshot (authoritative from your sheet).
  const { data: snapshotRows, error: snapshotErr } = await supabase
    .from("balance_snapshots")
    .select("wage_usd,dev_usd,pushcar_usd,total_usd,snapshot_at")
    .order("snapshot_at", { ascending: false })
    .limit(1);

  if (!snapshotErr && snapshotRows && snapshotRows.length > 0) {
    const s = snapshotRows[0] as {
      wage_usd?: number | null;
      dev_usd?: number | null;
      pushcar_usd?: number | null;
      total_usd?: number | null;
    };
    return {
      wage: Number(s.wage_usd || 0),
      dev: Number(s.dev_usd || 0),
      pushcar: Number(s.pushcar_usd || 0),
      total: Number(s.total_usd || 0),
    };
  }

  // 2) Fallback: derive from transactions.
  const { data, error } = await supabase
    .from("transactions")
    .select("amount,amount_usd,currency,type,account,category,description");

  if (error) throw error;

  const result = {
    wage: 0,
    dev: 0,
    pushcar: 0,
    total: 0,
  };

  const rows = (data || []) as Array<Record<string, unknown>>;
  for (const row of rows) {
    const signal = `${String(row.account || "")} ${String(row.category || "")} ${String(row.description || "")}`;
    // Exclude overview rows that are analytical monthly matrix, not ledger transactions.
    if (signal.toLowerCase().includes("dev_overview_2025") || signal.toLowerCase().includes("overview_csv")) {
      continue;
    }

    const amountUsd =
      row.amount_usd != null
        ? Number(row.amount_usd)
        : Number(row.amount || 0); // fallback for older rows
    const signed = row.type === "income" ? amountUsd : -amountUsd;

    const bucket = toBucket(signal);
    result[bucket] += signed;
    result.total += signed;
  }

  return result;
}

