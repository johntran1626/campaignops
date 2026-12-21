import { Warning } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/Badge";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { Panel } from "@/components/ui/Panel";
import { formatArgs } from "@/lib/format";
import type { CampaignRunResponse } from "@/lib/types";

export function TraceList({ trace }: { trace: CampaignRunResponse["trace"] }) {
  return (
    <Panel
      title="MCP tool trace"
      action={<span className="text-fg-muted text-xs">{trace.length} calls</span>}
    >
      {trace.length === 0 ? (
        <p className="text-fg-muted text-sm">The agent made no tool calls.</p>
      ) : (
        <ol className="space-y-2">
          {trace.map((item) => (
            <li key={item.step} className="border-line bg-page rounded-sm border">
              <details>
                <summary className="cursor-pointer list-none p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular text-fg-subtle text-xs">{item.step}</span>
                    <span className="text-fg font-mono text-sm">{item.tool}</span>
                    {item.is_error ? (
                      <Badge tone="block">
                        <Warning size={12} aria-hidden />
                        error
                      </Badge>
                    ) : null}
                    <span className="tabular text-fg-muted ml-auto text-xs">
                      {item.latency_ms} ms
                    </span>
                  </div>
                  <p className="text-fg-muted mt-1 font-mono text-xs break-words">
                    {formatArgs(item.args) || "no args"}
                  </p>
                  <span className="text-accent mt-1 block text-xs">Show result</span>
                </summary>
                <div className="border-line border-t p-3">
                  <CodeBlock label={`Result of step ${item.step}`}>
                    {JSON.stringify(item.result, null, 2)}
                  </CodeBlock>
                </div>
              </details>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
