#!/usr/bin/env bash
# Start self-hosted n8n in Docker with the CampaignOps workflow imported.
# Usage: ./n8n/start.sh   then open http://localhost:5678
set -euo pipefail
cd "$(dirname "$0")"

ENV_FILE=${ENV_FILE:-.env}
if [ ! -f "$ENV_FILE" ]; then
  cat >&2 <<'MSG'
Missing n8n/.env (gitignored). Create it with these three lines (no API keys go here):
CAMPAIGNOPS_API_URL=https://campaignops-api.onrender.com
CAMPAIGNOPS_SITE_URL=https://campaignops-blond.vercel.app
SLACK_WEBHOOK_URL=<Slack app > Incoming Webhooks > webhook URL>
MSG
  exit 1
fi

IMAGE=docker.n8n.io/n8nio/n8n:latest
NAME=campaignops-n8n

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -p 5678:5678 \
  -v campaignops_n8n_data:/home/node/.n8n \
  -v "$PWD":/workflows:ro \
  --env-file "$ENV_FILE" \
  -e N8N_BLOCK_ENV_ACCESS_IN_NODE=false \
  -e GENERIC_TIMEZONE=America/Los_Angeles \
  "$IMAGE" >/dev/null

wait_up() { until curl -fs http://localhost:5678/healthz >/dev/null; do sleep 2; done; }
wait_up
docker exec "$NAME" n8n import:workflow --input=/workflows/campaign_brief_to_slack.json >/dev/null
docker exec "$NAME" n8n publish:workflow --id=cmpgnOpsBrief01 >/dev/null 2>&1
docker restart "$NAME" >/dev/null && wait_up
echo "Form: http://localhost:5678/form/campaign-brief"
echo "n8n is up: http://localhost:5678  (first visit asks you to create a local owner account)"
