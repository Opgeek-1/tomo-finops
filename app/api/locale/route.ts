import { NextResponse } from "next/server";
import { LOCALE_COOKIE, isLocale, type Locale } from "@/lib/i18n/constants";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { locale?: string };
    const next = String(body?.locale || "");
    if (!isLocale(next)) {
      return NextResponse.json({ error: "invalid locale" }, { status: 400 });
    }
    const res = NextResponse.json({ ok: true, locale: next as Locale });
    res.cookies.set(LOCALE_COOKIE, next, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return res;
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
}
