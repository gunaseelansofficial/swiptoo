# S3 Media Security Acceptance Report

**Date:** 2026-12-31  
**Bucket:** `swiptoo-production-storage` (`eu-north-1`, **Block Public Access ON**)  
**IAM Role:** `SwiptooProductionEC2Role`

## 1. Controls Verified Locally (Unit / Mocked AWS SDK)
- Default credential provider chain used when `S3_ACCESS_KEY_ID` & `S3_SECRET_ACCESS_KEY` are empty.
- Incomplete static key pairs rejected by `parseApiEnv()` and `StorageService`.
- Missing `S3_BUCKET` rejected.
- Custom `S3_ENDPOINT` enables `forcePathStyle: true`.
- Magic-byte validation (`hasValidImageMagicBytes`) accepts only JPEG, PNG, WebP.
- `sanitizeObjectKey()` blocks `..`, backslashes, null bytes, and invalid characters.
- `MediaController`:
  - `/api/v1/media/public/*path` rejects `private/` prefix, sets `Cache-Control: public, max-age=86400, immutable`, supports `ETag` / `304`, sets `X-Content-Type-Options: nosniff`.
  - `/api/v1/media/private/*path` enforces JWT + `ADMIN` or owner ID path segment (`403` for cross-user access), sets `Cache-Control: private, max-age=300`.
- **10/10 S3 & Media tests passed** in `api/test/p0-security.spec.ts`.

## 2. Live EC2 Acceptance Script (PENDING Infrastructure Execution)
Run on EC2 inside `/opt/swiptoo/api` using `SwiptooProductionEC2Role` (no permanent keys):
```bash
# 1. Verify IAM identity
aws sts get-caller-identity
# 2. Test PutObject / GetObject / DeleteObject in temporary test namespace
TEST_KEY="public/acceptance-test/$(date +%s)-smoke.txt"
echo "swiptoo-iam-ok" > /tmp/smoke.txt
aws s3 cp /tmp/smoke.txt "s3://swiptoo-production-storage/${TEST_KEY}" --region eu-north-1
curl -fsS "https://api.<your-domain.com>/api/v1/media/public/${TEST_KEY}" | grep -q "swiptoo-iam-ok"
aws s3 rm "s3://swiptoo-production-storage/${TEST_KEY}" --region eu-north-1
rm -f /tmp/smoke.txt
```
- **Live AWS Status:** **PENDING** (EC2 access not available from local Windows machine).
