import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const date = url.searchParams.get("date");

    const supabase = getSupabaseAdmin();

    const query = supabase
      .from("exchange_rates")
      .select("date,from_currency,to_currency,rate")
      .eq("from_currency", "CNY")
      .eq("to_currency", "USD")
      .order("date", { ascending: false })
      .limit(20);

    const { data, error } = date
      ? await query.eq("date", date)
      : await query;

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = getSupabaseAdmin();
    const body = (await req.json()) as { date?: string; rate?: number };

    const date = body.date;
    const rate = body.rate;

    if (!date || !rate || !Number.isFinite(rate)) {
      return NextResponse.json({ error: "date and rate are required" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("exchange_rates" as never)
      .upsert(
        {
          date,
          from_currency: "CNY",
          to_currency: "USD",
          rate,
        } as never,
        { onConflict: "date,from_currency,to_currency" }
      )
      .select("date,from_currency,to_currency,rate")
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

