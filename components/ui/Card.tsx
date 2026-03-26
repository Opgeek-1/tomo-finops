import ui from "@/components/ui/ui.module.css";
import type { ReactNode } from "react";

type Variant = "default" | "subtle" | "danger" | "metric";

export default function Card({
  children,
  className = "",
  padding = true,
  variant = "default",
}: {
  children: ReactNode;
  className?: string;
  padding?: boolean;
  variant?: Variant;
}) {
  const key = `card_${variant}` as keyof typeof ui;
  const v = ui[key] || ui.card_default;
  return (
    <div className={`${ui.card} ${v} ${className}`.trim()} style={padding ? { padding: "16px" } : undefined}>
      {children}
    </div>
  );
}
