import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { imageFileFilter } from '../src/storage/storage.module';
import { parseApiEnv } from '../src/shared/env.config';
import { createOrderSchema, validateCartSchema, validateCouponSchema } from '../src/shared/validation';
import { UsersService } from '../src/users/users.module';
import { OrdersService } from '../src/orders/orders.module';

const BASE_PROD_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://swiptoo_app:pw@localhost:5432/swiptoo_db?sslmode=verify-full&connection_limit=10',
  JWT_SECRET: 'prod-jwt-secret-minimum-16-chars',
  JWT_REFRESH_SECRET: 'prod-refresh-secret-minimum-16-chars',
  OTP_HMAC_SECRET: 'prod-otp-hmac-secret-distinct-16-chars',
  STORAGE_DRIVER: 's3',
  S3_REGION: 'eu-north-1',
  S3_BUCKET: 'swiptoo-production-storage',
};

describe('Wave 02 P1 Security & Reliability Regressions', () => {
  describe('SEC-005 — imageFileFilter strict allowlist', () => {
    const runFilter = (originalname: string, mimetype: string) =>
      new Promise<{ err: Error | null; accept: boolean }>((resolve) => {
        imageFileFilter(
          {} as never,
          { originalname, mimetype } as Express.Multer.File,
          (err, accept) => resolve({ err, accept }),
        );
      });

    it('accepts valid jpg, jpeg, png, and webp files', async () => {
      expect((await runFilter('a.jpg', 'image/jpeg')).accept).toBe(true);
      expect((await runFilter('b.jpeg', 'image/jpeg')).accept).toBe(true);
      expect((await runFilter('c.png', 'image/png')).accept).toBe(true);
      expect((await runFilter('d.webp', 'image/webp')).accept).toBe(true);
    });

    it('rejects svg, double extensions, and spoofed mime substrings', async () => {
      for (const [name, mime] of [
        ['evil.svg', 'image/svg+xml'],
        ['evil.jpg.exe', 'application/octet-stream'],
        ['evil.png', 'image/png+xml'],
        ['evil.gif', 'image/gif'],
      ]) {
        const res = await runFilter(name, mime);
        expect(res.accept).toBe(false);
        expect(res.err).toBeInstanceOf(BadRequestException);
      }
    });
  });

  describe('SEC-007 — Zod collection bounds', () => {
    it('rejects >50 items in cart/order schemas and >100 productIds in coupon schema', () => {
      const tooManyItems = Array.from({ length: 51 }, (_, i) => ({ productId: `p-${i}`, quantity: 1 }));
      expect(validateCartSchema.safeParse({ items: tooManyItems }).success).toBe(false);
      expect(
        createOrderSchema.safeParse({ items: tooManyItems, addressId: 'a1', paymentMethod: 'COD' }).success,
      ).toBe(false);

      const tooManyIds = Array.from({ length: 101 }, (_, i) => `p-${i}`);
      expect(
        validateCouponSchema.safeParse({ code: 'SAVE10', orderAmount: 100, productIds: tooManyIds }).success,
      ).toBe(false);
    });
  });

  describe('SEC-008 — UsersService.updateProfile phone normalization & verification reset', () => {
    it('normalizes phone to E.164 and clears phoneVerifiedAt when phone changes', async () => {
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({ id: 'u1', phone: '+919876543210' }),
          update: jest.fn().mockResolvedValue({ id: 'u1' }),
        },
      };
      const service = new UsersService(prisma as never);
      jest.spyOn(service, 'getProfile').mockResolvedValue({ id: 'u1' } as never);

      await service.updateProfile('u1', { phone: '9123456789' });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { phone: '+919123456789', phoneVerifiedAt: null },
      });
    });

    it('rejects invalid phone numbers and maps P2002 duplicates to ConflictException', async () => {
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({ id: 'u1', phone: '+919876543210' }),
          update: jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' })),
        },
      };
      const service = new UsersService(prisma as never);

      await expect(service.updateProfile('u1', { phone: '12345' })).rejects.toThrow(BadRequestException);
      await expect(service.updateProfile('u1', { phone: '9123456789' })).rejects.toThrow(ConflictException);
    });
  });

  describe('SEC-009 — Distinct OTP_HMAC_SECRET required in production', () => {
    it('rejects missing or JWT-reused OTP_HMAC_SECRET in production', () => {
      expect(() => parseApiEnv({ ...BASE_PROD_ENV, OTP_HMAC_SECRET: '' })).toThrow(/OTP_HMAC_SECRET/);
      expect(() =>
        parseApiEnv({ ...BASE_PROD_ENV, OTP_HMAC_SECRET: BASE_PROD_ENV.JWT_SECRET }),
      ).toThrow(/distinct from JWT_SECRET/);
      expect(parseApiEnv(BASE_PROD_ENV).OTP_HMAC_SECRET).toBe(BASE_PROD_ENV.OTP_HMAC_SECRET);
    });
  });

  describe('DB-002 — idempotencyKey P2002 conflict returns existing order safely', () => {
    it('throws ForbiddenException if duplicate idempotencyKey belongs to another user', async () => {
      const prisma = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ord-existing',
            customerId: 'other-user',
          }),
        },
        payment: { findUnique: jest.fn().mockResolvedValue(null) },
      };
      const service = new OrdersService(
        prisma as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );
      await expect(
        service.createOrderTransactional('u1', {
          items: [{ productId: 'p1', quantity: 1 }],
          addressId: 'a1',
          paymentMethod: 'COD' as never,
          idempotencyKey: 'idem-key-123456',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
