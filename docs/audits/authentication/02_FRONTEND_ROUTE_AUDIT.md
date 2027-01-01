# 02 — Frontend Authentication Route Audit

| Route | File | Role / Purpose | Status | Findings |
| --- | --- | --- | --- | --- |
| `/login` | `web/src/app/(auth)/login/page.tsx` | **Expected:** Contact entry (`LoginEntryPage`) | **BROKEN (P0)** | Byte-for-byte duplicate of `login/method/page.tsx` (`ChooseLoginMethodPage`); self-redirects to `/login` when `!flow?.contact` |
| `/login/method` | `web/src/app/(auth)/login/method/page.tsx` | Choose Password or OTP | **Blocked by `/login`** | Redirects to `/login` if `!flow?.contact`; `signupHref` drops non-checkout redirects |
| `/login/password` | `web/src/app/(auth)/login/password/page.tsx` | Password verification | **Blocked by `/login`** | Redirects to `/login` if `!flow?.contact`; ignores deep link redirects for `ADMIN`/`DELIVERY_PARTNER` |
| `/login/otp` | `web/src/app/(auth)/login/otp/page.tsx` | OTP verification | **Blocked + Bug (P1)** | Does NOT route `ADMIN` → `/admin` or `DELIVERY_PARTNER` → `/delivery` (`lines 81-93`) |
| `/signup` | `web/src/app/(auth)/signup/page.tsx` | Direct customer signup | **OK** | Calls `POST /auth/register/direct`; preserves `/checkout` & `/payment` redirects |
| `/signup/verify` | `web/src/app/(auth)/signup/verify/page.tsx` | OTP signup verify | Present | Part of OTP signup flow |
| `/signup/profile` | `web/src/app/(auth)/signup/profile/page.tsx` | OTP signup profile completion | Present | Triggered from `/login/otp` when `needsRegistration: true` |
| `/forgot-password` | `web/src/app/(auth)/forgot-password/page.tsx` | Request reset OTP | **OK** | Uses `writeAuthFlow()` and routes to `/forgot-password/verify` |
| `/forgot-password/verify` | `web/src/app/(auth)/forgot-password/verify/page.tsx` | Verify reset OTP | Present | Routes to `/reset-password` |
| `/reset-password` | `web/src/app/(auth)/reset-password/page.tsx` | Set new password | Present | Calls `POST /auth/reset-password` |
| `/reset-password/success` | `web/src/app/(auth)/reset-password/success/page.tsx` | Confirmation screen | Present | Links back to login |
| `/auth/success` | `web/src/app/(auth)/auth/success/page.tsx` | Post-auth redirect | **OK** | 2s countdown redirect; clears `auth-flow` state |
| `/register` | `web/src/app/(auth)/register/page.tsx` | Legacy redirect | **OK** | Redirects to `/signup` |
| `/admin/login` | `web/src/app/(management)/admin/login/page.tsx` | Legacy admin redirect | **Blocked by `/login` (P3)** | Redirects to `/login?redirect=/admin` |
