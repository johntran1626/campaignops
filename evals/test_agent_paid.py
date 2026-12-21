"""Paid regression gate (Claude API). Never runs in check.sh; run with:
    uv run pytest -m paid evals/test_agent_paid.py -s
Fails if v1.1 is less accurate than v1.0 or below the accuracy floor."""

import os

import pytest

from backend.app.deps import build_services
from evals.cases import agent_cases
from evals.run_agent_evals import run_version

ACCURACY_FLOOR = float(os.environ.get("EVAL_ACCURACY_FLOOR", "0.8"))


@pytest.mark.paid
async def test_v11_not_worse_than_v10() -> None:
    services = build_services()
    if services.client is None:
        pytest.skip("ANTHROPIC_API_KEY not set")
    cases = agent_cases()
    v10 = await run_version(services, "v1.0", cases, concurrency=4)
    v11 = await run_version(services, "v1.1", cases, concurrency=4)
    assert v11.accuracy >= v10.accuracy, f"v1.1 {v11.accuracy:.0%} < v1.0 {v10.accuracy:.0%}"
    assert v11.accuracy >= ACCURACY_FLOOR, f"v1.1 accuracy {v11.accuracy:.0%}"
