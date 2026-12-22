import { CodeBlock } from "@/components/ui/CodeBlock";
import { formatArgs } from "@/lib/format";
import { summarizeStep } from "@/lib/trace-summary";
import type { CampaignRunResponse } from "@/lib/types";

export function StepList({ trace }: { trace: CampaignRunResponse["trace"] }) {
  if (trace.length === 0) {
    return <p className="text-fg-muted text-sm">The agent made no tool calls.</p>;
  }
  return (
    <ol className="divide-line divide-y">
      {trace.map((item) => {
        const summary = summarizeStep(item);
        return (
          <li key={item.step}>
            <details className="group">
              <summary className="hover:bg-raised -mx-2 cursor-pointer list-none rounded-sm px-2 py-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-fg font-mono text-xs">{item.tool}</span>
                  <span className="tabular text-fg-subtle ml-auto text-xs">
                    {item.latency_ms} ms
                  </span>
                </div>
                <p
                  title={summary.text}
                  className={`mt-0.5 truncate text-sm ${summary.failed ? "text-block" : "text-fg-muted"}`}
                >
                  {summary.text}
                </p>
              </summary>
              <div className="pb-3">
                <p className="text-fg-subtle mb-1 font-mono text-xs break-words">
                  {formatArgs(item.args) || "no args"}
                </p>
                <CodeBlock label={`Result of step ${item.step}`}>
                  {JSON.stringify(item.result, null, 2)}
                </CodeBlock>
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}
