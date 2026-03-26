import ui from "@/components/ui/ui.module.css";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export default function Button({
  children,
  variant = "primary",
  loading = false,
  loadingText = "加载中...",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  loadingText?: string;
}) {
  const key = `button_${variant}` as keyof typeof ui;
  const v = ui[key] || ui.button_primary;
  return (
    <button className={`${ui.button} ${v}`.trim()} disabled={props.disabled || loading} {...props}>
      {loading ? loadingText : children}
    </button>
  );
}
