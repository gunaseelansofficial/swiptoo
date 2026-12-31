# Database Performance & TLS Report

- **Connection Pooling:** `DATABASE_URL` production template enforces `connection_limit=10&pool_timeout=20` for 2 GB EC2 / RDS safety.
- **TLS 1.3 Certificate Verification:** Production template enforces `sslmode=verify-full&sslrootcert=/etc/ssl/certs/rds-global-bundle.pem`. `PrismaService.onModuleInit()` logs startup warnings if either parameter is missing when `NODE_ENV=production`.
- **No Unnecessary Schema Churn:** All 12 existing migrations preserved untouched; integer paise columns and existing composite indexes retained.
- **Exact PG 18.7 Compatibility:** **PENDING** isolated staging RDS/PG 18.7 verification.
