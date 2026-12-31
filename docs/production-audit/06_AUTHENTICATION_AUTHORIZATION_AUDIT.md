# 06 — Authentication & Authorization Audit

**Scope:** Customer, Admin, and Delivery Partner authentication, JWT/refresh rotation, OTP engine, RBAC guards, resource ownership, and cross-origin cookie behavior.

---

## 1. Architecture Summary

- **Global Guards (`api/src/app.module.ts:71-73`):** `ThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`.
- **Deny-by-default:** Every endpoint requires a valid JWT unless decorated with `@Public()`.
- **JWT Extraction (`api/src/auth/jwt.strategy.ts:14-20`):** Checks `Authorization: Bearer <token>` first, then falls back to `swiftoo_access_token` cookie.
- **Account Status Enforcement (`jwt.strategy.ts:35-44`):** Re-queries DB on every request to verify `user.isActive === true`.
- **Token Rotation:** `AuthService.refresh()` hashes refresh tokens with SHA-256, checks `revokedAt`/`expiresAt`, revokes the old token, and issues a new pair.
- **Password Policy:** `validatePasswordPolicy()` requires ≥ 8 chars with letter + digit on new flows; legacy `registerSchema` allows min 6 chars (`validation.ts:16`).
- **Rate Limiting:** Auth endpoints have tighter `@Throttle()` limits (8–20 req / 60s) on top of global 120 req / 60s.

---

## 2. Findings

| ID | Severity | Finding | Location | Recommendation |
| --- | --- | --- | --- | --- |
| AUTH-001 | **P0** | Socket.IO CORS reflects arbitrary origins (`origin: true`, `credentials: true`) with cookie-based JWT auth | `api/src/realtime/realtime.module.ts:31-35` | Validate handshake origin against `envService.corsOrigins`. |
| AUTH-002 | **P1** | `POST /api/v1/account/upload` lacks `@Roles()` restriction & per-route throttle | `api/src/account/account.module.ts:2057-2070` | Add explicit `@Roles(CUSTOMER, ADMIN)` and stricter `@Throttle({ default: { limit: 10, ttl: 60_000 } })`. |
| AUTH-003 | **P1** | `UsersService.updateProfile()` allows changing `phone` without clearing `phoneVerifiedAt` or normalizing E.164 | `api/src/users/users.module.ts:38-47` | Remove direct `phone` mutation from `updateProfile` (require `/auth/verify-phone` OTP flow) or clear `phoneVerifiedAt` on change. |
| AUTH-004 | **P1** | `OTP_HMAC_SECRET` falls back to `JWT_SECRET` | `api/src/auth/auth.service.ts:58` | Require a distinct `OTP_HMAC_SECRET` when `NODE_ENV=production`. |
| AUTH-005 | **P1** | Tokens duplicated in `localStorage` on web client | `web/src/lib/api.ts:11-33` | Prefer HttpOnly cookie-only auth for browser sessions where feasible to reduce XSS token-theft impact. |
| AUTH-006 | **P2** | `registerSchema` legacy endpoint allows 6-character passwords | `api/src/shared/validation.ts:16`, `api/src/auth/auth.module.ts:190` | Align legacy `/auth/register` with `validatePasswordPolicy` (≥ 8 chars + letter + number) or deprecate it. |
| AUTH-007 | **P2** | Cross-origin cookie `clearCookie()` omits `secure`/`sameSite` attributes | `api/src/auth/auth.module.ts:156-159` | Pass matching `{ path: '/', httpOnly: true, secure, sameSite }` to `res.clearCookie()` so browsers reliably delete cross-origin cookies. |
| AUTH-008 | **P2** | Refresh token rotation lacks atomic `updateMany` guard | `api/src/auth/auth.service.ts:1328-1332` | Use `updateMany({ where: { id: stored.id, revokedAt: null }, data: { revokedAt: new Date() } })` and reject if `count === 0` (prevents concurrent replay). |
| AUTH-009 | **P2** | Non-atomic OTP attempt counter / non-timing-safe compare on delivery OTPs | `api/src/delivery/delivery.module.ts:449-530` | Use `crypto.timingSafeEqual` and transactional conditional updates. |

---

## 3. Cross-Origin Cookie Analysis (Vercel ↔ AWS EC2)

- **Setup:** Frontend on `https://<app>.vercel.app` (or custom domain) → Backend on `https://api.<domain>`.
- **Current cookie flags (`api/src/auth/auth.module.ts:138-153`):**
  - `httpOnly: true` ✅
  - `secure: COOKIE_SECURE` (must be `true` in production!)
  - `sameSite: secure ? 'none' : 'lax'` ✅ (when `COOKIE_SECURE=true`, sets `SameSite=None; Secure`)
- **Third-party cookie caveat:** Safari ITP and strict browser modes may block `SameSite=None` cookies across different eTLD+1 domains (`vercel.app` vs `your-domain.com`). **Recommendation:** Use a custom domain where frontend is `https://swiptoo.com` (Vercel) and backend is `https://api.swiptoo.com` (EC2) so cookies are **same-site**!
- **CSRF note:** Express does not have CSRF tokens enabled; combined with `origin: true` on Socket.IO this is P0. Once CORS + Socket.IO origin allowlists are strict and `SameSite` is configured, risk is substantially reduced.
