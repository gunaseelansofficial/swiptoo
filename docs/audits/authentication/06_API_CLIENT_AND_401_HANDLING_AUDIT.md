# 06 — API Client & HTTP 401 Handling Audit

## Root Cause of Expected 401 Noise on Public Pages (`AUTH-AUD-003`)
1. `web/src/providers/AuthProvider.tsx:62-64` unconditionally calls `webApi.me()` (`GET /api/v1/auth/me`) on initial mount for **every visitor**, including unauthenticated guests.
2. Backend properly returns `401 Unauthorized` (do NOT change this to `200`).
3. `web/src/shared/api-client.ts:68-75` catches the `401` on `/auth/me`, calls `tryRefreshToken()` (`POST /api/v1/auth/refresh`) even when `webTokenStorage.getRefreshToken()` is `null`!
4. Backend returns a **second** `401 Unauthorized`.

## Impact
- **Functional:** Public pages still load cleanly (guest state sets `user = null`).
- **Noise / Load:** Doubles unnecessary unauthenticated auth requests (`2 × 401`) on every cold guest page load.

## Recommended Fix (Do NOT Apply Until Approved)
In `SwiftooApiClient.tryRefreshToken()` or `AuthProvider.refreshUser()`, skip calling `/auth/me` or `/auth/refresh` on initial mount if neither a local token nor a prior session hint cookie/flag exists (or check `credentials` intentionally without spamming refresh when no session existed).
