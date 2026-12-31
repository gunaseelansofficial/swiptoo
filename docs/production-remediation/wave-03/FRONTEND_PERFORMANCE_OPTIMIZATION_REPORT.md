# Frontend Performance Optimization Report

- **Bundle Verification:** `next build` completed cleanly with shared first-load JS of `103 kB` across 64+ routes.
- **Images:** `images: { unoptimized: true }` prevents proxy overhead and keeps external/backend-proxied assets working cleanly with zero EC2/Vercel image proxy conflict.
- **Media URLs:** `resolveMediaUrl()` resolves `/api/v1/media/public/...` and `/api/v1/media/private/...` cleanly without duplicating `/api/v1`.
- **Socket.IO:** Single client configuration with `transports: ['websocket', 'polling']` and bounded reconnection backoff.
