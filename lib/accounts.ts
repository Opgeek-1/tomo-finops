export const ACCOUNTS = ["wage", "dev", "pushcar", "fiat"] as const;
export type Account = (typeof ACCOUNTS)[number];

export function isAccount(value: unknown): value is Account {
  return ACCOUNTS.includes(value as Account);
}

export const ACCOUNT_DEFAULT_RAIL: Record<Account | "default", "crypto" | "fiat"> = {
  wage: "fiat",
  dev: "crypto",
  pushcar: "crypto",
  fiat: "fiat",
  default: "fiat",
};
