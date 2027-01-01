# 05 — Cookie & Session Security Audit

- **Cookie Names:** `swiftoo_access_token` (15m), `swiftoo_refresh_token` (1d / 7d / 30d).
- **Attributes (`api/src/auth/auth.module.ts:138-153`):**
  - `httpOnly: true` ✅
  - `secure: envService.get('COOKIE_SECURE')` (must be `true` in production)
  - `sameSite: secure ? 'none' : 'lax'`
  - `path: '/'`
  - `domain:` unset (host-only on `api.swiptoo.in`)
- **Clear Cookie (`auth.module.ts:156-162`):** Matching `path`, `httpOnly`, `secure`, `sameSite` passed (fixed in Wave 03).
- **Same-Site Assessment (`www.swiptoo.in` ↔ `api.swiptoo.in`):** Both share registrable domain `swiptoo.in`, so they are **same-site**! `SameSite=Lax` works for top-level navigation and same-site XHR/fetch — `SameSite=None` is only needed if preview `*.vercel.app` origins must send cookies.
- **Dual Auth Exposure:** `web/src/lib/api.ts:14-33` stores both tokens in `localStorage` in addition to HttpOnly cookies. Keep pending explicit owner decision to switch to cookie-only once all origins are under `swiptoo.in`.
- **Logout Gap (`AUTH-AUD-007`):** Making `POST /auth/logout` accept a valid refresh token (even when the 15m access token expired) ensures server-side session revocation always executes.
