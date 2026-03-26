import { NextResponse } from "next/server";
import { getCategoryAnomalies } from "@/lib/anomaly";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month");
    if (!month) {
      return NextResponse.json({ error: "month is required, e.g. 2026-03" }, { status: 400 });
    }

    const data = await getCategoryAnomalies(month);
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

