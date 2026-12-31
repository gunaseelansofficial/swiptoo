# 07 — Payment Security & QuickCommerce Business Logic Audit

**Scope:** Razorpay integration (`api/src/payments/payments.module.ts`), order creation & cancellation (`api/src/orders/orders.module.ts`), checkout/serviceability (`api/src/checkout/checkout.module.ts`), coupons (`api/src/coupons/coupons.module.ts`), and delivery workflow (`api/src/delivery/delivery.module.ts`).

---

## 1. Payment Security Findings

| ID | Severity | Finding | Location | Impact & Remediation |
| --- | --- | --- | --- | --- |
| PAY-001 | **P0** | Webhook verifies HMAC against `JSON.stringify(payload)` instead of raw request body | `api/src/payments/payments.module.ts:169-174` | Razorpay signs the exact raw byte payload. Re-serializing parsed JSON fails verification if key order/whitespace differs. Enable `{ rawBody: true }` in `NestFactory.create()` and verify HMAC against `req.rawBody`. |
| PAY-002 | **P0** | `WALLET` payment method creates orders without checking or deducting wallet balance | `api/src/orders/orders.module.ts:422-442` | Any customer calling `POST /api/v1/orders` with `paymentMethod: "WALLET"` can place an order with `PaymentStatus.PENDING` and no debit. Either disable `WALLET` until a customer wallet ledger exists or implement atomic debit inside `$transaction`. |
| PAY-003 | **P1** | Webhook event deduplication falls back to `crypto.randomUUID()` | `api/src/payments/payments.module.ts:185` | If an event lacks `paymentId` and `orderGatewayId`, retries are not deduplicated. Use Razorpay's `x-razorpay-event-id` header or deterministic payload hash. |
| PAY-004 | **P1** | No `payment.captured` fallback order creation or `refund.*` webhook handling | `api/src/payments/payments.module.ts:202-218` | If a customer pays and closes the browser before `/orders/verify-payment`, payment is captured in Razorpay with no matching `Order` row. Add reconciliation/pending-order intent table and handle `refund.processed` events. |
| PAY-005 | **P1** | Order cancellation marks prepaid orders `PENDING_INITIATION` without calling Razorpay Refund API | `api/src/orders/orders.module.ts:557-560` | Refunds remain manual. Document operational SLA clearly or integrate authorized admin-triggered Razorpay refund endpoint. |
| PAY-006 | **P2** | `verifyRazorpayPayment` allows `status !== 'failed'` instead of requiring `captured` / `authorized` | `api/src/payments/payments.module.ts:141-143` | Tightening to `['authorized', 'captured'].includes(paymentEntity.status)` prevents accepting unexpected gateway states. |

### Positive Payment Controls Observed
- Server-side authoritative pricing (`computeOrderQuote`) is used for both Razorpay order creation and verification — client prices are never trusted.
- HMAC-SHA256 verification uses `crypto.timingSafeEqual`.
- `verifyRazorpayPayment` fetches the payment entity from Razorpay API and checks both `amount === quote.totalPaise` and `order_id === body.razorpayOrderId`.
- `POST /api/v1/orders` explicitly rejects `paymentMethod: 'ONLINE'` so customers cannot mark online orders as paid directly.
- Unique constraints on `Payment.gatewayOrderId` and `Payment.gatewayPaymentId` prevent duplicate payment records.

---

## 2. QuickCommerce Business Logic Findings

| ID | Severity | Finding | Location | Remediation |
| --- | --- | --- | --- | --- |
| BIZ-001 | **P0** | Coupon `maxUses` race condition | `api/src/orders/orders.module.ts:311-315` | Enforce `usedCount < maxUses` atomically inside `$transaction` (not just in `computeDiscountPaise()` outside the transaction). |
| BIZ-002 | **P1** | `idempotencyKey` pre-check outside transaction | `api/src/orders/orders.module.ts:239-247` | Handle `P2002` inside/around `$transaction` cleanly and return existing order. |
| BIZ-003 | **P1** | Unbounded `items` array in order/cart schemas | `api/src/shared/validation.ts:62-135` | Add `.max(50)` (or business max) on `items` and `productIds` arrays. |
| BIZ-004 | **P2** | `DispatchService` retry timers stored only in memory | `api/src/dispatch/dispatch.module.ts:11` | Acceptable for single-process PM2; `onModuleInit` recovery sweep retries `PACKED`/`BROADCASTING` orders after restart. Document that PM2 must stay `instances: 1`. |
| BIZ-005 | **P2** | `CheckoutService.evaluateServiceability` uses first matching active zone without priority sorting on overlap | `api/src/checkout/checkout.module.ts:294-318` | Ensure zones are ordered deliberately by `sortOrder` when overlapping pincodes/radii exist. |
| BIZ-006 | **P2** | No automatic expiry/restock sweep for stale unpaid orders | `api/src/orders/orders.module.ts` | COD orders stay `PLACED` until admin action; monitor abandoned orders. |

### Positive Business Logic Controls Observed
- Variant-aware atomic stock decrement (`stock: { gte: item.quantity }`) with parent product stock re-sync inside `$transaction`.
- Single-cancellation stock restoration guard (`status: { not: OrderStatus.CANCELLED }`).
- IST operating hours check supports overnight windows.
- Delivery partner double-acceptance prevented via atomic `deliveryPartnerId: null` updateMany.
- Commission recording runs inside the same `$transaction` as delivery completion.
