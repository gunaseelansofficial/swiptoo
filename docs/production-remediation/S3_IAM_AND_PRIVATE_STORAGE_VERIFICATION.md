# S3 IAM & Private Storage Verification

## 1. Root Cause Fixed (`S3-001` & `S3-002`)
- Previously, `StorageService` threw on startup if `S3_ACCESS_KEY_ID` or `S3_SECRET_ACCESS_KEY` were empty, blocking EC2 IAM role authentication (`SwiptooProductionEC2Role`).
- Previously, `saveImage()` returned direct public S3 object URLs (`https://bucket.s3.region.amazonaws.com/uploads/...`) which return HTTP `403` when S3 Block Public Access is enabled.

## 2. Changes Implemented
- **`api/src/shared/env.config.ts`:**
  - Changed `S3_REGION` default from `ap-south-1` → `eu-north-1`.
  - Added `superRefine` rules requiring `S3_BUCKET` and `S3_REGION` when `STORAGE_DRIVER=s3` and rejecting incomplete credential pairs (only key OR only secret).
- **`api/src/storage/storage.module.ts`:**
  - Omits `credentials` property from `S3Client` when both static keys are empty → AWS SDK v3 uses the default credential provider chain (EC2 IMDSv2 + automatic temporary credential rotation).
  - Supports custom `S3_ENDPOINT` (`forcePathStyle: true`) and complete static key pairs for local/S3-compatible backward compatibility.
  - Added strict extension/MIME `Set` allowlists and `hasValidImageMagicBytes()` (JPEG, PNG, WebP).
  - Added `sanitizeObjectKey()` rejecting `..`, null bytes, backslashes, and unsafe characters.
  - Scoped keys into `public/{products,categories,banners,storefront}/` and `private/evidence/{userId}/`.
  - Added `MediaController` streaming proxy:
    - `GET /api/v1/media/public/*path` (`@Public()`, allows only `public/` or legacy `uploads/`, `Cache-Control: public, max-age=86400, immutable`, `ETag` / `304`, `X-Content-Type-Options: nosniff`).
    - `GET /api/v1/media/private/*path` (requires JWT; allows `ADMIN` or key containing `/{user.id}/`, `Cache-Control: private, max-age=300`, `403` otherwise).
  - Fixed local fallback path traversal check to `this.localDir + path.sep`.
  - Logged S3/local delete errors instead of silently swallowing them.
- **Upload Callers Updated:** `products.module.ts`, `categories.module.ts`, `banners.module.ts`, `storefront.module.ts`, `account.module.ts` (`@Roles(CUSTOMER, ADMIN)` + private `evidence/${user.id}`).
- **Frontend Updated:** `web/src/shared/api-client.ts` `resolveMediaUrl()` preserves `/api/v1/media/...` paths without duplicating `/api/v1`.

## 3. Verification Results
- **Unit tests (mocked AWS SDK):** 10/10 PASSED (`p0-security.spec.ts`).
- **EC2 Live IAM Acceptance Test:** **PENDING INFRASTRUCTURE ACCEPTANCE** (must verify `PutObject` → `GetObject` via `/api/v1/media/public/...` → `DeleteObject` on EC2 with `SwiptooProductionEC2Role` and empty static keys).
