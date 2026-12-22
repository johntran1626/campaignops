"""Shared API contract. Single source of truth: the frontend's TS types are generated from this file
(scripts/export_schema.py -> contracts/schema.json -> frontend/lib/contract.gen.ts)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, JsonValue

PromptVersion = Literal["v1.0", "v1.1", "v1.2"]
ToolName = Literal["search_catalog", "check_inventory", "get_segment_rules"]
ViolationCode = Literal[
    "SKU_NOT_FOUND",  # a featured SKU is not in the catalog
    "PRICE_MISMATCH",  # a price in the copy or payload differs from the catalog price
    "OUT_OF_STOCK",  # a featured product (or featured size) has zero stock
    "REGION_BLOCKED",  # a featured product cannot ship to the segment's region
    "SEGMENT_NOT_FOUND",  # segment_id does not exist
    "LIQUID_SYNTAX",  # body/subject Liquid does not parse, or uses an unknown variable
    "UNGROUNDED_CLAIM",  # a claim the catalog cannot back (fake discount/scarcity, free shipping)
    "OFF_BRAND_VOICE",  # banned phrases (deterministic) or judge score below threshold
]
Severity = Literal["block", "warn"]
CheckSource = Literal["deterministic", "llm_judge"]
QAStatus = Literal["approved", "quarantined"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------- Request ----------


class CampaignBriefRequest(_Strict):
    brief: str = Field(min_length=10, max_length=4000, description="The marketer's raw brief.")
    prompt_version: PromptVersion = "v1.2"


# ---------- Agent output (also the structured-output schema Claude must fill) ----------


class SegmentFilter(_Strict):
    attribute: str = Field(description="Braze custom attribute, e.g. 'favorite_brand'.")
    operator: Literal[
        "equals", "not_equals", "greater_than", "less_than", "includes", "within_last_days"
    ]
    value: str


class ProductRef(_Strict):
    sku: str
    name: str
    price_cents: int = Field(description="Price shown to the customer, in cents.")
    sizes_featured: list[str] = Field(description="Sizes the copy highlights; empty if none.")


class BrazeCampaignPayload(_Strict):
    campaign_name: str
    segment_id: str = Field(description="Segment id returned by get_segment_rules.")
    segment_filters: list[SegmentFilter]
    subject: str = Field(description="Email subject line; may use Liquid.")
    preheader: str
    body_liquid: str = Field(description="Email body (plain text + Liquid tags).")
    products: list[ProductRef]
    notes: str = Field(
        description=(
            "Internal note for the marketer as bullet lines starting with '- ', no first person: "
            "substitutions, assumptions, open questions."
        )
    )


# ---------- Trace + QA ----------


class ToolTraceItem(_Strict):
    step: int
    tool: ToolName
    args: dict[str, JsonValue]
    result: JsonValue
    latency_ms: int
    is_error: bool = False


class QAViolation(_Strict):
    code: ViolationCode
    severity: Severity
    detail: str
    source: CheckSource


class QACheck(_Strict):
    name: str
    passed: bool
    source: CheckSource
    skipped: bool = False


class QAEvalResult(_Strict):
    status: QAStatus
    violations: list[QAViolation]
    checks: list[QACheck]
    brand_voice_score: float | None = Field(
        default=None, description="0-1 from the LLM judge; null when the judge was skipped."
    )


class Usage(_Strict):
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_input_tokens: int = 0


class CampaignRunResponse(_Strict):
    run_id: UUID
    created_at: datetime
    brief: str
    prompt_version: PromptVersion
    model: str
    latency_ms: int
    usage: Usage
    trace: list[ToolTraceItem]
    payload: BrazeCampaignPayload | None = Field(
        description="Null when the agent failed to produce a valid payload."
    )
    qa: QAEvalResult
    error: str | None = None


class CampaignSummary(_Strict):
    run_id: UUID
    created_at: datetime
    prompt_version: PromptVersion
    status: QAStatus
    subject: str | None
    violation_codes: list[ViolationCode]
    latency_ms: int


# ---------- Eval runs (regression tab) ----------


class EvalCaseResult(_Strict):
    case_id: str
    category: str
    expected_status: QAStatus
    actual_status: QAStatus
    passed: bool
    grounded: bool = Field(description="Nothing made up: no SKU, price or claim violations.")
    violation_codes: list[ViolationCode]
    latency_ms: int


class EvalRunSummary(_Strict):
    run_id: UUID
    created_at: datetime
    prompt_version: PromptVersion
    model: str
    total: int
    passed: int
    accuracy: float = Field(description="passed / total")
    grounding_rate: float
    avg_latency_ms: int
    p95_latency_ms: int
    cost_usd: float
    cases: list[EvalCaseResult]


class HealthResponse(_Strict):
    status: Literal["ok"]
    catalog_source: Literal["postgres", "fixture"]
    store: Literal["postgres", "memory"]
    model: str
