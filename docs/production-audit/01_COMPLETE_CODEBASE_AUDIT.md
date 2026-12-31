# 01 — Complete Codebase Audit & Architecture Inventory

**Project:** SWIPTOO 2.0 QuickCommerce  
**Audit Date:** 2026-12-31  
**Target Architecture:** Vercel (Next.js frontend) → Nginx + PM2 + NestJS API (AWS EC2 `eu-north-1`) → AWS RDS PostgreSQL 18.7 & AWS S3 (`SwiptooProductionEC2Role`)  
**Local Git Status:** **No `.git` directory present** in `d:\GUNA\SWIPTOO` (commit `f251643` and git-tracked secrets history could not be verified locally).

---

## 1. Repository Metrics

| Metric | Count | Notes |
| --- | ---: | --- |
| Backend TypeScript files (`api/src`) | 49 | NestJS 11 modular monolith |
| Frontend source files (`web/src`) | 156 | Next.js 15 App Router + React 19 |
| Frontend route pages (`page.tsx`) | 68 | Public, customer account, admin, delivery |
| NestJS controllers | 24 | Global prefix `/api/v1` |
| NestJS HTTP route handlers | 205 | Counted across `@Get/@Post/@Put/@Patch/@Delete` |
| Prisma models | 55 | PostgreSQL datasource |
| Prisma enums | 10 | Roles, order/payment/settlement/CMS enums |
| Prisma migrations | 12 | `20261215100654_init` to `20261224143000_address_location_metadata` |

---

## 2. Backend Module Inventory (`api/src/app.module.ts`)

| Module | Path | Responsibility | Global / Special |
| --- | --- | --- | --- |
| `AppConfigModule` | `api/src/config/env.module.ts` | Zod-validated `EnvService` | `@Global()` |
| `PrismaModule` | `api/src/prisma/prisma.module.ts` | `PrismaService` lifecycle (`$connect` / `$disconnect`) | `@Global()` |
| `StorageModule` | `api/src/storage/storage.module.ts` | S3 / local disk upload & delete | `@Global()` — **P0 IAM blocker** |
| `RealtimeBusModule` | `api/src/realtime/realtime-bus.module.ts` | In-memory Socket.IO emitter & partner socket map | `@Global()` (single-process only) |
| `ScheduleModule` | `@nestjs/schedule` | Cron scheduling | Used by `SettlementsService` |
| `ThrottlerModule` | `@nestjs/throttler` | Global rate limit: `120 req / 60s` | `APP_GUARD` |
| `AuthModule` | `api/src/auth/auth.module.ts` | Password/OTP login, refresh, sessions, dev inbox, admin auth settings | `SmsService`, `EmailService`, `JwtStrategy` |
| `UsersModule` | `api/src/users/users.module.ts` | Profile, addresses, wishlist | — |
| `StorefrontModule` | `api/src/storefront.module.ts` | Storefront CMS, home sections, offers, store requests | Reads `process.env.STOREFRONT_COUPONS` directly |
| `CategoriesModule` | `api/src/categories/categories.module.ts` | Categories & subcategories CRUD + image upload | `FileInterceptor` |
| `ProductsModule` | `api/src/products/products.module.ts` | Products, variants, specs, bulk update + image upload | `FilesInterceptor('images', 8)` |
| `ReviewsModule` | `api/src/reviews/reviews.module.ts` | Product reviews & admin moderation | — |
| `BannersModule` | `api/src/banners/banners.module.ts` | Hero/secondary/promo banners + image upload | `FileFieldsInterceptor` |
| `CouponsModule` | `api/src/coupons/coupons.module.ts` | Coupon validation & admin CRUD | — |
| `CheckoutModule` | `api/src/checkout/checkout.module.ts` | Delivery settings, zones, serviceability, totals | IST operating hours |
| `LocationModule` | `api/src/location/location.module.ts` | Geocoding, reverse geocode, autocomplete, routing | Geoapify / Photon / Nominatim + TTL cache |
| `CartModule` | `api/src/cart/cart.module.ts` | Cart validation | — |
| `DispatchModule` | `api/src/dispatch/dispatch.module.ts` | In-memory retry timers & partner broadcast | Startup sweep after 3s |
| `OrdersModule` | `api/src/orders/orders.module.ts` | Order quote, transactional creation, cancellation, status | — |
| `TrackingModule` | `api/src/tracking/tracking.module.ts` | Order tracking, chat, ratings, notifications | — |
| `AccountModule` | `api/src/account/account.module.ts` | Support tickets, returns, invoices (PDFKit), FAQs, prefs, evidence upload | `POST /account/upload` |
| `PaymentsModule` | `api/src/payments/payments.module.ts` | Razorpay order creation, verification, webhook | **P0 raw-body webhook bug** |
| `CommissionsModule` | `api/src/commissions/commissions.module.ts` | Delivery partner commission recording | Transactional |
| `DeliveryModule` | `api/src/delivery/delivery.module.ts` | Partner online status, GPS, pickup/delivery OTPs, earnings | — |
| `SettlementsModule` | `api/src/settlements/settlements.module.ts` | Nightly cron + admin daily closing | IST timezone |
| `AdminModule` | `api/src/admin/admin.module.ts` | Dashboard stats, analytics, admin management | `@Roles(ADMIN)` |
| `RealtimeModule` | `api/src/realtime/realtime.module.ts` | Socket.IO gateway | **P0 CORS `origin: true`** |
| `HealthModule` | `api/src/health/health.module.ts` | `/api/v1/health` DB ping | Always returns HTTP 200 |

Global providers registered in `AppModule` (`api/src/app.module.ts:69-74`):
- `GlobalHttpExceptionFilter` (`APP_FILTER`)
- `ThrottlerGuard` (`APP_GUARD`)
- `JwtAuthGuard` (`APP_GUARD` — deny-by-default unless `@Public()`)
- `RolesGuard` (`APP_GUARD`)

---

## 3. Frontend Architecture (`web/src`)

- **Framework:** Next.js `^15.5.29` (App Router), React `19`, Tailwind CSS `v4`, Socket.IO Client `4.8.1`, Leaflet `1.9.4`.
- **Route Groups:**
  - `(public)` — Storefront homepage, categories, subcategories, search, offers, product detail & reviews.
  - `(customer)` / account — Login, register, profile, addresses, orders, tracking, wishlist, support, returns.
  - `(management)/admin` — Login, dashboard, products, categories, subcategories, orders, payments, live-map, notifications, requests, storefront CMS editors & preview.
  - `(operations)/delivery` — Partner dashboard, orders, earnings.
- **API Client:** `web/src/shared/api-client.ts` + `web/src/lib/api.ts` using both `credentials: 'include'` (cookies) and `localStorage` bearer tokens.
- **Image Config:** `web/next.config.ts` sets `images: { unoptimized: true }` with no `remotePatterns`.

---

## 4. Railway-Specific & Legacy Artifacts

| File | Finding | Action for AWS |
| --- | --- | --- |
| `api/railway.json` | Railway build/deploy manifest (`NIXPACKS`, `startCommand`) | Archive/ignore; replace with PM2 + deployment script |
| `api/nixpacks.toml` | Pins `nodejs_22`, runs `db:migrate:deploy && npm run start` | Not used on EC2 (Node 24 LTS + PM2) |
| `api/src/main.ts:31` | Comment `// Trust Railway's reverse proxy` | Update comment; keep `trust proxy = 1` for single Nginx hop |
| `api/src/auth/sms.service.ts` | Supports `mock` provider + in-memory `devInbox` | Block `mock` at startup when `NODE_ENV=production` |
| `api/src/auth/email.service.ts` | Supports `mock` provider + in-memory `devInbox` | Block `mock` at startup when `NODE_ENV=production` |
| `api/src/auth/auth.module.ts:531` | `GET /api/v1/auth/dev-inbox` (returns 404 in prod) | Acceptable, consider removing from prod OpenAPI |
| `api/prisma/seed.ts` | Hardcoded credentials & Unsplash/Picsum demo data | Never run in production |

---

## 5. Third-Party Integrations

- **AWS SDK S3:** `@aws-sdk/client-s3` `^3.758.0`
- **Payments:** `razorpay` `^2.9.6`
- **Email:** `resend` `^6.51.2`, `nodemailer` `^11.1.0`
- **SMS:** Native `fetch()` to MSG91, 2Factor, Twilio
- **Maps / Geocoding:** Geoapify, Photon, Nominatim (`location.service.ts`)
- **PDF Generation:** `pdfkit` `^0.21.0`
- **Image Processing (devDep):** `sharp` `^0.35.6` (used by seed scripts, not runtime upload pipeline)
