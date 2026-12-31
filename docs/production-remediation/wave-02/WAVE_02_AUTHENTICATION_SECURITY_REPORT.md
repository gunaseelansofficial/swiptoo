# Wave 02 — Authentication & Security Report

- **`SEC-008` / `AUTH-003` (`api/src/users/users.module.ts`):** `updateProfile()` now validates/normalizes Indian phone numbers to E.164 (`+91`), resets `phoneVerifiedAt: null` whenever the phone changes, and converts Prisma `P2002` duplicates to `ConflictException`.
- **`SEC-009` / `AUTH-004` (`api/src/shared/env.config.ts`):** `parseApiEnv()` now fails fast in `NODE_ENV=production` if `OTP_HMAC_SECRET` is under 16 characters or equals `JWT_SECRET`.
- **`SEC-004` / `AUTH-002` (`api/src/account/account.module.ts`):** `POST /api/v1/account/upload` now enforces `@Roles(CUSTOMER, ADMIN)`, `@Throttle({ default: { limit: 10, ttl: 60_000 } })`, and private user-scoped folder `evidence/${user.id}`.
- **`SEC-010` / `AUTH-005` (`web/src/lib/api.ts`):** `localStorage` token fallback retained pending owner decision on custom same-site domain (`swiptoo.com` + `api.swiptoo.com`).
