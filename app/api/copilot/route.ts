import { getOpenAIClient, OPENAI_MODEL } from "@/lib/openai";
import { classifyTransaction } from "@/lib/classify";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getMonthlySummary } from "@/lib/analytics";
import { normalizeCategory } from "@/lib/financeTaxonomy";
import { isAccount } from "@/lib/accounts";

function mapAccount(input: string | undefined): string {
  const s = String(input || "").toLowerCase();
  if (isAccount(s)) return s;
  if (s.includes("工资") || s.includes("wage")) return "wage";
  if (s.includes("pushcar")) return "pushcar";
  if (s.includes("开发") || s.includes("aws") || s.includes("dev")) return "dev";
  return "dev";
}

function isCreateIntent(message: string): boolean {
  const m = message.toLowerCase();
  const hasAmount = /\d+(\.\d+)?/.test(m);
  const actionWords = /(花了|收入|支出|记账|记一笔|入账|报销|转账|支付)/.test(m);
  return hasAmount && actionWords;
}

async function createTransactionFromMessage(message: string) {
  const supabase = getSupabaseAdmin();
  const parsed = await classifyTransaction(message);
  const occurredAt = parsed.occurred_at ? new Date(parsed.occurred_at) : new Date();
  const occurredDateStr = occurredAt.toISOString().slice(0, 10);
  let fx_rate: number | null = null;
  let amount_usd: number | null = null;

  if (parsed.currency === "USD" || parsed.currency === "USDT") {
    fx_rate = 1;
    amount_usd = parsed.amount;
  } else if (parsed.currency === "CNY") {
    const { data: rateRow } = await supabase
      .from("exchange_rates")
      .select("rate")
      .eq("date", occurredDateStr)
      .eq("from_currency", "CNY")
      .eq("to_currency", "USD")
      .maybeSingle();
    const rate = (rateRow as { rate?: number | string } | null)?.rate;
    if (rate != null) {
      fx_rate = Number(rate);
      amount_usd = parsed.amount * fx_rate;
    }
  }

  const payload = {
    date: occurredAt.toISOString(),
    amount: parsed.amount,
    amount_usd,
    fx_rate,
    currency: parsed.currency,
    type: parsed.type,
    category: normalizeCategory(parsed.category),
    service_name: parsed.service_name || "Unknown Service",
    account: mapAccount(parsed.account),
    project: parsed.project ?? null,
    description: parsed.description ?? message,
    raw_text: message,
  };

  const { data, error } = await supabase
    .from("transactions" as never)
    .insert(payload as never)
    .select("*")
    .single();
  if (error) throw error;
  return data as Record<string, unknown>;
}

async function answerQuery(message: string) {
  const openai = getOpenAIClient();
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const summary = await getMonthlySummary(thisMonth);
  const { data: txs } = await supabase
    .from("transactions")
    .select(
      "id,date,amount,amount_usd,currency,type,category,service_name,account,project,description,payment_rail,tx_hash"
    )
    .order("date", { ascending: false })
    .limit(150);
  const prompt = `你是 BlockLedger Copilot。用中文回答；最多 3 句话，写成连贯段落；不要使用列表、项目符号、编号或分点换行。summary.byService_usd 按服务名称（商户）汇总当月支出；recent 每条记录含 service_name。\n用户问题：${message}\n数据：${JSON.stringify({
    summary,
    recent: txs || [],
  })}`;
  const res = await openai.chat.completions.create({
    model: OPENAI_MODEL,
    messages: [{ role: "user", content: prompt }],
    max_tokens: 400,
  });
  return res.choices[0]?.message?.content || "暂无结果";
}

export async function POST(req: Request) {
  try {
    const { message } = (await req.json()) as { message?: string };
    if (!message?.trim()) {
      return Response.json({ error: "message is required" }, { status: 400 });
    }

    if (isCreateIntent(message)) {
      const tx = await createTransactionFromMessage(message);
      return Response.json({
        answer: `已记账：${String(tx.type || "expense")} ${Number(tx.amount || 0).toFixed(2)} ${String(
          tx.currency || "USD"
        )}，分类 ${String(tx.category || "Uncategorized")}，账户 ${String(tx.account || "dev")}。`,
      });
    }

    const answer = await answerQuery(message);
    return Response.json({ answer });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}

