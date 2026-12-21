import uuid
from datetime import UTC, datetime

from backend.app.contract import EvalCaseResult, EvalRunSummary, Usage
from evals.report import render_markdown
from evals.run_agent_evals import cost_usd


def _summary(version: str, passed: dict[str, bool]) -> EvalRunSummary:
    cases = [
        EvalCaseResult.model_validate(
            {
                "case_id": cid,
                "category": "stock_trap",
                "expected_status": "approved",
                "actual_status": "approved" if ok else "quarantined",
                "passed": ok,
                "grounded": ok,
                "violation_codes": [] if ok else ["OUT_OF_STOCK"],
                "latency_ms": 1000,
            }
        )
        for cid, ok in passed.items()
    ]
    n = sum(passed.values())
    return EvalRunSummary.model_validate(
        {
            "run_id": uuid.uuid4(),
            "created_at": datetime.now(UTC),
            "prompt_version": version,
            "model": "claude-opus-5-5",
            "total": len(cases),
            "passed": n,
            "accuracy": n / len(cases),
            "grounding_rate": n / len(cases),
            "avg_latency_ms": 1000,
            "p95_latency_ms": 1000,
            "cost_usd": 0.1,
            "cases": cases,
        }
    )


def test_regression_table_marks_fixes_and_regressions() -> None:
    old = _summary("v1.0", {"a": True, "b": False})
    new = _summary("v1.1", {"a": False, "b": True})
    md = render_markdown([old, new])
    assert "| a | stock_trap | pass | FAIL | OUT_OF_STOCK | REGRESSION |" in md
    assert "**1 fixed, 1 regressed.**" in md


def test_cost_estimate() -> None:
    u = Usage(input_tokens=1_000_000, output_tokens=100_000, cache_read_input_tokens=1_000_000)
    assert round(cost_usd("claude-opus-5-5", u), 2) == 6.40
