"""Agent loop against a scripted fake Claude client and the real in-memory MCP server."""

from dataclasses import dataclass, field
from typing import Any, cast

import anthropic
import pydantic
import pytest

from backend.app.agent import run_agent
from backend.app.contract import BrazeCampaignPayload
from backend.tests.test_qa_rules import payload
from mcp_server.server import mcp


@dataclass
class Block:
    type: str
    id: str = ""
    name: str = ""
    input: dict[str, Any] = field(default_factory=dict)
    text: str = ""

    def to_dict(self) -> dict[str, Any]:
        if self.type == "tool_use":
            return {"type": "tool_use", "id": self.id, "name": self.name, "input": self.input}
        return {"type": "text", "text": self.text, "parsed_output": "dropped"}


@dataclass
class FakeUsage:
    input_tokens: int = 100
    output_tokens: int = 50
    cache_read_input_tokens: int | None = 0


@dataclass
class FakeResponse:
    stop_reason: str
    content: list[Block]
    parsed_output: BrazeCampaignPayload | None = None
    usage: FakeUsage = field(default_factory=FakeUsage)


class FakeMessages:
    def __init__(self, script: list[FakeResponse | Exception]) -> None:
        self.script = script
        self.requests: list[dict[str, Any]] = []

    async def parse(self, **kwargs: Any) -> FakeResponse:
        self.requests.append(kwargs)
        step = self.script.pop(0)
        if isinstance(step, Exception):
            raise step
        return step


class FakeClient:
    def __init__(self, script: list[FakeResponse | Exception]) -> None:
        self.messages = FakeMessages(script)
        self.beta = self


async def test_loop_calls_mcp_tools_then_returns_payload() -> None:
    final = payload()
    fake = FakeClient(
        [
            FakeResponse("tool_use", [Block("tool_use", "t1", "get_segment_rules", {})]),
            FakeResponse(
                "tool_use",
                [
                    Block("tool_use", "t2", "search_catalog", {"query": "panda", "region": "US"}),
                    Block("tool_use", "t3", "check_inventory", {"skus": ["NK-DUNKL-PANDA"]}),
                ],
            ),
            FakeResponse("end_turn", [Block("text", text="{}")], parsed_output=final),
        ]
    )
    result = await run_agent(
        "push panda dunks",
        "v1.1",
        client=cast(anthropic.AsyncAnthropic, fake),
        model="m",
        server=mcp,
    )
    assert result.error is None and result.payload == final
    assert [t.tool for t in result.trace] == [
        "get_segment_rules",
        "search_catalog",
        "check_inventory",
    ]
    assert result.usage.input_tokens == 300
    last = fake.messages.requests[-1]["messages"]
    assert last[1]["content"][0] == {
        "type": "tool_use",
        "id": "t1",
        "name": "get_segment_rules",
        "input": {},
    }
    assert [r["tool_use_id"] for r in last[4]["content"]] == ["t2", "t3"]


async def test_refusal_is_reported() -> None:
    fake = FakeClient([FakeResponse("refusal", [])])
    result = await run_agent(
        "x" * 20, "v1.0", client=cast(anthropic.AsyncAnthropic, fake), model="m", server=mcp
    )
    assert result.payload is None and result.error is not None and "declined" in result.error


async def test_malformed_payload_json_is_reported_not_raised() -> None:
    with pytest.raises(pydantic.ValidationError) as truncated:
        BrazeCampaignPayload.model_validate_json('{"campaign_name":"x}}}}')
    fake = FakeClient([truncated.value])
    result = await run_agent(
        "x" * 20, "v1.1", client=cast(anthropic.AsyncAnthropic, fake), model="m", server=mcp
    )
    assert result.payload is None and result.error is not None and "malformed" in result.error
