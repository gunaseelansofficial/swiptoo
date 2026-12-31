# Wave 02 — Payment & Financial Reliability Report

- Preserved all Wave 01 / 01.1 protections: raw-body HMAC-SHA256 verification, atomic `prisma.$transaction()` wrapping `webhookEvent.create` + payment update, `payment.authorized` kept distinct from `COMPLETED`, `currency === 'INR'` & `amount === payment.amountPaise` checks, and `WALLET` safely disabled in backend and frontend.
- **`PAY-003` Verified:** `eventKey` uses `rzp:${headerEventId}` or deterministic raw-body SHA-256 hash (no `crypto.randomUUID()` fallback).
- Remaining future enhancements (Wave 3/4): automated Razorpay refund API integration (`PAY-005`) and `payment.captured` fallback recovery table (`PAY-004`).
