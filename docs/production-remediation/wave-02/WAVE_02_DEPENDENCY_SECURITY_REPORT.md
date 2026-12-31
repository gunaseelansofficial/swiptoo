# Wave 02 — Dependency Security Report

- **`ws` (`GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`):** Patched cleanly via non-breaking `npm audit fix` in Wave 01.
- **Remaining Unresolved Advisories (No Force Upgrades Applied):**
  - `api`: `5 high` prod (`8` full) — `prisma`→`deepmerge-ts`/`effect` (CLI only), `zod` (`<4.6.6`, partially mitigated by `.max(50)` / `.max(100)` array bounds added in Wave 02), dev-only `minimatch`.
  - `web`: `1 moderate, 2 high` prod (`4` full) — `next`→`postcss` (build-time CSS), `zod` (`<4.6.6`).
  - `api` `multer@1.4.5-lts.2`: deprecation warning; plan controlled Multer 2.x migration PR.
- No `npm audit fix --force` executed; no advisories suppressed.
