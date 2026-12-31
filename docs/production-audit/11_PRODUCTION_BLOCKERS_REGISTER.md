# 11 — Production Blockers Register

All **P0** items below **must be resolved and verified** before production launch.

| Blocker ID | Finding Ref | Severity | Area | Summary | Exact Location | Status |
| --- | --- | --- | --- | --- | --- | --- |
| BLK-001 | S3-001 | **P0** | AWS S3 / IAM | `StorageService` throws on startup if `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` are absent — incompatible with EC2 IAM role (`SwiptooProductionEC2Role`) | `api/src/storage/storage.module.ts:41-56` | Open |
| BLK-002 | S3-002 | **P0** | Private S3 Delivery | Returns direct public S3 object URLs (`https://bucket.s3.region.amazonaws.com/...`) that return HTTP 403 on a private bucket | `api/src/storage/storage.module.ts:78-81` | Open |
| BLK-003 | SEC-001 / AUTH-001 | **P0** | WebSocket Security | Socket.IO gateway sets `cors: { origin: true, credentials: true }` with cookie JWT auth (CSWSH risk) | `api/src/realtime/realtime.module.ts:31-35` | Open |
| BLK-004 | SEC-002 / PAY-001 | **P0** | Payment Integrity | Razorpay webhook verifies HMAC against `JSON.stringify(payload)` instead of raw request body | `api/src/payments/payments.module.ts:169-174` | Open |
| BLK-005 | PAY-002 | **P0** | Financial Integrity | `WALLET` payment method creates orders with `PENDING` status and no balance check or debit | `api/src/orders/orders.module.ts:422-442` | Open |
| BLK-006 | DB-001 / BIZ-001 | **P0** | Business Logic / DB | Coupon `usedCount` increment lacks atomic `maxUses` check inside `$transaction` (race condition) | `api/src/orders/orders.module.ts:311-315` | Open |
| BLK-007 | SEC-003 | **P0** | API Security | Swagger UI (`/api/docs`) is publicly mounted unconditionally in production | `api/src/main.ts:58-65` | Open |
| BLK-008 | VER-001 | **P0** | Verification Gap | Build, typecheck, lint, tests, and Prisma 6.19.3 ↔ PostgreSQL 18.7 compatibility are **NOT VERIFIED** locally (no `node_modules` / test DB) | `api/`, `web/`, RDS staging | Open |
| BLK-009 | DEP-001 | **P0** | Dependency Security | High-severity runtime `ws` DoS advisories (`GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`) in `api` (non-breaking fix available) | `api/package-lock.json` | Open |
