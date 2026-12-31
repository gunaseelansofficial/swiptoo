# Updated Production Blockers Register (Post-Wave 02)

| Group | Status | Details |
| --- | --- | --- |
| **P0 Code Blockers (8/8)** | **Resolved locally** | S3 IAM, private media proxy, Socket.IO origin allowlist, raw-body atomic Razorpay webhook, `WALLET` disabled, atomic coupon guard, Swagger disabled in prod, `ws` patched, `layout.tsx` recovered |
| **P1 Code Findings (9/10)** | **Resolved locally** | `SEC-004`–`SEC-009`, `DB-002`, `DB-003`, `PAY-003` resolved & unit-tested |
| **P1 Owner Decision (`SEC-010`)** | **Pending decision** | Custom same-site domain (`swiptoo.com` + `api.swiptoo.com`) recommended before removing `localStorage` bearer token fallback |
| **Live Infrastructure Gates** | **Pending staging/EC2** | PG 18.3/18.7 migrations + 20-way coupon test, EC2 IAM live S3 smoke test, live Socket.IO origin test, Razorpay test-mode webhook |
| **Dependency Risk Exceptions** | **Pending owner approval** | `prisma`→`deepmerge-ts`/`effect`, `zod` v3 (mitigated w/ `.max()` bounds), `next`→`postcss` |
