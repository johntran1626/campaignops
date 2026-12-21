"""CampaignOps MCP server: catalog, inventory and segment tools for the campaign agent.

Run standalone (stdio, e.g. for Claude Desktop):  uv run python -m mcp_server.server
The backend mounts the same server in-process through fastmcp's in-memory client."""

from typing import Any

from fastmcp import FastMCP

from mcp_server.catalog import Catalog, Product, load_catalog

catalog = Catalog(load_catalog())

mcp = FastMCP(
    "campaignops-catalog",
    instructions=(
        "Mock sneaker/streetwear catalog. Prices are USD. Always confirm stock and region with "
        "check_inventory before featuring a product in a campaign."
    ),
)


def _usd(cents: int) -> str:
    return f"${cents / 100:,.2f}"


def _summary(p: Product) -> dict[str, Any]:
    return {
        "sku": p.sku,
        "name": p.name,
        "brand": p.brand,
        "category": p.category,
        "current_price": _usd(p.current_price_cents),
        "current_price_cents": p.current_price_cents,
        "on_sale": p.sale_price_cents is not None,
        "list_price": _usd(p.price_cents),
        "ships_to": p.regions,
        "in_stock": p.total_units > 0,
        "tags": p.tags,
    }


@mcp.tool
def search_catalog(
    query: str = "",
    brand: str | None = None,
    category: str | None = None,
    max_price_usd: float | None = None,
    on_sale_only: bool = False,
    in_stock_only: bool = False,
    region: str | None = None,
    limit: int = 8,
) -> dict[str, Any]:
    """Search the catalog by keywords (name, brand, tags, SKU) and filters.

    category is one of sneakers, apparel, accessories. region is a ship-to code: US, CA, UK, EU, JP.
    Returns product summaries; use check_inventory for per-size stock before featuring a product."""
    max_cents = round(max_price_usd * 100) if max_price_usd is not None else None
    results = catalog.search(
        query, brand, category, max_cents, on_sale_only, in_stock_only, region, limit
    )
    return {"count": len(results), "results": [_summary(p) for p in results]}


@mcp.tool
def check_inventory(skus: list[str], region: str | None = None) -> dict[str, Any]:
    """Per-size stock, the exact current price, and ship-to eligibility for up to 10 SKUs.

    low_stock is true only when 5 or fewer units remain in total: the only case where scarcity
    copy ("almost gone") is truthful. ships_to_region is null when no region is given."""
    items: list[dict[str, Any]] = []
    for sku in skus[:10]:
        p = catalog.get(sku)
        if p is None:
            items.append({"sku": sku, "found": False})
            continue
        items.append(
            {
                **_summary(p),
                "found": True,
                "sizes_in_stock": {s: n for s, n in p.sizes.items() if n > 0},
                "sold_out_sizes": [s for s, n in p.sizes.items() if n == 0],
                "total_units": p.total_units,
                "low_stock": p.low_stock,
                "ships_to_region": (region.upper() in p.regions) if region else None,
            }
        )
    return {"items": items}


@mcp.tool
def get_segment_rules(segment_id: str | None = None) -> dict[str, Any]:
    """Audience segments with their Braze filter rules and ship-to region.

    With no segment_id, lists every segment (id, name, region, description) so you can pick one."""
    if segment_id is None:
        return {
            "segments": [
                {"id": s.id, "name": s.name, "region": s.region, "description": s.description}
                for s in catalog.source.segments()
            ]
        }
    seg = catalog.segment(segment_id)
    if seg is None:
        return {"found": False, "segment_id": segment_id}
    return {"found": True, **seg.model_dump()}


if __name__ == "__main__":
    mcp.run()
