# 04 — Logout Security & Profile Display Report

**Findings Resolved:** `AUTH-AUD-007`, `AUTH-AUD-008`

- **`api/src/auth/auth.module.ts`:** `POST /api/v1/auth/logout` marked `@Public()` so users with an expired 15m access token can still revoke their presented `swiftoo_refresh_token` cookie/body token in PostgreSQL and have both cookies cleared with matching `{ path: '/', httpOnly: true, secure, sameSite }` flags. Safe & idempotent when no token is provided.
- **`web/src/components/auth/RoleGuard.tsx`:** Replaced `({user.email})` with `({user.email || user.phone || user.name})` so phone-only customers never see empty `()`.
