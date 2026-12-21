import { Panel } from "@/components/ui/Panel";
import { formatDate, formatPercent, formatSeconds } from "@/lib/format";
import type { EvalRunSummary, PromptVersion } from "@/lib/types";

export function VersionCard({
  version,
  run,
}: {
  version: PromptVersion;
  run: EvalRunSummary | undefined;
}) {
  if (!run) {
    return (
      <Panel title={`Prompt ${version}`}>
        <p className="text-fg-muted text-sm">No eval run for this version yet.</p>
      </Panel>
    );
  }
  return (
    <Panel
      title={`Prompt ${version}`}
      action={<span className="tabular text-fg-muted text-xs">{formatDate(run.created_at)}</span>}
    >
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Stat
          label="Accuracy"
          value={formatPercent(run.accuracy)}
          sub={`${run.passed} of ${run.total} cases`}
          large
        />
        <Stat label="Grounding rate" value={formatPercent(run.grounding_rate)} large />
        <Stat label="Cost" value={`$${run.cost_usd.toFixed(2)}`} />
        <Stat label="Avg latency" value={formatSeconds(run.avg_latency_ms)} />
        <Stat label="p95 latency" value={formatSeconds(run.p95_latency_ms)} />
        <Stat label="Model" value={run.model} mono />
      </dl>
    </Panel>
  );
}

function Stat({
  label,
  value,
  sub,
  large = false,
  mono = false,
}: {
  label: string;
  value: string;
  sub?: string;
  large?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-fg-subtle text-xs">{label}</dt>
      <dd
        className={`tabular text-fg ${large ? "text-lg" : "text-sm"} ${mono ? "font-mono text-xs break-all" : ""}`}
      >
        {value}
      </dd>
      {sub ? <dd className="text-fg-muted text-xs">{sub}</dd> : null}
    </div>
  );
}
