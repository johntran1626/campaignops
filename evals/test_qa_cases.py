"""Offline eval: each QA case must produce exactly its expected block codes. Runs in check.sh."""

import pytest

from backend.app.qa import finalize, run_deterministic_qa
from evals.cases import QACase, agent_cases, qa_cases
from mcp_server.catalog import Catalog, FixtureCatalog

CATALOG = Catalog(FixtureCatalog())
QA_CASES = qa_cases()


@pytest.mark.parametrize("case", QA_CASES, ids=[c.id for c in QA_CASES])
def test_qa_case(case: QACase) -> None:
    violations, checks = run_deterministic_qa(case.payload, CATALOG)
    result = finalize(violations, checks, None)
    blocking = {v.code for v in result.violations if v.severity == "block"}
    detail = [f"{v.code}: {v.detail}" for v in result.violations]
    assert result.status == case.expected_status, detail
    assert blocking == set(case.expected_codes), detail


def test_case_ids_are_unique_and_references_exist() -> None:
    ids = [c.id for c in QA_CASES] + [c.id for c in agent_cases()]
    assert len(ids) == len(set(ids))
    skus = set(CATALOG.by_sku())
    for case in agent_cases():
        assert set(case.must_not_feature + case.must_feature + case.should_feature_any) <= skus, (
            case.id
        )
        if case.expected_segment:
            assert CATALOG.segment(case.expected_segment) is not None, case.id
