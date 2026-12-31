# 05 — Environment Configuration Matrix

**Backend Schema:** `api/src/shared/env.config.ts` (validated via Zod in `EnvService`)  
**`.env` Loading Order:** `api/src/main.ts:5-8` calls `dotenv.config({ path: path.resolve(process.cwd(), '.env') })` before importing `AppModule`. (Note: in TypeScript CommonJS compilation, verify `dist/main.js` keeps `dotenv.config` above hoisted `require('./app.module')`, or run Node with `--env-file=.env` / PM2 `env_file`.)  
**Templates Generated:** `api/.env.production.example`, `web/.env.production.example`

---

## 1. Backend Environment Variables (`api`)

| Variable | Req/Opt | Default | Validation | Secret | Prod Value / Source | Source Reference |
| --- | --- | --- | --- | --- | --- | --- |
| `NODE_ENV` | Opt | `development` | enum `development\|test\|production` | No | `production` | `env.config.ts:4` |
| `API_PORT` | Opt | `4000` | int > 0 | No | `4000` | `env.config.ts:5`, `main.ts:28` |
| `PORT` | Opt | — | **Unvalidated** (`Number(process.env.PORT)`) | No | `4000` (overrides `API_PORT`) | `main.ts:28` |
| `DATABASE_URL` | **Req** | — | non-empty string | **Yes** | RDS TLS 1.3 URL w/ `swiptoo_app` | `env.config.ts:6` |
| `CORS_ORIGINS` | Opt | `http://localhost:3000,http://localhost:3001` | string | No | Exact Vercel + custom domains | `env.config.ts:7`, `env.module.ts:16` |
| `JWT_SECRET` | **Req** | — | min 16 chars | **Yes** | 64-hex random secret | `env.config.ts:8` |
| `JWT_REFRESH_SECRET` | **Req** | — | min 16 chars | **Yes** | Different 64-hex random secret | `env.config.ts:9` |
| `JWT_ACCESS_EXPIRES_IN` | Opt | `15m` | string | No | `15m` | `env.config.ts:10` |
| `JWT_REFRESH_EXPIRES_IN` | Opt | `7d` | string | No | `7d` | `env.config.ts:11` |
| `COOKIE_SECURE` | Opt | `false` | boolean string | No | **`true` (required for HTTPS cross-origin)** | `env.config.ts:12-15` |
| `RAZORPAY_KEY_ID` | Opt | `""` | string | No/Semi | Live Razorpay Key ID | `env.config.ts:16` |
| `RAZORPAY_KEY_SECRET` | Opt | `""` | string | **Yes** | Live Razorpay Key Secret | `env.config.ts:17` |
| `RAZORPAY_WEBHOOK_SECRET` | Opt | `""` | string | **Yes** | Razorpay Webhook Secret | `env.config.ts:18` |
| `STORAGE_DRIVER` | Opt | `local` | enum `local\|s3` | No | **`s3`** | `env.config.ts:19` |
| `LOCAL_UPLOAD_DIR` | Opt | `uploads` | string | No | Unused in S3 mode | `env.config.ts:20`, `main.ts:52` |
| `PUBLIC_API_BASE_URL` | Opt | `http://localhost:4000` | string | No | `https://api.<domain>` | `env.config.ts:21` |
| `S3_BUCKET` | Cond | `""` | string (checked in runtime) | No | `swiptoo-production-storage` | `env.config.ts:22` |
| `S3_REGION` | Opt | **`ap-south-1`** (mismatch!) | string | No | **`eu-north-1`** | `env.config.ts:23` |
| `S3_ENDPOINT` | Opt | `""` | string | No | Empty for AWS S3 | `env.config.ts:24` |
| `S3_ACCESS_KEY_ID` | Opt | `""` | string | **Yes** | **Empty (use IAM role after fix)** | `env.config.ts:25` |
| `S3_SECRET_ACCESS_KEY` | Opt | `""` | string | **Yes** | **Empty (use IAM role after fix)** | `env.config.ts:26` |
| `S3_PUBLIC_BASE_URL` | Opt | `""` | string | No | Empty / CloudFront URL | `env.config.ts:27` |
| `OTP_HMAC_SECRET` | Opt | `""` (falls back to `JWT_SECRET`) | string | **Yes** | Dedicated 64-hex random secret | `env.config.ts:29`, `auth.service.ts:58` |
| `SMS_PROVIDER` | Opt | `mock` | enum `mock\|msg91\|2factor\|twilio` | No | `msg91` / `2factor` / `twilio` | `env.config.ts:31` |
| `SMS_API_KEY` | Cond | `""` | string | **Yes** | Provider API key | `env.config.ts:32` |
| `SMS_SENDER_ID` | Opt | `""` | string | No | DLT sender ID | `env.config.ts:33` |
| `SMS_LOGIN_TEMPLATE_ID` | Cond | `""` | string | No | DLT template ID | `env.config.ts:34` |
| `SMS_SIGNUP_TEMPLATE_ID` | Cond | `""` | string | No | DLT template ID | `env.config.ts:35` |
| `SMS_RESET_TEMPLATE_ID` | Cond | `""` | string | No | DLT template ID | `env.config.ts:36` |
| `SMS_TWILIO_ACCOUNT_SID` | Cond | `""` | string | **Yes** | Twilio SID | `env.config.ts:37` |
| `SMS_TWILIO_AUTH_TOKEN` | Cond | `""` | string | **Yes** | Twilio auth token | `env.config.ts:38` |
| `SMS_TWILIO_FROM` | Cond | `""` | string | No | Twilio sender number | `env.config.ts:39` |
| `EMAIL_PROVIDER` | Opt | `mock` | enum `mock\|smtp\|resend` | No | `resend` (or `smtp`) | `env.config.ts:41` |
| `SMTP_HOST` | Cond | `""` | string | No | SMTP host | `env.config.ts:42` |
| `SMTP_PORT` | Opt | `587` | int > 0 | No | `587` or `465` | `env.config.ts:43` |
| `SMTP_SECURE` | Opt | `false` | boolean string | No | `true` if port 465 | `env.config.ts:44-47` |
| `SMTP_USER` | Cond | `""` | string | **Yes** | SMTP username | `env.config.ts:48` |
| `SMTP_PASSWORD` | Cond | `""` | string | **Yes** | SMTP password | `env.config.ts:49` |
| `RESEND_API_KEY` | Cond | `""` | string | **Yes** | Resend API key | `env.config.ts:50` |
| `EMAIL_FROM` | Cond | `""` | string | No | Verified domain address | `env.config.ts:51` |
| `EMAIL_FROM_NAME` | Opt | `Swipto` | string | No | `Swipto` | `env.config.ts:52` |
| `EMAIL_FROM_ADDRESS` | Opt | `""` | string | No | Legacy alias for `EMAIL_FROM` | `env.config.ts:53` |
| `ENABLE_EMAIL_OTP` | Opt | `true` | boolean string | No | `true` | `env.config.ts:54-57` |
| `EMAIL_OTP_EXPIRY_MINUTES` | Opt | `5` | int 1..15 | No | `5` | `env.config.ts:58` |
| `GEOCODING_PROVIDER` | Opt | `geoapify` | enum `geoapify\|photon\|nominatim\|none` | No | `geoapify` | `env.config.ts:60` |
| `GEOAPIFY_API_KEY` | Cond | `""` | string | **Yes** | Geoapify key | `env.config.ts:61` |
| `PHOTON_BASE_URL` | Opt | `""` | string | No | Custom Photon URL | `env.config.ts:62` |
| `NOMINATIM_BASE_URL` | Opt | `""` | string | No | Custom Nominatim URL | `env.config.ts:63` |
| `STOREFRONT_COUPONS` | Opt | `""` | **Undeclared in Zod schema!** | No | Public coupon allowlist | `storefront.module.ts:59` |

---

## 2. Frontend Environment Variables (`web` — Vercel)

| Variable | Req/Opt | Default | Secret | Vercel Location | Source Reference |
| --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | **Req** | `http://localhost:4000/api/v1` | No | Vercel Production | `web/src/lib/api.ts:4` |
| `NEXT_PUBLIC_SOCKET_URL` | **Req** | `http://localhost:4000` | No | Vercel Production | `web/src/lib/api.ts:7` |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Cond | `""` | No (public key ID) | Vercel Production | `web/src/lib/api.ts:9` |

---

## 3. Configuration Gaps & Conflicts

1. **`S3_REGION` default mismatch:** Defaults to `ap-south-1` while RDS/S3/EC2 are in **`eu-north-1`**.
2. **`STOREFRONT_COUPONS` bypasses `EnvService`:** Read directly via `process.env.STOREFRONT_COUPONS` in `storefront.module.ts:59`.
3. **Production guardrails missing in `parseApiEnv()`:** Should fail fast in `NODE_ENV=production` if `COOKIE_SECURE=false`, `STORAGE_DRIVER=local`, `EMAIL_PROVIDER=mock`, `SMS_PROVIDER=mock`, `JWT_SECRET` < 32 chars, or `CORS_ORIGINS` contains `localhost`.
4. **`dotenv` hoisting check:** Verify compiled `dist/main.js` loads `.env` before Nest module evaluation (or inject via PM2/Node `--env-file`).
