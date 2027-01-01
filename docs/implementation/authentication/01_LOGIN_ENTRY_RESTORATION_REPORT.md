# 01 — Login Entry Restoration Report (`AUTH-AUD-001`)

- **File Restored:** `web/src/app/(auth)/login/page.tsx`
- **Source:** Recovered verbatim from GitHub commit `f251643` (`LoginEntryPage`, 162 lines).
- **Flow Restored:** `/login` (email/mobile contact entry + validation + `writeAuthFlow()`) → `/login/method` (Password or OTP) → `/login/password` or `/login/otp` → Role-based destination.
- **Verified:** Unit test confirms `login/page.tsx` exports `LoginEntryPage`, calls `writeAuthFlow()`, routes to `/login/method`, and no longer duplicates `login/method/page.tsx`.
