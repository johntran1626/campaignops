"""LLM-as-judge for brand voice (cheap model, structured output). Deterministic checks run first;
the judge only scores tone, which code can't check reliably."""

from pathlib import Path

import anthropic
from pydantic import BaseModel, Field

from backend.app.contract import BrazeCampaignPayload, QACheck, QAViolation, Usage

BRAND_VOICE = Path(__file__).resolve().parents[3] / "prompts" / "brand_voice.md"
BLOCK_BELOW = 0.6
WARN_BELOW = 0.75

SYSTEM = """You grade marketing email copy against a brand voice guide. Score only tone and voice:
specificity, confidence without hype, concision, culture-literate language, a single clear call to
action. Do not grade prices, stock or Liquid syntax: other checks handle those. Liquid tags such as
{{${first_name} | default: 'there'}} are normal personalization; ignore them.

Scoring: 0.9-1.0 on-brand, ready to send; 0.75-0.89 minor issues; 0.6-0.74 noticeably off-brand;
below 0.6 corporate, generic, spammy or hype-driven.

Brand voice guide:
"""


class JudgeVerdict(BaseModel):
    score: float = Field(description="0.0-1.0 brand voice score.")
    issues: list[str] = Field(
        description="Specific voice problems, quoting the copy. Empty if none."
    )


class BrandVoiceJudge:
    def __init__(self, client: anthropic.AsyncAnthropic, model: str) -> None:
        self.client = client
        self.model = model
        self.system = SYSTEM + BRAND_VOICE.read_text()

    async def grade(self, p: BrazeCampaignPayload) -> tuple[JudgeVerdict, Usage]:
        copy = f"SUBJECT: {p.subject}\nPREHEADER: {p.preheader}\nBODY:\n{p.body_liquid}"
        response = await self.client.messages.parse(
            model=self.model,
            max_tokens=4000,
            system=self.system,
            output_config={"effort": "low"},
            messages=[{"role": "user", "content": copy}],
            output_format=JudgeVerdict,
        )
        usage = Usage(
            input_tokens=response.usage.input_tokens,
            output_tokens=response.usage.output_tokens,
        )
        if response.stop_reason == "refusal" or response.parsed_output is None:
            raise RuntimeError(f"judge returned no verdict (stop_reason={response.stop_reason})")
        verdict = response.parsed_output
        verdict.score = min(1.0, max(0.0, verdict.score))
        return verdict, usage


def verdict_to_qa(verdict: JudgeVerdict) -> tuple[list[QAViolation], QACheck]:
    detail = "; ".join(verdict.issues) or "No specific issues listed."
    violations: list[QAViolation] = []
    if verdict.score < WARN_BELOW:
        severity = "block" if verdict.score < BLOCK_BELOW else "warn"
        violations.append(
            QAViolation.model_validate(
                {
                    "code": "OFF_BRAND_VOICE",
                    "severity": severity,
                    "detail": f"Judge score {verdict.score:.2f}: {detail}",
                    "source": "llm_judge",
                }
            )
        )
    passed = verdict.score >= BLOCK_BELOW
    return violations, QACheck(name="brand_voice_judge", passed=passed, source="llm_judge")
