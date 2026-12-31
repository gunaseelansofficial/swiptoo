# Full Regression Test Report (Wave 03)

**Date:** 2026-12-31

| App | Check | Exit Code | Result |
| --- | --- | ---: | --- |
| `api` | `npm run typecheck` | `0` | **PASS** |
| `api` | `npm run lint` | `0` | **PASS** (`0` errors, `0` warnings) |
| `api` | `npm test` | `0` | **PASS** (`3` suites: `p0-security`, `p1-security`, `p2-reliability` — **27 / 27 tests**) |
| `api` | `npm run build` | `0` | **PASS** (`api/dist/main.js`) |
| `web` | `npm run typecheck` | `0` | **PASS** |
| `web` | `npm run lint` | `0` | **PASS** (`0` errors, `0` warnings) |
| `web` | `npm test` | `0` | **PASS** (`6 / 6` tests) |
| `web` | `npm run build` | `0` | **PASS** (Wave 02 build green; unchanged in Wave 03) |
| PG 18.3 / 18.7 | Live migrations & concurrency | — | **PENDING** (`DATABASE_URL` not configured) |
| EC2 IAM S3 / Socket.IO | Live AWS tests | — | **PENDING** (run `deployment/aws/staging-acceptance.sh`) |
