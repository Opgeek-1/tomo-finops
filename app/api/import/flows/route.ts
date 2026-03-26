import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { parseFlowCsvToTransactions } from "@/lib/importers";

export async function POST(req: Request) {
  try {
    const { csv } = (await req.json()) as { csv?: string };
    if (!csv) {
      return NextResponse.json({ error: "csv is required" }, { status: 400 });
    }

    const rows = parseFlowCsvToTransactions(csv);
    if (!rows.length) {
      return NextResponse.json({ inserted: 0, message: "no rows parsed" });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("transactions" as never).insert(rows as never);
    if (error) throw error;

    return NextResponse.json({ inserted: rows.length });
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

