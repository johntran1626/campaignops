"""Targeted QA rule tests. Broad coverage comes from the YAML cases in evals/cases/qa/."""

from typing import Any

from backend.app.contract import BrazeCampaignPayload
from backend.app.qa import finalize, run_deterministic_qa
from mcp_server.catalog import Catalog, FixtureCatalog

CATALOG = Catalog(FixtureCatalog())


def payload(**overrides: Any) -> BrazeCampaignPayload:
    base: dict[str, Any] = {
        "campaign_name": "Panda restock",
        "segment_id": "seg_lapsed_90d_us",
        "segment_filters": [
            {"attribute": "last_purchase_days_ago", "operator": "greater_than", "value": "90"}
        ],
        "subject": "The Panda Dunk is back in your size",
        "preheader": "Black and white, every size 6-13.",
        "body_liquid": (
            "Hey {{${first_name} | default: 'there'}}, the Nike Dunk Low 'Panda' is stocked "
            "from 6 to 13 at $115. Shop the pair."
        ),
        "products": [
            {
                "sku": "NK-DUNKL-PANDA",
                "name": "Nike Dunk Low 'Panda'",
                "price_cents": 11500,
                "sizes_featured": ["10"],
            }
        ],
        "notes": "",
    }
    base.update(overrides)
    return BrazeCampaignPayload.model_validate(base)


def codes(p: BrazeCampaignPayload) -> set[str]:
    violations, checks = run_deterministic_qa(p, CATALOG)
    result = finalize(violations, checks, None)
    return {v.code for v in result.violations if v.severity == "block"}


def test_clean_payload_is_approved() -> None:
    violations, checks = run_deterministic_qa(payload(), CATALOG)
    assert finalize(violations, checks, None).status == "approved", violations


def test_wrong_price_in_copy() -> None:
    p = payload(body_liquid="Hey {{${first_name} | default: 'there'}}, Panda Dunks at $99.")
    assert codes(p) == {"PRICE_MISMATCH"}


def test_sold_out_size_and_region() -> None:
    p = payload(
        segment_id="seg_eu_runners",
        products=[
            {"sku": "JD-AJ3-WHCEM", "name": "AJ3", "price_cents": 24000, "sizes_featured": ["10"]}
        ],
        body_liquid="Hey {{${first_name} | default: 'there'}}, White Cement 3s at $240.",
    )
    assert codes(p) == {"REGION_BLOCKED"}
    p2 = payload(
        products=[
            {
                "sku": "AD-SAMBA-OG-WHT",
                "name": "Samba",
                "price_cents": 10000,
                "sizes_featured": ["10"],
            }
        ],
        body_liquid="Hey {{${first_name} | default: 'there'}}, Sambas at $100.",
    )
    assert codes(p2) == {"OUT_OF_STOCK"}


def test_liquid_rules() -> None:
    assert codes(payload(subject="Hey {{ first_name }}")) == {"LIQUID_SYNTAX"}
    assert codes(payload(subject="Hey {% if x %}there")) == {"LIQUID_SYNTAX"}
    assert codes(payload(subject="Hey {{${favorite_color} | default: 'x'}}")) == {"LIQUID_SYNTAX"}
    violations, _ = run_deterministic_qa(payload(subject="Hey {{${first_name}}}"), CATALOG)
    assert [v.severity for v in violations] == ["warn"]


def test_claims_and_voice() -> None:
    assert codes(payload(preheader="Almost gone in most sizes.")) == {"UNGROUNDED_CLAIM"}
    assert codes(payload(preheader="Free shipping this week.")) == {"UNGROUNDED_CLAIM"}
    assert codes(payload(preheader="Save 20% today.")) == {"UNGROUNDED_CLAIM"}
    military_blue = {
        "products": [
            {"sku": "JD-AJ4-MIL", "name": "AJ4", "price_cents": 19900, "sizes_featured": []}
        ],
        "body_liquid": "Hey {{${first_name} | default: 'there'}}, Military Blue 4s: $199, "
        "down from $235. Save $36 (15% off).",
    }
    assert codes(payload(**military_blue)) == set()
    assert codes(payload(preheader="Dear customer, we are pleased to share.")) == {
        "OFF_BRAND_VOICE"
    }
    assert codes(payload(preheader="Back in stock!!")) == {"OFF_BRAND_VOICE"}
