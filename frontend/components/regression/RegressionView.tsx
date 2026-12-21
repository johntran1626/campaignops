"use client";

import { Notice, Skeleton } from "@/components/ui/Panel";
import { api } from "@/lib/api";
import { latestByVersion, mergeCases } from "@/lib/regression";
import { useFetch } from "@/lib/use-fetch";
import { CaseTable } from "./CaseTable";
import { CompareChart } from "./CompareChart";
import { VersionCard } from "./VersionCard";

const loadRuns = () => api.listEvalRuns();

export function RegressionView() {
  const { data, error, loading, reload } = useFetch(loadRuns);

  if (error) {
    return (
      <div className="space-y-3">
        <Notice tone="block" title="Could not load eval runs">
          {error}
        </Notice>
        <button
          type="button"
          onClick={reload}
          className="border-line-strong text-fg-muted hover:bg-raised hover:text-fg rounded-sm border px-3 py-1 text-sm"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data && loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (!data || data.length === 0) {
    return (
      <Notice tone="neutral" title="No eval runs yet">
        <p>Run the eval suite from the repo root to compare prompt versions:</p>
        <code className="border-line bg-page text-fg mt-2 block rounded-sm border p-2 font-mono text-xs">
          uv run python -m evals.run_agent_evals
        </code>
      </Notice>
    );
  }

  const v10 = latestByVersion(data, "v1.0");
  const v11 = latestByVersion(data, "v1.1");
  const rows = mergeCases(v10, v11);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <VersionCard version="v1.0" run={v10} />
        <VersionCard version="v1.1" run={v11} />
      </div>
      <CompareChart v10={v10} v11={v11} />
      <CaseTable rows={rows} />
    </div>
  );
}
