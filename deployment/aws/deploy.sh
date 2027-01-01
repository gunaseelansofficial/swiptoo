#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/swiptoo/api"
REQUIRED_NODE_MAJOR=24

echo "=== SWIPTOO 2.0 Safe Production Deploy ==="
cd "$APP_DIR"

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -ne "$REQUIRED_NODE_MAJOR" ]; then
  echo "ERROR: Expected Node.js ${REQUIRED_NODE_MAJOR}.x, found $(node -v)" >&2
  exit 1
fi

if [ ! -f ".env" ]; then
  echo "ERROR: Missing ${APP_DIR}/.env (do NOT overwrite production secrets)" >&2
  exit 1
fi

echo "1) Installing locked dependencies..."
npm ci --no-audit --no-fund

echo "2) Validating Prisma schema & generating client..."
npx prisma validate
npx prisma generate

echo "3) Building NestJS API (capped heap for 2 GB EC2)..."
NODE_OPTIONS="--max-old-space-size=1024" npm run build
test -f dist/main.js

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "4) Running approved Prisma migrations (ensure RDS snapshot exists!)..."
  npx prisma migrate deploy
  npx prisma migrate status
else
  echo "4) Skipping migrations (set RUN_MIGRATIONS=true after RDS snapshot to apply)."
fi

echo "5) Reloading PM2 single-process service..."
pm2 startOrReload /opt/swiptoo/deployment/aws/ecosystem.config.cjs --update-env
pm2 save

echo "6) Verifying health..."
bash /opt/swiptoo/deployment/aws/health-check.sh
echo "=== Deploy complete ==="
