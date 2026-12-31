# SWIPTOO 2.0 — AWS EC2 Deployment Package

Target: Ubuntu 26.04.1 LTS (`eu-north-1`, 2 vCPU, 2 GB RAM, 2 GB swap), Node.js 24 LTS, PM2 (`instances: 1` fork mode), Nginx TLS, RDS PostgreSQL 18.7 (`swiptoo_app`, TLS 1.3), private S3 bucket (`swiptoo-production-storage`, IAM `SwiptooProductionEC2Role`).

## Files
- `ecosystem.config.cjs` — Single-process PM2 config (`fork`, `max_memory_restart: 900M`).
- `nginx.conf.example` — HTTPS + `/socket.io/` WebSocket upgrade proxy config.
- `deploy.sh` — Safe deploy script with Node 24 check, `npm ci`, `prisma validate/generate`, capped-heap build, gated migrations (`RUN_MIGRATIONS=true`), PM2 reload, and health check.
- `rollback.sh` — Application-only rollback (never deletes database data).
- `health-check.sh` — Checks `/api/v1/health/live` and `/api/v1/health/ready`.
- `verify.sh` — Runs `nginx -t`, health check, and verifies `/api/docs` returns `404`.
- `staging-acceptance.sh` — Live IAM S3 Put/Get/Delete smoke test and Socket.IO origin verification.
