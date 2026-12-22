"""Paid regression gate (Claude API). Never runs in check.sh; run with:
    uv run pytest -m paid evals/test_agent_paid.py -s
Fails if the live prompt (v1.2) is less accurate than v1.1 or below the accuracy floor.
Cases were updated for v1.2 (named products are never swapped), so v1.1 fails those."""

import os

import pytest

from backend.app.deps import build_services
from evals.cases import agent_cases
from evals.run_agent_evals import run_version

ACCURACY_FLOOR = float(os.environ.get("EVAL_ACCURACY_FLOOR", "0.8"))


@pytest.mark.paid
async def test_v12_not_worse_than_v11() -> None:
    services = build_services()
    if services.client is None:
        pytest.skip("ANTHROPIC_API_KEY not set")
    cases = agent_cases()
    v11 = await run_version(services, "v1.1", cases, concurrency=4)
    v12 = await run_version(services, "v1.2", cases, concurrency=4)
    assert v12.accuracy >= v11.accuracy, f"v1.2 {v12.accuracy:.0%} < v1.1 {v11.accuracy:.0%}"
    assert v12.accuracy >= ACCURACY_FLOOR, f"v1.2 accuracy {v12.accuracy:.0%}"
