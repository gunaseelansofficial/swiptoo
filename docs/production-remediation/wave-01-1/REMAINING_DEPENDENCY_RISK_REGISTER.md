# Remaining Dependency Risk Register

**Date:** 2026-12-31  
**Completed Safe Patch:** `ws` (`GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`) patched cleanly via `npm audit fix` (no `--force`) in both `api/` and `web/`.

| App | Package | Advisory ID(s) | Severity | Exposure | Mitigation / Decision |
| --- | --- | --- | --- | --- | --- |
| `api` | `deepmerge-ts` | `GHSA-ggr8-5vv4-36mx` | High | Low (`prisma` CLI only) | Do NOT force `prisma@8.0.2`. Exception pending Prisma 6.x patch. |
| `api` | `effect` | `GHSA-7589-6fvf-x4pw` | High | Low (`prisma` CLI only) | Same as above. |
| `api` | `zod` | `GHSA-mrhx-c7xc-m3w5` | High | Medium (runtime validation) | Mitigate with `.max()` bounds + body limit in Wave 2; plan Zod v4 PR. |
| `api` | `minimatch` | `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | Moderate/High | None (dev-only) | Dev toolchain only (`@nestjs/cli` / `glob`). |
| `web` | `postcss` | `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849` | High | Low (build-time CSS) | Do NOT force `next@16.5.3`. Track Next.js 15.x patches. |
| `web` | `zod` | `GHSA-mrhx-c7xc-m3w5` | High | Low (client validation) | Plan Zod v4 PR with backend. |
| `api` | `multer@1.4.5-lts.2` | Deprecation warning | Maintenance | Medium | Controlled upgrade to Multer 2.x planned in Wave 2. |

- **Current Counts:** `api`: `5 high` prod (`8` full) | `web`: `1 mod, 2 high` prod (`4` full).
