import { NextResponse } from "next/server";
import { getOpenAIClient } from "@/lib/openai";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { isFixedCategory, normalizeCategory } from "@/lib/financeTaxonomy";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  normalizePaymentRail,
  normalizeReceiptImageUrl,
  normalizeReceiptText,
  normalizeTxHash,
  resolvePaymentRail,
  type PaymentRail,
} from "@/lib/paymentRail";

function sanitizeFilenamePart(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, "_");
}

async function persistReceiptFile(file: File): Promise<string> {
  const uploadDir = path.join(process.cwd(), ".uploads", "receipts");
  await mkdir(uploadDir, { recursive: true });

  const originalName = file.name || "receipt";
  const ext = path.extname(originalName) || ".bin";
  const base = path.basename(originalName, ext) || "receipt";
  const storedName = `${Date.now()}__${sanitizeFilenamePart(base)}${sanitizeFilenamePart(ext)}`;
  const targetPath = path.join(uploadDir, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());

  await writeFile(targetPath, buffer);

  return `/api/receipts/${encodeURIComponent(storedName)}?download=${encodeURIComponent(originalName)}`;
}

type ParsedItem = {
  date: string | null;
  amount: number;
  currency: "USD" | "USDT" | "CNY";
  type: "expense" | "income";
  category: string;
  service_name: string;
  account: string | null;
  project: string | null;
  description: string | null;
  payment_rail: PaymentRail;
  tx_hash: string | null;
  receipt_text: string | null;
  receipt_image_url: string | null;
};

type CommitItem = {
  date: string | null;
  amount: number;
  currency: "USD" | "USDT" | "CNY";
  type: "expense" | "income";
  category: string;
  service_name: string;
  account: string | null;
  project: string | null;
  description: string | null;
  payment_rail: PaymentRail;
  tx_hash: string | null;
  receipt_text: string | null;
  receipt_image_url: string | null;
};

function normalizeServiceName(input: string): string {
  const s = String(input || "").trim();
  if (!s) return "";
  const lower = s.toLowerCase();
  if (lower.includes("twitter") || lower.includes("x premium") || /\bx\b/.test(lower)) return "Twitter";
  if (lower.includes("github")) return "GitHub";
  if (lower.includes("openai") || lower.includes("chatgpt")) return "OpenAI";
  if (lower.includes("aws") || lower.includes("amazon web services")) return "AWS";
  if (lower.includes("notion")) return "Notion";
  if (lower.includes("slack")) return "Slack";
  return s;
}

function inferServiceName(item: {
  service_name?: string | null;
  description?: string | null;
  project?: string | null;
}): string {
  const cands = [item.service_name, item.description, item.project]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .filter((x) => {
      const lower = x.toLowerCase();
      return lower !== "unknown service" && lower !== "unknown";
    });
  for (const c of cands) {
    const normalized = normalizeServiceName(c);
    if (normalized) return normalized;
  }
  return "Unknown Service";
}

function extractJsonObject(text: string): string {
  const t = text.trim().replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  const l = t.indexOf("{");
  const r = t.lastIndexOf("}");
  if (l !== -1 && r !== -1 && r > l) return t.slice(l, r + 1);
  return t;
}

function normalizeCurrency(input: unknown): ParsedItem["currency"] {
  const s = String(input || "").toUpperCase();
  if (s.includes("USDT")) return "USDT";
  if (s.includes("CNY") || s.includes("RMB") || s.includes("人民币")) return "CNY";
  return "USD";
}

async function extractPdfText(buf: Buffer): Promise<string> {
  const mod = (await import("pdf-parse")) as unknown as {
    PDFParse?: new (params: { data: Buffer }) => {
      getText: () => Promise<{ text?: string }>;
      destroy?: () => Promise<void> | void;
    };
  };
  const Parser = mod.PDFParse;
  if (typeof Parser !== "function") {
    throw new Error("PDF parser unavailable");
  }

  const parser = new Parser({ data: buf });
  try {
    const result = await parser.getText();
    return String(result?.text || "");
  } finally {
    await parser.destroy?.();
  }
}

function toParsedItems(raw: Record<string, unknown>): ParsedItem[] {
  const list = Array.isArray(raw.items) ? raw.items : [raw];
  return list
    .map((x) => {
      const p = x as Record<string, unknown>;
      return {
        date: p.date ? String(p.date) : null,
        amount: Number(p.amount || 0),
        currency: normalizeCurrency(p.currency),
        type: p.type === "income" ? "income" : "expense",
        category: String(p.category || "Uncategorized"),
        service_name: String(p.service_name || "").trim() || "Unknown Service",
        account: p.account ? String(p.account) : null,
        project: p.project ? String(p.project) : null,
        description: p.description ? String(p.description) : null,
        payment_rail: resolvePaymentRail({
          explicitRail: normalizePaymentRail(p.payment_rail),
          account: p.account ? String(p.account) : null,
        }),
        tx_hash: normalizeTxHash(p.tx_hash),
        receipt_text: normalizeReceiptText(p.receipt_text),
        receipt_image_url: null,
      } as ParsedItem;
    })
    .filter((x) => Number.isFinite(x.amount) && x.amount > 0);
}

async function parseByImage(openai: ReturnType<typeof getOpenAIClient>, dataUrl: string) {
  const prompt = `你是财务OCR助手。识别票据并输出严格 JSON：
{
  "items": [
    {
      "date": "YYYY-MM-DD or null",
      "amount": number,
      "currency": "USD/USDT/CNY",
      "type": "expense/income",
      "category": "Cloud Infra/Web3 Infra/Dev Tools/Product & Growth/Ops & Collaboration/Data & API",
      "service_name": "服务名称（必须是供应商/平台名，如 Twitter/AWS/OpenAI/GitHub/Intercom/Notion，不要填套餐名）",
      "account": "账户或null",
      "project": "项目或null",
      "description": "简短描述或null",
      "payment_rail": "crypto/fiat",
      "tx_hash": "crypto时提取hash，否则null",
      "receipt_text": "票据关键文本，否则null"
    }
  ]
}
规则：
1) 优先从 Company / Bill to / Merchant / Brand 提取 service_name；
2) 若描述是“X Premium Business”这类，service_name 应为 "Twitter"；
3) service_name 必须存在，不能留空；
4) 若识别到链上哈希/TxID，则 payment_rail=crypto 且填写 tx_hash；
5) 普通法币票据优先 payment_rail=fiat，并填写 receipt_text。
仅输出JSON，不要解释。`;

  const res = await openai.chat.completions.create({
    model: process.env.OPENAI_VISION_MODEL || "gpt-4.1",
    temperature: 0,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
  });
  const content = res.choices[0]?.message?.content || "{}";
  return JSON.parse(extractJsonObject(content)) as Record<string, unknown>;
}

async function parseByPdfText(openai: ReturnType<typeof getOpenAIClient>, text: string) {
  const prompt = `你是财务OCR助手。下面是从PDF提取的文本，请解析为JSON：
${text}

输出格式（严格JSON）：
{
  "items": [
    {
      "date": "YYYY-MM-DD or null",
      "amount": number,
      "currency": "USD/USDT/CNY",
      "type": "expense/income",
      "category": "Cloud Infra/Web3 Infra/Dev Tools/Product & Growth/Ops & Collaboration/Data & API",
      "service_name": "服务名称（必须是供应商/平台名，如 Twitter/AWS/OpenAI/GitHub/Intercom/Notion，不要填套餐名）",
      "account": "账户或null",
      "project": "项目或null",
      "description": "简短描述或null",
      "payment_rail": "crypto/fiat",
      "tx_hash": "crypto时提取hash，否则null",
      "receipt_text": "票据关键文本，否则null"
    }
  ]
}
规则：
1) 优先从 Company / Bill to / Merchant / Brand 提取 service_name；
2) 若描述是“X Premium Business”这类，service_name 应为 "Twitter"；
3) service_name 必须存在，不能留空；
4) 若识别到链上哈希/TxID，则 payment_rail=crypto 且填写 tx_hash；
5) 普通法币票据优先 payment_rail=fiat，并填写 receipt_text。`;

  const res = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4.1",
    temperature: 0,
    messages: [{ role: "user", content: prompt }],
  });
  const content = res.choices[0]?.message?.content || "{}";
  return JSON.parse(extractJsonObject(content)) as Record<string, unknown>;
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const action = String(form.get("action") || "commit");
    const file = form.get("file");
    const categoryRaw = String(form.get("category") || "").trim();
    const serviceNameRaw = String(form.get("serviceName") || "").trim();
    const paymentRailRaw = normalizePaymentRail(form.get("paymentRail"));
    const txHashRaw = normalizeTxHash(form.get("txHash"));
    const receiptTextRaw = normalizeReceiptText(form.get("receiptText"));
    const receiptImageUrlRaw = normalizeReceiptImageUrl(form.get("receiptImageUrl"));
    const selectedAccountRaw = String(form.get("account") || "").trim();
    const selectedAccount =
      selectedAccountRaw === "wage" ||
      selectedAccountRaw === "dev" ||
      selectedAccountRaw === "pushcar" ||
      selectedAccountRaw === "fiat"
        ? selectedAccountRaw
        : null;
    const supabase = getSupabaseAdmin();
    let items: CommitItem[] = [];

    if (action === "preview") {
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "file is required" }, { status: 400 });
      }
      const openai = getOpenAIClient();
      const buf = Buffer.from(await file.arrayBuffer());
      const mime = file.type || "application/octet-stream";
      const persistedReceiptUrl = await persistReceiptFile(file);
      let parsedRaw: Record<string, unknown>;

      if (mime.startsWith("image/")) {
        const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
        parsedRaw = await parseByImage(openai, dataUrl);
      } else if (mime === "application/pdf") {
        const text = (await extractPdfText(buf)).slice(0, 20000);
        if (!text.trim()) {
          return NextResponse.json({ error: "PDF text extraction failed" }, { status: 400 });
        }
        parsedRaw = await parseByPdfText(openai, text);
      } else {
        return NextResponse.json({ error: "Only image/pdf supported" }, { status: 400 });
      }

      const previewItems = toParsedItems(parsedRaw).map((item) => ({
        ...item,
        category: normalizeCategory(item.category),
        service_name: inferServiceName(item),
        account: selectedAccount ?? "dev",
        payment_rail: resolvePaymentRail({
          explicitRail: paymentRailRaw || item.payment_rail,
          account: selectedAccount ?? "dev",
        }),
        tx_hash: txHashRaw || item.tx_hash,
        receipt_text: receiptTextRaw || item.receipt_text,
        receipt_image_url: receiptImageUrlRaw || persistedReceiptUrl || item.receipt_image_url,
      }));
      if (!previewItems.length) {
        return NextResponse.json({ error: "No transaction detected from invoice" }, { status: 400 });
      }
      return NextResponse.json({ items: previewItems });
    }

    const itemsRaw = String(form.get("items") || "").trim();
    if (itemsRaw) {
      const parsed = JSON.parse(itemsRaw) as unknown;
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return NextResponse.json({ error: "items is required for commit" }, { status: 400 });
      }
      items = parsed
        .map((x) => x as Record<string, unknown>)
        .map((x) => ({
          date: x.date ? String(x.date) : null,
          amount: Number(x.amount || 0),
          currency: normalizeCurrency(x.currency),
          type: (x.type === "income" ? "income" : "expense") as "income" | "expense",
          category: normalizeCategory(x.category),
          service_name: inferServiceName({
            service_name: x.service_name ? String(x.service_name) : null,
            description: x.description ? String(x.description) : null,
            project: x.project ? String(x.project) : null,
          }),
          account: x.account ? String(x.account) : selectedAccount ?? "dev",
          project: x.project ? String(x.project) : null,
          description: x.description ? String(x.description) : null,
          payment_rail: resolvePaymentRail({
            explicitRail: paymentRailRaw || normalizePaymentRail(x.payment_rail),
            account: x.account ? String(x.account) : selectedAccount ?? "dev",
          }),
          tx_hash: txHashRaw || normalizeTxHash(x.tx_hash),
          receipt_text: receiptTextRaw || normalizeReceiptText(x.receipt_text),
          receipt_image_url: receiptImageUrlRaw || normalizeReceiptImageUrl(x.receipt_image_url),
        }))
        .filter((x) => Number.isFinite(x.amount) && x.amount > 0);
    } else {
      // backward compatible: no action/items => old direct upload + insert
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "file is required" }, { status: 400 });
      }
      const openai = getOpenAIClient();
      const buf = Buffer.from(await file.arrayBuffer());
      const mime = file.type || "application/octet-stream";
      let parsedRaw: Record<string, unknown>;
      if (mime.startsWith("image/")) {
        const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
        parsedRaw = await parseByImage(openai, dataUrl);
      } else if (mime === "application/pdf") {
        const text = (await extractPdfText(buf)).slice(0, 20000);
        if (!text.trim()) {
          return NextResponse.json({ error: "PDF text extraction failed" }, { status: 400 });
        }
        parsedRaw = await parseByPdfText(openai, text);
      } else {
        return NextResponse.json({ error: "Only image/pdf supported" }, { status: 400 });
      }
      items = toParsedItems(parsedRaw).map((item) => ({
        ...item,
        category: normalizeCategory(item.category),
        service_name: inferServiceName(item),
        account: selectedAccount ?? "dev",
        payment_rail: resolvePaymentRail({
          explicitRail: paymentRailRaw || item.payment_rail,
          account: selectedAccount ?? "dev",
        }),
        tx_hash: txHashRaw || item.tx_hash,
        receipt_text: receiptTextRaw || item.receipt_text,
        receipt_image_url: receiptImageUrlRaw || item.receipt_image_url,
      }));
    }

    if (!items.length) {
      return NextResponse.json({ error: "No transaction to commit" }, { status: 400 });
    }

    const rows: Array<Record<string, unknown>> = [];
    for (const item of items) {
      if (item.payment_rail === "crypto" && !normalizeTxHash(item.tx_hash)) {
        return NextResponse.json({ error: "tx_hash is required for crypto payments" }, { status: 400 });
      }
      const occurredAt = item.date ? new Date(item.date) : new Date();
      const occurredDateStr = occurredAt.toISOString().slice(0, 10);

      let fx_rate: number | null = null;
      let amount_usd: number | null = null;
      if (item.currency === "USD" || item.currency === "USDT") {
        fx_rate = 1;
        amount_usd = item.amount;
      } else {
        const { data: rateRow } = await supabase
          .from("exchange_rates")
          .select("rate")
          .eq("date", occurredDateStr)
          .eq("from_currency", "CNY")
          .eq("to_currency", "USD")
          .maybeSingle();
        const rate = (rateRow as { rate?: number | string } | null)?.rate;
        if (rate != null) {
          fx_rate = Number(rate);
          amount_usd = item.amount * fx_rate;
        }
      }

      rows.push({
        date: occurredAt.toISOString(),
        amount: item.amount,
        amount_usd,
        fx_rate,
        currency: item.currency,
        type: item.type,
        category: categoryRaw && isFixedCategory(categoryRaw) ? categoryRaw : normalizeCategory(item.category),
        service_name: normalizeServiceName(serviceNameRaw) || inferServiceName(item),
        // Enforce known ledger accounts from UI selection.
        account: selectedAccount ?? "dev",
        payment_rail: item.payment_rail,
        tx_hash: normalizeTxHash(item.tx_hash),
        receipt_text: normalizeReceiptText(item.receipt_text),
        receipt_image_url: normalizeReceiptImageUrl(item.receipt_image_url),
        project: item.project,
        description: item.description,
        raw_text: "[invoice]",
      });
    }

    const { data, error } = await supabase.from("transactions" as never).insert(rows as never).select("*");
    if (error) throw error;
    return NextResponse.json({ inserted: data?.length || 0, transactions: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

