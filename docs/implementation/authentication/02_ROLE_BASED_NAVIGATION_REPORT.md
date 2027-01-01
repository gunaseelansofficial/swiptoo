# 02 — Role-Based Navigation & Redirect Integrity Report

**Findings Resolved:** `AUTH-AUD-002`, `AUTH-AUD-004`, `AUTH-AUD-005`, `AUTH-AUD-009`

- **Shared Helper Added (`web/src/lib/auth-flow.ts`):** `resolvePostAuthDestination(role, requestedRedirect)`
  - `ADMIN` → authorized `/admin/*` deep link or `/admin`.
  - `DELIVERY_PARTNER` → authorized `/delivery/*` deep link or `/delivery`.
  - `CUSTOMER` → valid customer path (blocks `/admin*`, `/delivery*`, external URLs, protocol-relative URLs, and auth pages).
- **`login/password/page.tsx` & `login/otp/page.tsx`:** Both now use `resolvePostAuthDestination()`, fixing OTP role routing (`AUTH-AUD-002`) and deep-link preservation.
- **`login/method/page.tsx`:** `signupHref` now preserves any valid non-`/` internal redirect (`AUTH-AUD-005`).
- **`RoleGuard.tsx` & `/admin/login`:** Now redirect cleanly to restored `/login?redirect=...` (`AUTH-AUD-004`, `AUTH-AUD-009`).
