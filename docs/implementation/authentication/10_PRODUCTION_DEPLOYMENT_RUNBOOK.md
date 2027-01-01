# 10 — Production Deployment Runbook

1. Review & approve commit/push of authentication fixes to GitHub.
2. Vercel auto-deploys frontend (`https://www.swiptoo.in`) with `NEXT_PUBLIC_API_URL=https://api.swiptoo.in/api/v1` and `NEXT_PUBLIC_SOCKET_URL=https://api.swiptoo.in`.
3. On EC2 (`/opt/swiptoo/api`): pull approved commit, `npm ci`, `NODE_OPTIONS="--max-old-space-size=1024" npm run build`, `pm2 reload swiptoo-api --update-env`.
4. Verify `/api/v1/health/ready`, `/login` contact entry, Master Admin password login → `/admin`, and logout cookie clearing.
