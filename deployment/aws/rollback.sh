#!/usr/bin/env bash
set -euo pipefail

echo "=== SWIPTOO 2.0 Application Rollback ==="
echo "NOTE: Never roll back database migrations by deleting data. Restore an RDS snapshot manually if schema rollback is required."

if [ -z "${TARGET_REF:-}" ]; then
  echo "Usage: TARGET_REF=<git-tag-or-commit> bash rollback.sh" >&2
  exit 1
fi

cd /opt/swiptoo/api
git fetch --tags
git checkout "$TARGET_REF"
npm ci --no-audit --no-fund
npx prisma generate
NODE_OPTIONS="--max-old-space-size=1024" npm run build
test -f dist/main.js
pm2 reload swiptoo-api --update-env
bash /opt/swiptoo/deployment/aws/health-check.sh
echo "=== Rollback to ${TARGET_REF} complete ==="
