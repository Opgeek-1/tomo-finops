import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { parseDevCostMatrixCsv } from "@/lib/importers";

export async function POST(req: Request) {
  try {
    const { csv, year } = (await req.json()) as { csv?: string; year?: number };
    if (!csv || !year) {
      return NextResponse.json({ error: "csv and year are required" }, { status: 400 });
    }

    const rows = parseDevCostMatrixCsv(csv, year);
    if (!rows.length) {
      return NextResponse.json({ inserted: 0, message: "no rows parsed" });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("dev_monthly_costs" as never)
      .upsert(rows as never, { onConflict: "year,month,vendor,source" });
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

