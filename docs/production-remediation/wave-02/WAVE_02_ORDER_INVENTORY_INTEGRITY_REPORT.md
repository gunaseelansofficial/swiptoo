# Wave 02 — Order & Inventory Integrity Report

- **`DB-002` / `BIZ-002` (`api/src/orders/orders.module.ts`):** Wrapped `this.prisma.$transaction(...)` in `try/catch` to handle concurrent `P2002` unique constraint errors on `idempotencyKey`, returning the existing order cleanly after verifying `customerId === userId` (otherwise `ForbiddenException`).
- **`SEC-007` / `BIZ-003` (`api/src/shared/validation.ts`):** Added `.max(50)` bounds on `items` arrays (`validateCartSchema`, `createOrderSchema`, `createRazorpayOrderSchema`, `verifyRazorpayPaymentSchema`) and `.max(100)` on `productIds` (`validateCouponSchema`).
- Preserved Wave 01 atomic stock decrement (`stock: { gte: item.quantity }`) and atomic coupon `maxUses` conditional update (`usedCount < maxUses`).
