"""Catalog grounding checks: segment, SKU, price, stock, region. Pure functions, no I/O."""

import re

from backend.app.contract import BrazeCampaignPayload, QACheck, QAViolation
from mcp_server.catalog import Catalog, Product

_DOLLAR = re.compile(r"\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?")


def _v(code: str, detail: str) -> QAViolation:
    return QAViolation.model_validate(
        {"code": code, "severity": "block", "detail": detail, "source": "deterministic"}
    )


def _check(name: str, passed: bool) -> QACheck:
    return QACheck(name=name, passed=passed, source="deterministic")


def copy_text(p: BrazeCampaignPayload) -> str:
    return "\n".join([p.subject, p.preheader, p.body_liquid])


def dollar_amounts_cents(text: str) -> list[int]:
    out: list[int] = []
    for whole, frac in _DOLLAR.findall(text):
        out.append(int(whole.replace(",", "")) * 100 + (int(frac) if frac else 0))
    return out


def featured_products(p: BrazeCampaignPayload, catalog: Catalog) -> list[Product]:
    by_sku = catalog.by_sku()
    return [by_sku[r.sku] for r in p.products if r.sku in by_sku]


def check_grounding(
    p: BrazeCampaignPayload, catalog: Catalog
) -> tuple[list[QAViolation], list[QACheck]]:
    violations: list[QAViolation] = []
    by_sku = catalog.by_sku()

    segment = catalog.segment(p.segment_id)
    if segment is None:
        violations.append(_v("SEGMENT_NOT_FOUND", f"Unknown segment_id '{p.segment_id}'."))

    missing = [r.sku for r in p.products if r.sku not in by_sku]
    violations += [_v("SKU_NOT_FOUND", f"SKU {sku} is not in the catalog.") for sku in missing]

    price_errors: list[QAViolation] = []
    stock_errors: list[QAViolation] = []
    region_errors: list[QAViolation] = []
    for ref in p.products:
        prod = by_sku.get(ref.sku)
        if prod is None:
            continue
        if ref.price_cents != prod.current_price_cents:
            price_errors.append(
                _v(
                    "PRICE_MISMATCH",
                    f"{ref.sku}: payload price {ref.price_cents}c, catalog current price "
                    f"{prod.current_price_cents}c.",
                )
            )
        if prod.total_units == 0:
            stock_errors.append(_v("OUT_OF_STOCK", f"{ref.sku} is sold out in every size."))
        for size in ref.sizes_featured:
            units = prod.sizes.get(size)
            if units is None:
                stock_errors.append(_v("OUT_OF_STOCK", f"{ref.sku} has no size '{size}'."))
            elif units == 0:
                stock_errors.append(_v("OUT_OF_STOCK", f"{ref.sku} size {size} is sold out."))
        if segment is not None and segment.region not in prod.regions:
            region_errors.append(
                _v(
                    "REGION_BLOCKED",
                    f"{ref.sku} does not ship to {segment.region} (segment {segment.id}); "
                    f"ships to {', '.join(prod.regions)}.",
                )
            )

    products = featured_products(p, catalog)
    allowed = {x.current_price_cents for x in products}
    on_sale = [x for x in products if x.sale_price_cents is not None]
    allowed |= {x.price_cents for x in on_sale}  # strikethrough "was" price
    allowed |= {x.price_cents - x.current_price_cents for x in on_sale}  # "save $36"
    for cents in sorted(set(dollar_amounts_cents(copy_text(p)))):
        if cents not in allowed:
            price_errors.append(
                _v(
                    "PRICE_MISMATCH",
                    f"Copy mentions ${cents / 100:,.2f}, which is not the current (or "
                    "strikethrough, or savings) amount of any featured product.",
                )
            )

    violations += price_errors + stock_errors + region_errors
    checks = [
        _check("segment_exists", segment is not None),
        _check("skus_exist", not missing),
        _check("prices_match_catalog", not price_errors),
        _check("featured_items_in_stock", not stock_errors),
        _check("ships_to_segment_region", not region_errors),
    ]
    return violations, checks
