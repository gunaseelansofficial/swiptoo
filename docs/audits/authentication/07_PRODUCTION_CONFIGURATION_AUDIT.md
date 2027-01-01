# 07 — Production Configuration Audit

- **Verified Frontend Targets:**
  - `NEXT_PUBLIC_API_URL=https://api.swiptoo.in/api/v1`
  - `NEXT_PUBLIC_SOCKET_URL=https://api.swiptoo.in`
- **Verified Backend Targets:**
  - `PUBLIC_API_BASE_URL=https://api.swiptoo.in`
  - `COOKIE_SECURE=true`
  - `CORS_ORIGINS=https://swiptoo.in,https://www.swiptoo.in`
- **No hardcoded EC2 IPs or `railway.app` URLs** found in `web/src`. Only `localhost:4000` fallbacks exist in `web/src/lib/api.ts:4,7` when env vars are unset.
- **No secrets exposed** in `NEXT_PUBLIC_*` variables.
- **Evidence Provided:** API health 200, DB connected, HTTPS OK, CORS preflight 204.
