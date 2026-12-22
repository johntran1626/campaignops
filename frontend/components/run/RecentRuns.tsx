import { CaretRight } from "@phosphor-icons/react";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/format";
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
    <details className="group">
      <summary className="text-fg hover:text-fg-muted flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium">
        <CaretRight
          size={12}
          weight="fill"
          aria-hidden
          className="transition-transform duration-150 group-open:rotate-90"
        />
        Recent runs
      </summary>
      <div className="mt-2">
        {error ? (
          <p role="alert" className="text-block text-sm">
            Could not load recent runs: {error}{" "}
            <button type="button" onClick={reload} className="text-fg underline">
              Retry
            </button>
          </p>
        ) : !data && loading ? (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <p className="text-fg-muted text-sm">No runs yet.</p>
        ) : (
          <ul className="max-h-72 overflow-auto">
            {data.map((run) => {
              const selected = run.run_id === selectedId;
              return (
                <li key={run.run_id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(run.run_id)}
                    aria-current={selected ? "true" : undefined}
                    className={`w-full rounded-sm px-2 py-1.5 text-left disabled:opacity-60 ${
                      selected ? "bg-raised" : "hover:bg-raised"
                    }`}
                  >
                    <p className="text-fg truncate text-sm">{run.subject ?? "No subject"}</p>
                    <p className="tabular flex gap-3 text-xs">
                      <span className={run.status === "approved" ? "text-ok" : "text-block"}>
                        {run.status === "approved" ? "Approved" : "Held back"}
                      </span>
                      <span className="text-fg-subtle">{formatDate(run.created_at)}</span>
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </details>
  );
}
