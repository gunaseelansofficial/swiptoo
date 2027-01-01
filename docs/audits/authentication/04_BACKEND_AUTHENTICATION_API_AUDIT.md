# 04 — Backend Authentication API Audit

**Overall Backend Auth Readiness:** **88 / 100** (Backend APIs are healthy and correctly secured; the production login outage is caused by the frontend `/login` route bug.)

| Endpoint | Method | Auth | Frontend Consumer | Status |
| --- | --- | --- | --- | --- |
| `/api/v1/auth/config` | GET | `@Public()` | `/login`, `/login/method` | OK |
| `/api/v1/auth/register/direct` | POST | `@Public()` | `/signup` | OK |
| `/api/v1/auth/register` | POST | `@Public()` | Legacy | OK (8+ char policy aligned in Wave 03) |
| `/api/v1/auth/login` | POST | `@Public()` | API clients | OK |
| `/api/v1/auth/login/password` | POST | `@Public()` | `/login/password` | OK (supports email or phone; preserves ADMIN/DELIVERY_PARTNER) |
| `/api/v1/auth/otp/request` | POST | `@Public()` | `/login/method`, `/login/password` | OK |
| `/api/v1/auth/otp/resend` | POST | `@Public()` | `/login/otp` | OK |
| `/api/v1/auth/otp/verify` | POST | `@Public()` | `/login/otp` | OK |
| `/api/v1/auth/register/request-otp` | POST | `@Public()` | `/signup` OTP flow | OK |
| `/api/v1/auth/register/verify-otp` | POST | `@Public()` | `/signup/verify` | OK |
| `/api/v1/auth/register/complete` | POST | `@Public()` | `/signup/profile` | OK |
| `/api/v1/auth/forgot-password` | POST | `@Public()` | `/forgot-password` | OK (enumeration-safe) |
| `/api/v1/auth/forgot-password/verify` | POST | `@Public()` | `/forgot-password/verify` | OK |
| `/api/v1/auth/reset-password` | POST | `@Public()` | `/reset-password` | OK (revokes all sessions) |
| `/api/v1/auth/set-password` | POST | JWT | Account security | OK |
| `/api/v1/auth/change-password` | POST | JWT | Account security | OK (revokes sessions + clears cookies) |
| `/api/v1/auth/verify-email` | POST | JWT | Account security | OK |
| `/api/v1/auth/verify-phone` | POST | JWT | Account security | OK |
| `/api/v1/auth/sessions` | GET | JWT | Account security | OK |
| `/api/v1/auth/logout-all` | POST | JWT | Account security | OK |
| `/api/v1/auth/refresh` | POST | `@Public()` | `api-client.ts` | OK (atomic rotation via `updateMany`) |
| `/api/v1/auth/logout` | POST | **JWT (`AUTH-AUD-007`)** | `AuthProvider.logout()` | **P2:** Fails with 401 if access token expired, skipping refresh-token DB revocation |
| `/api/v1/auth/me` | GET | JWT | `AuthProvider.refreshUser()` | OK (401 for unauthenticated visitors is expected) |
| `/api/v1/auth/dev-inbox` | GET | `@Public()` | Dev only | OK (returns `404` when `NODE_ENV=production`) |
