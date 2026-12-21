import { Panel } from "@/components/ui/Panel";
import { formatPercent } from "@/lib/format";
import type { EvalRunSummary } from "@/lib/types";

interface Series {
  label: string;
  v10: number | undefined;
  v11: number | undefined;
}

function Bar({
  version,
  value,
  tone,
}: {
  version: string;
  value: number | undefined;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-fg-muted w-10 shrink-0 font-mono text-xs">{version}</span>
      <div className="bg-raised h-3 flex-1 rounded-sm">
        {value === undefined ? null : (
          <div
            className={`h-full rounded-sm ${tone}`}
            style={{ width: `${Math.round(value * 100)}%` }}
          />
        )}
      </div>
      <span className="tabular text-fg w-14 shrink-0 text-right text-sm">
        {value === undefined ? "n/a" : formatPercent(value)}
      </span>
    </div>
  );
}

export function CompareChart({
  v10,
  v11,
}: {
  v10: EvalRunSummary | undefined;
  v11: EvalRunSummary | undefined;
}) {
  const series: Series[] = [
    { label: "Accuracy", v10: v10?.accuracy, v11: v11?.accuracy },
    { label: "Grounding rate", v10: v10?.grounding_rate, v11: v11?.grounding_rate },
  ];
  return (
    <Panel title="v1.0 vs v1.1">
      <div
        className="grid gap-6 md:grid-cols-2"
        role="group"
        aria-label="Accuracy and grounding by prompt version"
      >
        {series.map((s) => (
          <div key={s.label} className="space-y-2">
            <p className="text-fg-muted text-xs">{s.label}</p>
            <Bar version="v1.0" value={s.v10} tone="bg-fg-subtle" />
            <Bar version="v1.1" value={s.v11} tone="bg-accent" />
          </div>
        ))}
      </div>
    </Panel>
  );
}
