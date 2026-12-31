# 12 — Prioritized Remediation Plan

**Execution Rule:** No source code changes have been made during this audit. Present this plan for approval before implementing fixes.

---

## Wave 1 — P0 Production Blockers (Must Fix Before Launch)

1. **AWS S3 IAM Role Chain + Private Asset Delivery** (`BLK-001`, `BLK-002`)
   - Update `StorageService` (`api/src/storage/storage.module.ts`) to use the AWS SDK default credential provider chain when static keys are omitted, reject incomplete key pairs, default `S3_REGION` to `eu-north-1` (or require explicitly), and disallow `local` driver in production.
   - Separate keys into `public/{products,categories,banners,storefront}/` and `private/{avatars,evidence}/{userId}/`.
   - Implement presigned GET URLs (preferred low-RAM approach) or streaming backend media proxy with strict prefix validation.
   - *Complexity:* Medium | *Regression Risk:* Medium (verify all image URL consumers in `web/src`).

2. **Socket.IO CORS Allowlist** (`BLK-003`)
   - Replace `origin: true` in `api/src/realtime/realtime.module.ts:31-35` with exact origin validation against `CORS_ORIGINS` (or configure via `IoAdapter`).
   - *Complexity:* Low | *Regression Risk:* Low (verify Vercel origin in `CORS_ORIGINS`).

3. **Razorpay Raw-Body Webhook Verification** (`BLK-004`)
   - Enable `{ rawBody: true }` in `NestFactory.create(AppModule, { bufferLogs: true, rawBody: true })` and verify HMAC against `req.rawBody` Buffer in `PaymentsController.webhook`.
   - Replace `crypto.randomUUID()` fallback in `eventKey` with `x-razorpay-event-id` header or deterministic payload SHA-256.
   - *Complexity:* Low | *Regression Risk:* Low (add webhook signature unit test).

4. **Disable or Implement `WALLET` Payment Method** (`BLK-005`)
   - Immediately reject `paymentMethod: 'WALLET'` in `OrdersService.createCustomerOrder()` until a customer wallet ledger with atomic debit exists.
   - *Complexity:* Low | *Regression Risk:* Low.

5. **Atomic Coupon `maxUses` Guard** (`BLK-006`)
   - Inside `$transaction` in `orders.module.ts:311-315`, use conditional update checking `usedCount < maxUses` (when `maxUses !== null`) and throw `BadRequestException` if `count === 0`.
   - *Complexity:* Low | *Regression Risk:* Low.

6. **Disable Public Swagger in Production** (`BLK-007`)
   - Guard `SwaggerModule.setup('api/docs', ...)` with `if (envService.get('NODE_ENV') !== 'production')`.
   - *Complexity:* Trivial | *Regression Risk:* None.

7. **Safe Non-Breaking `ws` Dependency Patch** (`BLK-009`)
   - Run `npm audit fix` (without `--force`) in `api` and `web` to patch `ws` (`GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`).
   - *Complexity:* Low | *Regression Risk:* Low (test Socket.IO connect/disconnect).

8. **Staging Verification (Node 24 + PostgreSQL 18.7)** (`BLK-008`)
   - Run `npm ci`, `prisma validate`, `prisma migrate deploy` (against isolated test DB), `typecheck`, `lint`, `test`, `build`, and smoke tests for auth, S3 IAM, Razorpay webhook, and Socket.IO.

---

## Wave 2 — P1 High-Priority Security & Reliability

1. Harden `imageFileFilter` (exact allowlist + magic bytes) and add `@Roles()` + `@Throttle()` on `POST /api/v1/account/upload` (`SEC-004`, `SEC-005`).
2. Fix `UsersService.updateProfile()` to disallow unverified phone swaps (`SEC-008`).
3. Fix `localDir + path.sep` prefix check in `StorageService.deleteImage()` (`SEC-006`).
4. Add `.max()` array bounds to Zod order/cart/coupon schemas (`SEC-007`).
5. Require distinct `OTP_HMAC_SECRET` in production and add fail-fast production env checks (`SEC-009`).
6. Handle `P2002` cleanly for `idempotencyKey` retries (`DB-002`).
7. Add `connection_limit=10&pool_timeout=20` to `DATABASE_URL`, `app.enableShutdownHooks()`, and split `/health/live` & `/health/ready` (`DB-003`).
8. Add `STOREFRONT_COUPONS` to `env.config.ts` and validate `admin/storefront/settings` + `products/bulk`.
9. Implement compensating S3 delete on failed DB writes & log delete errors.
10. Evaluate moving web auth away from `localStorage` once custom domain makes cookies same-site (`SEC-010`).

---

## Wave 3 — P2 Maintainability & Performance

1. Replace sequential 7-day aggregate loop in `DeliveryService.getStats()` (`delivery.module.ts:297-314`).
2. Pass matching `secure`/`sameSite` attributes to `res.clearCookie()` (`auth.module.ts:156-159`).
3. Use atomic `updateMany` for refresh token rotation (`auth.service.ts:1328-1332`).
4. Use `timingSafeEqual` + atomic attempt tracking on delivery/pickup OTP verification (`delivery.module.ts:449-530`).
5. Align legacy `registerSchema` password minimum from 6 to 8 chars (`validation.ts:16`).
6. Plan controlled upgrades for `multer` (1.x → 2.x) and `zod` (3.x → 4.x) in dedicated PRs.

---

## Wave 4 — P3 Future Enhancements

1. CloudFront + Origin Access Control (OAC) in front of `swiptoo-production-storage`.
2. Automated Razorpay refund API integration & `payment.captured` fallback recovery table.
3. Structured JSON logging (Pino) with request correlation IDs.
4. Separate production bootstrap seed script from demo `seed.ts`.
