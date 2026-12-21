import type { EvalCaseResult, EvalRunSummary, PromptVersion } from "./types";

export type Change = "regression" | "fixed" | "same" | "partial";

export interface CaseRow {
  caseId: string;
  category: string;
  v10: EvalCaseResult | undefined;
  v11: EvalCaseResult | undefined;
  change: Change;
}

/** Runs arrive newest first, so the first match per version is the latest. */
export function latestByVersion(runs: EvalRunSummary[], version: PromptVersion) {
  return runs.find((r) => r.prompt_version === version);
}

function classify(a: EvalCaseResult | undefined, b: EvalCaseResult | undefined): Change {
  if (!a || !b) return "partial";
  if (a.passed && !b.passed) return "regression";
  if (!a.passed && b.passed) return "fixed";
  return "same";
}

export function mergeCases(
  v10: EvalRunSummary | undefined,
  v11: EvalRunSummary | undefined,
): CaseRow[] {
  const a = new Map((v10?.cases ?? []).map((c) => [c.case_id, c]));
  const b = new Map((v11?.cases ?? []).map((c) => [c.case_id, c]));
  const ids = [...new Set([...a.keys(), ...b.keys()])];
  return ids.map((caseId) => {
    const left = a.get(caseId);
    const right = b.get(caseId);
    return {
      caseId,
      category: (right ?? left)?.category ?? "unknown",
      v10: left,
      v11: right,
      change: classify(left, right),
    };
  });
}
