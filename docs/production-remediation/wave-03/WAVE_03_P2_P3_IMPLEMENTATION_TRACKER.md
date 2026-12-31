# Wave 03 — P2 / P3 Implementation Tracker

**Date:** 2026-12-31

## P2 Findings (8 / 8 Addressed)
| ID | Finding | Files Modified | Status |
| --- | --- | --- | --- |
| **P2-01** (`DB-004`) | Batch 7-day sequential `commission.aggregate` loop with `Promise.all()` | `api/src/delivery/delivery.module.ts` | **Implemented & Unit Verified** (`p2-reliability.spec.ts`) |
| **P2-02** (`AUTH-007`) | Pass matching `httpOnly`/`secure`/`sameSite` options to `res.clearCookie()` | `api/src/auth/auth.module.ts` | **Implemented & Verified** |
| **P2-03** (`AUTH-008`) | Atomic `refreshToken.updateMany({ id, revokedAt: null })` rejecting concurrent replay | `api/src/auth/auth.service.ts` | **Implemented & Unit Verified** (`p2-reliability.spec.ts`) |
| **P2-04** (`AUTH-009`) | Timing-safe `safeCompareOtp()` on pickup & delivery OTP checks | `api/src/delivery/delivery.module.ts` | **Implemented & Verified** |
| **P2-05** (`AUTH-006`) | Legacy `registerSchema` aligned to 8+ char letter+number password policy | `api/src/shared/validation.ts` | **Implemented & Unit Verified** (`p2-reliability.spec.ts`) |
| **P2-06** (`SEC-011`) | Added `ZodValidationPipe(bulkUpdateProductsSchema)` on `PATCH /products/bulk` | `api/src/products/products.module.ts` | **Implemented & Verified** |
| **P2-07** (`BIZ-004`) | In-memory `DispatchService` retry timers | `api/src/dispatch/dispatch.module.ts` | **Documented / Mitigated** (PM2 `instances: 1` fork + startup sweep) |
| **P2-08** (`PAY-006`) | `verifyRazorpayPayment` requires `INR` and `['authorized','captured']` | `api/src/payments/payments.module.ts` | **Already Resolved (Wave 01)** |

## P3 Findings (4 / 4 Addressed)
| ID | Finding | Status |
| --- | --- | --- |
| **P3-01** | CloudFront + OAC for `swiptoo-production-storage` | **Deferred** (Phase 2 post-launch; not required for initial deployment) |
| **P3-02** | Automated Razorpay refund API & fallback recovery table | **Deferred** (Phase 2 post-launch) |
| **P3-03** | Structured JSON request logging with `X-Request-Id` correlation IDs & PM2/Nginx configs | **Implemented** (`api/src/main.ts`, `deployment/aws/`) |
| **P3-04** | Production guard on demo `api/prisma/seed.ts` | **Implemented** (throws if `NODE_ENV=production`) |
