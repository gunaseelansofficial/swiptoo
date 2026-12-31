import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const webRoot = path.resolve(import.meta.dirname, '..');

function resolveMediaUrl(pathOrUrl, apiBaseUrl) {
  if (!pathOrUrl) return '/placeholder-product.png';
  if (
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('/images/') ||
    pathOrUrl.startsWith('/stitch/') ||
    pathOrUrl.startsWith('/placeholder-')
  ) {
    return pathOrUrl;
  }
  const base = apiBaseUrl.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
  if (pathOrUrl.startsWith('/api/v1/media/')) {
    return `${base}${pathOrUrl}`;
  }
  const clean = pathOrUrl.replace(/\\/g, '/').replace(/^\/+/, '');
  return clean.startsWith('uploads/') ? `${base}/${clean}` : `${base}/uploads/${clean}`;
}

test('resolveMediaUrl handles backend private/public media proxy paths without duplicating /api/v1', () => {
  assert.equal(
    resolveMediaUrl('/api/v1/media/public/public/products/123-a.png', 'https://api.swiptoo.com/api/v1'),
    'https://api.swiptoo.com/api/v1/media/public/public/products/123-a.png',
  );
  assert.equal(
    resolveMediaUrl('/api/v1/media/private/private/evidence/u1/b.jpg', 'https://api.swiptoo.com/api/v1/'),
    'https://api.swiptoo.com/api/v1/media/private/private/evidence/u1/b.jpg',
  );
});

test('resolveMediaUrl preserves legacy uploads, static local images, and full HTTPS URLs', () => {
  assert.equal(
    resolveMediaUrl('uploads/legacy.png', 'https://api.swiptoo.com/api/v1'),
    'https://api.swiptoo.com/uploads/legacy.png',
  );
  assert.equal(resolveMediaUrl('/images/brand/swipto-logo.png', 'https://api.swiptoo.com/api/v1'), '/images/brand/swipto-logo.png');
  assert.equal(resolveMediaUrl('https://cdn.example.com/a.webp', 'https://api.swiptoo.com/api/v1'), 'https://cdn.example.com/a.webp');
  assert.equal(resolveMediaUrl(null, 'https://api.swiptoo.com/api/v1'), '/placeholder-product.png');
});

test('web/src/shared/api-client.ts contains proxy path handling and Socket.IO credentials config', () => {
  const src = fs.readFileSync(path.join(webRoot, 'src/shared/api-client.ts'), 'utf8');
  assert.match(src, /pathOrUrl\.startsWith\('\/api\/v1\/media\/'\)/);
  assert.match(src, /transports:\s*\['websocket',\s*'polling'\]/);
  assert.match(src, /withCredentials:\s*true/);
  assert.match(src, /response\.status === 401/);
  assert.match(src, /\/auth\/refresh/);
});

test('web/src/components/CheckoutFlow.tsx offers only COD and ONLINE (WALLET disabled)', () => {
  const src = fs.readFileSync(path.join(webRoot, 'src/components/CheckoutFlow.tsx'), 'utf8');
  assert.match(src, /useState<'COD'\s*\|\s*'ONLINE'>\('COD'\)/);
  assert.doesNotMatch(src, /PAYMENT_METHODS\.WALLET/);
  assert.doesNotMatch(src, /setPaymentMethod\('WALLET'\)/);
});

test('web/src/app/layout.tsx is a valid Next.js root layout wrapping AuthProvider and StoreProvider', () => {
  const src = fs.readFileSync(path.join(webRoot, 'src/app/layout.tsx'), 'utf8');
  assert.match(src, /<html\s+lang="en">/);
  assert.match(src, /<body/);
  assert.match(src, /<AuthProvider>/);
  assert.match(src, /<StoreProvider>/);
  assert.match(src, /import\s+'\.\/globals\.css'/);
});

test('web/src/lib/api.ts reads NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL, and NEXT_PUBLIC_RAZORPAY_KEY_ID', () => {
  const src = fs.readFileSync(path.join(webRoot, 'src/lib/api.ts'), 'utf8');
  assert.match(src, /NEXT_PUBLIC_API_URL/);
  assert.match(src, /NEXT_PUBLIC_SOCKET_URL/);
  assert.match(src, /NEXT_PUBLIC_RAZORPAY_KEY_ID/);
  assert.doesNotMatch(src, /RAZORPAY_KEY_SECRET/);
});
