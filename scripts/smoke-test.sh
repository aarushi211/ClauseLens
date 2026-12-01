#!/usr/bin/env bash
set -euo pipefail

SERVICE_NAME="$1"
REGION="$2"
PROJECT_ID="$3"

REVISION_URL=$(gcloud run services describe "$SERVICE_NAME" \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --flatten=status.traffic \
  --format='value(status.traffic.tag,status.traffic.url)' \
  | awk '$1 == "candidate" {print $2; exit}')

if [ -z "$REVISION_URL" ]; then
  echo "ERROR: Could not resolve tagged revision URL for 'candidate'."
  exit 1
fi

echo "Smoke testing: $REVISION_URL/health"

for i in $(seq 1 24); do
  STATUS=$(curl -s --max-time 10 -o /dev/null -w "%{http_code}" \
    "$REVISION_URL/health" 2>/dev/null || true)
  echo "Attempt $i — HTTP $STATUS"
  if [ "$STATUS" = "200" ]; then
    AUTH_STATUS=$(curl -s --max-time 10 -o /dev/null -w "%{http_code}" \
      "$REVISION_URL/history/documents" 2>/dev/null || true)
    if [ "$AUTH_STATUS" != "401" ]; then
      echo "Unauthenticated history request returned HTTP $AUTH_STATUS (expected 401)."
      exit 1
    fi
    echo "Health and authentication checks passed."
    exit 0
  fi
  sleep 15
done

echo "Health check failed after all retries — aborting traffic migration."
exit 1