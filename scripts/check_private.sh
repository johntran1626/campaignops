#!/usr/bin/env bash
# Fails if any working file (handoff, decisions, AI tool rules and config, logs) is tracked by git.
# These stay local only. Keep this list in step with the "Working files" block in .gitignore.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Not a git repo yet: skipped."
  exit 0
fi

tracked=$(git ls-files -- CLAUDE.md CLAUDE.local.md GEMINI.md AGENTS.md HANDOFF.md DECISIONS.md \
  FEATURE_MAP.md .claude .codex logs .env ':(glob).env.*' ':!.env.example')
if [ -n "$tracked" ]; then
  echo "Working files are tracked by git and would be pushed:"
  echo "$tracked"
  echo "Fix: git rm --cached <file> (keeps the file on disk), then commit."
  exit 1
fi
echo "No working files tracked."
