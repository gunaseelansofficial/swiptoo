# Dependency Security Remediation Report

**Date:** 2026-12-31  
**Policy:** No `--force`, no breaking major upgrades (`prisma` 6 → 8, `zod` 3 → 4, `next` 15 → 16).

## 1. Actions Taken
- Executed `npm audit fix --no-fund` in `api/` and `web/` using existing lockfiles.
- **`ws`** (`GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`) was **patched cleanly** in both `api/` and `web/` without breaking changes.

## 2. Before vs After Vulnerability Counts

| Application | Scope | Before | After | Change |
| --- | --- | --- | --- | --- |
| `api` | `npm audit --omit=dev` | 6 high | **5 high** | `-1` (`ws` resolved) |
| `api` | `npm audit` (full) | 10 (4 mod, 6 high) | **8 (3 mod, 5 high)** | `-2` (`ws` resolved) |
| `web` | `npm audit --omit=dev` | 4 (1 mod, 3 high) | **3 (1 mod, 2 high)** | `-1` (`ws` resolved) |
| `web` | `npm audit` (full) | 6 (3 mod, 3 high) | **4 (2 mod, 2 high)** | `-2` (`ws` resolved) |

## 3. Remaining Unresolved Advisories (Breaking Upgrades Required)

| Package | Advisory ID(s) | App & Path | Runtime Exposure | Mitigation & Upgrade Plan |
| --- | --- | --- | --- | --- |
| `deepmerge-ts` | `GHSA-ggr8-5vv4-36mx` | `api`: `prisma` → `@prisma/config` → `deepmerge-ts` | **Low** (CLI/config loader only; not on HTTP request path) | Do not force `prisma@8.0.2`. Track Prisma 6.x patch or isolate CLI from runtime. |
| `effect` | `GHSA-7589-6fvf-x4pw` | `api`: `prisma` → `@prisma/config` → `effect` | **Low** (CLI/config loader only) | Same as above — Prisma 8 is breaking. |
| `zod` | `GHSA-mrhx-c7xc-m3w5` | `api` & `web`: direct `zod@^3.24.2` | **Medium** (runtime validation) | `zod@4.6.7` is breaking. Mitigate in Wave 2 by adding `.max()` bounds on all Zod arrays & JSON body size cap; schedule dedicated Zod v4 PR. |
| `postcss` | `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849` | `web`: `next` → `postcss` | **Low** (build-time CSS processing on trusted local CSS) | `next@16.5.3` is breaking. Track Next.js 15.x patches. |
| `minimatch` | `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | `api`: dev-only (`glob` / `@nestjs/cli`) | **None in prod runtime** | Dev-only toolchain; update with future Nest CLI major. |

## 4. Maintenance Deprecation Noted
- **`multer@1.4.5-lts.2`:** Deprecated 1.x branch. Evaluate controlled upgrade to Multer `2.x` with full multipart upload regression tests in Wave 2.
