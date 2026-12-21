-- CampaignOps schema (Supabase Postgres). Run once: psql "$DATABASE_URL" -f supabase/schema.sql
-- RLS is on with no policies: only the server-side connection (DATABASE_URL) can read or write.

create table if not exists products (
  sku              text primary key,
  name             text not null,
  brand            text not null,
  category         text not null check (category in ('sneakers', 'apparel', 'accessories')),
  price_cents      integer not null check (price_cents > 0),
  sale_price_cents integer check (sale_price_cents is null or sale_price_cents < price_cents),
  regions          text[] not null,
  sizes            jsonb not null,          -- {"9": 4, "10": 0, ...} units per size
  tags             text[] not null default '{}',
  release_date     date
);
create index if not exists products_brand_idx on products (lower(brand));

create table if not exists segments (
  id          text primary key,
  name        text not null,
  region      text not null,
  description text not null,
  filters     jsonb not null              -- [{attribute, operator, value}]
);

create table if not exists campaign_drafts (
  id             uuid primary key,
  created_at     timestamptz not null default now(),
  brief          text not null,
  prompt_version text not null,
  model          text not null,
  status         text not null check (status in ('approved', 'quarantined')),
  latency_ms     integer not null,
  usage          jsonb not null,
  payload        jsonb,
  trace          jsonb not null,
  qa             jsonb not null,
  error          text,
  eval_run_id    uuid                      -- set when the draft came from an eval run
);
create index if not exists campaign_drafts_created_idx on campaign_drafts (created_at desc);

create table if not exists quarantine_logs (
  id         bigint generated always as identity primary key,
  draft_id   uuid not null references campaign_drafts (id) on delete cascade,
  created_at timestamptz not null default now(),
  code       text not null,
  severity   text not null,
  source     text not null,
  detail     text not null
);
create index if not exists quarantine_logs_code_idx on quarantine_logs (code);

create table if not exists eval_runs (
  id             uuid primary key,
  created_at     timestamptz not null default now(),
  prompt_version text not null,
  model          text not null,
  summary        jsonb not null             -- EvalRunSummary from backend/app/contract.py
);
create index if not exists eval_runs_created_idx on eval_runs (created_at desc);

alter table products        enable row level security;
alter table segments        enable row level security;
alter table campaign_drafts enable row level security;
alter table quarantine_logs enable row level security;
alter table eval_runs       enable row level security;
