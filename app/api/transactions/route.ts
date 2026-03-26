import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { classifyTransaction } from "@/lib/classify";
import { isFixedCategory, normalizeCategory } from "@/lib/financeTaxonomy";
import {
  normalizePaymentRail,
  normalizeReceiptImageUrl,
  normalizeReceiptText,
  normalizeTxHash,
  resolvePaymentRail,
} from "@/lib/paymentRail";

function fallbackAmount(text: string): number | null {
  const m = text.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? Math.abs(n) : null;
}

function fallbackCurrency(text: string): "USD" | "USDT" | "CNY" {
  const t = text.toUpperCase();
  if (t.includes("USDT")) return "USDT";
  if (t.includes("CNY") || t.includes("RMB") || text.includes("人民币")) return "CNY";
  return "USD";
}

export async function POST(req: Request) {
  try {
    const supabase = getSupabaseAdmin();
    const body = (await req.json()) as {
      text?: string;
      account?: string;
      category?: string;
      serviceName?: string;
      paymentRail?: "crypto" | "fiat";
      txHash?: string;
      receiptText?: string;
      receiptImageUrl?: string;
    };
    const { text, account, category, serviceName } = body;

    if (!text) {
      return NextResponse.json({ error: "text is required" }, { status: 400 });
    }
    const targetAccount = String(account || "").trim();
    const paymentRail = resolvePaymentRail({
      explicitRail: normalizePaymentRail(body.paymentRail),
      account: targetAccount,
    });
    const txHash = normalizeTxHash(body.txHash);
    const receiptText = normalizeReceiptText(body.receiptText);
    const receiptImageUrl = normalizeReceiptImageUrl(body.receiptImageUrl);
    if (paymentRail === "crypto" && !txHash) {
      return NextResponse.json({ error: "tx_hash is required for crypto payments" }, { status: 400 });
    }

    if (!targetAccount) {
      return NextResponse.json({ error: "account is required" }, { status: 400 });
    }

    const service = String(serviceName || "").trim();
    if (!service) {
      return NextResponse.json({ error: "serviceName is required" }, { status: 400 });
    }

    let parsed: Awaited<ReturnType<typeof classifyTransaction>>;
    try {
      parsed = await classifyTransaction(text);
    } catch {
      // AI 服务暂时不可用时，使用文本兜底解析，保证可入账。
      const amount = fallbackAmount(text);
      if (amount == null || amount <= 0) {
        return NextResponse.json(
          { error: "AI unavailable and amount not detected. Please include amount in text." },
          { status: 400 }
        );
      }
      parsed = {
        amount,
        currency: fallbackCurrency(text),
        category: category && isFixedCategory(category) ? category : "Data & API",
        service_name: service,
        type: "expense",
        account: targetAccount,
        project: null,
        occurred_at: null,
        description: text,
      };
    }
    if (category && !isFixedCategory(category)) {
      return NextResponse.json({ error: "category must be one of fixed categories" }, { status: 400 });
    }
    const finalCategory = category && isFixedCategory(category) ? category : normalizeCategory(parsed.category);
    const occurredAt = parsed.occurred_at ? new Date(parsed.occurred_at) : new Date();
    const occurredDateStr = occurredAt.toISOString().slice(0, 10); // YYYY-MM-DD

    let fx_rate: number | null = null;
    let amount_usd: number | null = null;

    if (parsed.currency === "USD" || parsed.currency === "USDT") {
      fx_rate = 1;
      amount_usd = parsed.amount;
    } else if (parsed.currency === "CNY") {
      const { data: rateRow, error: rateError } = await supabase
        .from("exchange_rates")
        .select("rate")
        .eq("date", occurredDateStr)
        .eq("from_currency", "CNY")
        .eq("to_currency", "USD")
        .maybeSingle();

      // 若尚未创建 exchange_rates 表，允许交易先写入（amount_usd 先为 null）
      const rate = (rateRow as { rate?: number | string } | null)?.rate;
      if (!rateError && rate != null) {
        fx_rate = Number(rate);
        amount_usd = parsed.amount * fx_rate;
      }
    }

    const { data, error } = await supabase
      .from("transactions" as never)
      .insert({
        date: occurredAt.toISOString(),
        amount: parsed.amount,
        amount_usd,
        fx_rate,
        currency: parsed.currency,
        type: parsed.type,
        category: finalCategory,
        service_name: service,
        account: targetAccount || parsed.account || "default",
        payment_rail: paymentRail,
        tx_hash: txHash,
        receipt_text: receiptText,
        receipt_image_url: receiptImageUrl,
        project: parsed.project ?? null,
        description: parsed.description ?? null,
        raw_text: text,
      } as never)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message || "unknown error")
        : "unknown error";
    const causeText =
      error && typeof error === "object" && "cause" in error
        ? String((error as { cause?: unknown }).cause || "")
        : "";
    const normalized =
      message.includes("fetch failed") || message.includes("Connection error")
        ? `网络连接失败：请检查 OPENAI_BASE_URL / SUPABASE_URL 是否可访问。${causeText ? ` cause=${causeText}` : ""}`
        : message;
    return NextResponse.json({ error: normalized }, { status: 500 });
  }
}

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("date", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
