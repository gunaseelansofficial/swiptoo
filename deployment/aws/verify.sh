#!/usr/bin/env bash
set -euo pipefail

API_BASE="${API_BASE:-http://127.0.0.1:4000}"
echo "=== Verifying nginx config, Swagger gate, and health ==="
sudo nginx -t
bash /opt/swiptoo/deployment/aws/health-check.sh

DOCS_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${API_BASE}/api/docs")
if [ "$DOCS_STATUS" != "404" ]; then
  echo "WARNING: Expected /api/docs to return 404 in production, got ${DOCS_STATUS}" >&2
  exit 1
fi
echo "Swagger disabled check OK (404)"
echo "=== Verification passed ==="
