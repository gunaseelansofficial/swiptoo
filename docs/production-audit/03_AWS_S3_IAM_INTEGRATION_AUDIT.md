# 03 — AWS S3 & IAM Instance Role Integration Audit

**Priority:** P0 (Production Blocker)  
**Target Bucket:** `swiptoo-production-storage` (`eu-north-1`)  
**IAM Role:** `SwiptooProductionEC2Role` (attached to EC2 instance)

---

## 1. Current Implementation Defects

### S3-001 (P0) — Mandatory Static Access Keys Break EC2 IAM Role Auth
- **Location:** `api/src/storage/storage.module.ts:41-56`
- **Evidence:**
  ```ts
  if (this.driver === 's3') {
    const bucket = this.envService.get('S3_BUCKET');
    const keyId = this.envService.get('S3_ACCESS_KEY_ID');
    const secret = this.envService.get('S3_SECRET_ACCESS_KEY');
    if (!bucket || !keyId || !secret) {
      throw new Error('S3 storage driver selected, but S3_BUCKET/credentials are missing');
    }
    this.s3Client = new S3Client({
      region: this.envService.get('S3_REGION'),
      endpoint: this.envService.get('S3_ENDPOINT') || undefined,
      forcePathStyle: Boolean(this.envService.get('S3_ENDPOINT')),
      credentials: { accessKeyId: keyId, secretAccessKey: secret },
    });
  }
  ```
- **Root Cause:** Code unconditionally requires `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` and passes static `credentials` to `S3Client`.
- **Impact:** Application **crashes at startup** on EC2 when using `SwiptooProductionEC2Role` without permanent AWS keys.
- **Required Fix:**
  1. Require `S3_BUCKET` and validate `S3_REGION` (default to `eu-north-1` or require explicitly when `STORAGE_DRIVER=s3`).
  2. Reject **incomplete credential pairs** (if one of `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` is set without the other, throw a clear startup error).
  3. If **both** static keys are empty/unset, omit the `credentials` option entirely so AWS SDK v3 uses the **default credential provider chain** (EC2 IMDSv2 → `SwiptooProductionEC2Role` with automatic temporary credential rotation).
  4. If both are provided (optional backward compatibility for local/MinIO/R2 testing), pass them explicitly.
  5. In `NODE_ENV=production`, disallow `STORAGE_DRIVER=local` unless explicitly overridden.

### S3-002 (P0) — Direct Public S3 URLs Fail With a Private Bucket
- **Location:** `api/src/storage/storage.module.ts:78-81`
- **Evidence:** Returns `https://${bucket}.s3.${region}.amazonaws.com/uploads/${uniqueName}`.
- **Impact:** With **Block Public Access** enabled on `swiptoo-production-storage`, every product, category, banner, and return evidence image returns HTTP `403 AccessDenied`.

### S3-003 (P1) — Flat Key Namespace Mixes Public & Sensitive Assets
- **Location:** `api/src/storage/storage.module.ts:66`
- **Evidence:** All uploads go to `uploads/${uniqueName}` regardless of caller or category.
- **Asset Classification Required:**

| Asset Category | Prefix (Recommended) | Classification | Delivery Method |
| --- | --- | --- | --- |
| Product images | `public/products/` | Public catalog | Backend proxy w/ cache headers (or CloudFront OAC later) |
| Category / Subcategory images | `public/categories/` | Public catalog | Backend proxy w/ cache headers |
| Storefront banners | `public/banners/` | Public catalog | Backend proxy w/ cache headers |
| Storefront CMS assets | `public/storefront/` | Public catalog | Backend proxy w/ cache headers |
| Customer profile avatars | `private/avatars/{userId}/` | Semi-private | Authenticated proxy or short-lived presigned GET |
| Return / Support evidence (`POST /account/upload`) | `private/evidence/{userId}/` | **Sensitive / Private** | Authenticated owner/admin proxy or 5–15 min presigned GET |
| Delivery partner documents (future) | `private/partner-docs/{partnerId}/` | **Highly Sensitive** | Admin/owner only, 5 min presigned GET |

### S3-004 (P1) — Upload Validation, Security & Memory Controls
- **Weak filter:** `imageFileFilter` (`api/src/storage/storage.module.ts:16-29`) uses unanchored regex `/jpeg|jpg|png|webp/`. Replace with explicit allowlist `Set(['.jpg', '.jpeg', '.png', '.webp'])` and `Set(['image/jpeg', 'image/png', 'image/webp'])`.
- **No magic-byte verification:** Check file header bytes (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`) before uploading.
- **Memory consumption on 2 GB RAM EC2:** All upload routes use `multer.memoryStorage()` with `5 MB` limit; `ProductsController` allows `8` files at once (`40 MB` raw buffers per request). Concurrent uploads can spike heap/RSS significantly. Keep upload concurrency low and consider Nginx `client_max_body_size` cap.
- **Silent error swallowing on delete:** `deleteImage` (`storage.module.ts:89-101`) uses `.catch(() => undefined)` without logging failures or verifying `urlOrPath` safely extracts a sanitized key.
- **Orphaned objects:** When product/category/banner updates fail after `saveImage()` or evidence is never attached to a ticket/return, objects remain in S3 indefinitely. Implement best-effort compensating delete in `catch` blocks and a periodic cleanup task for unreferenced `private/evidence/` keys.
- **Path traversal edge case:** Local fallback (`storage.module.ts:106`) checks `fullPath.startsWith(this.localDir)` instead of `fullPath.startsWith(this.localDir + path.sep)`.

---

## 2. Recommended Private S3 Delivery Strategy (Cost-Effective Phase 1)

**Do NOT make `swiptoo-production-storage` public.**

| Option | Cost | Security | EC2 Memory/Bandwidth Impact | Recommendation |
| --- | --- | --- | --- | --- |
| **Backend image proxy** (`GET /api/v1/media/public/...` + authenticated `/api/v1/media/private/...`) | \$0 extra infra | High (strict prefix check, private auth check) | Moderate on 2 GB EC2; mitigated with `Cache-Control: public, max-age=86400` + streaming `GetObjectCommand` body | **Best for private assets & initial launch** if traffic is low |
| **Presigned GET URLs** (`@aws-sdk/s3-request-presigner`) | \$0 extra infra | High (short TTL: 5–15 min for private, 1–6 hr for public) | **Minimal** (browser fetches straight from S3; EC2 never buffers image bytes!) | **Recommended for initial launch** alongside backend endpoint redirect or API serialization |
| **CloudFront + OAC** | Pay-per-GB CDN | Highest (WAF/TLS/caching, private bucket) | Zero EC2 bandwidth | **Phase 2 enhancement** once traffic grows |

---

## 3. Next.js Image Configuration Compatibility

- `web/next.config.ts` currently sets `images: { unoptimized: true }`, which bypasses Next.js image optimization proxy and allows rendering external HTTPS URLs directly in `<img>` tags without configuring `images.remotePatterns`.
- If `unoptimized: true` is ever removed, `remotePatterns` must include `api.<your-domain.com>` and `swiptoo-production-storage.s3.eu-north-1.amazonaws.com` (or CloudFront domain).
- Verify `web/src/shared/api-client.ts` `resolveMediaUrl()` continues to handle relative `public/...` / `uploads/...` keys properly when switching from direct S3 URLs to proxy/presigned URLs.
