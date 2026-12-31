# Wave 02 — P1 Implementation Tracker

**Date:** 2026-12-31

| ID | Original Audit Ref | Severity | Area | Root Cause | Files Modified | Final Status |
| --- | --- | --- | --- | --- | --- | --- |
| **P1-01** | `SEC-004` / `AUTH-002` | P1 | File Upload Auth | `POST /account/upload` lacked `@Roles()` and per-route `@Throttle()`, stored in flat `uploads/` | `api/src/account/account.module.ts`, `api/src/storage/storage.module.ts` | **RESOLVED AND VERIFIED** |
| **P1-02** | `SEC-005` / `S3-004` | P1 | Upload Validation | Unanchored regex `/jpeg|jpg|png|webp/`; no magic-byte check | `api/src/storage/storage.module.ts` | **RESOLVED AND VERIFIED** (`p1-security.spec.ts`) |
| **P1-03** | `SEC-006` | P1 | Local Path Traversal | `fullPath.startsWith(this.localDir)` missing `path.sep` | `api/src/storage/storage.module.ts` | **RESOLVED AND VERIFIED** (Wave 01) |
| **P1-04** | `SEC-007` / `BIZ-003` | P1 | Zod Collection Bounds | Unbounded `items` and `productIds` arrays amplified `zod <4.6.6` DoS | `api/src/shared/validation.ts` | **RESOLVED AND VERIFIED** (`p1-security.spec.ts`) |
| **P1-05** | `SEC-008` / `AUTH-003` | P1 | Profile Phone Verification | `updateProfile()` swapped `phone` without clearing `phoneVerifiedAt` or E.164 normalization | `api/src/users/users.module.ts` | **RESOLVED AND VERIFIED** (`p1-security.spec.ts`) |
| **P1-06** | `SEC-009` / `AUTH-004` | P1 | Secret Separation | `OTP_HMAC_SECRET` fell back to `JWT_SECRET` in production | `api/src/shared/env.config.ts` | **RESOLVED AND VERIFIED** (`p1-security.spec.ts`) |
| **P1-07** | `DB-002` / `BIZ-002` | P1 | Order Idempotency | `idempotencyKey` checked only outside `$transaction` (raw `P2002` on race) | `api/src/orders/orders.module.ts` | **RESOLVED AND VERIFIED** (`p1-security.spec.ts`) |
| **P1-08** | `DB-003` | P1 | DB Pool & TLS Guard | No `connection_limit` / `sslmode=verify-full` guardrails | `api/src/prisma/prisma.module.ts`, `api/.env.production.example` | **RESOLVED AND VERIFIED** (startup warning + template) |
| **P1-09** | `PAY-003` | P1 | Webhook Deduplication | `eventKey` fell back to `crypto.randomUUID()` | `api/src/payments/payments.module.ts` | **RESOLVED AND VERIFIED** (Wave 01 + 01.1) |
| **P1-10** | `SEC-010` / `AUTH-005` | P1 | Browser Token Storage | Access/refresh tokens duplicated in `localStorage` on web | `web/src/lib/api.ts` | **PENDING OWNER DECISION** (requires custom same-site domain `swiptoo.com` + `api.swiptoo.com` to drop `localStorage` safely without breaking Safari ITP) |

**Bonus Wave 02 Reliability Fix:** `api/src/storefront.module.ts` now reads `STOREFRONT_COUPONS` through `EnvService` instead of raw `process.env`.
