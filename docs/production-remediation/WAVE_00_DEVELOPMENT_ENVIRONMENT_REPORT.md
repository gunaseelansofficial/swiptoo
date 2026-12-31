# Wave 00 — Development Environment Recovery Report

**Date:** 2026-12-31  
**Workspace:** `D:\GUNA\SWIPTOO`  
**Node.js:** `v26.11.1` (target production: Node.js 24 LTS; `api/package.json` specifies `>=22.12.0 <25`)  
**npm:** `11.20.0`

---

## 1. Repository Integrity
- **`.git` directory present:** `False` — no Git repository exists in `D:\GUNA\SWIPTOO`.
- No replacement Git history was initialized and no user files were overwritten.
- Remote comparison against `https://github.com/varulraj14-coder/swipto.git` requires manual checkout/comparison before pushing any changes.

## 2. Dependency Installation (`npm ci`)
- `api/`: `npm ci --no-audit --no-fund` — **`exit=0`** (`874` packages added in 34s).
- `web/`: `npm ci --no-audit --no-fund` — **`exit=0`** (`171` packages added in 35s).
- Note: `npm 11` warns about 5 install scripts not yet covered by `allowScripts` (`@prisma/client`, `@prisma/engines`, `@scarf/scarf`, `esbuild`, `prisma`), though `npx prisma generate` succeeded cleanly (`v6.19.3` in 211ms).

## 3. Local PostgreSQL Availability
- Windows service **`postgresql-x64-18`** is **Running** (`C:\Program Files\PostgreSQL\18\bin\psql.exe` — PostgreSQL **18.3**, vs RDS `18.7`).
- No credentials/isolated test database URL were configured in shell env, so live migration execution against PG 18.3/18.7 was not run automatically and remains documented as pending isolated staging verification.

## 4. Baseline Issues Discovered
1. **Missing root `tsconfig.json`:** `api/tsconfig.json` extended `../tsconfig.json`, which does not exist in `D:\GUNA\SWIPTOO`. **Fixed** by making `api/tsconfig.json` self-contained with `strict: true`, `noImplicitAny: true`, `strictNullChecks: true` (matching Zod requirements).
2. **Missing `api/test/` directory:** Caused `npm run lint` (`eslint src test`) to fail with `No files matching the pattern "test" were found.` **Fixed** by creating `api/test/p0-security.spec.ts`.
3. **Missing `web/tests/unit.test.mjs`:** Causes `web npm test` (`node --test tests/unit.test.mjs`) to fail with `Could not find 'tests/unit.test.mjs'`.
4. **Pre-existing `web/src/app/layout.tsx` defect:** File contains a minimal `AuthLayout` fragment (`return <>{children}</>`) instead of a root layout with `<html>`, `<body>`, and `<AuthProvider>`, causing `next build` to fail during static prerendering of `/admin/analytics` (`Error: useAuth must be used inside AuthProvider`). Not modified in Wave 01 because it is unrelated to backend P0 security fixes; must be restored from the Git repository before deploying the frontend.
5. **Pre-existing `api` lint errors:** 4 `@typescript-eslint/no-explicit-any` errors in `api/src/account/account.module.ts` (lines 981, 1000, 1001, 1199) and 1 unused `Prisma` import warning in `api/src/orders/orders.module.ts:21`.

## 5. Baseline Verification Snapshot
| Check | Baseline Result |
| --- | --- |
| `api` `prisma generate` | PASS (`v6.19.3`) |
| `api` `prisma validate` | FAIL (no `DATABASE_URL` in env) |
| `api` `typecheck` | FAIL (`TS5083` missing `../tsconfig.json`) |
| `api` `lint` | FAIL (`test` directory missing) |
| `api` `test` | PASS (0 tests found — `--passWithNoTests`) |
| `api` `npm audit --omit=dev` | FAIL (6 high) |
| `web` `typecheck` | PASS (`exit=0`) |
| `web` `lint` | PASS (`exit=0`) |
| `web` `test` | FAIL (missing `tests/unit.test.mjs`) |
| `web` `build` | FAIL (prerender `/admin/analytics`: missing `AuthProvider` in `app/layout.tsx`) |
| `web` `npm audit --omit=dev` | FAIL (1 mod, 3 high) |
