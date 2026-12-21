"""Persistence for campaign drafts, quarantine logs and eval runs.
PostgresStore when DATABASE_URL is set (Supabase); MemoryStore otherwise (dev, tests)."""

from datetime import datetime
from typing import Any, Literal, Protocol
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb

from backend.app.contract import CampaignRunResponse, CampaignSummary, EvalRunSummary


def summarize(run: CampaignRunResponse) -> CampaignSummary:
    return CampaignSummary(
        run_id=run.run_id,
        created_at=run.created_at,
        prompt_version=run.prompt_version,
        status=run.qa.status,
        subject=run.payload.subject if run.payload else None,
        violation_codes=sorted({v.code for v in run.qa.violations}),
        latency_ms=run.latency_ms,
    )


class Store(Protocol):
    kind: Literal["postgres", "memory"]

    def save_run(self, run: CampaignRunResponse, eval_run_id: UUID | None = None) -> None: ...
    def list_runs(self, limit: int) -> list[CampaignSummary]: ...
    def get_run(self, run_id: UUID) -> CampaignRunResponse | None: ...
    def save_eval_run(self, summary: EvalRunSummary) -> None: ...
    def list_eval_runs(self, limit: int) -> list[EvalRunSummary]: ...
    def count_user_runs_since(self, since: datetime) -> int: ...


class MemoryStore:
    kind: Literal["postgres", "memory"] = "memory"

    def __init__(self) -> None:
        self._runs: dict[UUID, tuple[CampaignRunResponse, UUID | None]] = {}
        self._evals: list[EvalRunSummary] = []

    def save_run(self, run: CampaignRunResponse, eval_run_id: UUID | None = None) -> None:
        self._runs[run.run_id] = (run, eval_run_id)

    def list_runs(self, limit: int) -> list[CampaignSummary]:
        runs = [r for r, ev in self._runs.values() if ev is None]
        runs.sort(key=lambda r: r.created_at, reverse=True)
        return [summarize(r) for r in runs[:limit]]

    def get_run(self, run_id: UUID) -> CampaignRunResponse | None:
        found = self._runs.get(run_id)
        return found[0] if found else None

    def save_eval_run(self, summary: EvalRunSummary) -> None:
        self._evals.append(summary)

    def list_eval_runs(self, limit: int) -> list[EvalRunSummary]:
        return sorted(self._evals, key=lambda e: e.created_at, reverse=True)[:limit]

    def count_user_runs_since(self, since: datetime) -> int:
        return sum(1 for r, ev in self._runs.values() if ev is None and r.created_at >= since)


class PostgresStore:
    kind: Literal["postgres", "memory"] = "postgres"

    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    def _connect(self) -> psycopg.Connection[tuple[Any, ...]]:
        return psycopg.connect(self._dsn, prepare_threshold=None, autocommit=False)

    def save_run(self, run: CampaignRunResponse, eval_run_id: UUID | None = None) -> None:
        data = run.model_dump(mode="json")
        with self._connect() as conn:
            conn.execute(
                """insert into campaign_drafts (id, created_at, brief, prompt_version, model,
                   status, latency_ms, usage, payload, trace, qa, error, eval_run_id)
                   values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    run.run_id,
                    run.created_at,
                    run.brief,
                    run.prompt_version,
                    run.model,
                    run.qa.status,
                    run.latency_ms,
                    Jsonb(data["usage"]),
                    Jsonb(data["payload"]) if run.payload else None,
                    Jsonb(data["trace"]),
                    Jsonb(data["qa"]),
                    run.error,
                    eval_run_id,
                ),
            )
            for v in run.qa.violations:
                if v.severity == "block":
                    conn.execute(
                        """insert into quarantine_logs (draft_id, code, severity, source, detail)
                           values (%s,%s,%s,%s,%s)""",
                        (run.run_id, v.code, v.severity, v.source, v.detail),
                    )

    def list_runs(self, limit: int) -> list[CampaignSummary]:
        with self._connect() as conn:
            rows = conn.execute(
                """select id, created_at, brief, prompt_version, model, latency_ms, usage,
                          payload, trace, qa, error
                   from campaign_drafts where eval_run_id is null
                   order by created_at desc limit %s""",
                (limit,),
            ).fetchall()
        return [summarize(_row_to_run(r)) for r in rows]

    def count_user_runs_since(self, since: datetime) -> int:
        with self._connect() as conn:
            row = conn.execute(
                """select count(*) from campaign_drafts
                   where eval_run_id is null and created_at >= %s""",
                (since,),
            ).fetchone()
        return int(row[0]) if row else 0

    def get_run(self, run_id: UUID) -> CampaignRunResponse | None:
        with self._connect() as conn:
            row = conn.execute(
                """select id, created_at, brief, prompt_version, model, latency_ms, usage,
                          payload, trace, qa, error
                   from campaign_drafts where id = %s""",
                (run_id,),
            ).fetchone()
        return _row_to_run(row) if row else None

    def save_eval_run(self, summary: EvalRunSummary) -> None:
        with self._connect() as conn:
            conn.execute(
                "insert into eval_runs (id, created_at, prompt_version, model, summary) "
                "values (%s,%s,%s,%s,%s)",
                (
                    summary.run_id,
                    summary.created_at,
                    summary.prompt_version,
                    summary.model,
                    Jsonb(summary.model_dump(mode="json")),
                ),
            )

    def list_eval_runs(self, limit: int) -> list[EvalRunSummary]:
        with self._connect() as conn:
            rows = conn.execute(
                "select summary from eval_runs order by created_at desc limit %s", (limit,)
            ).fetchall()
        return [EvalRunSummary.model_validate(r[0]) for r in rows]


def _row_to_run(row: tuple[object, ...]) -> CampaignRunResponse:
    keys = (
        "run_id",
        "created_at",
        "brief",
        "prompt_version",
        "model",
        "latency_ms",
        "usage",
        "payload",
        "trace",
        "qa",
        "error",
    )
    return CampaignRunResponse.model_validate(dict(zip(keys, row, strict=True)))
