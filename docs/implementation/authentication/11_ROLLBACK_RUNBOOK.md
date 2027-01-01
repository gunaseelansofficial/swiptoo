# 11 — Rollback Runbook

- **Frontend (Vercel):** Instant rollback to previous deployment in Vercel Dashboard.
- **Backend (EC2):** `TARGET_REF=<previous-tag-or-commit> bash /opt/swiptoo/deployment/aws/rollback.sh` (no DB migrations were introduced in this auth remediation).
