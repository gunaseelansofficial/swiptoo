# Wave 02 — Database Integration Report

- **`DB-003` (`api/src/prisma/prisma.module.ts`):** Added production startup warnings if `DATABASE_URL` omits `connection_limit=` or `sslmode=verify-full`.
- **Template (`api/.env.production.example`):** Includes `sslmode=verify-full&sslrootcert=/etc/ssl/certs/rds-global-bundle.pem&connection_limit=10&pool_timeout=20`.
- **Migrations:** All 12 existing migrations preserved untouched; no new schema migrations were needed in Wave 02.
- **Local PostgreSQL 18.3 / Staging 18.7:** **PENDING** authorized test `DATABASE_URL`. Safe setup commands:
```bash
# In an isolated local/staging PostgreSQL instance ONLY (never production RDS):
createdb swiptoo_test
export DATABASE_URL="postgresql://swiptoo_test_user:<LOCAL_PW>@localhost:5432/swiptoo_test?schema=public"
cd api && npx prisma validate && npx prisma migrate deploy && npx prisma migrate status
```
