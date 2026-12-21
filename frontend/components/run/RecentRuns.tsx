import { Badge } from "@/components/ui/Badge";
import { Notice, Panel, Skeleton } from "@/components/ui/Panel";
import { formatDate, formatSeconds } from "@/lib/format";
import type { FetchState } from "@/lib/use-fetch";
import type { CampaignSummary } from "@/lib/types";

export function RecentRuns({
  state,
  selectedId,
  disabled,
  onSelect,
}: {
  state: FetchState<CampaignSummary[]>;
  selectedId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const { data, error, loading, reload } = state;
  return (
    <Panel
      title="Recent runs"
      className="h-full"
      action={
        <button
          type="button"
          onClick={reload}
          className="text-fg-muted hover:bg-raised hover:text-fg rounded-sm px-2 py-1 text-xs"
        >
          Refresh
        </button>
      }
    >
      {error ? (
        <Notice tone="block" title="Could not load recent runs">
          {error}
        </Notice>
      ) : !data && loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <p className="text-fg-muted text-sm">No runs yet. Run the agent to create the first one.</p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-auto">
          {data.map((run) => (
            <li key={run.run_id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(run.run_id)}
                aria-current={run.run_id === selectedId ? "true" : undefined}
                className={`w-full rounded-sm border px-3 py-2 text-left disabled:opacity-60 ${
                  run.run_id === selectedId
                    ? "border-line-strong bg-raised"
                    : "hover:bg-raised border-transparent"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Badge tone={run.status === "approved" ? "ok" : "block"}>{run.status}</Badge>
                  <span className="text-fg-muted text-xs">{run.prompt_version}</span>
                  <span className="tabular text-fg-subtle ml-auto text-xs">
                    {formatDate(run.created_at)}
                  </span>
                </div>
                <p className="text-fg mt-1 truncate text-sm">{run.subject ?? "No subject"}</p>
                <p className="tabular text-fg-subtle truncate text-xs">
                  {formatSeconds(run.latency_ms)}
                  {run.violation_codes.length > 0 ? `, ${run.violation_codes.join(", ")}` : ""}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
