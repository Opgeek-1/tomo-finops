import { ACCOUNT_DEFAULT_RAIL } from "@/lib/accounts";

export type PaymentRail = "crypto" | "fiat";

export function isPaymentRail(value: unknown): value is PaymentRail {
  return value === "crypto" || value === "fiat";
}

export function normalizePaymentRail(value: unknown): PaymentRail | null {
  if (isPaymentRail(value)) return value;
  const s = String(value || "").trim().toLowerCase();
  if (s === "crypto" || s === "fiat") return s;
  return null;
}

export function defaultRailForAccount(account: string | null | undefined): PaymentRail {
  const key = String(account || "default").trim().toLowerCase();
  return ACCOUNT_DEFAULT_RAIL[key as keyof typeof ACCOUNT_DEFAULT_RAIL] ?? "fiat";
}

export function resolvePaymentRail(input: {
  explicitRail?: unknown;
  account?: string | null;
}): PaymentRail {
  return normalizePaymentRail(input.explicitRail) || defaultRailForAccount(input.account);
}

export function normalizeTxHash(input: unknown): string | null {
  const s = String(input || "").trim();
  return s ? s : null;
}

export function normalizeReceiptText(input: unknown): string | null {
  const s = String(input || "").trim();
  return s ? s : null;
}

export function normalizeReceiptImageUrl(input: unknown): string | null {
  const s = String(input || "").trim();
  return s ? s : null;
}

