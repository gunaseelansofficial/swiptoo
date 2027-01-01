# 10 — Consolidated Authentication Findings Register

| ID | Severity | File & Line | Summary |
| --- | --- | --- | --- |
| `AUTH-AUD-001` | **P0** | `web/src/app/(auth)/login/page.tsx:1-161` | Byte-for-byte duplicate of `login/method/page.tsx`; missing `LoginEntryPage` causes self-redirect loop & blocks ALL logins |
| `AUTH-AUD-002` | **P1** | `web/src/app/(auth)/login/otp/page.tsx:81-93` | OTP login does not route `ADMIN` → `/admin` or `DELIVERY_PARTNER` → `/delivery` |
| `AUTH-AUD-003` | **P1** | `web/src/providers/AuthProvider.tsx:62-64`, `api-client.ts:68-75` | Unauthenticated visitors trigger `/auth/me` (401) → `/auth/refresh` (401) on every public page |
| `AUTH-AUD-004` | **P1** | `web/src/components/auth/RoleGuard.tsx:20-25` | Redirects `/admin` & `/delivery` to broken `/login?redirect=...` (compound blocker with `AUTH-AUD-001`) |
| `AUTH-AUD-005` | **P2** | `web/src/app/(auth)/login/method/page.tsx:73` | Drops non-checkout `redirect` params when clicking Create Account |
| `AUTH-AUD-006` | **P2** | `web/src/lib/auth-flow.ts:14` | `sessionStorage` auth flow lost on new tab or direct `/login/method` open |
| `AUTH-AUD-007` | **P2** | `api/src/auth/auth.module.ts:499-515` | `POST /auth/logout` requires valid access token; expired access token skips refresh DB revocation |
| `AUTH-AUD-008` | **P2** | `web/src/components/auth/RoleGuard.tsx:49` | Renders blank `()` for phone-only users (`user.email` is null) |
| `AUTH-AUD-009` | **P3** | `web/src/app/(management)/admin/login/page.tsx:9` | Legacy redirect hits broken `/login?redirect=/admin` |
