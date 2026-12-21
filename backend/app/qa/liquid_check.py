"""Braze Liquid validation: parsing, balanced delimiters, known filters, allowed variables."""

import re

import liquid
from liquid.exceptions import LiquidError

from backend.app.contract import BrazeCampaignPayload, QACheck, QAViolation

PROFILE_FIELDS = {"first_name", "last_name", "email_address", "country", "language"}
CUSTOM_ATTRIBUTES = {"favorite_brand", "shoe_size", "loyalty_tier", "last_viewed_sku"}

_BRAZE_ATTR = re.compile(r"custom_attribute\.\$\{(\w+)\}")
_BRAZE_FIELD = re.compile(r"\$\{(\w+)\}")
_OUTPUT_TAG = re.compile(r"\{\{(.*?)\}\}", re.S)
_ENV = liquid.Environment()


def _v(severity: str, detail: str) -> QAViolation:
    return QAViolation.model_validate(
        {"code": "LIQUID_SYNTAX", "severity": severity, "detail": detail, "source": "deterministic"}
    )


def _to_standard_liquid(src: str) -> str:
    """Braze `${first_name}` / `custom_attribute.${x}` -> plain Liquid paths for the parser."""
    return _BRAZE_FIELD.sub(r"\1", _BRAZE_ATTR.sub(r"custom_attribute.\1", src))


def check_field(label: str, src: str) -> list[QAViolation]:
    out: list[QAViolation] = []
    if src.count("{{") != src.count("}}") or src.count("{%") != src.count("%}"):
        return [_v("block", f"{label}: unbalanced Liquid delimiters ({{{{ }}}} or {{% %}}).")]
    try:
        template = _ENV.parse(_to_standard_liquid(src))
    except LiquidError as exc:
        first_line = str(exc).splitlines()[0]
        return [_v("block", f"{label}: Liquid does not parse ({first_line}).")]

    unknown_filters = sorted(set(template.filter_names()) - set(_ENV.filters))
    if unknown_filters:
        out.append(_v("block", f"{label}: unknown filter(s) {', '.join(unknown_filters)}."))

    braze_fields = set(_BRAZE_FIELD.findall(_BRAZE_ATTR.sub("", src)))
    braze_attrs = set(_BRAZE_ATTR.findall(src))
    for path in template.global_variable_paths():
        root, _, rest = path.partition(".")
        if root == "custom_attribute":
            if rest not in CUSTOM_ATTRIBUTES:
                out.append(_v("block", f"{label}: custom attribute '{rest}' is not allowed."))
            elif rest not in braze_attrs:
                out.append(_v("block", f"{label}: write custom_attribute.${{{rest}}} (Braze)."))
        elif root in PROFILE_FIELDS:
            if root not in braze_fields:
                out.append(_v("block", f"{label}: write ${{{root}}} (Braze syntax), not {root}."))
        else:
            out.append(_v("block", f"{label}: unknown variable '{path}'."))

    for expr in _OUTPUT_TAG.findall(src):
        if "${" in expr and "default" not in expr:
            out.append(_v("warn", f"{label}: '{{{{{expr.strip()}}}}}' has no default filter."))
    return out


def check_liquid(p: BrazeCampaignPayload) -> tuple[list[QAViolation], list[QACheck]]:
    violations: list[QAViolation] = []
    for label, src in (("subject", p.subject), ("preheader", p.preheader), ("body", p.body_liquid)):
        violations += check_field(label, src)
    passed = not any(v.severity == "block" for v in violations)
    return violations, [QACheck(name="liquid_valid", passed=passed, source="deterministic")]
