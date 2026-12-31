# Coupon Concurrency Test Report

**Date:** 2026-12-31

## 1. Implementation Verified (`api/src/orders/orders.module.ts`)
Inside `prisma.$transaction()`:
```ts
const couponClaim = await tx.coupon.updateMany({
  where: {
    id: quote.couponId,
    isActive: true,
    expiresAt: { gte: new Date() },
    ...(quote.couponMaxUses !== null
      ? { usedCount: { lt: quote.couponMaxUses } }
      : {}),
  },
  data: { usedCount: { increment: 1 } },
});
if (couponClaim.count === 0) {
  throw new BadRequestException('Coupon usage limit reached or coupon is no longer active');
}
```
- **Unit Mock Test (`api/test/p0-security.spec.ts`):** **PASS** (1/1 — verifies conditional `where: { id, usedCount: { lt: 1 } }` and throws `BadRequestException` when `count === 0`).
- **20-Way Real PostgreSQL Concurrency Stress Test:** **PENDING** isolated test `DATABASE_URL` (PostgreSQL 18.3 local / 18.7 staging).
