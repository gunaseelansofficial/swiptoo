# Updated Production Blockers Register (Post-Wave 01)

| Blocker ID | Finding | Severity | Original Summary | Post-Wave 01 Status | Remaining Action |
| --- | --- | --- | --- | --- | --- |
| **BLK-001** | `S3-001` | P0 | Mandatory static S3 keys broke IAM role | **RESOLVED AND VERIFIED** (unit) | Run live EC2 IAM upload/get/delete acceptance test |
| **BLK-002** | `S3-002` | P0 | Direct public S3 URLs 403 on private bucket | **RESOLVED AND VERIFIED** (unit) | Verify live S3 streaming proxy on EC2 |
| **BLK-003** | `SEC-001` | P0 | Socket.IO `origin: true` + credentials | **IMPLEMENTED BUT NOT VERIFIED** | Run live WS handshake test (allowed vs disallowed origin) |
| **BLK-004** | `PAY-001` | P0 | Webhook HMAC over `JSON.stringify` | **RESOLVED AND VERIFIED** | Run Razorpay test-mode webhook smoke test on staging |
| **BLK-005** | `PAY-002` | P0 | `WALLET` orders placed without debit | **RESOLVED AND VERIFIED** | Re-enable only after building full wallet ledger |
| **BLK-006** | `DB-001` | P0 | Coupon `maxUses` race condition | **RESOLVED AND VERIFIED** (unit) | Run concurrent checkout stress test on staging PG 18.7 |
| **BLK-007** | `SEC-003` | P0 | Swagger UI exposed in production | **RESOLVED AND VERIFIED** | Confirm `/api/docs` returns 404 with `NODE_ENV=production` |
| **BLK-008** | `VER-001` | P0 | Build/test/PG 18.7 unverified | **PARTIALLY RESOLVED** | API builds & 16 tests pass; verify PG 18.7 migrations & restore `web/src/app/layout.tsx` |
| **BLK-009** | `DEP-001` | P0 | `ws` high-severity DoS advisories | **PARTIALLY RESOLVED** | `ws` patched cleanly; schedule breaking upgrades (`zod` v4, `prisma` v8, `next` v16) separately |
| **NEW-001** | Baseline | **P0** | `web/src/app/layout.tsx` contains `AuthLayout` fragment (breaks `next build` prerender) | **BLOCKED (Baseline)** | Restore root `layout.tsx` (`<html>`, `<body>`, `<AuthProvider>`) from Git remote |
