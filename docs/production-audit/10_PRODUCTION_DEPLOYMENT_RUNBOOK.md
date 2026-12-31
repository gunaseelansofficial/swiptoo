# 10 — Production Deployment Runbook (AWS EC2 + PM2 + Nginx)

**Region:** `eu-north-1`  
**OS:** Ubuntu 26.04.1 LTS (2 vCPU, 2 GB RAM, 2 GB swap)  
**Backend Directory:** `/opt/swiptoo/api`  
**Runtime:** Node.js 24 LTS  
**Compiled Entry Point:** `dist/main.js`  
**Internal Port:** `4000` (bound to `0.0.0.0` currently — bind Nginx locally to `127.0.0.1:4000` and restrict Security Group port 4000)

> **PRECONDITION:** Do NOT execute this runbook until all P0 blockers in `11_PRODUCTION_BLOCKERS_REGISTER.md` are resolved and verified against an isolated PostgreSQL 18.7 staging database.

---

## 1. Pre-Deployment Checklist

1. Download AWS RDS global CA bundle to `/etc/ssl/certs/rds-global-bundle.pem` (`chmod 644`).
2. Populate `/opt/swiptoo/api/.env` from `api/.env.production.example` (`chmod 600`).
3. Verify EC2 Security Group allows **only** ports `22` (restricted IP), `80`, `443`. Do **not** expose `4000` publicly.
4. Verify `SwiptooProductionEC2Role` is attached and IMDSv2 is enabled (`s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` scoped to `arn:aws:s3:::swiptoo-production-storage/*`).
5. **Take an RDS snapshot before applying migrations.**

---

## 2. Build & Deploy Sequence (on EC2)

```bash
cd /opt/swiptoo/api

# 1. Clean lockfile install
npm ci

# 2. Validate Prisma schema & generate client
npx prisma validate
npx prisma generate

# 3. Compile NestJS API (cap heap on 2 GB RAM; rely on 2 GB swap)
NODE_OPTIONS="--max-old-space-size=1024" npm run build
test -f dist/main.js

# 4. Deploy migrations (ONLY after RDS snapshot & staging test!)
npx prisma migrate deploy

# 5. Start / reload with PM2 (single fork process)
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
pm2 startup systemd
```

---

## 3. Recommended Nginx Configuration (`/etc/nginx/sites-available/swiptoo-api`)

```nginx
server {
    listen 80;
    server_name api.<your-domain.com>;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.<your-domain.com>;

    # Managed by Certbot / Let's Encrypt
    ssl_certificate /etc/letsencrypt/live/api.<your-domain.com>/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.<your-domain.com>/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    client_max_body_size 15M;

    # Socket.IO WebSocket proxy
    location /socket.io/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }

    # REST API proxy
    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```

---

## 4. Health Probes Enhancement (Recommended)

Current `/api/v1/health` (`api/src/health/health.module.ts`) always returns HTTP `200`, even when PostgreSQL is disconnected (`status: 'DEGRADED'`). Add/split:
- `GET /api/v1/health/live` — returns `200 { status: 'UP' }` (process liveness).
- `GET /api/v1/health/ready` — checks `SELECT 1` on DB; returns **`503`** if disconnected. Never expose credentials or internal endpoints.

---

## 5. Graceful Shutdown & Rollback

- **Graceful shutdown:** Add `app.enableShutdownHooks()` in `api/src/main.ts` so `PrismaService.onModuleDestroy()` and `DispatchService.onModuleDestroy()` run on `SIGTERM` from PM2.
- **Rollback:** Retain previous compiled release directory (or git tag), switch symlink / checkout previous commit, run `pm2 reload swiptoo-api`, and restore RDS snapshot if a migration caused schema incompatibility.
- **Log rotation:** Run `pm2 install pm2-logrotate` (`max_size 20M`, `retain 7`, `compress true`).
