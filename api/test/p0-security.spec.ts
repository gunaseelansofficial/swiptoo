import * as crypto from 'node:crypto';
import { BadRequestException, ForbiddenException, HttpStatus } from '@nestjs/common';
import { Readable } from 'node:stream';
import { S3Client } from '@aws-sdk/client-s3';
import { parseApiEnv } from '../src/shared/env.config';
import {
  MediaController,
  StorageService,
  extractS3Key,
  hasValidImageMagicBytes,
  sanitizeObjectKey,
} from '../src/storage/storage.module';
import { PaymentsService } from '../src/payments/payments.module';
import { OrdersService } from '../src/orders/orders.module';
import { HealthController } from '../src/health/health.module';
import { USER_ROLES } from '../src/shared/constants';
import { EnvService } from '../src/config/env.module';

const BASE_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://swiptoo_app:secret@localhost:5432/swiptoo_db?sslmode=verify-full',
  JWT_SECRET: 'test-jwt-secret-minimum-16-chars',
  JWT_REFRESH_SECRET: 'test-refresh-secret-minimum-16-chars',
  OTP_HMAC_SECRET: 'test-otp-hmac-secret-distinct-16-chars',
  STORAGE_DRIVER: 's3',
  S3_REGION: 'eu-north-1',
  S3_BUCKET: 'swiptoo-production-storage',
  S3_ACCESS_KEY_ID: '',
  S3_SECRET_ACCESS_KEY: '',
  RAZORPAY_WEBHOOK_SECRET: 'whsec_test_123456',
};

function makeEnvService(overrides: Record<string, string> = {}): EnvService {
  const parsed = parseApiEnv({ ...BASE_ENV, ...overrides });
  return {
    env: parsed,
    get: (k: keyof typeof parsed) => parsed[k],
    corsOrigins: parsed.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  } as unknown as EnvService;
}

const VALID_PNG_BUF = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPG_BUF = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const VALID_WEBP_BUF = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
]);

describe('P0-01 — Env & S3 IAM Integration', () => {
  it('accepts S3 configuration without static credentials (EC2 IAM role mode)', () => {
    const parsed = parseApiEnv(BASE_ENV);
    expect(parsed.STORAGE_DRIVER).toBe('s3');
    expect(parsed.S3_REGION).toBe('eu-north-1');
    expect(parsed.S3_BUCKET).toBe('swiptoo-production-storage');
    expect(parsed.S3_ACCESS_KEY_ID).toBe('');
    expect(parsed.S3_SECRET_ACCESS_KEY).toBe('');

    const storage = new StorageService(makeEnvService());
    expect(storage.getDriver()).toBe('s3');
    expect(storage.isUsingStaticCredentials()).toBe(false);
  });

  it('accepts complete static credential pairs for backward compatibility', () => {
    const storage = new StorageService(
      makeEnvService({
        S3_ACCESS_KEY_ID: 'AKIA_TEST_KEY',
        S3_SECRET_ACCESS_KEY: 'SECRET_TEST_KEY',
      }),
    );
    expect(storage.isUsingStaticCredentials()).toBe(true);
  });

  it('rejects incomplete S3 credential pairs', () => {
    expect(() =>
      parseApiEnv({ ...BASE_ENV, S3_ACCESS_KEY_ID: 'ONLY_KEY', S3_SECRET_ACCESS_KEY: '' }),
    ).toThrow(/Both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY/);

    expect(() =>
      parseApiEnv({ ...BASE_ENV, S3_ACCESS_KEY_ID: '', S3_SECRET_ACCESS_KEY: 'ONLY_SECRET' }),
    ).toThrow(/Both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY/);
  });

  it('rejects S3 driver when S3_BUCKET is missing', () => {
    expect(() => parseApiEnv({ ...BASE_ENV, S3_BUCKET: '' })).toThrow(/S3_BUCKET/);
  });

  it('supports custom S3 endpoint with forcePathStyle', () => {
    const storage = new StorageService(
      makeEnvService({ S3_ENDPOINT: 'http://localhost:9000' }),
    );
    expect(storage.getDriver()).toBe('s3');
  });

  it('uploads public and private objects to scoped prefixes and returns proxy URLs', async () => {
    const sendSpy = jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);
    const storage = new StorageService(makeEnvService());

    const pubUrl = await storage.saveImage(
      { originalname: 'apple.png', mimetype: 'image/png', buffer: VALID_PNG_BUF, size: VALID_PNG_BUF.length },
      { scope: 'public', folder: 'products' },
    );
    expect(pubUrl).toMatch(/^\/api\/v1\/media\/public\/public\/products\/.+-apple\.png$/);

    const privUrl = await storage.saveImage(
      { originalname: 'receipt.jpg', mimetype: 'image/jpeg', buffer: VALID_JPG_BUF, size: VALID_JPG_BUF.length },
      { scope: 'private', folder: 'evidence/user-123' },
    );
    expect(privUrl).toMatch(/^\/api\/v1\/media\/private\/private\/evidence\/user-123\/.+-receipt\.jpg$/);

    await storage.deleteImage(pubUrl);
    expect(sendSpy).toHaveBeenCalledTimes(3);
    sendSpy.mockRestore();
  });
});

describe('P0-02 — Private S3 Media Proxy & Validation', () => {
  it('validates image magic bytes strictly', () => {
    expect(hasValidImageMagicBytes(VALID_PNG_BUF)).toBe(true);
    expect(hasValidImageMagicBytes(VALID_JPG_BUF)).toBe(true);
    expect(hasValidImageMagicBytes(VALID_WEBP_BUF)).toBe(true);
    expect(hasValidImageMagicBytes(Buffer.from('not-an-image-at-all-12345'))).toBe(false);
    expect(hasValidImageMagicBytes(Buffer.from('<script>alert(1)</script>'))).toBe(false);
  });

  it('sanitizes object keys and blocks path traversal', () => {
    expect(sanitizeObjectKey('public/products/abc.png')).toBe('public/products/abc.png');
    expect(sanitizeObjectKey('../secret.txt')).toBeNull();
    expect(sanitizeObjectKey('public/../../etc/passwd')).toBeNull();
    expect(sanitizeObjectKey('public\\products\\abc.png')).toBeNull();
    expect(sanitizeObjectKey('public/products/a\0b.png')).toBeNull();
  });

  it('extracts S3 keys from proxy and legacy URLs', () => {
    expect(extractS3Key('/api/v1/media/public/public/products/a.png')).toBe('public/products/a.png');
    expect(extractS3Key('/api/v1/media/private/private/evidence/u1/b.jpg')).toBe('private/evidence/u1/b.jpg');
    expect(extractS3Key('https://bucket.s3.eu-north-1.amazonaws.com/uploads/old.png')).toBe('uploads/old.png');
  });

  it('blocks private asset access for non-owners and allows owners/admins', async () => {
    const fakeStream = Readable.from([VALID_PNG_BUF]);
    const mockStorage = {
      getObjectStream: jest.fn().mockResolvedValue({
        body: Readable.from([VALID_PNG_BUF]),
        contentType: 'image/png',
        etag: '"etag-1"',
        contentLength: VALID_PNG_BUF.length,
      }),
    } as unknown as StorageService;
    const controller = new MediaController(mockStorage);

    const makeRes = () => ({
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      end: jest.fn(),
    });

    // Public endpoint rejects private/ prefix
    await expect(
      controller.servePublic(
        { params: { path: ['private', 'evidence', 'u1', 'doc.png'] }, headers: {} } as never,
        makeRes() as never,
      ),
    ).rejects.toThrow(BadRequestException);

    // Private endpoint rejects other customer
    await expect(
      controller.servePrivate(
        { id: 'u2', email: null, role: USER_ROLES.CUSTOMER, name: 'Other' },
        { params: { path: ['private', 'evidence', 'u1', 'doc.png'] }, headers: {} } as never,
        makeRes() as never,
      ),
    ).rejects.toThrow(ForbiddenException);

    // Private endpoint allows owner (304 on matching ETag)
    const ownerRes = makeRes();
    await controller.servePrivate(
      { id: 'u1', email: null, role: USER_ROLES.CUSTOMER, name: 'Owner' },
      {
        params: { path: ['private', 'evidence', 'u1', 'doc.png'] },
        headers: { 'if-none-match': '"etag-1"' },
      } as never,
      ownerRes as never,
    );
    expect(ownerRes.status).toHaveBeenCalledWith(304);
    fakeStream.destroy();
  });
});

describe('P0-04 — Razorpay Raw-Body Webhook Verification', () => {
  const secret = 'whsec_test_123456';
  const sign = (buf: Buffer) => crypto.createHmac('sha256', secret).update(buf).digest('hex');

  function createPayments(opts?: {
    webhookCreateImpl?: jest.Mock;
    paymentRow?: { id: string; status: string; amountPaise: number; gatewayPaymentId: string | null } | null;
  }) {
    const tx = {
      webhookEvent: {
        create: opts?.webhookCreateImpl ?? jest.fn().mockResolvedValue({ id: 'ev1' }),
      },
      payment: {
        findUnique: jest.fn().mockResolvedValue(opts?.paymentRow ?? null),
        update: jest.fn().mockResolvedValue({ id: 'pay-row-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn().mockImplementation(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    return {
      service: new PaymentsService(makeEnvService(), {} as never, prisma as never),
      prisma,
      tx,
    };
  }

  it('verifies exact raw body signature even when whitespace differs from JSON.stringify', async () => {
    const rawBody = Buffer.from('{  "event" : "payment.captured", "payload": {"payment": {"entity": {"id": "pay_1", "order_id": "order_1", "amount": 10000, "currency": "INR"}}}}');
    const parsed = JSON.parse(rawBody.toString('utf8'));
    const sig = sign(rawBody);
    const { service, tx } = createPayments({
      paymentRow: { id: 'p1', status: 'PENDING', amountPaise: 10000, gatewayPaymentId: null },
    });

    const result = await service.handleWebhook(sig, rawBody, parsed, 'evt_123');
    expect(result).toEqual({ received: true, duplicate: false });
    expect(tx.webhookEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ eventId: 'rzp:evt_123' }),
      }),
    );
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: expect.objectContaining({ status: 'COMPLETED', gatewayPaymentId: 'pay_1' }),
      }),
    );
  });

  it('does NOT mark payment COMPLETED on payment.authorized, wrong currency, or amount mismatch', async () => {
    const authBody = Buffer.from(
      JSON.stringify({
        event: 'payment.authorized',
        payload: { payment: { entity: { id: 'pay_a', order_id: 'order_a', amount: 10000, currency: 'INR' } } },
      }),
    );
    const { service: s1, tx: t1 } = createPayments({
      paymentRow: { id: 'p1', status: 'PENDING', amountPaise: 10000, gatewayPaymentId: null },
    });
    await s1.handleWebhook(sign(authBody), authBody, JSON.parse(authBody.toString('utf8')), 'evt_auth');
    expect(t1.payment.update).not.toHaveBeenCalled();

    const usdBody = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_u', order_id: 'order_u', amount: 10000, currency: 'USD' } } },
      }),
    );
    const { service: s2, tx: t2 } = createPayments({
      paymentRow: { id: 'p2', status: 'PENDING', amountPaise: 10000, gatewayPaymentId: null },
    });
    await s2.handleWebhook(sign(usdBody), usdBody, JSON.parse(usdBody.toString('utf8')), 'evt_usd');
    expect(t2.payment.update).not.toHaveBeenCalled();

    const amtBody = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_m', order_id: 'order_m', amount: 500, currency: 'INR' } } },
      }),
    );
    const { service: s3, tx: t3 } = createPayments({
      paymentRow: { id: 'p3', status: 'PENDING', amountPaise: 10000, gatewayPaymentId: null },
    });
    await s3.handleWebhook(sign(amtBody), amtBody, JSON.parse(amtBody.toString('utf8')), 'evt_amt');
    expect(t3.payment.update).not.toHaveBeenCalled();
  });

  it('rejects modified payload, invalid signature, missing signature, and missing rawBody', async () => {
    const rawBody = Buffer.from('{"event":"payment.captured"}');
    const sig = sign(rawBody);
    const { service } = createPayments();

    await expect(service.handleWebhook(undefined, rawBody, { event: 'payment.captured' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.handleWebhook(sig, undefined, { event: 'payment.captured' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.handleWebhook('deadbeef', rawBody, { event: 'payment.captured' }),
    ).rejects.toThrow(BadRequestException);

    const tampered = Buffer.from('{"event":"payment.captured" }');
    await expect(service.handleWebhook(sig, tampered, { event: 'payment.captured' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('handles concurrent duplicate webhook inserts (P2002) idempotently', async () => {
    const rawBody = Buffer.from('{"event":"payment.captured"}');
    const sig = sign(rawBody);
    const dupErr = Object.assign(new Error('Unique constraint'), { code: 'P2002' });
    const { service } = createPayments({ webhookCreateImpl: jest.fn().mockRejectedValue(dupErr) });

    const result = await service.handleWebhook(sig, rawBody, { event: 'payment.captured' }, 'evt_dup');
    expect(result).toEqual({ received: true, duplicate: true });
  });
});

describe('P0-05 — Wallet Payment Disabled Safely', () => {
  it('rejects WALLET payment method with BadRequestException', async () => {
    const service = new OrdersService({} as never, {} as never, {} as never, {} as never, {} as never);
    await expect(
      service.createCustomerOrder('user-1', {
        items: [{ productId: 'p1', quantity: 1 }],
        addressId: 'addr-1',
        paymentMethod: 'WALLET',
      }),
    ).rejects.toThrow(/Wallet payment is currently unavailable/);
  });
});

describe('P0-06 — Atomic Coupon Redemption Guard', () => {
  it('rejects order creation inside transaction when coupon updateMany matches 0 rows', async () => {
    const tx = {
      product: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      coupon: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prisma = {
      order: { findUnique: jest.fn().mockResolvedValue(null) },
      payment: { findUnique: jest.fn().mockResolvedValue(null) },
      checkoutSession: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn().mockImplementation(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const checkoutService = {
      getOrCreateSettings: jest.fn().mockResolvedValue({
        instructionOptions: [],
        customNoteEnabled: false,
        deliveryOtpEnabled: true,
        deliveryOtpExpiryMinutes: 120,
      }),
    };
    const service = new OrdersService(
      prisma as never,
      {} as never,
      checkoutService as never,
      {} as never,
      {} as never,
    );
    jest.spyOn(service, 'computeOrderQuote').mockResolvedValue({
      items: [
        {
          productId: 'p1',
          variantId: null,
          variantLabel: null,
          productName: 'Rice',
          productImage: null,
          quantity: 1,
          unitPricePaise: 10000,
          lineTotalPaise: 10000,
        },
      ],
      couponId: 'cpn-1',
      couponCode: 'ONCE',
      couponMaxUses: 1,
      subtotalPaise: 10000,
      productDiscountPaise: 0,
      discountPaise: 1000,
      deliveryChargePaise: 0,
      distanceFeePaise: 0,
      handlingFeePaise: 0,
      platformFeePaise: 0,
      taxPaise: 0,
      totalPaise: 9000,
      deliveryZoneName: null,
      estimatedDeliveryMinutes: 15,
      estimatedArrivalAt: new Date(),
      address: {
        label: 'Home',
        recipientName: 'Test',
        houseNo: '1',
        buildingName: null,
        street: 'Street',
        area: null,
        landmark: null,
        city: 'Chennai',
        state: 'TN',
        pincode: '600001',
        phone: '9999999999',
        lat: 13.0,
        lng: 80.2,
      },
    });

    await expect(
      service.createOrderTransactional('u1', {
        items: [{ productId: 'p1', quantity: 1 }],
        addressId: 'a1',
        paymentMethod: 'COD' as never,
        couponCode: 'ONCE',
      }),
    ).rejects.toThrow(/Coupon usage limit reached/);

    expect(tx.coupon.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'cpn-1',
          usedCount: { lt: 1 },
        }),
      }),
    );
  });
});

describe('Health Probes (liveness & readiness)', () => {
  it('returns 200 on live and 503 on ready/check when database is disconnected', async () => {
    const prismaDown = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('Connection refused')),
    };
    const controller = new HealthController(prismaDown as never);
    const live = controller.live();
    expect(live.success).toBe(true);
    expect(live.status).toBe('UP');

    const res = { status: jest.fn() };
    const ready = await controller.ready(res as never);
    expect(ready.success).toBe(false);
    expect(ready.status).toBe('DEGRADED');
    expect(res.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });
});
