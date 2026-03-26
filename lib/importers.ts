import { parse } from "csv-parse/sync";

function normalizeHeader(s: string): string {
  return s.trim().replace(/\s+/g, "");
}

function parseAmount(raw: unknown): number {
  const s = String(raw ?? "").trim();
  if (!s) return 0;
  const cleaned = s.replace(/[$,，\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function detectCurrency(amountRaw: unknown): "USD" | "CNY" | "USDT" {
  const s = String(amountRaw ?? "");
  if (/[¥￥]|CNY|RMB|人民币/i.test(s)) return "CNY";
  if (/USDT/i.test(s)) return "USDT";
  return "USD";
}

function parseType(raw: unknown): "income" | "expense" {
  const s = String(raw ?? "").trim();
  return s.includes("收入") ? "income" : "expense";
}

function parseDate(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!s) return new Date().toISOString();
  // supports YYYY/MM/DD or YYYY-MM-DD
  const normalized = s.replace(/\./g, "-").replace(/\//g, "-");
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  return d.toISOString();
}

export type ImportedTransaction = {
  date: string;
  amount: number;
  currency: "USD" | "CNY" | "USDT";
  type: "income" | "expense";
  category: string;
  account: string;
  project: string | null;
  description: string | null;
  raw_text: string | null;
};

export function parseFlowCsvToTransactions(csvText: string): ImportedTransaction[] {
  const records = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
    trim: true,
  }) as Array<Record<string, string>>;

  return records
    .map((r) => {
    const row: Record<string, string> = {};
    for (const [k, v] of Object.entries(r)) {
      row[normalizeHeader(k)] = v;
    }

    const dateRaw = row["转账日期"] || row["日期"] || row["时间"] || "";
    const typeRaw = row["收支"] || "";
    const amountRaw = row["金额"] || row["变动余额"] || "0";
    const accountRaw = row["资金来源/去处"] || row["账户"] || "default";
    const hashRaw = row["哈希"] || row["hash"] || "";
    const noteRaw = row["审批单"] || row["备注"] || "";

    const amount = Math.abs(parseAmount(amountRaw));
    const currency = detectCurrency(amountRaw);
    const type = parseType(typeRaw);

    // very lightweight category heuristic for imported historical data
    const combined = `${accountRaw} ${hashRaw} ${noteRaw}`.toLowerCase();
    let category = "Uncategorized";
    if (combined.includes("工资")) category = "工资";
    else if (combined.includes("aws")) category = "AWS";
    else if (combined.includes("openai")) category = "OpenAI";
    else if (combined.includes("房租")) category = "房租";
    else if (combined.includes("开发")) category = "开发";

    return {
      date: parseDate(dateRaw),
      amount,
      currency,
      type,
      category,
      account: accountRaw || "default",
      project: null,
      description: noteRaw || null,
      raw_text: [hashRaw, noteRaw].filter(Boolean).join(" | ") || null,
    };
    })
    .filter((x) => {
      // drop blank trailing rows from sheet exports
      if (x.amount <= 0 && (!x.account || x.account === "default") && !x.description && !x.raw_text) {
        return false;
      }
      return true;
    });
}

export type ImportedDevCost = {
  year: number;
  month: number;
  vendor: string;
  amount_usd: number;
  source: string;
};

function parseMonthLabel(label: string): number | null {
  const s = label.trim();
  const m = s.match(/(\d{1,2})\s*月/);
  if (m) return Number(m[1]);
  const n = Number(s);
  if (Number.isFinite(n) && n >= 1 && n <= 12) return n;
  return null;
}

export function parseDevCostMatrixCsv(csvText: string, year: number): ImportedDevCost[] {
  const rows = parse(csvText, {
    skip_empty_lines: false,
    bom: true,
    relax_column_count: true,
    trim: true,
  }) as string[][];

  if (!rows.length) return [];
  const header = rows[0].map((h) => String(h || "").trim());
  const vendorCols = header.slice(1);
  const out: ImportedDevCost[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i] || [];
    const month = parseMonthLabel(String(row[0] || ""));
    if (!month) continue;

    for (let c = 1; c < header.length; c += 1) {
      const vendor = String(vendorCols[c - 1] || "").trim();
      if (!vendor || /^total$/i.test(vendor)) continue;
      const amount = parseAmount(row[c]);
      if (!Number.isFinite(amount)) continue;
      out.push({
        year,
        month,
        vendor,
        amount_usd: amount,
        source: "sheet_import",
      });
    }
  }

  return out;
}

export type ImportedBalanceSnapshot = {
  wage_usd: number;
  dev_usd: number;
  pushcar_usd: number;
  total_usd: number;
  source: string;
};

export function parseBalanceCsv(csvText: string): ImportedBalanceSnapshot | null {
  const records = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
    trim: true,
  }) as Array<Record<string, string>>;

  const first = records[0];
  if (!first) return null;

  const row: Record<string, string> = {};
  for (const [k, v] of Object.entries(first)) {
    row[normalizeHeader(k)] = v;
  }

  return {
    wage_usd: parseAmount(row["工资"]),
    dev_usd: parseAmount(row["开发费用"]),
    pushcar_usd: parseAmount(row["Pushcar"]),
    total_usd: parseAmount(row["总余额"]),
    source: "sheet_import",
  };
}

