import { NextResponse } from "next/server";
import { getMonthlySummary } from "@/lib/analytics";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month");

  if (!month) {
    return NextResponse.json({ error: "month is required, e.g. 2026-03" }, { status: 400 });
  }

  const data = await getMonthlySummary(month);
  return NextResponse.json(data);
}
