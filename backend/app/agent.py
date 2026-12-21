"""Campaign agent: a manual tool-use loop over the MCP server's tools, ending in a structured
BrazeCampaignPayload. The loop is hand-written (not the SDK tool runner) so every MCP call lands in
the trace the dashboard shows."""

import json
import time
from dataclasses import dataclass, field
from typing import Any

import anthropic
import pydantic
from fastmcp import Client, FastMCP

from backend.app.contract import BrazeCampaignPayload, PromptVersion, ToolTraceItem, Usage
from backend.app.prompts import system_prompt

MAX_TURNS = 12
FALLBACK_BETA = "server-side-fallback-2026-07-01"


@dataclass
class AgentResult:
    payload: BrazeCampaignPayload | None
    trace: list[ToolTraceItem] = field(default_factory=list)
    usage: Usage = field(default_factory=Usage)
    error: str | None = None


def _add_usage(total: Usage, u: Any) -> None:
    total.input_tokens += u.input_tokens
    total.output_tokens += u.output_tokens
    total.cache_read_input_tokens += u.cache_read_input_tokens or 0


def _echo(block: Any) -> dict[str, Any]:
    """Assistant content block -> request param. Parsed text blocks carry a client-side
    `parsed_output` field that the API does not accept back."""
    data: dict[str, Any] = block.to_dict()
    data.pop("parsed_output", None)
    return data


async def _call_tool(
    mcp_client: Client[Any], step: int, name: str, args: dict[str, Any]
) -> tuple[ToolTraceItem, dict[str, Any]]:
    started = time.perf_counter()
    res = await mcp_client.call_tool(name, args, raise_on_error=False)
    latency = int((time.perf_counter() - started) * 1000)
    if res.structured_content is not None:
        result: Any = res.structured_content
    else:
        result = "\n".join(getattr(c, "text", "") for c in res.content)
    trace = ToolTraceItem.model_validate(
        {
            "step": step,
            "tool": name,
            "args": args,
            "result": result,
            "latency_ms": latency,
            "is_error": res.is_error,
        }
    )
    content = result if isinstance(result, str) else json.dumps(result)
    return trace, {
        "type": "tool_result",
        "tool_use_id": "",
        "content": content,
        "is_error": res.is_error,
    }


async def run_agent(
    brief: str,
    version: PromptVersion,
    *,
    client: anthropic.AsyncAnthropic,
    model: str,
    server: FastMCP,
) -> AgentResult:
    result = AgentResult(payload=None)
    async with Client(server) as mcp_client:
        tools: list[Any] = [
            {"name": t.name, "description": t.description or "", "input_schema": t.input_schema}
            for t in await mcp_client.list_tools()
        ]
        messages: list[Any] = [
            {
                "role": "user",
                "content": f"Campaign brief from the marketer:\n<brief>\n{brief}\n</brief>",
            }
        ]
        for _ in range(MAX_TURNS):
            try:
                response = await client.beta.messages.parse(
                    model=model,
                    max_tokens=16000,
                    system=system_prompt(version),
                    tools=tools,
                    messages=messages,
                    output_format=BrazeCampaignPayload,
                    output_config={"effort": "medium"},
                    cache_control={"type": "ephemeral"},
                    betas=[FALLBACK_BETA],
                    fallbacks="default",
                )
            except pydantic.ValidationError:
                # The SDK parses the final text itself and raises on malformed or truncated JSON,
                # before stop_reason can be checked. Report it like any other missing payload.
                result.error = "The model returned malformed or truncated payload JSON."
                return result
            _add_usage(result.usage, response.usage)

            if response.stop_reason == "tool_use":
                messages.append(
                    {"role": "assistant", "content": [_echo(b) for b in response.content]}
                )
                tool_results: list[dict[str, Any]] = []
                for block in response.content:
                    if block.type != "tool_use":
                        continue
                    trace, tool_result = await _call_tool(
                        mcp_client, len(result.trace) + 1, block.name, dict(block.input)
                    )
                    tool_result["tool_use_id"] = block.id
                    result.trace.append(trace)
                    tool_results.append(tool_result)
                messages.append({"role": "user", "content": tool_results})
                continue

            if response.stop_reason == "refusal":
                result.error = "The model declined this brief (refusal)."
            elif response.stop_reason == "max_tokens":
                result.error = "The model ran out of output tokens before finishing."
            elif response.parsed_output is None:
                result.error = f"No valid payload returned (stop_reason={response.stop_reason})."
            else:
                result.payload = response.parsed_output
            return result

    result.error = f"Stopped after {MAX_TURNS} turns without a final payload."
    return result
