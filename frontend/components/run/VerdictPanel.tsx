import { estimateCostUsd, formatSeconds } from "@/lib/format";
import type { CampaignRunResponse } from "@/lib/types";

export function VerdictPanel({ run }: { run: CampaignRunResponse }) {
  const { qa, usage } = run;
  const approved = qa.status === "approved";
  const ran = qa.checks.filter((c) => !c.skipped);
  const passed = ran.filter((c) => c.passed).length;
  const skipped = qa.checks.length - ran.length;
  const tokens =
    (usage.input_tokens ?? 0) + (usage.output_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const cost = estimateCostUsd(run.model, usage);

  const meta = [
    qa.brand_voice_score != null ? `Voice ${qa.brand_voice_score.toFixed(2)}` : "Voice skipped",
    formatSeconds(run.latency_ms),
    `${tokens.toLocaleString("en-US")} tokens`,
    cost != null ? `~$${cost.toFixed(2)}` : null,
    run.prompt_version,
  ].filter((m): m is string => m !== null);

  return (
    <div>
      <p className={`text-lg font-medium ${approved ? "text-ok" : "text-block"}`}>
        {approved ? "Approved" : "Held back from sending"}
      </p>
      <p className="text-fg-muted text-sm">
        {approved ? "Ready to send to Braze." : "Not sent to Braze."}
      </p>

      {qa.violations.length > 0 ? (
        <ul className="divide-line mt-4 divide-y">
          {qa.violations.map((v, i) => (
            <li key={`${v.code}-${i}`} className="py-3">
              <p
                className={`font-mono text-xs ${v.severity === "block" ? "text-block" : "text-warn"}`}
              >
                {v.code}
                {v.severity === "warn" ? " (warning)" : ""}
              </p>
              <p className="text-fg mt-1 text-sm">{v.detail}</p>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="border-line text-fg-muted mt-4 border-t pt-3 text-sm">
        {passed} of {ran.length} checks passed
        {skipped > 0 ? `, ${skipped} skipped` : ""}
      </p>
      <p className="tabular text-fg-subtle mt-1 flex flex-wrap gap-x-3 text-xs">
        {meta.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </p>
    </div>
  );
}
