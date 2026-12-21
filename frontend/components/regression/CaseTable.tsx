"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Panel } from "@/components/ui/Panel";
import type { CaseRow, Change } from "@/lib/regression";
import type { EvalCaseResult } from "@/lib/types";

function Result({ result }: { result: EvalCaseResult | undefined }) {
  if (!result) return <span className="text-fg-subtle">n/a</span>;
  return <Badge tone={result.passed ? "ok" : "block"}>{result.passed ? "pass" : "fail"}</Badge>;
}

function Codes({ row }: { row: CaseRow }) {
  const a = row.v10?.violation_codes ?? [];
  const b = row.v11?.violation_codes ?? [];
  if (a.length === 0 && b.length === 0) return <span className="text-fg-subtle">none</span>;
  return (
    <div className="space-y-0.5 font-mono text-xs">
      {a.length > 0 ? <p className="text-fg-muted">v1.0: {a.join(", ")}</p> : null}
      {b.length > 0 ? <p className="text-fg">v1.1: {b.join(", ")}</p> : null}
    </div>
  );
}

const CHANGE_BADGE: Partial<Record<Change, { tone: "block" | "ok"; label: string }>> = {
  regression: { tone: "block", label: "Regression" },
  fixed: { tone: "ok", label: "Fixed" },
};

export function CaseTable({ rows }: { rows: CaseRow[] }) {
  const [category, setCategory] = useState("all");
  const [onlyChanged, setOnlyChanged] = useState(false);

  const categories = useMemo(() => [...new Set(rows.map((r) => r.category))].sort(), [rows]);
  const regressions = rows.filter((r) => r.change === "regression").length;
  const fixes = rows.filter((r) => r.change === "fixed").length;
  const visible = rows.filter(
    (r) =>
      (category === "all" || r.category === category) &&
      (!onlyChanged || r.change === "regression" || r.change === "fixed"),
  );

  return (
    <Panel
      title="Cases"
      action={
        <span className="text-fg-muted text-xs">
          {regressions} regression{regressions === 1 ? "" : "s"}, {fixes} fixed
        </span>
      }
    >
      <div className="mb-3 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="category" className="text-fg-muted mb-1 block text-xs">
            Category
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border-line-strong bg-page text-fg rounded-sm border px-2 py-1 text-sm"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <label className="text-fg flex items-center gap-2 py-1 text-sm">
          <input
            type="checkbox"
            checked={onlyChanged}
            onChange={(e) => setOnlyChanged(e.target.checked)}
            className="accent-accent-strong size-4"
          />
          Only changed cases
        </label>
        <span className="tabular text-fg-subtle ml-auto py-1 text-xs">
          {visible.length} of {rows.length} shown
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Per-case results for v1.0 and v1.1</caption>
          <thead>
            <tr className="border-line text-fg-muted border-b text-xs">
              <th scope="col" className="py-2 pr-3 font-normal">
                Case
              </th>
              <th scope="col" className="py-2 pr-3 font-normal">
                Category
              </th>
              <th scope="col" className="py-2 pr-3 font-normal">
                v1.0
              </th>
              <th scope="col" className="py-2 pr-3 font-normal">
                v1.1
              </th>
              <th scope="col" className="py-2 pr-3 font-normal">
                Change
              </th>
              <th scope="col" className="py-2 font-normal">
                Violation codes
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-fg-muted py-6 text-center">
                  No cases match these filters.
                </td>
              </tr>
            ) : (
              visible.map((row) => {
                const badge = CHANGE_BADGE[row.change];
                return (
                  <tr key={row.caseId} className="border-line border-b align-top last:border-0">
                    <td className="text-fg py-2 pr-3 font-mono text-xs">{row.caseId}</td>
                    <td className="text-fg-muted py-2 pr-3">{row.category}</td>
                    <td className="py-2 pr-3">
                      <Result result={row.v10} />
                    </td>
                    <td className="py-2 pr-3">
                      <Result result={row.v11} />
                    </td>
                    <td className="py-2 pr-3">
                      {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
                    </td>
                    <td className="py-2">
                      <Codes row={row} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
