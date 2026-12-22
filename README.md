# CampaignOps AI

An AI agent for lifecycle/CRM teams. You give it a campaign brief written the way marketers actually
write them. It writes a **Braze-ready email campaign** using only catalog data it looked up itself, then
runs a **pre-send QA gate** before anything can go out. Drafts that fail are quarantined with the exact
reasons. Every run is logged, so prompt versions can be compared on the same eval suite.

> Unaffiliated demo. The sneaker/streetwear catalog, prices and stock are invented.

```
brief ──► Claude agent ──MCP──► search_catalog / check_inventory / get_segment_rules ──► Postgres catalog
              │
              ▼
     BrazeCampaignPayload (structured output: Liquid copy + segment filters + products)
              │
              ▼
   Pre-send QA gate ── deterministic: SKU, price, stock, region, Liquid syntax, claims, banned phrases
              │       └ LLM judge (cheap model): brand voice score
              ▼
   approved │ quarantined (+ violation codes) ──► campaign_drafts, quarantine_logs, eval_runs
```

## What's in the repo

| Path | What it is |
|---|---|
| `mcp_server/` | FastMCP server with 3 tools over the catalog (Postgres, or the YAML seed when offline). Runs standalone over stdio, or in-process inside the API. |
| `backend/` | FastAPI app: a hand-written Claude tool-use loop (so every MCP call shows up in the trace), the QA gate, and storage. |
| `prompts/` | Versioned system prompts (`v1.0` baseline, `v1.1` refined), the brand voice guide and the written QA policy. |
| `evals/` | 79 deterministic QA cases (free, run in CI) and 43 messy agent briefs with traps (paid, compares prompt versions). |
| `frontend/` | Next.js app: write a brief, see the agent's catalog lookups, the email, and the QA verdict; a Tests page shows the latest agent test results. |
| `supabase/` | Schema, and the seed catalog (45 SKUs, 8 segments) with deliberate edge cases. |
| `n8n/` | Self-hosted n8n workflow: a brief form → the live API → the verdict posted to Slack. |
| `contracts/` | JSON Schema generated from the Pydantic models. The frontend's TypeScript types are generated from it. |

## Design choices

- **Facts come from tools, and code checks them.** Prices, stock, regions and Liquid syntax are
  checked by plain Python against the catalog, never by asking a model. The LLM judge only scores
  tone, which code can't check reliably.
- **Structured output end to end.** The agent's final answer is validated against
  `BrazeCampaignPayload`. The same Pydantic models generate the frontend types, so the API and the UI
  can't drift apart.
- **Traps on purpose.** The seed catalog has sold-out grails, sold-out popular sizes, sale prices,
  region-locked items and lookalike SKUs (GS vs adult, Low vs Low OG). The eval briefs try to bait the
  agent into using them.
- **Prompt changes are measured.** `evals/run_agent_evals.py` runs every brief through the agent and
  reports accuracy, grounding rate, latency and cost. The live app always uses the best prompt (v1.1);
  older prompt files stay in `prompts/` only as development history.

## Run it locally

```bash
uv sync                                   # Python 3.12 deps
cp .env.example .env                      # add ANTHROPIC_API_KEY; DATABASE_URL optional
uv run uvicorn backend.app.main:app --reload --port 8000

cd frontend && npm install
cp .env.example .env.local
npm run dev                               # http://localhost:3000
```

With no `DATABASE_URL`, the catalog comes from `supabase/seed/catalog.yaml` and runs are kept in memory.

**Database (Supabase):** run `supabase/schema.sql` then `supabase/seed.sql` in the SQL editor (or
`psql "$DATABASE_URL" -f ...`). Use the **Session pooler** connection string for `DATABASE_URL`.

**MCP server on its own** (e.g. for Claude Desktop): `uv run python -m mcp_server.server`

## Checks and evals

```bash
scripts/check.sh                          # format, lint, types, dead code, file length, offline tests
uv run python -m evals.run_agent_evals    # paid: v1.0 vs v1.1 on all agent briefs
uv run python -m evals.run_agent_evals --limit 3 --versions v1.1   # quick paid smoke run
```

`check.sh` runs ruff, pyright, pytest (96 tests, including all 79 QA cases), plus prettier, ESLint
(no `any`, max 300 lines per file), `tsc --strict` and knip. It also fails if the generated schema, seed
SQL or TS types are stale. CI runs it on every push. The paid eval runs only when started by hand
(Actions → evals → Run workflow).

## n8n workflow (brief → Slack verdict)

`n8n/campaign_brief_to_slack.json` wires the API into a team workflow with no app changes:
form trigger (the brief) → `POST /api/campaigns/generate` → a Code node reads the QA verdict → Slack incoming
webhook (approved, held back with the blocking violation codes, or spend limit hit) → the verdict shown on the
form's thank-you page. The input is a form rather than a Slack message because Slack can only call a public
URL, and this n8n runs on a laptop.

```bash
# n8n/.env (gitignored): CAMPAIGNOPS_API_URL, CAMPAIGNOPS_SITE_URL, SLACK_WEBHOOK_URL
./n8n/start.sh    # Docker; imports the workflow, then open http://localhost:5678
```

## Deploy

- **API → Render:** Docker web service from `render.yaml` (`ANTHROPIC_API_KEY`, `DATABASE_URL`,
  `CORS_ORIGINS` set as secrets). The MCP server runs in-process in the same container.
- **Dashboard → Vercel:** root directory `frontend`, `NEXT_PUBLIC_API_BASE_URL` = the Render URL.
- **Database → Supabase** free tier.
