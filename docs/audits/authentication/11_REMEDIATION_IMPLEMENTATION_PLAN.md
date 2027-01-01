# 11 — Remediation Implementation Plan (Awaiting Owner Approval)

- **Phase 01 (P0 — Immediate):** Restore `web/src/app/(auth)/login/page.tsx` verbatim from GitHub commit `f251643` (`LoginEntryPage`).
  - *Acceptance:* `/login` renders mobile/email entry, calls `writeAuthFlow()`, and navigates cleanly to `/login/method` → `/login/password` or `/login/otp`.
  - *Rollback:* Revert single file.
- **Phase 02 (P1 — Role Routing):** Add `ADMIN` → `/admin` and `DELIVERY_PARTNER` → `/delivery` role routing in `web/src/app/(auth)/login/otp/page.tsx` (matching `login/password/page.tsx`). Preserve deep-link redirects via `isAuthorizedRedirectForRole()`.
- **Phase 03 (P1/P2 — 401 Noise & Logout):** Skip unauthenticated `/auth/refresh` retry in `web/src/shared/api-client.ts` when no session exists; allow `POST /auth/logout` to revoke refresh cookie even if access token expired.
- **Phase 04 (P2 — Cookie Hardening):** Evaluate switching `sameSite` from `'none'` to `'lax'` once all production origins share `swiptoo.in`, and review `localStorage` removal (`SEC-010`).
- **Phase 05 (E2E Verification):** Execute `AUTH-001` through `AUTH-025` against staging/production safely.
- **Phase 06 (Deploy):** Commit approved changes, push branch, redeploy Vercel & EC2 API.
