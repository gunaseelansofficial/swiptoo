# Payment Integrity Acceptance Report

**Date:** 2026-12-31

## 1. Wave 01.1 Hardening Applied (`api/src/payments/payments.module.ts`)
- **Atomic webhook processing:** Wrapped `webhookEvent.create()` and `payment.update()` / `payment.updateMany()` inside **one `prisma.$transaction()`**. If a payment update fails, the `WebhookEvent` row rolls back so Razorpay's retry is NOT silently suppressed.
- **Authorized vs Captured distinction:** `payment.authorized` is **explicitly ignored** for marking `PaymentStatus.COMPLETED`; only `payment.captured` transitions to `COMPLETED`.
- **Amount & Currency validation on webhooks:** `payment.captured` verifies `currency === 'INR'` and `amount === payment.amountPaise` before updating status.
- **Out-of-order protection:** `payment.failed` uses `status: PaymentStatus.PENDING` filter so delayed failure events never overwrite `COMPLETED`.
- **Raw-body HMAC-SHA256:** Verified against exact `req.rawBody` Buffer with `crypto.timingSafeEqual`.
- **Concurrent duplicates:** `P2002` returns `{ received: true, duplicate: true }`.
- **Wallet consistency:** `WALLET` is rejected by backend (`BadRequestException`) and absent from `web/src/components/CheckoutFlow.tsx`.

## 2. Verification Results
- **4/4 Payment webhook tests + 1/1 Wallet test PASSED** in `api/test/p0-security.spec.ts` (mocked Prisma).
- **Razorpay Test-Mode Live Webhook:** **PENDING** staging environment.
