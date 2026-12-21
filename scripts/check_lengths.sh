#!/usr/bin/env bash
# Fails on any source file (.py .ts .tsx) over 300 lines.
# Exempt: dependencies/build output and generated files (*.gen.ts). Data files (.sql .yaml .json) are not checked.
set -euo pipefail
cd "$(dirname "$0")/.."
MAX=300
fail=0
while IFS= read -r f; do
  n=$(wc -l < "$f" | tr -d ' ')
  if [ "$n" -gt "$MAX" ]; then echo "  $f: $n lines (max $MAX)"; fail=1; fi
done < <(find . \( -path ./.venv -o -path '*/node_modules' -o -path '*/.next' -o -path ./.git \) -prune -o \
           -type f \( -name '*.py' -o -name '*.ts' -o -name '*.tsx' \) ! -name '*.gen.ts' ! -name '*.d.ts' -print)
if [ "$fail" -ne 0 ]; then echo "Split the files above."; exit 1; fi
echo "  ok"
