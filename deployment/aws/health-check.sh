#!/usr/bin/env bash
set -euo pipefail

API_BASE="${API_BASE:-http://127.0.0.1:4000}"

echo "Checking liveness..."
curl -fsS "${API_BASE}/api/v1/health/live" | grep -q '"status":"UP"'
echo "Liveness OK"

echo "Checking readiness (database connectivity)..."
curl -fsS "${API_BASE}/api/v1/health/ready" | grep -q '"database":"connected"'
echo "Readiness OK"
