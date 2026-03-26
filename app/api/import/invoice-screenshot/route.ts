import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getOpenAIClient } from "@/lib/openai";
import {
  normalizePaymentRail,
  normalizeReceiptText,
  normalizeTxHash,
  resolvePaymentRail,
} from "@/lib/paymentRail";

type ParsedInvoice = {
  date: string | null;
  amount: number;
  currency: "USD" | "USDT" | "CNY";
  type: "expense" | "income";
  category: string;
  account: string | null;
  project: string | null;
  description: string | null;
  payment_rail: "crypto" | "fiat";
  tx_hash: string | null;
  receipt_text: string | null;
};

function extractJsonObject(text: string): string {
  const t = text.trim().replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  const l = t.indexOf("{");
  const r = t.lastIndexOf("}");
  if (l !== -1 && r !== -1 && r > l) return t.slice(l, r + 1);
  return t;
}

function normalizeCurrency(input: unknown): ParsedInvoice["currency"] {
  const s = String(input || "").toUpperCase();
  if (s.includes("USDT")) return "USDT";
  if (s.includes("CNY") || s.includes("RMB") || s.includes("人民币")) return "CNY";
  return "USD";
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const openai = getOpenAIClient();
    const supabase = getSupabaseAdmin();

    const buf = Buffer.from(await file.arrayBuffer());
    const mime = file.type || "image/png";
    const base64 = buf.toString("base64");
    const dataUrl = `data:${mime};base64,${base64}`;

    const model = process.env.OPENAI_VISION_MODEL || "gpt-4.1";
    const prompt = `你是财务识别助手。请从发票/支付截图中提取信息，并输出严格 JSON（不要多余文字）：
{
  "date":"YYYY-MM-DD 或 null",
  "amount": number,
  "currency":"USD/USDT/CNY",
  "type":"expense/income",
  "category":"AWS/OpenAI/工资/房租/运营/其他",
  "account":"账户名或null",
  "project":"项目名或null",
  "description":"一句描述或null",
  "payment_rail":"crypto/fiat",
  "tx_hash":"crypto时提取hash，否则null",
  "receipt_text":"票据关键文本，否则null"
}`;

    const res = await openai.chat.completions.create({
      model,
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
    const parsedRaw = JSON.parse(extractJsonObject(content)) as Record<string, unknown>;
    const parsed: ParsedInvoice = {
      date: parsedRaw.date ? String(parsedRaw.date) : null,
      amount: Number(parsedRaw.amount || 0),
      currency: normalizeCurrency(parsedRaw.currency),
      type: parsedRaw.type === "income" ? "income" : "expense",
      category: String(parsedRaw.category || "Uncategorized"),
      account: parsedRaw.account ? String(parsedRaw.account) : null,
      project: parsedRaw.project ? String(parsedRaw.project) : null,
      description: parsedRaw.description ? String(parsedRaw.description) : null,
      payment_rail: resolvePaymentRail({
        explicitRail: normalizePaymentRail(parsedRaw.payment_rail),
        account: parsedRaw.account ? String(parsedRaw.account) : null,
      }),
      tx_hash: normalizeTxHash(parsedRaw.tx_hash),
      receipt_text: normalizeReceiptText(parsedRaw.receipt_text),
    };
    if (parsed.payment_rail === "crypto" && !parsed.tx_hash) {
      return NextResponse.json({ error: "tx_hash is required for crypto payments" }, { status: 400 });
    }

    const occurredAt = parsed.date ? new Date(parsed.date) : new Date();
    const occurredDateStr = occurredAt.toISOString().slice(0, 10);

    let fx_rate: number | null = null;
    let amount_usd: number | null = null;
    if (parsed.currency === "USD" || parsed.currency === "USDT") {
      fx_rate = 1;
      amount_usd = parsed.amount;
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
        amount_usd = parsed.amount * fx_rate;
      }
    }

    const { data: tx, error } = await supabase
      .from("transactions" as never)
      .insert({
        date: occurredAt.toISOString(),
        amount: parsed.amount,
        amount_usd,
        fx_rate,
        currency: parsed.currency,
        type: parsed.type,
        category: parsed.category,
        account: parsed.account ?? "default",
        payment_rail: parsed.payment_rail,
        tx_hash: parsed.tx_hash,
        receipt_text: parsed.receipt_text,
        project: parsed.project,
        description: parsed.description,
        raw_text: `[invoice:${file.name}]`,
      } as never)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ parsed, transaction: tx });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

