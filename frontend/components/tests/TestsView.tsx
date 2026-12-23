"use client";

import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { formatDate, formatPercent, formatSeconds } from "@/lib/format";
import type { EvalRunSummary } from "@/lib/types";
import { useFetch } from "@/lib/use-fetch";

const loadRuns = (signal: AbortSignal) => api.listEvalRuns(signal);

export function TestsView() {
  const { data, error, loading, reload } = useFetch(loadRuns);

  if (error) {
    return (
      <div role="alert">
        <p className="text-block text-sm font-medium">Could not load test results</p>
        <p className="text-fg-muted mt-1 text-sm">
          {error}{" "}
          <button type="button" onClick={reload} className="text-fg underline">
            Try again
          </button>
        </p>
      </div>
    );
  }
  if (!data && loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-16 max-w-md" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  // Runs arrive newest first; the newest is the agent that is live now.
  const latest = data?.[0];
  if (!latest) {
    return <p className="text-fg-muted text-sm">No test results yet.</p>;
  }
  return <Results run={latest} />;
}

function Results({ run }: { run: EvalRunSummary }) {
  const [category, setCategory] = useState("all");
  const [onlyFailures, setOnlyFailures] = useState(false);
  const categories = useMemo(
    () => [...new Set(run.cases.map((c) => c.category))].sort(),
    [run.cases],
  );
  const visible = run.cases.filter(
    (c) => (category === "all" || c.category === category) && (!onlyFailures || !c.passed),
  );
  const allPassed = run.passed === run.total;

  const meta = [
    `No made-up facts: ${formatPercent(run.grounding_rate)}`,
    `Avg ${formatSeconds(run.avg_latency_ms)}, slowest 5% ${formatSeconds(run.p95_latency_ms)}`,
    `Full run cost $${run.cost_usd.toFixed(2)}`,
    run.model,
    formatDate(run.created_at),
  ];

  return (
    <div className="max-w-5xl">
      <p className={`text-lg font-medium ${allPassed ? "text-ok" : "text-block"}`}>
        {run.passed} of {run.total} test briefs passed
      </p>
      <p className="text-fg-muted mt-1 max-w-2xl text-sm">
        Each test sends a messy brief to the agent, including sold-out products, wrong regions and
        made-up promises, and checks that the email comes back correct and uses only real catalog
        facts.
      </p>
      <p className="tabular text-fg-subtle mt-2 flex flex-wrap gap-x-4 text-xs">
        {meta.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </p>

      <div className="border-line mt-8 flex flex-wrap items-center gap-4 border-t pt-4">
        <label className="text-fg-muted flex items-center gap-2 text-sm">
          Category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border-line-strong bg-surface text-fg rounded-sm border px-2 py-1 text-sm"
          >
            <option value="all">All</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="text-fg flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyFailures}
            onChange={(e) => setOnlyFailures(e.target.checked)}
            className="accent-accent size-4"
          />
          Only failures
        </label>
        <span className="tabular text-fg-subtle ml-auto text-xs">
          {visible.length} of {run.total} shown
        </span>
      </div>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Result for each test brief</caption>
          <thead>
            <tr className="border-line text-fg-subtle border-b text-xs">
              <th scope="col" className="py-2 pr-4 font-normal">
                Test
              </th>
              <th scope="col" className="py-2 pr-4 font-normal">
                Category
              </th>
              <th scope="col" className="py-2 pr-4 font-normal">
                Result
              </th>
              <th scope="col" className="py-2 font-normal">
                Problems the QA gate found
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-fg-muted py-6 text-center">
                  {onlyFailures ? "No failures." : "No tests in this category."}
                </td>
              </tr>
            ) : (
              visible.map((c) => (
                <tr key={c.case_id} className="border-line border-b last:border-0">
                  <td className="text-fg py-2 pr-4 font-mono text-xs">{c.case_id}</td>
                  <td className="text-fg-muted py-2 pr-4">{c.category}</td>
                  <td className={`py-2 pr-4 ${c.passed ? "text-ok" : "text-block"}`}>
                    {c.passed ? "Pass" : "Fail"}
                  </td>
                  <td className="text-fg-muted py-2 font-mono text-xs">
                    {c.violation_codes.length > 0 ? c.violation_codes.join(", ") : "none"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
