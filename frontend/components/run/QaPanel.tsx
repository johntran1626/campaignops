import { CheckCircle, Minus, Check, X, WarningOctagon } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/Badge";
import { Panel } from "@/components/ui/Panel";
import type { CampaignRunResponse } from "@/lib/types";

const SOURCE_LABEL = { deterministic: "Deterministic", llm_judge: "LLM judge" } as const;

export function QaPanel({ run }: { run: CampaignRunResponse }) {
  const { qa, usage } = run;
  const approved = qa.status === "approved";
  return (
    <Panel title="Pre-send QA scorecard">
      <div
        className={`flex items-center gap-3 rounded-sm border px-3 py-3 ${
          approved ? "border-ok/40" : "border-block/40"
        }`}
      >
        {approved ? (
          <CheckCircle size={32} weight="fill" className="text-ok" aria-hidden />
        ) : (
          <WarningOctagon size={32} weight="fill" className="text-block" aria-hidden />
        )}
        <div>
          <p className={`text-lg font-medium ${approved ? "text-ok" : "text-block"}`}>
            {approved ? "Approved" : "Quarantined"}
          </p>
          <p className="text-fg-muted text-xs">
            {approved
              ? "Cleared to send."
              : `${qa.violations.length} violation${qa.violations.length === 1 ? "" : "s"}, held back from sending.`}
          </p>
        </div>
      </div>

      <h3 className="text-fg-muted mt-4 mb-2 text-xs">Violations</h3>
      {qa.violations.length === 0 ? (
        <p className="text-fg-muted text-sm">None.</p>
      ) : (
        <ul className="space-y-2">
          {qa.violations.map((v, i) => (
            <li key={`${v.code}-${i}`} className="border-line bg-page rounded-sm border p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={v.severity === "block" ? "block" : "warn"}>{v.code}</Badge>
                <Badge tone="neutral">{v.severity}</Badge>
                <Badge tone="neutral">{SOURCE_LABEL[v.source]}</Badge>
              </div>
              <p className="text-fg mt-2 text-sm">{v.detail}</p>
            </li>
          ))}
        </ul>
      )}

      <h3 className="text-fg-muted mt-4 mb-2 text-xs">Checks</h3>
      <ul className="space-y-1">
        {qa.checks.map((c) => (
          <li key={c.name} className="flex items-center gap-2 text-sm">
            {c.skipped ? (
              <Minus size={14} className="text-fg-subtle" aria-hidden />
            ) : c.passed ? (
              <Check size={14} className="text-ok" aria-hidden />
            ) : (
              <X size={14} className="text-block" aria-hidden />
            )}
            <span className="text-fg font-mono text-xs">{c.name}</span>
            <span className="text-fg-muted ml-auto text-xs">
              {c.skipped ? "skipped" : c.passed ? "pass" : "fail"}, {SOURCE_LABEL[c.source]}
            </span>
          </li>
        ))}
      </ul>

      <h3 className="text-fg-muted mt-4 mb-2 text-xs">Brand voice score</h3>
      <BrandVoice score={qa.brand_voice_score ?? null} />

      <dl className="border-line mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-xs">
        <Meta label="Model" value={run.model} mono />
        <Meta label="Latency" value={`${(run.latency_ms / 1000).toFixed(1)}s`} />
        <Meta label="Input tokens" value={(usage.input_tokens ?? 0).toLocaleString("en-US")} />
        <Meta label="Output tokens" value={(usage.output_tokens ?? 0).toLocaleString("en-US")} />
        <Meta
          label="Cache read tokens"
          value={(usage.cache_read_input_tokens ?? 0).toLocaleString("en-US")}
        />
        <Meta label="Prompt version" value={run.prompt_version} />
      </dl>
    </Panel>
  );
}

function BrandVoice({ score }: { score: number | null }) {
  if (score === null)
    return <p className="text-fg-muted text-sm">Skipped, the judge did not run.</p>;
  return (
    <div className="flex items-center gap-3">
      <div
        role="meter"
        aria-label="Brand voice score"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={score}
        className="bg-raised h-1.5 flex-1 overflow-hidden rounded-full"
      >
        <div className="bg-accent h-full" style={{ width: `${Math.round(score * 100)}%` }} />
      </div>
      <span className="tabular text-fg text-sm">{score.toFixed(2)}</span>
    </div>
  );
}

function Meta({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-fg-subtle">{label}</dt>
      <dd className={`tabular text-fg ${mono ? "font-mono break-all" : ""}`}>{value}</dd>
    </div>
  );
}
