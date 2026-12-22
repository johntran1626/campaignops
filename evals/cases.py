"""Load eval cases from evals/cases/{qa,agent}/*.yaml."""

from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict

from backend.app.contract import BrazeCampaignPayload, QAStatus, ViolationCode

CASES = Path(__file__).resolve().parent / "cases"


class QACase(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    category: str
    description: str
    payload: BrazeCampaignPayload
    expected_status: QAStatus
    expected_codes: list[ViolationCode]


class AgentCase(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    category: str
    brief: str
    expected_status: QAStatus = "approved"
    must_not_feature: list[str] = []
    must_feature: list[str] = []
    should_feature_any: list[str] = []
    expected_segment: str | None = None


def _load(folder: str) -> list[dict[str, object]]:
    rows: list[dict[str, object]] = []
    for path in sorted((CASES / folder).glob("*.yaml")):
        rows += yaml.safe_load(path.read_text()) or []
    return rows


def qa_cases() -> list[QACase]:
    return [QACase.model_validate(r) for r in _load("qa")]


def agent_cases() -> list[AgentCase]:
    return [AgentCase.model_validate(r) for r in _load("agent")]
