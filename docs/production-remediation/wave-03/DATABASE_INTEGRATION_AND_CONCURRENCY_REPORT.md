# Database Integration & Concurrency Report

- **Local Service:** `postgresql-x64-18` (PostgreSQL **18.3** running locally).
- **Test Execution Status:** **PENDING** authorized local `DATABASE_URL` credentials (never guess or reset local passwords; never point at production RDS).
- **Verified Code & Unit Controls:**
  - Atomic stock decrement (`stock: { gte: item.quantity }`)
  - Atomic coupon redemption (`usedCount < maxUses`)
  - Order `idempotencyKey` `P2002` handling
  - Atomic webhook event + payment update in one `$transaction`
  - Production guard on `api/prisma/seed.ts` (`P3-04`)
- **Mandatory Staging Commands (PG 18.7):** Run `npx prisma validate`, `npx prisma migrate deploy`, `npx prisma migrate status`, and 20-way concurrent coupon redemption test against an isolated PG 18.7 database.
