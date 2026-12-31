# EC2 Resource Capacity Report

- **Target EC2:** 2 vCPU, 2 GB RAM, 2 GB swap, 15 GB root disk (Ubuntu 26.04.1 LTS, `eu-north-1`).
- **PM2 Configuration (`deployment/aws/ecosystem.config.cjs`):** `instances: 1`, `exec_mode: 'fork'`, `node_args: '--max-old-space-size=1024'`, `max_memory_restart: '900M'`, `kill_timeout: 10000`.
- **Single-Process Rationale:** Required because `RealtimeBusModule` partner socket map, `DispatchService` retry timers, and `SettlementsService` `@Cron` are in-process.
- **Disk Hygiene:** `pm2-logrotate` (`max_size 20M`, `retain 7`, `compress true`) + Nginx logrotate required on 15 GB root disk.
- **Build-Time Memory:** Run `NODE_OPTIONS="--max-old-space-size=1024" npm run build` with 2 GB swap active (or build in CI).
