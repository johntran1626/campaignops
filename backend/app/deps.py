"""Settings and shared services, built once at startup from environment variables."""

import os
from dataclasses import dataclass

import anthropic

from backend.app.limits import DemoLimiter
from backend.app.qa.judge import BrandVoiceJudge
from backend.app.store import MemoryStore, PostgresStore, Store
from mcp_server.catalog import Catalog
from mcp_server.server import catalog as mcp_catalog


@dataclass
class Services:
    catalog: Catalog
    store: Store
    client: anthropic.AsyncAnthropic | None
    judge: BrandVoiceJudge | None
    model: str
    cors_origins: list[str]
    limiter: DemoLimiter
    client_ip_header: str


def build_services() -> Services:
    model = os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")
    judge_model = os.environ.get("JUDGE_MODEL", "claude-haiku-5-5")
    dsn = os.environ.get("DATABASE_URL", "").strip()
    store: Store = PostgresStore(dsn) if dsn else MemoryStore()
    client = anthropic.AsyncAnthropic() if os.environ.get("ANTHROPIC_API_KEY") else None
    origins = os.environ.get("CORS_ORIGINS", "http://localhost:3000")
    return Services(
        catalog=mcp_catalog,
        store=store,
        client=client,
        judge=BrandVoiceJudge(client, judge_model) if client else None,
        model=model,
        cors_origins=[o.strip() for o in origins.split(",") if o.strip()],
        limiter=DemoLimiter(
            per_visitor_per_day=int(os.environ.get("DEMO_BRIEFS_PER_VISITOR_PER_DAY", "15")),
            site_per_day=int(os.environ.get("DEMO_BRIEFS_PER_DAY", "80")),
        ),
        # Header a trusted proxy sets to the visitor's IP (Render/Cloudflare: true-client-ip).
        # Empty means use the direct connection address; never trust a header a client could set.
        client_ip_header=os.environ.get("CLIENT_IP_HEADER", "").strip().lower(),
    )
