"use client";

import { useMemo, useState } from "react";
import styles from "./global-copilot.module.css";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n/constants";
import { getMessages } from "@/lib/i18n";

type Msg = { role: "user" | "assistant"; content: string };

export default function GlobalCopilot() {
  const locale: Locale =
    typeof document !== "undefined" &&
    document.cookie.split("; ").find((x) => x.startsWith(`${LOCALE_COOKIE}=`))?.split("=")[1] === "zh"
      ? "zh"
      : "en";
  const t = getMessages(locale).globalCopilot;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content: t.welcome,
    },
  ]);
  const [hasUnread, setHasUnread] = useState(false);

  const canSend = useMemo(() => input.trim().length > 0 && !loading, [input, loading]);

  async function submit() {
    const content = input.trim();
    if (!content) return;
    setInput("");
    setLoading(true);
    setMessages((prev) => [...prev, { role: "user", content }]);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content }),
      });
      const data = await res.json();
      const reply = String(data?.answer || data?.error || t.noResponse);
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      if (!open) setHasUnread(true);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: t.requestFailed }]);
      if (!open) setHasUnread(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        className={styles.fab}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) setHasUnread(false);
        }}
        aria-label={t.openAria}
      >
        ✨
        {hasUnread ? <span className={styles.dot} /> : null}
      </button>

      {open ? (
        <aside className={styles.panel}>
          <header className={styles.header}>
            <div className={styles.title}>BlockLedger Copilot</div>
            <button className={styles.close} onClick={() => setOpen(false)}>
              ×
            </button>
          </header>

          <div className={styles.messages}>
            {messages.map((m, i) => (
              <div key={i} className={`${styles.bubble} ${m.role === "user" ? styles.user : styles.assistant}`}>
                {m.content}
              </div>
            ))}
          </div>

          <div className={styles.inputRow}>
            <input
              className={styles.input}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.inputPlaceholder}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
            <button className={styles.send} onClick={submit} disabled={!canSend}>
              {loading ? t.sending : t.send}
            </button>
          </div>
        </aside>
      ) : null}
    </>
  );
}

