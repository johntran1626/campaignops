"""FastAPI app. Run locally: uv run uvicorn backend.app.main:app --reload"""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import UUID

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.app.contract import (
    CampaignBriefRequest,
    CampaignRunResponse,
    CampaignSummary,
    EvalRunSummary,
    HealthResponse,
)
from backend.app.deps import build_services
from backend.app.service import AgentUnavailableError, generate_campaign

logging.basicConfig(level=logging.INFO)
services = build_services()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    if services.client is not None:
        await services.client.close()


app = FastAPI(title="CampaignOps API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=services.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        catalog_source=services.catalog.source.kind,
        store=services.store.kind,
        model=services.model,
    )


@app.post("/api/campaigns/generate")
async def generate(req: CampaignBriefRequest) -> CampaignRunResponse:
    try:
        run = await generate_campaign(services, req)
    except AgentUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    await asyncio.to_thread(services.store.save_run, run)
    return run


@app.get("/api/campaigns")
async def list_campaigns(limit: int = Query(20, ge=1, le=100)) -> list[CampaignSummary]:
    return await asyncio.to_thread(services.store.list_runs, limit)


@app.get("/api/campaigns/{run_id}")
async def get_campaign(run_id: UUID) -> CampaignRunResponse:
    run = await asyncio.to_thread(services.store.get_run, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Campaign run not found.")
    return run


@app.get("/api/evals/runs")
async def list_eval_runs(limit: int = Query(20, ge=1, le=100)) -> list[EvalRunSummary]:
    return await asyncio.to_thread(services.store.list_eval_runs, limit)
