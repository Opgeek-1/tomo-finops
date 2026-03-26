import ui from "@/components/ui/ui.module.css";
import Card from "@/components/ui/Card";

export default function MetricBox({
  label,
  value,
  hint,
  compact = false,
}: {
  label: string;
  value: string;
  hint?: string;
  compact?: boolean;
}) {
  const className = compact ? `${ui.metric} ${ui.metric_compact}` : ui.metric;
  return (
    <Card variant="metric" className={className} padding={false}>
      <div className={ui.metricLabel}>{label}</div>
      <div className={ui.metricValue}>{value}</div>
      {hint ? <div className={ui.metricHint}>{hint}</div> : null}
    </Card>
  );
}
