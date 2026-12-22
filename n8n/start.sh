#!/usr/bin/env bash
# Start self-hosted n8n in Docker with the CampaignOps workflows imported and published.
# Usage: ./n8n/start.sh   then open http://localhost:5678
# With SLACK_BOT_TOKEN + SLACK_SIGNING_SECRET in n8n/.env it also opens a free Cloudflare quick tunnel
# so Slack can deliver channel messages, and prints the Request URL to paste into the Slack app.
set -euo pipefail
cd "$(dirname "$0")"

ENV_FILE=${ENV_FILE:-.env}
if [ ! -f "$ENV_FILE" ]; then
  cat >&2 <<'MSG'
Missing n8n/.env (gitignored). Create it with (no Anthropic or database keys go here):
CAMPAIGNOPS_API_URL=https://campaignops-api.onrender.com
CAMPAIGNOPS_SITE_URL=https://campaignops-blond.vercel.app
SLACK_WEBHOOK_URL=<Slack app > Incoming Webhooks > webhook URL>
# Optional, for briefs posted in Slack:
SLACK_BOT_TOKEN=<Slack app > OAuth & Permissions > Bot User OAuth Token>
SLACK_SIGNING_SECRET=<Slack app > Basic Information > Signing Secret>
MSG
  exit 1
fi

IMAGE=docker.n8n.io/n8nio/n8n:latest
NAME=campaignops-n8n
TUNNEL=campaignops-tunnel
SLACK_WEBHOOK_ID=4c1b8f0e-6a2d-4e57-9b3a-2f7d1c9e5a10

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- || true; }
SLACK_INPUT=no
if [ -n "$(env_value SLACK_BOT_TOKEN)" ] && [ -n "$(env_value SLACK_SIGNING_SECRET)" ]; then SLACK_INPUT=yes; fi

PUBLIC_URL=""
docker rm -f "$TUNNEL" >/dev/null 2>&1 || true
if [ "$SLACK_INPUT" = yes ]; then
  docker pull -q cloudflare/cloudflared:latest >/dev/null
  docker run -d --name "$TUNNEL" cloudflare/cloudflared:latest \
    tunnel --no-autoupdate --url http://host.docker.internal:5678 >/dev/null
  for _ in $(seq 1 30); do
    PUBLIC_URL=$(docker logs "$TUNNEL" 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | head -1 || true)
    [ -n "$PUBLIC_URL" ] && break
    sleep 1
  done
  if [ -z "$PUBLIC_URL" ]; then echo "The Cloudflare tunnel did not start; see: docker logs $TUNNEL" >&2; exit 1; fi
fi

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -p 5678:5678 \
  -v campaignops_n8n_data:/home/node/.n8n \
  -v "$PWD":/workflows:ro \
  --env-file "$ENV_FILE" \
  -e N8N_BLOCK_ENV_ACCESS_IN_NODE=false \
  -e GENERIC_TIMEZONE=America/Los_Angeles \
  ${PUBLIC_URL:+-e WEBHOOK_URL="$PUBLIC_URL/"} \
  "$IMAGE" >/dev/null

wait_up() { until curl -fs http://localhost:5678/healthz >/dev/null; do sleep 2; done; }
wait_up

if [ "$SLACK_INPUT" = yes ]; then
  # Built inside the container from its own env, so the token never touches the host disk.
  docker exec "$NAME" sh -c 'printf "%s" "[{\"id\":\"cmpgnOpsSlackCr\",\"name\":\"CampaignOps Slack bot\",\"type\":\"slackApi\",\"data\":{\"accessToken\":\"$SLACK_BOT_TOKEN\",\"signatureSecret\":\"$SLACK_SIGNING_SECRET\"}}]" > /tmp/cred.json && n8n import:credentials --input=/tmp/cred.json >/dev/null; rm -f /tmp/cred.json'
fi

WORKFLOWS="run_brief:cmpgnOpsRunBrf1 brief_form_to_slack:cmpgnOpsBrief01"
if [ "$SLACK_INPUT" = yes ]; then WORKFLOWS="$WORKFLOWS slack_brief_to_thread:cmpgnOpsSlack01"; fi
for wf in $WORKFLOWS; do
  docker exec "$NAME" n8n import:workflow --input="/workflows/${wf%%:*}.json" >/dev/null
  docker exec "$NAME" n8n publish:workflow --id="${wf##*:}" >/dev/null 2>&1
done
docker restart "$NAME" >/dev/null && wait_up

echo "n8n:  http://localhost:5678  (first visit asks you to create a local owner account)"
echo "Form: http://localhost:5678/form/campaign-brief"
if [ "$SLACK_INPUT" = yes ]; then
  echo "Slack Request URL (paste in Slack app > Event Subscriptions; it changes every time this script runs):"
  echo "  $PUBLIC_URL/webhook/$SLACK_WEBHOOK_ID/webhook"
fi
