# 04 — Database & Prisma Migration Audit

**Database:** AWS RDS PostgreSQL `18.7` (`swiptoo-db` / `swiptoo_db`, role `swiptoo_app`)  
**ORM:** Prisma `^6.19.3`  
**SSL Requirement:** TLS 1.3 with strict CA certificate verification (`sslmode=verify-full`)  
**Schema:** `api/prisma/schema.prisma` (55 models, 10 enums)  
**Migrations:** 12 migration directories

---

## 1. PostgreSQL 18.7 Compatibility Status

- **Status:** **NOT VERIFIED** (no local PostgreSQL 18.7 instance and `api/node_modules` not installed locally).
- Prisma 6.19.3 supports PostgreSQL 12–17 officially; **PostgreSQL 18.7 must be verified in an isolated staging/test database** with `prisma validate`, `prisma migrate deploy`, and CRUD/transaction smoke tests before pointing at production.
- Ensure `DATABASE_URL` includes:
  ```text
  ?sslmode=verify-full&sslrootcert=/etc/ssl/certs/rds-global-bundle.pem&connection_limit=10&pool_timeout=20
  ```
- **Never** use `sslmode=no-verify` or disable TLS certificate validation.
- **Never** connect the application as the RDS master user; use `swiptoo_app` with DML privileges (and separate migration execution if desired).

---

## 2. Migration History Inventory (12 Migrations)

| # | Migration Directory | Size (bytes) | Destructive / Schema-Alter Operations |
| ---: | --- | ---: | --- |
| 1 | `20261215100654_init` | 19,617 | None (initial DDL) |
| 2 | `20261219000100_store_requests` | 461 | None |
| 3 | `20261219120000_storefront_cms` | 8,486 | None |
| 4 | `20261220030000_category_subcategories` | 4,109 | None |
| 5 | `20261220150000_product_details_variants` | 6,262 | None |
| 6 | `20261220190000_full_image_banners` | 1,533 | None |
| 7 | `20261221030000_category_image_alt` | 124 | None |
| 8 | `20261221214500_checkout_delivery_settings` | 6,146 | None |
| 9 | `20261222141000_order_tracking_realtime` | 6,068 | None |
| 10 | `20261222180000_customer_account_suite` | 13,910 | None |
| 11 | `20261222230000_unified_customer_auth` | 4,886 | `ALTER COLUMN "email" DROP NOT NULL`, `ALTER COLUMN "phone" DROP NOT NULL`, `ALTER COLUMN "passwordHash" DROP NOT NULL` (relaxation — safe, non-destructive) |
| 12 | `20261224143000_address_location_metadata` | 367 | None |

- No `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or `DELETE FROM` statements found in any migration.
- **Schema drift verification:** **NOT VERIFIED** locally (requires `prisma migrate diff` against a live test DB).

---

## 3. Data Integrity, Indexing & Concurrency Findings

| ID | Severity | Finding | Location | Recommendation |
| --- | --- | --- | --- | --- |
| DB-001 | **P0** | Coupon `usedCount` increment lacks atomic `maxUses` guard inside transaction | `api/src/orders/orders.module.ts:311-315` | Use `tx.coupon.updateMany` with `where: { id, OR: [{ maxUses: null }, { usedCount: { lt: coupon.maxUses } }] }` or conditional SQL inside `$transaction` to prevent coupon overuse under concurrency. |
| DB-002 | **P1** | `idempotencyKey` pre-check runs outside transaction | `api/src/orders/orders.module.ts:239-247` | Catch Prisma `P2002` unique constraint error on `idempotencyKey` and return the existing order (after verifying `customerId === userId`). |
| DB-003 | **P1** | Unbounded/default Prisma connection pool size on 2 GB EC2 + RDS | `api/prisma/schema.prisma:5-8` | Set explicit `connection_limit=10&pool_timeout=20` in `DATABASE_URL` to protect small RDS `max_connections`. |
| DB-004 | **P2** | Sequential N+1 aggregate loop in partner stats | `api/src/delivery/delivery.module.ts:297-314` | Replace 7 sequential `prisma.commission.aggregate()` calls with a single grouped query or `Promise.all()`. |
| DB-005 | **P2** | Floating-point `commissionRate` & `discountValue` used alongside integer paise | `api/prisma/schema.prisma` | Monetary totals are safely stored as integer paise (`*Paise`), which avoids float rounding drift. Keep `Math.round()` on rate multiplications; consider `Decimal` for rates if exact accounting precision is required. |
| DB-006 | **P2** | Missing explicit foreign key on `StoreRequest.customerId` / `AppNotification.orderId` | `api/prisma/schema.prisma:919-930` | Consider adding proper relations or cleanup jobs if accounts/orders are archived. |

### Positive Database Practices Observed
- All money amounts use integer **paise** (`subtotalPaise`, `totalPaise`, `amountPaise`, etc.) — prevents IEEE 754 currency errors.
- Atomic conditional stock decrement (`stock: { gte: item.quantity }`) inside `$transaction` prevents overselling (`api/src/orders/orders.module.ts:285-308`).
- Atomic order acceptance claim (`deliveryPartnerId: null`) prevents double assignment (`api/src/realtime/realtime.module.ts:365-383`).
- `Commission.orderId` and `DailySettlement(partnerId, businessDate)` unique constraints prevent duplicate commission/settlement rows.
- `Payment.gatewayOrderId` and `Payment.gatewayPaymentId` unique constraints help prevent duplicate payment recording.
- IST (`Asia/Kolkata`) timezone handling is consistently implemented in `checkout.module.ts`, `delivery.module.ts`, and `settlements.module.ts`.

---

## 4. Seed Script Audit (`api/prisma/seed.ts`)

**WARNING: DO NOT RUN `npm run db:seed` IN PRODUCTION.**

Hardcoded demo accounts & passwords found in `api/prisma/seed.ts`:
- Lines 10-12: `Admin@123`, `Partner@123`, `Customer@123` (never create in production!).
- Creates demo admin (`admin@swiftoo.com`), 3 demo delivery partners, 2 demo customers (`test@example.com`, `customer2@swiftoo.com`), 21 categories, 35 sample products using external Unsplash/Picsum URLs, 2 long-lived coupons (`SWIFTOO50`, `SAVE10` expiring 2028), 1 sample delivered order (`ORD001`), and 3 banners.

**Recommended Separation:**
- **Mandatory production bootstrap (idempotent, secret-free):** default `AuthSettings`, `DeliverySettings`, `BusinessSettings`, `HomepageSettings` / `FooterSettings`, and a single admin account provisioned via one-time CLI prompt or environment variable (rotated immediately).
- **Optional demo/staging seed:** keep `seed.ts` and `seeds/catalogue/*` strictly gated by `if (process.env.NODE_ENV === 'production') throw new Error(...)`.
