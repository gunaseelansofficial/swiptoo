# 08 — Performance & Infrastructure Capacity Report

**Target EC2 Instance:** 2 vCPU, 2 GB RAM, 2 GB swap, Ubuntu 26.04.1 LTS (`eu-north-1`)  
**Runtime:** Node.js 24 LTS, PM2 (single process), Nginx reverse proxy  
**Database:** AWS RDS PostgreSQL 18.7 (`swiptoo-db`)

---

## 1. Measurement Disclaimer

- Because `api/node_modules` and an isolated PostgreSQL 18.7 database are not present locally, runtime benchmarks (idle RSS, startup latency, peak heap, p95 query latency) are **NOT VERIFIED** empirically and are presented below as **engineering estimates** based on NestJS 11 + Prisma 6.19.3 + Socket.IO 4.8.1 source inspection.

---

## 2. Memory & Resource Risk Assessment (2 GB RAM + 2 GB Swap)

| Component | Est. Memory / Risk | Evidence & Source |
| --- | --- | --- |
| OS + Nginx + PM2 daemon | ~250–350 MB | Standard Ubuntu 26 + Nginx baseline |
| NestJS API + Prisma engine (idle) | ~180–280 MB | Single Node.js 24 process + Prisma query engine |
| `nest build` / TypeScript compilation | **High peak (600 MB–1.2 GB)** | Could OOM-kill on 2 GB RAM without swap / `NODE_OPTIONS=--max-old-space-size=1024`. Build with swap active or in CI! |
| Multipart image uploads (`memoryStorage`) | **40 MB raw per 8-image product request** | `products.module.ts:1122-1147` (`FilesInterceptor('images', 8, { storage: multer.memoryStorage(), limits: { fileSize: 5MB } })`). Multiple concurrent uploads can spike RSS sharply. |
| PDFKit invoice generation | Moderate (~10–30 MB transient per PDF) | `account.module.ts` |
| `LocationModule` TTL cache | Low (~1–5 MB bounded) | `CACHE_MAX_ENTRIES = 600` (`location.service.ts:19`) |
| `RealtimeBusModule` socket map | Low (< 10 MB for hundreds of sockets) | `activePartnerSockets: Map<string, Set<string>>` |
| `DispatchService` retry timers | Low (one `NodeJS.Timeout` per stuck order) | `dispatch.module.ts:11` |

**Total Steady-State Estimate:** ~500–700 MB RAM used, leaving ~1.3–1.5 GB headroom for request bursts & OS page cache. **No instance upgrade is justified prior to load testing.**

---

## 3. Recommended PM2 Configuration (`ecosystem.config.cjs`)

Use **`instances: 1`** (single process) because:
1. `RealtimeBusModule` holds partner socket IDs in memory (`activePartnerSockets`).
2. `DispatchService` holds retry timers in memory.
3. `SettlementsService` runs `@Cron` nightly — multiple instances would duplicate cron executions.
4. No Redis adapter is required or permitted for initial launch.

```js
module.exports = {
  apps: [
    {
      name: 'swiptoo-api',
      cwd: '/opt/swiptoo/api',
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      max_memory_restart: '900M',
      kill_timeout: 10000,
      node_args: '--max-old-space-size=1024',
      env: {
        NODE_ENV: 'production',
      },
      time: true,
    },
  ],
};
```

---

## 4. Database & Query Optimization Notes

- **Connection Pool:** Set `connection_limit=10&pool_timeout=20` in `DATABASE_URL` so Prisma doesn't exhaust RDS connection limits on small instance tiers.
- **N+1 Query Pattern:** `DeliveryService.getStats()` (`delivery.module.ts:297-314`) runs 7 sequential `commission.aggregate` queries in a loop — batch with `Promise.all()` or raw `GROUP BY`.
- **Log Rotation:** Install `pm2-logrotate` (e.g. `max_size 20M`, `retain 7`, `compress true`) and configure Nginx logrotate to prevent filling the EC2 root disk.
- **Compression:** `compression()` is already enabled in `api/src/main.ts:34`; consider offloading gzip to Nginx instead to reduce Node.js event-loop CPU load.
