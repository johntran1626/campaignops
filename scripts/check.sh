#!/usr/bin/env bash
# One command for every free, offline check. No paid API calls here (see evals/run_agent_evals.py).
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n==> %s\n' "$1"; }

step "Python format (ruff format --check)"
uv run --quiet ruff format --check .
step "Python lint (ruff)"
uv run --quiet ruff check .
step "Python types (pyright)"
uv run --quiet pyright --outputjson >/dev/null || uv run --quiet pyright
step "Working files kept out of git"
scripts/check_private.sh
step "File length (max 300 lines)"
scripts/check_lengths.sh
step "Generated files up to date (contract schema, seed SQL)"
uv run --quiet python -m scripts.export_schema --check
uv run --quiet python -m scripts.build_seed --check
step "Offline tests (pytest, paid tests excluded)"
uv run --quiet pytest

if [ -d frontend/node_modules ]; then
  step "Frontend (prettier, eslint, tsc, knip)"
  npm --prefix frontend run --silent check
else
  step "Frontend skipped (run: npm --prefix frontend install)"
fi
printf '\nAll checks passed.\n'
