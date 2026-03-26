"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n/constants";
import type { Messages } from "@/lib/i18n";
import Button from "@/components/ui/Button";

type Labels = Pick<
  Messages["settings"],
  "languageTitle" | "languageDesc" | "languageEn" | "languageZh"
>;

export default function LanguageSwitcher({
  locale,
  labels,
}: {
  locale: Locale;
  labels: Labels;
}) {
  const router = useRouter();

  async function setLocale(next: Locale) {
    if (next === locale) return;
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    });
    router.refresh();
  }

  return (
    <div
      className="cardContainer"
      style={{ marginBottom: 24 }}
    >
      <div className="innerContainer" style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>{labels.languageTitle}</h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>
          {labels.languageDesc}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Button
            type="button"
            variant={locale === "en" ? "primary" : "secondary"}
            onClick={() => void setLocale("en")}
          >
            {labels.languageEn}
          </Button>
          <Button
            type="button"
            variant={locale === "zh" ? "primary" : "secondary"}
            onClick={() => void setLocale("zh")}
          >
            {labels.languageZh}
          </Button>
        </div>
      </div>
    </div>
  );
}
