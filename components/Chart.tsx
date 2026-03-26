import Card from "@/components/ui/Card";

export default function Chart({
  title,
  data,
}: {
  title: string;
  data: Record<string, number>;
}) {
  const entries = Object.entries(data);
  const items = entries
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const total = items.reduce((sum, [, v]) => sum + v, 0);
  const max = items.reduce((m, [, v]) => Math.max(m, v), 0);

  return (
    <Card variant="subtle">
      <section>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p>暂无数据</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {items.map(([k, v]) => {
            const pct = total > 0 ? (v / total) * 100 : 0;
            const widthPct = max > 0 ? (v / max) * 100 : 0;
            return (
              <div key={k} style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12, alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{k}</div>
                  <div style={{ fontSize: 12, opacity: 0.7 }}>{v.toFixed(2)} USD（{pct.toFixed(1)}%）</div>
                </div>
                <div style={{ height: 10, background: "rgba(120, 120, 255, 0.12)", borderRadius: 999, overflow: "hidden" }}>
                  <div style={{ width: `${widthPct}%`, height: "100%", background: "rgba(120, 120, 255, 0.55)" }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
      </section>
    </Card>
  );
}
