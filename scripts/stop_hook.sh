#!/usr/bin/env bash
# Claude Code Stop hook: runs check.sh. Exit 2 is the only code that blocks the turn from ending,
# so a failure prints the tail of the log to stderr (Claude reads it) and exits 2.
cd "$(dirname "$0")/.."
mkdir -p logs
if scripts/check.sh > logs/check.log 2>&1; then
  exit 0
fi
{ echo "scripts/check.sh failed. Fix the cause, then finish. Last lines of logs/check.log:"; tail -40 logs/check.log; } >&2
exit 2
