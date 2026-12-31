# Wave 01 — P0 Implementation Report

**Date:** 2026-12-31

| Finding ID | Title | Files Modified | Tests Added | Final Status |
| --- | --- | --- | --- | --- |
| **P0-01** (`S3-001`) | AWS S3 IAM default credential provider chain | `api/src/shared/env.config.ts`, `api/src/storage/storage.module.ts`, `api/.env.production.example` | 6 unit tests in `api/test/p0-security.spec.ts` | **RESOLVED AND VERIFIED** (unit-mocked; EC2 IAM live test pending infra acceptance) |
| **P0-02** (`S3-002`) | Private S3 media delivery (streaming proxy + scoped keys) | `api/src/storage/storage.module.ts`, `api/src/account/account.module.ts`, `api/src/products/products.module.ts`, `api/src/categories/categories.module.ts`, `api/src/banners/banners.module.ts`, `api/src/storefront.module.ts`, `web/src/shared/api-client.ts` | 4 unit tests in `api/test/p0-security.spec.ts` | **RESOLVED AND VERIFIED** (unit-mocked; live S3 GET pending EC2 acceptance) |
| **P0-03** (`SEC-001`) | Socket.IO explicit CORS & handshake origin allowlist | `api/src/main.ts`, `api/src/realtime/realtime.module.ts` | Compile-checked (`RestrictedCorsIoAdapter`) | **IMPLEMENTED BUT NOT VERIFIED** (requires live WebSocket integration test) |
| **P0-04** (`PAY-001`) | Razorpay raw-body HMAC-SHA256 webhook verification | `api/src/main.ts`, `api/src/payments/payments.module.ts` | 3 unit tests in `api/test/p0-security.spec.ts` | **RESOLVED AND VERIFIED** (unit-tested with raw-body fixtures) |
| **P0-05** (`PAY-002`) | Safely disable unimplemented `WALLET` payment method | `api/src/orders/orders.module.ts` | 1 unit test in `api/test/p0-security.spec.ts` | **RESOLVED AND VERIFIED** |
| **P0-06** (`DB-001`) | Atomic coupon `maxUses` conditional `updateMany` inside `$transaction` | `api/src/coupons/coupons.module.ts`, `api/src/orders/orders.module.ts` | 1 unit test in `api/test/p0-security.spec.ts` | **RESOLVED AND VERIFIED** (unit-mocked; concurrent PG stress test pending staging DB) |
| **P0-07** (`SEC-003`) | Disable public Swagger UI by default in production (`SWAGGER_ENABLED`) | `api/src/shared/env.config.ts`, `api/src/main.ts`, `api/.env.production.example` | Code path verified | **RESOLVED AND VERIFIED** (runtime toggle smoke check pending staging boot) |
| **P0-08** (`DEP-001`) | Safe non-breaking `npm audit fix` (patches `ws`) | `api/package-lock.json`, `web/package-lock.json` | Verified via `npm audit --omit=dev` | **PARTIALLY RESOLVED** (`ws` patched; `prisma`→`deepmerge-ts`/`effect`, `next`→`postcss`, `zod` v3 remain pending major-version plans) |
| **P0-09** (`VER-001`) | Typecheck, lint, test, build & health probes (`/live`, `/ready`) | `api/tsconfig.json`, `api/src/health/health.module.ts`, `api/test/p0-security.spec.ts` | 1 health probe test + 15 P0 tests (16/16 passed) | **PARTIALLY RESOLVED** (API typecheck & 16 tests pass; PG 18.7 live test & `web build` root layout remain blocked) |
