# 08 — Database Authentication Integrity Report

- **Read-Only Audit:** No production database queries, resets, or user changes performed.
- **`User` model (`api/prisma/schema.prisma:55-100`):**
  - `email` & `phone` are nullable unique strings (allowing email-only, phone-only, or dual accounts).
  - `passwordHash` nullable (bcrypt cost 10 when set).
  - `isActive` defaults to `true`; `JwtStrategy.validate()` enforces `isActive === true` on every authenticated request.
  - `role` enum: `CUSTOMER | ADMIN | DELIVERY_PARTNER`.
- **Admin Eligibility (`AuthService.login()`):** Admin users bypass customer-only `enableMobilePassword` / `enableEmailPassword` toggles (`auth.service.ts:487-495`), so the Master Admin account (`ADMIN` role) can sign in directly via `/auth/login/password` once `/login` contact-entry is restored.
- **Refresh Tokens:** Stored as SHA-256 hashes in `RefreshToken.tokenHash` with `revokedAt`, `expiresAt`, `rememberMe`, and atomic rotation guard.
