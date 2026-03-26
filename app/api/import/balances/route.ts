import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { parseBalanceCsv } from "@/lib/importers";

export async function POST(req: Request) {
  try {
    const { csv } = (await req.json()) as { csv?: string };
    if (!csv) {
      return NextResponse.json({ error: "csv is required" }, { status: 400 });
    }

    const snapshot = parseBalanceCsv(csv);
    if (!snapshot) {
      return NextResponse.json({ error: "no rows parsed" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("balance_snapshots" as never).insert(snapshot as never);
    if (error) throw error;

    return NextResponse.json({ inserted: 1 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message || "unknown error")
        : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

