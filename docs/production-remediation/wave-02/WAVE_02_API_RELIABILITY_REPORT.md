# Wave 02 — API Reliability & Validation Report

- **`SEC-004`:** Per-route `@Throttle({ default: { limit: 10, ttl: 60_000 } })` added on `POST /api/v1/account/upload`.
- **`SEC-005` & `SEC-006`:** Strict MIME/extension allowlist + magic-byte checks + `this.localDir + path.sep` verified by unit tests.
- **`SEC-007`:** Zod array bounds added (`.max(50)` items, `.max(100)` productIds).
- **`STOREFRONT_COUPONS`:** Migrated from direct `process.env.STOREFRONT_COUPONS` to `EnvService.get('STOREFRONT_COUPONS')` in `api/src/storefront.module.ts`.
- Production Swagger remains disabled by default (`SWAGGER_ENABLED=false`).
- Health endpoints `/api/v1/health/live` (`200`) and `/api/v1/health/ready` (`200` / `503`) preserved.
