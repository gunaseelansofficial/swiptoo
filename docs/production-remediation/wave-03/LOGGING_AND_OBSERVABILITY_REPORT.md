# Logging & Observability Report (`P3-03`)

- **Structured JSON Request Logging (`api/src/main.ts`):** Added lightweight middleware emitting `ts`, `level`, `requestId`, `method`, `path`, `status`, and `durationMs` to stdout in production, plus `X-Request-Id` response header.
- **Secret-Safe Guarantee:** Never logs request bodies, headers, cookies, tokens, passwords, OTPs, or secrets.
- **Startup & Shutdown:** `app.enableShutdownHooks()` enabled; clear S3 auth-mode log (`default-credential-chain` vs `static`) without printing keys.
- **Log Rotation:** Configure `pm2-logrotate` (`max_size 20M`, `retain 7`, `compress true`) on EC2 alongside Nginx logrotate.
