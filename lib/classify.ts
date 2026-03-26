import fs from "fs";
import path from "path";
import { getOpenAIClient, OPENAI_MODEL } from "@/lib/openai";
import { normalizeCategory } from "@/lib/financeTaxonomy";

const CLASSIFY_PROMPT_TEMPLATE = fs.readFileSync(
  path.join(process.cwd(), "prompts", "classify.txt"),
  "utf-8"
);

type ClassifiedTransaction = {
  amount: number;
  currency: "USD" | "USDT" | "CNY";
  category: string;
  service_name: string;
  type: "expense" | "income";
  account?: string;
  project?: string | null;
  occurred_at?: string | null;
  description?: string | null;
};

function normalizeCurrency(input: unknown): ClassifiedTransaction["currency"] {
  const s = String(input || "").toUpperCase();
  if (s.includes("USDT")) return "USDT";
  if (s === "USD") return "USD";
  if (s.includes("CNY") || s.includes("人民币") || s.includes("RMB")) return "CNY";
  // fallback
  return "USD";
}

function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  // remove code fences if present
  const noFences = trimmed.replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  const firstBrace = noFences.indexOf("{");
  const lastBrace = noFences.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return noFences.slice(firstBrace, lastBrace + 1);
  }
  return noFences;
}

export async function classifyTransaction(text: string): Promise<ClassifiedTransaction> {
  const openai = getOpenAIClient();
  const prompt = CLASSIFY_PROMPT_TEMPLATE.replace("{text}", text);

  const res = await openai.chat.completions.create({
    model: OPENAI_MODEL,
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
  });

  const content = res.choices[0]?.message?.content || "{}";
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(extractJsonObject(content));
  } catch {
    // last resort
    parsed = JSON.parse(extractJsonObject(content.replace(/'/g, '"')));
  }

  return {
    amount: Number(parsed?.amount ?? 0),
    currency: normalizeCurrency(parsed?.currency),
    category: normalizeCategory(parsed?.category),
    service_name: String(parsed?.service_name ?? "").trim() || "Unknown Service",
    type: (parsed?.type === "income" ? "income" : "expense") as "expense" | "income",
    account: parsed?.account ? String(parsed.account) : "default",
    project: parsed?.project ? String(parsed.project) : null,
    occurred_at: parsed?.occurred_at ? String(parsed.occurred_at) : null,
    description: parsed?.description ? String(parsed.description) : null,
  };
}
