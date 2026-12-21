"""One campaign run: agent -> QA gate -> persist."""

import time
import uuid
from datetime import UTC, datetime

from backend.app.agent import run_agent
from backend.app.contract import CampaignBriefRequest, CampaignRunResponse, QAEvalResult
from backend.app.deps import Services
from backend.app.qa import run_qa
from mcp_server.server import mcp


class AgentUnavailableError(RuntimeError):
    """No Claude client configured (ANTHROPIC_API_KEY missing)."""


async def generate_campaign(services: Services, req: CampaignBriefRequest) -> CampaignRunResponse:
    if services.client is None:
        raise AgentUnavailableError("ANTHROPIC_API_KEY is not set on the server.")
    started = time.perf_counter()
    agent = await run_agent(
        req.brief, req.prompt_version, client=services.client, model=services.model, server=mcp
    )
    usage = agent.usage
    if agent.payload is None:
        qa = QAEvalResult(status="quarantined", violations=[], checks=[], brand_voice_score=None)
    else:
        qa, judge_usage = await run_qa(agent.payload, services.catalog, services.judge)
        usage.input_tokens += judge_usage.input_tokens
        usage.output_tokens += judge_usage.output_tokens
    return CampaignRunResponse(
        run_id=uuid.uuid4(),
        created_at=datetime.now(UTC),
        brief=req.brief,
        prompt_version=req.prompt_version,
        model=services.model,
        latency_ms=int((time.perf_counter() - started) * 1000),
        usage=usage,
        trace=agent.trace,
        payload=agent.payload,
        qa=qa,
        error=agent.error,
    )
