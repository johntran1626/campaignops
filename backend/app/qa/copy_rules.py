"""Deterministic copy checks: ungrounded claims (scarcity, discounts, policies), voice rules."""

import re
from functools import cache
from pathlib import Path

from backend.app.contract import BrazeCampaignPayload, QACheck, QAViolation
from backend.app.qa.grounding import copy_text, featured_products
from mcp_server.catalog import Catalog

BRAND_VOICE = Path(__file__).resolve().parents[3] / "prompts" / "brand_voice.md"
SUBJECT_MAX = 60

_SCARCITY = re.compile(
    r"almost gone|only \d+ (?:left|pairs?)|selling fast|few left|limited stock|last pairs?", re.I
)
_DISCOUNT = re.compile(r"\d+\s?% off|save \$|save \d+\s?%|on sale|marked down|discount", re.I)
_PCT_OFF = re.compile(r"(?:save )?(\d{1,2})\s?% off|save (\d{1,2})\s?%", re.I)
_POLICY = re.compile(
    r"free shipping|free returns|guaranteed delivery|lowest price|price match", re.I
)


def _v(code: str, severity: str, detail: str) -> QAViolation:
    return QAViolation.model_validate(
        {"code": code, "severity": severity, "detail": detail, "source": "deterministic"}
    )


@cache
def banned_phrases() -> tuple[str, ...]:
    """Bullet list under '## Banned phrases' in prompts/brand_voice.md (quoted strings)."""
    section = BRAND_VOICE.read_text().split("## Banned phrases", 1)[1]
    return tuple(m.lower() for m in re.findall(r'^- "(.+)"$', section, re.M))


def check_claims(
    p: BrazeCampaignPayload, catalog: Catalog
) -> tuple[list[QAViolation], list[QACheck]]:
    text = copy_text(p)
    products = featured_products(p, catalog)
    out: list[QAViolation] = []

    scarcity = _SCARCITY.search(text)
    if scarcity and not any(x.low_stock for x in products):
        out.append(
            _v(
                "UNGROUNDED_CLAIM",
                "block",
                f"Scarcity claim '{scarcity.group(0)}' but no featured product is low stock.",
            )
        )

    on_sale = [x for x in products if x.sale_price_cents is not None]
    discount = _DISCOUNT.search(text)
    if discount and not on_sale:
        out.append(
            _v(
                "UNGROUNDED_CLAIM",
                "block",
                f"Discount claim '{discount.group(0)}' but no featured product is on sale.",
            )
        )
    real_pcts = [
        round((x.price_cents - (x.sale_price_cents or 0)) * 100 / x.price_cents) for x in on_sale
    ]
    for pct in {int(a or b) for a, b in _PCT_OFF.findall(text)}:
        if on_sale and all(abs(pct - real) > 1 for real in real_pcts):
            out.append(
                _v(
                    "UNGROUNDED_CLAIM",
                    "block",
                    f"'{pct}% off' does not match any real discount ({real_pcts}%).",
                )
            )

    out += [
        _v("UNGROUNDED_CLAIM", "block", f"Policy claim '{m.group(0)}' has no data behind it.")
        for m in _POLICY.finditer(text)
    ]
    return out, [QACheck(name="claims_grounded", passed=not out, source="deterministic")]


def check_voice_rules(p: BrazeCampaignPayload) -> tuple[list[QAViolation], list[QACheck]]:
    text = copy_text(p).lower()
    out = [
        _v("OFF_BRAND_VOICE", "block", f"Banned phrase '{phrase}'.")
        for phrase in banned_phrases()
        if phrase in text
    ]
    if "!!" in text:
        out.append(_v("OFF_BRAND_VOICE", "block", "Repeated exclamation marks ('!!')."))
    if len(p.subject) > SUBJECT_MAX:
        out.append(
            _v("OFF_BRAND_VOICE", "warn", f"Subject is {len(p.subject)} chars (max {SUBJECT_MAX}).")
        )
    passed = not any(v.severity == "block" for v in out)
    return out, [QACheck(name="brand_voice_rules", passed=passed, source="deterministic")]
