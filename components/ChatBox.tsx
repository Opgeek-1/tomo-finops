"use client";

import { useState } from "react";
import ChatShell, { ChatInput, ChatThread } from "@/components/ui/ChatUI";
import type { Messages } from "@/lib/i18n";

export default function ChatBox({ copy }: { copy: Messages["chatBox"] }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([
    { role: "assistant", content: copy.welcome },
  ]);
  const [loading, setLoading] = useState(false);

  const ask = async () => {
    const q = input.trim();
    if (!q) return;
    setLoading(true);
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setInput("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: "assistant", content: data.answer || data.error || copy.noResult }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ChatShell>
      <ChatThread messages={messages} />
      <ChatInput
        value={input}
        placeholder={copy.placeholder}
        loading={loading}
        loadingText={copy.sending}
        submitLabel={copy.send}
        onChange={setInput}
        onSubmit={ask}
      />
    </ChatShell>
  );
}
