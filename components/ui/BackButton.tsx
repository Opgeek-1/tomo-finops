import Link from "next/link";

export default function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 12px",
        borderRadius: 10,
        border: "1px solid var(--border)",
        background: "var(--surface)",
        fontWeight: 600,
        textDecoration: "none",
      }}
    >
      <span aria-hidden>←</span>
      <span>{label}</span>
    </Link>
  );
}

