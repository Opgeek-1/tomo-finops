import OpenAI from "openai";

export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1";

let _client: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!_client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is missing.");
    const baseURL = process.env.OPENAI_BASE_URL?.trim() || undefined;
    _client = new OpenAI({ apiKey, baseURL });
  }
  return _client;
}
