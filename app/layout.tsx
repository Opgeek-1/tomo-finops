import type { Metadata } from "next";
import "./globals.css";
import { getLocale } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "BlockLedger",
  description: "BlockLedger — AI-powered cost clarity and savings.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const htmlLang = locale === "zh" ? "zh-CN" : "en";

  return (
    <html lang={htmlLang}>
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
