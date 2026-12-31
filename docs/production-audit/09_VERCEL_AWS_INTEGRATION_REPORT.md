# 09 — Vercel Frontend ↔ AWS Backend Integration Report

**Frontend Hosting:** Vercel (unchanged — do NOT migrate to AWS)  
**Backend Hosting:** AWS EC2 (`eu-north-1`) behind Nginx TLS termination

---

## 1. Environment Variable Configuration (Vercel Production)

| Variable | Required | Production Value | Source Reference |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | **Yes** | `https://api.<your-domain.com>/api/v1` | `web/src/lib/api.ts:4` |
| `NEXT_PUBLIC_SOCKET_URL` | **Yes** | `https://api.<your-domain.com>` | `web/src/lib/api.ts:7` |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Cond | `<RAZORPAY_LIVE_KEY_ID>` | `web/src/lib/api.ts:9` |

No hardcoded Railway URLs (`railway.app`) were found in `web/src`. Only `localhost:4000` fallbacks exist in `web/src/lib/api.ts:4,7` when env vars are unset.

---

## 2. Cross-Origin, Cookie & WebSocket Compatibility

| Integration Point | Status | Finding & Required Action |
| --- | --- | --- |
| **REST API CORS** | Ready (config required) | `CORS_ORIGINS` on EC2 must list exact HTTPS origins (Vercel production URL + custom domain, no trailing slash). `credentials: true` is already enabled in `api/src/main.ts:47`. |
| **HTTPS / Mixed Content** | Ready | Use HTTPS for both `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL`. Socket.IO auto-upgrades to `wss://`. |
| **Cross-Origin Cookies** | Conditional | Backend sets `SameSite=None; Secure` when `COOKIE_SECURE=true`. On different eTLD+1 domains (`*.vercel.app` vs `*.com`), Safari ITP may block third-party cookies. **Best practice:** attach a custom domain (`swiptoo.com` on Vercel, `api.swiptoo.com` on EC2) so cookies are same-site. |
| **Socket.IO CORS** | **P0 Blocker** | `api/src/realtime/realtime.module.ts:31-35` uses `origin: true, credentials: true`. Must restrict to `envService.corsOrigins`. |
| **Token Storage** | **P1 Warning** | `web/src/lib/api.ts:11-33` stores access/refresh tokens in `localStorage` *in addition to* cookies. This bypasses third-party cookie restrictions but increases XSS exposure. Keep a single deliberate strategy after hardening XSS/CSP. |
| **Next.js Images** | Ready (with note) | `web/next.config.ts` sets `images: { unoptimized: true }`, avoiding `remotePatterns` failures. Direct private S3 URLs will still return 403 until S3 proxy/presigned URL delivery is implemented. |

---

## 3. Nginx WebSocket Upgrade Compatibility

Socket.IO client (`web/src/shared/api-client.ts:227-238`) uses `transports: ['websocket', 'polling']`. Nginx must forward:
- `proxy_http_version 1.1;`
- `proxy_set_header Upgrade $http_upgrade;`
- `proxy_set_header Connection "upgrade";`
- `proxy_read_timeout 86400s;` on `/socket.io/`.
