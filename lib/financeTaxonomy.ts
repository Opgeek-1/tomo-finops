export const FIXED_CATEGORIES = [
  "Cloud Infra",
  "Web3 Infra",
  "Dev Tools",
  "Product & Growth",
  "Ops & Collaboration",
  "Data & API",
] as const;

export type FixedCategory = (typeof FIXED_CATEGORIES)[number];

const ALIASES: Array<{ pattern: RegExp; value: FixedCategory }> = [
  { pattern: /(aws|gcp|azure|云|infra)/i, value: "Cloud Infra" },
  { pattern: /(alchemy|infura|rpc|web3|链)/i, value: "Web3 Infra" },
  { pattern: /(github|cursor|vscode|dev|开发工具)/i, value: "Dev Tools" },
  { pattern: /(intercom|marketing|ads|增长|product)/i, value: "Product & Growth" },
  { pattern: /(notion|slack|zoom|office|协作|办公)/i, value: "Ops & Collaboration" },
  { pattern: /(openai|api|data|数据库|服务)/i, value: "Data & API" },
];

export function isFixedCategory(input: string): input is FixedCategory {
  return FIXED_CATEGORIES.includes(input as FixedCategory);
}

export function normalizeCategory(input: unknown): FixedCategory {
  const raw = String(input || "").trim();
  if (isFixedCategory(raw)) return raw;
  for (const a of ALIASES) {
    if (a.pattern.test(raw)) return a.value;
  }
  return "Data & API";
}

