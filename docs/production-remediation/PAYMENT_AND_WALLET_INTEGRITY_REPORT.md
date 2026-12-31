# Payment & Wallet Integrity Report

## 1. Razorpay Raw-Body Webhook Verification (`PAY-001`)
- **Original Defect:** `PaymentsService.handleWebhook()` verified HMAC-SHA256 against `JSON.stringify(payload)` instead of the exact raw request body received from Razorpay.
- **Fix:**
  - Enabled `{ rawBody: true }` in `NestFactory.create(AppModule, { bufferLogs: true, rawBody: true })` (`api/src/main.ts`).
  - Updated `PaymentsController.webhook()` to read `req.rawBody` and `x-razorpay-event-id` header.
  - Updated `PaymentsService.handleWebhook()` to reject missing/empty `rawBody` and verify HMAC-SHA256 with `crypto.timingSafeEqual` directly against the `rawBody` Buffer.
  - Replaced `crypto.randomUUID()` fallback with `x-razorpay-event-id` (`rzp:<id>`) or deterministic SHA-256 hash of `rawBody`.
  - Added `P2002` duplicate-insert handling returning `{ received: true, duplicate: true }` for concurrent retries.
  - Tightened `verifyRazorpayPayment()` to require currency `INR` and status in `['authorized', 'captured']`.
- **Verification:** 3/3 unit tests PASSED (whitespace-variant raw body accepted; tampered/invalid/missing signature & missing rawBody rejected; concurrent `P2002` duplicate handled idempotently).

## 2. Wallet Payment Method (`PAY-002`)
- **Finding Confirmed:** Codebase search confirmed the only `walletBalancePaise` column belongs to `DeliveryPartnerProfile` (partner commission balance). There is **no customer wallet model or ledger**.
- **Fix:** Safely disabled `WALLET` in `OrdersService.createCustomerOrder()` (`api/src/orders/orders.module.ts`), returning `BadRequestException('Wallet payment is currently unavailable. Please select Cash on Delivery or Online payment.')`.
- **Verification:** 1/1 unit test PASSED.

## 3. Atomic Coupon Redemption (`DB-001`)
- **Original Defect:** Coupon `usedCount` was incremented unconditionally inside `$transaction`, allowing concurrent requests to exceed `maxUses`.
- **Fix:** Updated `CouponsService.computeDiscountPaise()` to return `maxUses`, and replaced `tx.coupon.update()` in `OrdersService.createOrderTransactional()` with conditional `tx.coupon.updateMany()` checking `isActive: true`, `expiresAt >= now`, and `usedCount < maxUses` (when non-null), throwing `BadRequestException` if `count === 0`.
- **Verification:** 1/1 unit test PASSED. Live concurrent PostgreSQL stress test remains pending staging DB access.
