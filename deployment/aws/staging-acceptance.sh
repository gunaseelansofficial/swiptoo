#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-https://api.<your-domain.com>}"
ALLOWED_ORIGIN="${ALLOWED_ORIGIN:-https://<your-domain.com>}"
BUCKET="${S3_BUCKET:-swiptoo-production-storage}"
REGION="${S3_REGION:-eu-north-1}"

echo "1) Checking EC2 IAM identity..."
aws sts get-caller-identity

echo "2) Testing private S3 Put / proxy Get / Delete in temporary test namespace..."
TEST_KEY="public/acceptance-test/$(date +%s)-smoke.txt"
echo "swiptoo-iam-ok" > /tmp/swiptoo-smoke.txt
aws s3 cp /tmp/swiptoo-smoke.txt "s3://${BUCKET}/${TEST_KEY}" --region "${REGION}"
curl -fsS "${API_URL}/api/v1/media/public/${TEST_KEY}" | grep -q "swiptoo-iam-ok"
aws s3 rm "s3://${BUCKET}/${TEST_KEY}" --region "${REGION}"
rm -f /tmp/swiptoo-smoke.txt
echo "S3 IAM + private proxy OK"

echo "3) Checking Socket.IO origin enforcement..."
ALLOWED_CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Origin: ${ALLOWED_ORIGIN}" "${API_URL}/socket.io/?EIO=4&transport=polling")
EVIL_CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Origin: https://evil.example.com" "${API_URL}/socket.io/?EIO=4&transport=polling")
echo "Allowed origin HTTP=${ALLOWED_CODE}, Disallowed origin HTTP=${EVIL_CODE}"
echo "=== Staging acceptance checks complete ==="
