import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { isFixedCategory } from "@/lib/financeTaxonomy";
import {
  normalizePaymentRail,
  normalizeReceiptImageUrl,
  normalizeReceiptText,
  normalizeTxHash,
} from "@/lib/paymentRail";

type UpdateBody = {
  date?: string;
  amount?: number;
  currency?: "USD" | "USDT" | "CNY";
  type?: "income" | "expense";
  category?: string;
  service_name?: string;
  account?: string;
  project?: string | null;
  description?: string | null;
  payment_rail?: "crypto" | "fiat";
  tx_hash?: string | null;
  receipt_text?: string | null;
  receipt_image_url?: string | null;
};

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    const body = (await req.json()) as UpdateBody;
    const supabase = getSupabaseAdmin();

    const payload: Record<string, unknown> = {};
    if (body.date) payload.date = new Date(body.date).toISOString();
    if (typeof body.amount === "number") payload.amount = body.amount;
    if (body.currency) payload.currency = body.currency;
    if (body.type) payload.type = body.type;
    if (body.category) {
      if (!isFixedCategory(body.category)) {
        return NextResponse.json({ error: "category must be one of fixed categories" }, { status: 400 });
      }
      payload.category = body.category;
    }
    if ("service_name" in body) {
      const s = String(body.service_name || "").trim();
      if (!s) return NextResponse.json({ error: "service_name is required" }, { status: 400 });
      payload.service_name = s;
    }
    if (body.account) payload.account = body.account;
    if ("project" in body) payload.project = body.project ?? null;
    if ("description" in body) payload.description = body.description ?? null;
    if ("payment_rail" in body) {
      const rail = normalizePaymentRail(body.payment_rail);
      if (!rail) return NextResponse.json({ error: "payment_rail must be crypto or fiat" }, { status: 400 });
      payload.payment_rail = rail;
    }
    if ("tx_hash" in body) payload.tx_hash = normalizeTxHash(body.tx_hash);
    if ("receipt_text" in body) payload.receipt_text = normalizeReceiptText(body.receipt_text);
    if ("receipt_image_url" in body) payload.receipt_image_url = normalizeReceiptImageUrl(body.receipt_image_url);

    const effectiveRail = String(payload.payment_rail || body.payment_rail || "").trim().toLowerCase();
    const effectiveHash = normalizeTxHash(payload.tx_hash);
    if (effectiveRail === "crypto" && !effectiveHash) {
      return NextResponse.json({ error: "tx_hash is required for crypto payments" }, { status: 400 });
    }

    // Recompute USD fields for edited amount/currency/date.
    const newCurrency = (body.currency || "USD").toUpperCase();
    const newAmount = typeof body.amount === "number" ? body.amount : null;
    const newDate = body.date ? new Date(body.date) : null;

    if (newAmount != null && (newCurrency === "USD" || newCurrency === "USDT")) {
      payload.amount_usd = newAmount;
      payload.fx_rate = 1;
    } else if (newAmount != null && newCurrency === "CNY") {
      const d = (newDate || new Date()).toISOString().slice(0, 10);
      const { data: rateRow } = await supabase
        .from("exchange_rates")
        .select("rate")
        .eq("date", d)
        .eq("from_currency", "CNY")
        .eq("to_currency", "USD")
        .maybeSingle();

      const rate = (rateRow as { rate?: number | string } | null)?.rate;
      if (rate != null) {
        const fx = Number(rate);
        payload.fx_rate = fx;
        payload.amount_usd = newAmount * fx;
      } else {
        payload.fx_rate = null;
        payload.amount_usd = null;
      }
    }

    const { data, error } = await supabase
      .from("transactions" as never)
      .update(payload as never)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

