"""Pre-send QA gate. Deterministic checks always run; the LLM judge runs when one is configured.
Any `block` violation quarantines the draft."""

import logging

import anthropic

from backend.app.contract import BrazeCampaignPayload, QACheck, QAEvalResult, QAViolation, Usage
from backend.app.qa.copy_rules import check_claims, check_voice_rules
from backend.app.qa.grounding import check_grounding
from backend.app.qa.judge import BrandVoiceJudge, verdict_to_qa
from backend.app.qa.liquid_check import check_liquid
from mcp_server.catalog import Catalog

log = logging.getLogger(__name__)


def run_deterministic_qa(
    payload: BrazeCampaignPayload, catalog: Catalog
) -> tuple[list[QAViolation], list[QACheck]]:
    violations: list[QAViolation] = []
    checks: list[QACheck] = []
    for vs, cs in (
        check_grounding(payload, catalog),
        check_liquid(payload),
        check_claims(payload, catalog),
        check_voice_rules(payload),
    ):
        violations += vs
        checks += cs
    return violations, checks


def finalize(
    violations: list[QAViolation], checks: list[QACheck], score: float | None
) -> QAEvalResult:
    blocked = any(v.severity == "block" for v in violations)
    return QAEvalResult(
        status="quarantined" if blocked else "approved",
        violations=violations,
        checks=checks,
        brand_voice_score=score,
    )


async def run_qa(
    payload: BrazeCampaignPayload, catalog: Catalog, judge: BrandVoiceJudge | None
) -> tuple[QAEvalResult, Usage]:
    violations, checks = run_deterministic_qa(payload, catalog)
    usage = Usage()
    score: float | None = None
    if judge is None:
        checks.append(
            QACheck(name="brand_voice_judge", passed=True, source="llm_judge", skipped=True)
        )
    else:
        try:
            verdict, usage = await judge.grade(payload)
        except (anthropic.APIError, RuntimeError) as exc:
            log.warning("brand voice judge failed: %s", exc)
            checks.append(
                QACheck(name="brand_voice_judge", passed=True, source="llm_judge", skipped=True)
            )
        else:
            score = verdict.score
            judge_violations, judge_check = verdict_to_qa(verdict)
            violations += judge_violations
            checks.append(judge_check)
    return finalize(violations, checks, score), usage
