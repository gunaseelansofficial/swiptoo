# 13 — Test & Verification Execution Report

**Audit Date:** 2026-12-31  
**Local Environment:** Windows, Node.js `v26.11.1`, npm `11.20.0` (note: `api/package.json` specifies `engines.node >=22.12.0 <25`; target EC2 runs Node 24 LTS).  
**Dependencies Installed Locally:** `api/node_modules = False`, `web/node_modules = False`.  
**Database Available Locally:** None (no isolated PostgreSQL 18.7 test DB).

---

## Execution Matrix

| Check | Exact Command | Exit Code | Status | Notes |
| --- | --- | ---: | --- | --- |
| API Production Dependency Audit | `npm audit --omit=dev` (in `api/`) | `1` | **FAIL (6 high)** | `deepmerge-ts`, `effect` (via `prisma`), `ws` (via `socket.io`), `zod` |
| API Full Dependency Audit | `npm audit` (in `api/`) | `1` | **FAIL (4 mod, 6 high)** | Adds dev-only `minimatch` advisories |
| Web Production Dependency Audit | `npm audit --omit=dev` (in `web/`) | `1` | **FAIL (1 mod, 3 high)** | `postcss` (via `next`), `ws`, `zod` |
| Web Full Dependency Audit | `npm audit` (in `web/`) | `1` | **FAIL (3 mod, 3 high)** | — |
| Backend Prisma Validate | `npx prisma validate` | Cancelled | **NOT VERIFIED** | Prevented `npx` from downloading `prisma@8.0.2` (no local `node_modules`) |
| Backend Typecheck | `npm run typecheck` | — | **NOT VERIFIED** | `api/node_modules` not installed |
| Backend Lint | `npm run lint` | — | **NOT VERIFIED** | `api/node_modules` not installed |
| Backend Unit / Integration Tests | `npm test` | — | **NOT VERIFIED** | `api/node_modules` not installed |
| Backend Production Build | `npm run build` | — | **NOT VERIFIED** | `api/node_modules` not installed |
| Prisma 6.19.3 ↔ PG 18.7 Migration Test | `prisma migrate deploy` (test DB) | — | **NOT VERIFIED** | No isolated PostgreSQL 18.7 instance |
| Frontend Typecheck | `npm run typecheck` | — | **NOT VERIFIED** | `web/node_modules` not installed |
| Frontend Lint | `npm run lint` | — | **NOT VERIFIED** | `web/node_modules` not installed |
| Frontend Tests | `npm test` | — | **NOT VERIFIED** | `web/node_modules` not installed |
| Frontend Production Build | `npm run build` | — | **NOT VERIFIED** | `web/node_modules` not installed |
| S3 IAM Integration Test | EC2 IAM role SDK upload/get/delete | — | **NOT VERIFIED** | Blocked by P0 static-key requirement (`S3-001`) |
| Auth / Payment / Socket.IO E2E Tests | Isolated staging environment | — | **NOT VERIFIED** | Pending Wave 1 fixes & staging DB |

---

## Summary Counts

- **Checks Passed:** `0`
- **Checks Failed:** `4` (npm audit runs)
- **Checks Not Verified:** `12`
