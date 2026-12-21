from fastmcp import Client

from mcp_server.server import mcp


async def test_lists_three_tools() -> None:
    async with Client(mcp) as client:
        names = sorted(t.name for t in await client.list_tools())
    assert names == ["check_inventory", "get_segment_rules", "search_catalog"]


async def test_search_filters_on_sale_and_region() -> None:
    async with Client(mcp) as client:
        res = await client.call_tool("search_catalog", {"on_sale_only": True, "region": "JP"})
    data = res.structured_content
    assert data is not None and data["count"] > 0
    for item in data["results"]:
        assert item["on_sale"] and "JP" in item["ships_to"]


async def test_inventory_flags_sold_out_and_region() -> None:
    async with Client(mcp) as client:
        res = await client.call_tool(
            "check_inventory", {"skus": ["JD-AJ4-BRCAT", "JD-AJ3-WHCEM", "NOPE"], "region": "EU"}
        )
    assert res.structured_content is not None
    black_cat, cement, missing = res.structured_content["items"]
    assert black_cat["total_units"] == 0 and black_cat["sizes_in_stock"] == {}
    assert cement["ships_to_region"] is False
    assert missing == {"sku": "NOPE", "found": False}


async def test_segment_lookup() -> None:
    async with Client(mcp) as client:
        listing = await client.call_tool("get_segment_rules", {})
        one = await client.call_tool("get_segment_rules", {"segment_id": "seg_eu_runners"})
    assert listing.structured_content is not None
    assert len(listing.structured_content["segments"]) == 8
    assert one.structured_content is not None and one.structured_content["region"] == "EU"
