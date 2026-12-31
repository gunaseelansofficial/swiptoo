# AWS Staging Acceptance Runbook

**Region:** `eu-north-1` | **Backend:** `/opt/swiptoo/api` (Node 24 LTS, PM2 fork `instances: 1`, Nginx TLS)  
**Bucket:** `swiptoo-production-storage` (Block Public Access ON, IAM `SwiptooProductionEC2Role`)

## 1. Build & Health Verification
```bash
cd /opt/swiptoo/api
npm ci
npx prisma generate
NODE_OPTIONS="--max-old-space-size=1024" npm run build
test -f dist/main.js
pm2 startOrReload ecosystem.config.cjs --update-env

# Health probes (liveness=200, readiness=200 when DB UP / 503 when DOWN)
curl -i https://api.<your-domain.com>/api/v1/health/live
curl -i https://api.<your-domain.com>/api/v1/health/ready
# Swagger must be 404 in production
curl -i https://api.<your-domain.com>/api/docs
```

## 2. IAM S3 Upload / Proxy / Delete Smoke Test
```bash
aws sts get-caller-identity
TEST_KEY="public/acceptance-test/$(date +%s)-smoke.txt"
echo "swiptoo-iam-ok" > /tmp/smoke.txt
aws s3 cp /tmp/smoke.txt "s3://swiptoo-production-storage/${TEST_KEY}" --region eu-north-1
curl -fsS "https://api.<your-domain.com>/api/v1/media/public/${TEST_KEY}" | grep -q "swiptoo-iam-ok"
aws s3 rm "s3://swiptoo-production-storage/${TEST_KEY}" --region eu-north-1
rm -f /tmp/smoke.txt
```

## 3. PostgreSQL 18.7 Migration & RLS/SSL Check
```bash
# Confirm RDS TLS 1.3 CA cert exists
test -f /etc/ssl/certs/rds-global-bundle.pem
npx prisma validate
npx prisma migrate status
```

## 4. Socket.IO Origin Check
```bash
curl -i -H "Origin: https://<your-domain.com>" "https://api.<your-domain.com>/socket.io/?EIO=4&transport=polling"
curl -i -H "Origin: https://evil.example.com" "https://api.<your-domain.com>/socket.io/?EIO=4&transport=polling"
```
