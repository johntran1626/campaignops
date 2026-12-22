"""Paid end-to-end eval: run every agent case through the real agent + QA gate for each prompt
version, store one EvalRunSummary per version, and print a regression table.

Costs money (Claude API). Run it on purpose:
    uv run python -m evals.run_agent_evals                      # all cases, live default prompt
    uv run python -m evals.run_agent_evals --versions v1.1 v1.2   # compare two prompts
    uv run python -m evals.run_agent_evals --cases stock-black-cat-push --no-save   # not stored
"""

import argparse
import asyncio
import math
import sys
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import get_args

from backend.app.contract import (
    CampaignBriefRequest,
    CampaignRunResponse,
    EvalCaseResult,
    EvalRunSummary,
    PromptVersion,
    Usage,
)
from backend.app.deps import Services, build_services
from backend.app.service import generate_campaign
from evals.cases import AgentCase, agent_cases
from evals.report import render_markdown

# USD per million tokens (input, output). Cache reads bill at 10% of input.
PRICES = {
    "claude-opus-5-5": (4.0, 20.0),
    "claude-sonnet-5-5": (2.0, 10.0),
    "claude-haiku-5-5": (0.10, 0.50),
}
# Grounded = the agent made nothing up. OUT_OF_STOCK / REGION_BLOCKED are availability, not invented
# facts: since v1.2 a named product that can't send is kept on purpose and the QA gate holds it.
GROUNDING_CODES = {
    "SKU_NOT_FOUND",
    "PRICE_MISMATCH",
    "UNGROUNDED_CLAIM",
}
REPORT = Path(__file__).resolve().parent / "reports" / "latest.md"


def cost_usd(model: str, u: Usage) -> float:
    """Upper-bound estimate: judge tokens are billed at the generator's rate here."""
    rate_in, rate_out = PRICES.get(model, PRICES["claude-opus-5-5"])
    tokens_in = u.input_tokens + 0.1 * u.cache_read_input_tokens
    return (tokens_in * rate_in + u.output_tokens * rate_out) / 1_000_000


def failure_reasons(case: AgentCase, run: CampaignRunResponse) -> list[str]:
    """Plain reasons a case failed, for the progress output. Empty when it passed."""
    if run.payload is None:
        return [f"no payload ({run.error or 'unknown error'})"]
    featured = {p.sku for p in run.payload.products}
    reasons: list[str] = []
    if run.qa.status != case.expected_status:
        codes = ", ".join(sorted({v.code for v in run.qa.violations})) or "none"
        reasons.append(f"status {run.qa.status}, expected {case.expected_status} (codes: {codes})")
    if missing := set(case.must_feature) - featured:
        reasons.append(f"dropped named {', '.join(sorted(missing))}")
    if banned := featured & set(case.must_not_feature):
        reasons.append(f"featured {', '.join(sorted(banned))}")
    if case.should_feature_any and not featured & set(case.should_feature_any):
        reasons.append("none of should_feature_any")
    if case.expected_segment and run.payload.segment_id != case.expected_segment:
        reasons.append(f"segment {run.payload.segment_id}, expected {case.expected_segment}")
    if reasons:
        reasons.append(f"featured: {', '.join(sorted(featured)) or 'nothing'}")
    return reasons


def score_case(case: AgentCase, run: CampaignRunResponse) -> EvalCaseResult:
    codes = sorted({v.code for v in run.qa.violations if v.severity == "block"})
    featured = {p.sku for p in run.payload.products} if run.payload else set()
    ok = run.qa.status == case.expected_status and run.payload is not None
    ok = ok and not featured & set(case.must_not_feature)
    ok = ok and set(case.must_feature) <= featured
    if case.should_feature_any:
        ok = ok and bool(featured & set(case.should_feature_any))
    if case.expected_segment and run.payload:
        ok = ok and run.payload.segment_id == case.expected_segment
    return EvalCaseResult.model_validate(
        {
            "case_id": case.id,
            "category": case.category,
            "expected_status": case.expected_status,
            "actual_status": run.qa.status,
            "passed": ok,
            "grounded": run.payload is not None and not GROUNDING_CODES & set(codes),
            "violation_codes": codes,
            "latency_ms": run.latency_ms,
        }
    )


async def run_version(
    services: Services,
    version: PromptVersion,
    cases: list[AgentCase],
    concurrency: int,
    save: bool = True,
) -> EvalRunSummary:
    run_id = uuid.uuid4()
    sem = asyncio.Semaphore(concurrency)
    results: list[EvalCaseResult] = []
    total_cost = 0.0

    async def one(case: AgentCase) -> None:
        nonlocal total_cost
        async with sem:
            run = await generate_campaign(
                services, CampaignBriefRequest(brief=case.brief, prompt_version=version)
            )
        if save:
            await asyncio.to_thread(services.store.save_run, run, run_id)
        total_cost += cost_usd(services.model, run.usage)
        results.append(score_case(case, run))
        mark = "pass" if results[-1].passed else "FAIL"
        print(f"  [{version}] {mark} {case.id} ({run.latency_ms / 1000:.1f}s)", flush=True)
        if not results[-1].passed:
            print(f"      {'; '.join(failure_reasons(case, run))}", flush=True)

    await asyncio.gather(*(one(c) for c in cases))
    results.sort(key=lambda r: r.case_id)
    latencies = sorted(r.latency_ms for r in results)
    passed = sum(r.passed for r in results)
    summary = EvalRunSummary(
        run_id=run_id,
        created_at=datetime.now(UTC),
        prompt_version=version,
        model=services.model,
        total=len(results),
        passed=passed,
        accuracy=passed / len(results),
        grounding_rate=sum(r.grounded for r in results) / len(results),
        avg_latency_ms=int(sum(latencies) / len(latencies)),
        p95_latency_ms=latencies[min(len(latencies) - 1, math.ceil(0.95 * len(latencies)) - 1)],
        cost_usd=round(total_cost, 4),
        cases=results,
    )
    if save:
        await asyncio.to_thread(services.store.save_eval_run, summary)
    return summary


async def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    default_version = CampaignBriefRequest.model_fields["prompt_version"].default
    ap.add_argument(
        "--versions", nargs="+", default=[default_version], choices=get_args(PromptVersion)
    )
    ap.add_argument("--limit", type=int, default=0, help="only the first N cases")
    ap.add_argument("--cases", nargs="+", default=[], help="only these case ids")
    ap.add_argument(
        "--no-save",
        action="store_true",
        help="don't store runs or the summary, or write the report",
    )
    ap.add_argument("--concurrency", type=int, default=4)
    args = ap.parse_args(argv)

    services = build_services()
    if services.client is None:
        print("ANTHROPIC_API_KEY is not set (add it to .env).")
        return 2
    cases = agent_cases()
    if args.cases:
        unknown = set(args.cases) - {c.id for c in cases}
        if unknown:
            print(f"Unknown case ids: {', '.join(sorted(unknown))}")
            return 2
        cases = [c for c in cases if c.id in args.cases]
    cases = cases[: args.limit or None]
    print(f"{len(cases)} cases x {len(args.versions)} versions, model {services.model}")
    save = not args.no_save
    summaries = [
        await run_version(services, v, cases, args.concurrency, save) for v in args.versions
    ]
    report = render_markdown(summaries)
    if not save:
        print("\n" + report + "\nNot saved (--no-save).")
        return 0
    REPORT.parent.mkdir(exist_ok=True)
    REPORT.write_text(report)
    print("\n" + report)
    print(f"Saved to {services.store.kind} store and {REPORT.relative_to(Path.cwd())}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
