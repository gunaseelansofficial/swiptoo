# Socket.IO Live Test Report

**Date:** 2026-12-31

## 1. Security Controls Implemented
- `RestrictedCorsIoAdapter` (`api/src/main.ts`) enforces `EnvService.corsOrigins` on both HTTP polling CORS and WebSocket upgrade handshake (`allowRequest`).
- `RealtimeGateway` (`api/src/realtime/realtime.module.ts`) removed `cors: { origin: true, credentials: true }` and validates finite `lat` (`-90..90`) / `lng` (`-180..180`).
- JWT verified in `handleConnection()`; inactive/missing users disconnected; room membership restricted to owner / assigned partner / admin.

## 2. Live Verification Status
- **Local Live Server Test:** **PENDING** isolated test `DATABASE_URL` (NestJS `PrismaService.onModuleInit()` calls `$connect()` at startup, so booting the full server requires a reachable PostgreSQL URL).
- **AWS / Nginx Acceptance Command:**
```bash
# Allowed origin should succeed (HTTP 101 / 200 polling)
curl -i -H "Origin: https://<your-domain.com>" "https://api.<your-domain.com>/socket.io/?EIO=4&transport=polling"
# Disallowed origin must be rejected (403 / CORS error)
curl -i -H "Origin: https://evil.example.com" "https://api.<your-domain.com>/socket.io/?EIO=4&transport=polling"
```
