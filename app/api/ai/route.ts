import { getOpenAIClient, OPENAI_MODEL } from "@/lib/openai";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getMonthlySummary } from "@/lib/analytics";

export async function POST(req: Request) {
  try {
    const openai = getOpenAIClient();
    const supabase = getSupabaseAdmin();
    const { query } = (await req.json()) as { query?: string };
    if (!query) {
      return Response.json({ error: "query is required" }, { status: 400 });
    }

    const now = new Date();
    const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const prevDate = new Date(`${thisMonth}-01T00:00:00.000Z`);
    prevDate.setUTCMonth(prevDate.getUTCMonth() - 1);
    const prevMonth = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;

    function parseMonth(q: string): string {
      const qq = q.trim();
      if (/上月/.test(qq)) return prevMonth;
      if (/本月/.test(qq) || /这月/.test(qq)) return thisMonth;

      const m1 = qq.match(/\b(20\d{2})-(\d{2})\b/);
      if (m1) return `${m1[1]}-${m1[2]}`;

      const m2 = qq.match(/(20\d{2})年\s*(\d{1,2})月/);
      if (m2) return `${m2[1]}-${String(m2[2]).padStart(2, "0")}`;

      return thisMonth;
    }

    const month = parseMonth(query);
    const prev = new Date(`${month}-01T00:00:00.000Z`);
    prev.setUTCMonth(prev.getUTCMonth() - 1);
    const prevForMonth = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;

    const [summary, prevSummary] = await Promise.all([
      getMonthlySummary(month),
      getMonthlySummary(prevForMonth),
    ]);

    const { data: txs, error: txErr } = await supabase
      .from("transactions")
      .select(
        "id,date,amount,amount_usd,currency,type,category,service_name,account,project,description,payment_rail,tx_hash"
      )
      .order("date", { ascending: false })
      .limit(150);

    if (txErr) throw txErr;

    const payload = {
      userQuery: query,
      month,
      prevMonth: prevForMonth,
      summary,
      prevSummary,
      recentTransactions: txs || [],
    };

    const prompt = `
你是团队内部的 BlockLedger Copilot。
请基于下面给定的结构化数据回答用户问题，要求：
1. 只使用提供的数据，不要编造。
2. 用中文输出，尽量给出数字（USD 统一视图）。
3. 若用户问到“本月/上月”，必须使用对应 month 的汇总；summary / prevSummary 中的 byService_usd 按服务名称（商户/供应商）汇总支出，recentTransactions 每条含 service_name（服务名称）与 description。
4. 回复最多 3 句话，写成连贯段落；不要使用列表、项目符号、编号或分点换行。

输入数据（JSON）：
${JSON.stringify(payload)}
`;

    const res = await openai.chat.completions.create({
      model: OPENAI_MODEL,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 400,
    });

    return Response.json({ answer: res.choices[0]?.message?.content || "" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}
