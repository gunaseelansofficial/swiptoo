# Regression Test & Build Execution Report

**Date:** 2026-12-31

## 1. Execution Matrix (Post-Wave 01)

| Check | Command | Exit Code | Result | Notes |
| --- | --- | ---: | --- | --- |
| API `npm ci` | `npm ci --no-audit --no-fund` | `0` | **PASS** | 874 packages installed |
| API `prisma generate` | `npx prisma generate` | `0` | **PASS** | Prisma Client v6.19.3 |
| API `typecheck` | `npm run typecheck` | `0` | **PASS** | `strict: true`, `noImplicitAny: true`, `strictNullChecks: true` |
| API `test` | `npm test` | `0` | **PASS (16/16)** | `test/p0-security.spec.ts` (6.258s) |
| API `build` | `npm run build` | `0` | **PASS** | Verified `api/dist/main.js` emitted (`noEmit: false` fix in `tsconfig.build.json`) |
| API `lint` | `npm run lint` | `1` | **FAIL (Pre-existing)** | 0 errors in Wave 01 modified files; 4 pre-existing `no-explicit-any` in `account.module.ts`, 1 unused import warning in `orders.module.ts` |
| API `npm audit --omit=dev` | `npm audit --omit=dev` | `1` | **PARTIAL (5 high)** | `ws` patched (`6 → 5`); remaining require breaking major upgrades |
| Web `npm ci` | `npm ci --no-audit --no-fund` | `0` | **PASS** | 171 packages installed |
| Web `typecheck` | `npm run typecheck` | `0` | **PASS** | Clean re-run after `npm audit fix` |
| Web `lint` | `npm run lint` | `0` | **PASS** | 0 errors/warnings |
| Web `test` | `npm test` | `1` | **FAIL (Baseline)** | Missing `web/tests/unit.test.mjs` |
| Web `build` | `npm run build` | `1` | **FAIL (Baseline)** | Pre-existing `web/src/app/layout.tsx` contains `AuthLayout` fragment instead of root layout with `<AuthProvider>` |
| Web `npm audit --omit=dev` | `npm audit --omit=dev` | `1` | **PARTIAL (1 mod, 2 high)** | `ws` patched (`4 → 3`); remaining require breaking major upgrades |
| PG 18.7 Migration / E2E | `prisma migrate deploy` | — | **NOT VERIFIED** | No isolated test `DATABASE_URL` configured |
| EC2 S3 IAM Live Test | Live S3 SDK call on EC2 | — | **NOT VERIFIED** | Pending EC2 infrastructure acceptance |
| Live Socket.IO Origin Test | WS handshake w/ origins | — | **NOT VERIFIED** | Pending staging server boot |

## 2. Backend Unit Tests Passed (`api/test/p0-security.spec.ts`)
- **P0-01 (`S3-001`):** 6/6 passed (IAM mode without keys, static key pair, incomplete key pair rejection, missing bucket rejection, custom endpoint, upload/delete mocked flow).
- **P0-02 (`S3-002`):** 4/4 passed (magic-byte checks, path traversal sanitization, URL key extraction, `MediaController` public/private auth + `304`).
- **P0-04 (`PAY-001`):** 3/3 passed (raw-body whitespace variance, invalid/tampered/missing signature & missing rawBody, `P2002` duplicate webhook idempotency).
- **P0-05 (`PAY-002`):** 1/1 passed (`WALLET` rejected with `BadRequestException`).
- **P0-06 (`DB-001`):** 1/1 passed (conditional `updateMany` returns 0 → throws `BadRequestException`).
- **Health Probes:** 1/1 passed (`/live` returns 200 UP; `/ready` returns 503 DEGRADED when DB down).
