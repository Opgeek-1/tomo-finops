import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./app-shell.module.css";
import GlobalCopilot from "@/components/GlobalCopilot";
import { isAuthBypassEnabled } from "@/lib/auth/bypass";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

const NAV_KEYS = [
  { href: "/app", key: "dashboard" as const },
  { href: "/transactions", key: "transactions" as const },
  { href: "/accounts", key: "accounts" as const },
  { href: "/categories", key: "categories" as const },
  { href: "/chat", key: "chat" as const },
  { href: "/settings", key: "settings" as const },
];

export default async function AppShell({
  children,
  current,
}: {
  children: ReactNode;
  current?: string;
}) {
  const bypass = isAuthBypassEnabled();
  const locale = await getLocale();
  const t = getMessages(locale);

  return (
    <div className={styles.wrap}>
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.logoArea} aria-label={t.shell.logoAria}>
          <span className={styles.title}>BlockLedger</span>
        </Link>
        <nav className={styles.nav}>
          {NAV_KEYS.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className={`${styles.link} ${current === m.href ? styles.linkActive : ""}`}
            >
              {t.nav[m.key]}
            </Link>
          ))}
        </nav>
        <div className={styles.bottomArea}>
          <Link
            href="/profile"
            className={`${styles.profileLink} ${current === "/profile" ? styles.profileLinkActive : ""}`}
          >
            <span className={styles.profileIcon} aria-hidden>
              👤
            </span>
            <span>{t.shell.profile}</span>
          </Link>
          <div className={styles.workspaceText}>{t.shell.workspace}</div>
        </div>
      </aside>
      <section className={styles.content}>
        {bypass ? (
          <div className={styles.bypassBanner} role="status">
            {t.shell.bypassBanner}
          </div>
        ) : null}
        {children}
      </section>
      <GlobalCopilot />
    </div>
  );
}
