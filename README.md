# CampaignOps AI

An AI agent for lifecycle/CRM teams. You give it a campaign brief written the way marketers actually
write them. It writes a **Braze-ready email campaign** using only catalog data it looked up itself, then
runs a **pre-send QA gate** before anything can go out. Drafts that fail are quarantined with the exact
reasons. Every run is logged, so prompt versions can be compared on the same eval suite.

**Live demo:** https://campaignops-blond.vercel.app

> Unaffiliated demo. The sneaker/streetwear catalog, prices and stock are invented.

**Held back.** The brief asks for "almost gone" and free shipping on a sneaker that is sold out. The agent
leaves out the claims the catalog can't back up, still features the product the marketer named, and the
QA gate blocks the send with `OUT_OF_STOCK`.

![A run held back from sending: tool steps on the left, email preview in the middle, OUT_OF_STOCK verdict on the right](docs/run-held-back.png)

**Approved.** A sale brief: the price comes from `check_inventory`, not from the brief, and all 9 checks pass.

![An approved run: sale price from the catalog, 9 of 9 checks passed](docs/run-approved.png)

The same run as Braze-ready Liquid and segment filters, each with a copy button:

![Liquid tab and Segment JSON tab for the approved run](docs/liquid-and-segment.png)

**From Slack.** A brief posted in a channel gets the verdict in its thread (via n8n, below), with a link
that opens the run. Approved on the left, held back on the right:

![Two Slack threads side by side: the Military Blue brief approved, and the Black Cat brief held back with OUT_OF_STOCK](docs/slack-threads.png)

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
| `n8n/` | Self-hosted n8n workflows: a brief posted in Slack (or a form) → the live API → the verdict in the Slack thread. |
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
  reports accuracy, grounding rate, latency and cost. The live app always uses the best prompt (v1.2);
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

## n8n workflows (brief in Slack → verdict in the thread)

Three workflows in `n8n/`, no app changes needed:

- `slack_brief_to_thread.json`: a marketer posts a brief in a Slack channel the bot is in → n8n replies in the
  thread right away ("On it"), runs the brief, then replies with the verdict: approved, or held back with the
  blocking violation codes, plus a link that opens the run (email preview, Liquid, segment JSON).
- `brief_form_to_slack.json`: the same from an n8n form; the verdict goes to a channel webhook and the form page.
- `run_brief.json`: the shared sub-workflow both call: wake the free API (it returns 503 while it starts),
  `POST /api/campaigns/generate`, turn the QA result into Slack text.

Slack only delivers events to a public URL, so `start.sh` opens a free Cloudflare quick tunnel to the local n8n
and prints the Request URL for the Slack app's Event Subscriptions (it changes on each start).

```bash
# n8n/.env (gitignored): CAMPAIGNOPS_API_URL, CAMPAIGNOPS_SITE_URL, SLACK_WEBHOOK_URL,
#                        SLACK_BOT_TOKEN, SLACK_SIGNING_SECRET (Slack app scopes: chat:write,
#                        channels:history, channels:read, incoming-webhook; event: message.channels)
./n8n/start.sh    # Docker; imports and publishes the workflows, then open http://localhost:5678
```

## Deploy

- **API → Render:** Docker web service from `render.yaml` (`ANTHROPIC_API_KEY`, `DATABASE_URL`,
  `CORS_ORIGINS` set as secrets). The MCP server runs in-process in the same container.
- **Dashboard → Vercel:** root directory `frontend`, `NEXT_PUBLIC_API_BASE_URL` = the Render URL.
- **Database → Supabase** free tier.
