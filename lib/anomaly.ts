import { getMonthlySummary } from "@/lib/analytics";

export type CategoryAnomaly = {
  category: string;
  current_usd: number;
  prev_usd: number;
  mom: number | null;
  share_current: number;
  share_prev: number;
};

export async function getCategoryAnomalies(month: string) {
  const current = await getMonthlySummary(month);

  const prevDate = new Date(`${month}-01T00:00:00.000Z`);
  prevDate.setUTCMonth(prevDate.getUTCMonth() - 1);
  const prevMonth = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;
  const prev = await getMonthlySummary(prevMonth);

  const categories = new Set([
    ...Object.keys(current.byCategory_usd || {}),
    ...Object.keys(prev.byCategory_usd || {}),
  ]);

  const anomalies: CategoryAnomaly[] = [];

  for (const category of categories) {
    const current_usd = Number(current.byCategory_usd?.[category] ?? 0);
    const prev_usd = Number(prev.byCategory_usd?.[category] ?? 0);

    if (current_usd <= 0) continue;

    const mom = prev_usd > 0 ? current_usd / prev_usd : null;

    // share of total spend
    const share_current = current.total_usd > 0 ? current_usd / current.total_usd : 0;
    const share_prev = prev.total_usd > 0 ? prev_usd / prev.total_usd : 0;

    // detect spike
    const spike = mom != null ? mom >= 1.5 : false;
    const shareJump = share_current - share_prev >= 0.05; // +5% share

    if (spike || shareJump) {
      anomalies.push({
        category,
        current_usd,
        prev_usd,
        mom,
        share_current,
        share_prev,
      });
    }
  }

  anomalies.sort((a, b) => {
    const am = a.mom ?? 999;
    const bm = b.mom ?? 999;
    return bm - am;
  });

  return {
    month,
    prevMonth,
    anomalies: anomalies.slice(0, 8),
    total_anomalies: anomalies.length,
  };
}

