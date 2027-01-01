# 03 — Authentication Root Cause Report (`AUTH-AUD-001`)

**Severity:** **P0 — Complete Login Blocker**  
**Affected Files:**
- `web/src/app/(auth)/login/page.tsx` (lines 1–161)
- `web/src/app/(auth)/login/method/page.tsx` (lines 1–161)
- `web/src/app/(auth)/login/password/page.tsx` (lines 26–35)
- `web/src/app/(auth)/login/otp/page.tsx` (lines 28–37)

## Exact Cryptographic Evidence
- `web/src/app/(auth)/login/page.tsx` SHA-256: `8FD2A83A8E73E2B59DF0BA3CD08139A252FBE556968B7AFB1E1835700964631B`
- `web/src/app/(auth)/login/method/page.tsx` SHA-256: `8FD2A83A8E73E2B59DF0BA3CD08139A252FBE556968B7AFB1E1835700964631B`
- Remote `f251643` `web/src/app/(auth)/login/page.tsx` SHA-256: `729E9B07C40055F22D1DA21F46B2FD9F94E4FBBCFB92F4A84A71CDAFC4F24B06` (`LoginEntryPage`, 162 lines)

## Failure Trace
1. User navigates to `/login` (or `/admin/login` → `/login?redirect=/admin`).
2. `ChooseLoginMethodPage` mounts (`login/page.tsx:27-31`):
   ```tsx
   const flow = readAuthFlow();
   if (!flow?.contact) {
     router.replace('/login');
     return;
   }
   ```
3. Because the contact-entry form was overwritten, `writeAuthFlow({ contact })` is **never executed**.
4. Clicking **Login with Password** (`<Link href="/login/password">`) or **Login with OTP** (`if (!contact) return;`) cannot proceed because `contact` is `""`.
5. `login/password/page.tsx:28-31` also redirects back to `/login` when `!flow?.contact`.

## Exact Remediation (Do NOT Apply Until Approved)
Restore `web/src/app/(auth)/login/page.tsx` verbatim from commit `f251643` (`LoginEntryPage`), which collects mobile/email, validates via `isValidIndianMobile`/`isValidEmail`, calls `writeAuthFlow()`, and navigates to `/login/method`.
