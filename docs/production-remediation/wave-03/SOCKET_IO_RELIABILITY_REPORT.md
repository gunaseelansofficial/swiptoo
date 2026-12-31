# Socket.IO Reliability Report

- **Origin Allowlist:** `RestrictedCorsIoAdapter` (`api/src/main.ts`) enforces `EnvService.corsOrigins` on both HTTP polling CORS and WebSocket upgrade handshake (`allowRequest`).
- **Auth & Authorization:** JWT checked on connect; inactive accounts disconnected; room joins verified against customer owner / assigned partner / admin.
- **Coordinate Validation:** `PARTNER_LOCATION` rejects non-finite or out-of-range `lat`/`lng`.
- **Nginx Config:** `deployment/aws/nginx.conf.example` configures `Upgrade`, `Connection "upgrade"`, `proxy_http_version 1.1`, and `proxy_read_timeout 86400s`.
- **Live AWS Test:** Command ready in `deployment/aws/staging-acceptance.sh` (**PENDING** EC2 execution).
