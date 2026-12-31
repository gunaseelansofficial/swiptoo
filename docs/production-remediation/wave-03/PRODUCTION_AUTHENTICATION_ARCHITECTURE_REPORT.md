# Production Authentication Architecture Report (`SEC-010`)

- **Proposed Same-Site Domains (pending DNS confirmation):**
  - Frontend (Vercel): `https://swiptoo.com`
  - API (AWS EC2): `https://api.swiptoo.com`
- **Cookie Settings Already Implemented (`api/src/auth/auth.module.ts`):** `httpOnly: true`, `secure: true` (when `COOKIE_SECURE=true`), `sameSite: 'none'` (cross-origin) — matching attributes now passed to `res.clearCookie()` (`AUTH-007`).
- **Atomic Refresh Rotation (`AUTH-008`):** `updateMany({ id, revokedAt: null })` prevents concurrent replay.
- **Password Policy (`AUTH-006`):** Both legacy and new registration require ≥ 8 chars with letter + number.
- **`localStorage` Token Decision:** Retained until owner confirms custom same-site domain DNS (`swiptoo.com` + `api.swiptoo.com`), avoiding Safari ITP third-party cookie lockouts on `*.vercel.app`.
