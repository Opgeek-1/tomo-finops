import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { isFixedCategory } from "@/lib/financeTaxonomy";
import {
  normalizePaymentRail,
  normalizeReceiptImageUrl,
  normalizeReceiptText,
  normalizeTxHash,
  resolvePaymentRail,
} from "@/lib/paymentRail";

type Body = {
  yearMonth?: string; // YYYY-MM
  amount?: number;
  tag?: string; // fixed category
  serviceName?: string;
  account?: string;
  paymentRail?: "crypto" | "fiat";
  txHash?: string;
  receiptText?: string;
  receiptImageUrl?: string;
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Body;
    const yearMonth = String(body.yearMonth || "");
    const amount = Number(body.amount || 0);
    const tag = String(body.tag || "").trim();
    const serviceName = String(body.serviceName || "").trim();
    const account = String(body.account || "").trim();
    const paymentRail = resolvePaymentRail({
      explicitRail: normalizePaymentRail(body.paymentRail),
      account,
    });
    const txHash = normalizeTxHash(body.txHash);
    const receiptText = normalizeReceiptText(body.receiptText);
    const receiptImageUrl = normalizeReceiptImageUrl(body.receiptImageUrl);

    if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
      return NextResponse.json({ error: "yearMonth is required, format YYYY-MM" }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "amount must be > 0" }, { status: 400 });
    }
    if (!tag) {
      return NextResponse.json({ error: "tag is required" }, { status: 400 });
    }
    if (!isFixedCategory(tag)) {
      return NextResponse.json({ error: "tag(category) must be fixed enum" }, { status: 400 });
    }
    if (!serviceName) {
      return NextResponse.json({ error: "serviceName is required" }, { status: 400 });
    }
    if (!account) {
      return NextResponse.json({ error: "account is required" }, { status: 400 });
    }
    if (paymentRail === "crypto" && !txHash) {
      return NextResponse.json({ error: "tx_hash is required for crypto payments" }, { status: 400 });
    }

    const occurredAt = new Date(`${yearMonth}-01T00:00:00.000Z`);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("transactions" as never)
      .insert({
        date: occurredAt.toISOString(),
        amount,
        amount_usd: amount,
        fx_rate: 1,
        currency: "USD",
        type: "expense",
        category: tag,
        service_name: serviceName,
        account,
        payment_rail: paymentRail,
        tx_hash: txHash,
        receipt_text: receiptText,
        receipt_image_url: receiptImageUrl,
        project: serviceName || null,
        description: serviceName || `Manual cost entry: ${tag}`,
        raw_text: "[manual-cost]",
      } as never)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ transaction: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

