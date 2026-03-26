import ui from "@/components/ui/ui.module.css";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import type { ReactNode } from "react";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export function ChatThread({ messages }: { messages: ChatMessage[] }) {
  return (
    <div className={ui.chatList}>
      {messages.map((m, idx) => (
        <div
          key={idx}
          className={`${ui.chatBubble} ${m.role === "user" ? ui.chatUser : ui.chatAssistant}`.trim()}
        >
          {m.content}
        </div>
      ))}
    </div>
  );
}

export function ChatInput({
  value,
  placeholder,
  loading,
  onChange,
  onSubmit,
  submitLabel,
  loadingText,
}: {
  value: string;
  placeholder?: string;
  loading?: boolean;
  onChange: (next: string) => void;
  onSubmit: () => void;
  submitLabel: string;
  loadingText: string;
}) {
  return (
    <div className={ui.chatInputRow}>
      <input
        className={ui.chatInput}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <Button onClick={onSubmit} loading={loading} loadingText={loadingText}>
        {submitLabel}
      </Button>
    </div>
  );
}

export default function ChatShell({ children }: { children: ReactNode }) {
  return (
    <Card padding={false}>
      <div className={ui.chatShell}>{children}</div>
    </Card>
  );
}
