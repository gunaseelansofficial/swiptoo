# Dependency Security Closure Plan

- **Already Resolved (Non-Breaking `npm audit fix`):** `ws` (`GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`) in both `api/` and `web/`.
- **Remaining Unresolved (Breaking Major Upgrades — Owner Approval Required):**
  - `api`: `5 high` prod (`8` full) — `prisma`→`deepmerge-ts`/`effect` (CLI only), `zod` (`<4.6.6`, mitigated w/ `.max()` bounds), dev-only `minimatch`.
  - `web`: `1 mod, 2 high` prod (`4` full) — `next`→`postcss` (build-time CSS), `zod` (`<4.6.6`).
  - `api` `multer@1.4.5-lts.2`: deprecation warning (plan Multer 2.x PR with upload regression tests).
- **Policy Followed:** Zero `--force` upgrades; zero suppressed advisories; zero unapproved major migrations.
