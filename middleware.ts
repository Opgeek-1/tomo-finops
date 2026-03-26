import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isAuthBypassEnabled } from "@/lib/auth/bypass";

function safeInternalPath(p: string | null): string {
  if (!p || !p.startsWith("/") || p.startsWith("//")) return "/app";
  return p;
}

export async function middleware(req: NextRequest) {
  const res = NextResponse.next({ request: { headers: req.headers } });

  if (isAuthBypassEnabled()) {
    // 否则会一直停在 /auth：绕过登录时自动进应用
    if (req.nextUrl.pathname === "/auth") {
      const target = safeInternalPath(
        req.nextUrl.searchParams.get("redirectTo")
      );
      const url = req.nextUrl.clone();
      url.pathname = target;
      url.searchParams.delete("redirectTo");
      return NextResponse.redirect(url);
    }
    return res;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) return res;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          res.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && req.nextUrl.pathname.startsWith("/app")) {
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = "/auth";
    redirectUrl.searchParams.set("redirectTo", req.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && req.nextUrl.pathname === "/auth") {
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = "/app";
    return NextResponse.redirect(redirectUrl);
  }

  return res;
}

export const config = {
  matcher: [
    "/app/:path*",
    "/transactions/:path*",
    "/accounts/:path*",
    "/categories/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/chat/:path*",
    "/import/:path*",
    "/add-cost/:path*",
    "/auth",
  ],
};

