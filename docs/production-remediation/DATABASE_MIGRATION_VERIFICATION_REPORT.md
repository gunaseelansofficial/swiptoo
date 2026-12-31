# Database & Migration Verification Report

**Date:** 2026-12-31  
**Target Production DB:** AWS RDS PostgreSQL `18.7` (`swiptoo_db`, role `swiptoo_app`, TLS 1.3 `sslmode=verify-full`)  
**ORM:** Prisma `6.19.3` (retained — no schema changes or new migrations required for Wave 01)

## 1. Local Verification
- **Prisma Client Generation:** `npx prisma generate` — **PASS** (`v6.19.3` in 207–211ms).
- **Schema Changes:** None introduced in Wave 01. All **12 existing migrations** remain untouched and preserved.
- **Local PostgreSQL Service:** Windows service `postgresql-x64-18` (PostgreSQL **18.3**) is running locally, but no isolated test database credentials/`DATABASE_URL` were configured in this workspace session.
- **Status of Live Migration / Integration Tests:** **NOT VERIFIED** — requires an isolated test `DATABASE_URL` (PostgreSQL 18.7 recommended to match RDS minor version).

## 2. Code-Level Concurrency & Integrity Improvements Completed
- **Coupon `maxUses` Race Condition (`DB-001`):** Atomic `tx.coupon.updateMany()` enforces `isActive`, `expiresAt >= now`, and `usedCount < maxUses` inside `$transaction` (`api/src/orders/orders.module.ts`).
- **Webhook Idempotency (`PAY-001`):** `P2002` unique constraint handling on `WebhookEvent.eventId` returns `{ received: true, duplicate: true }` under concurrent retries (`api/src/payments/payments.module.ts`).
- **Health Readiness Probe:** `GET /api/v1/health/ready` and `GET /api/v1/health` now return HTTP `503` when `SELECT 1` fails.

## 3. Required Pre-Production RDS Command Checklist
1. Snapshot `swiptoo-db` before running migrations.
2. Verify `/etc/ssl/certs/rds-global-bundle.pem` exists and `DATABASE_URL` uses `swiptoo_app` with `?sslmode=verify-full&sslrootcert=/etc/ssl/certs/rds-global-bundle.pem&connection_limit=10&pool_timeout=20`.
3. Run `npx prisma migrate deploy` and `npx prisma migrate status` against staging PG 18.7 first.
4. **Never** run `npm run db:seed` in production (contains hardcoded demo credentials).
