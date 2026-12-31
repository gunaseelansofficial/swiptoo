# Production Deployment Package Report

Created complete AWS EC2 deployment suite in `deployment/aws/`:
- [ecosystem.config.cjs](file:///d:/GUNA/SWIPTOO/deployment/aws/ecosystem.config.cjs) — PM2 single-process fork config
- [nginx.conf.example](file:///d:/GUNA/SWIPTOO/deployment/aws/nginx.conf.example) — HTTPS + Socket.IO WebSocket upgrade proxy
- [deploy.sh](file:///d:/GUNA/SWIPTOO/deployment/aws/deploy.sh) — Safe deploy with Node 24 check, `npm ci`, capped-heap build, gated migrations (`RUN_MIGRATIONS=true`)
- [rollback.sh](file:///d:/GUNA/SWIPTOO/deployment/aws/rollback.sh) — App-only rollback (no destructive DB rollback)
- [health-check.sh](file:///d:/GUNA/SWIPTOO/deployment/aws/health-check.sh) — Liveness & readiness verification
- [verify.sh](file:///d:/GUNA/SWIPTOO/deployment/aws/verify.sh) — `nginx -t`, health probes, Swagger `404` check
- [staging-acceptance.sh](file:///d:/GUNA/SWIPTOO/deployment/aws/staging-acceptance.sh) — Live EC2 IAM S3 Put/Get/Delete + Socket.IO origin test
- [README.md](file:///d:/GUNA/SWIPTOO/deployment/aws/README.md)
