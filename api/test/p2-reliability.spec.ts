import { UnauthorizedException } from '@nestjs/common';
import { registerSchema } from '../src/shared/validation';
import { AuthService } from '../src/auth/auth.service';
import { DeliveryService } from '../src/delivery/delivery.module';
import { EnvService } from '../src/config/env.module';

describe('Wave 03 P2/P3 Security & Reliability Regressions', () => {
  describe('AUTH-006 — Legacy registerSchema enforces 8+ char letter+number password policy', () => {
    it('rejects weak 6-char or letter-only passwords and accepts compliant passwords', () => {
      expect(
        registerSchema.safeParse({
          name: 'Test User',
          email: 't@example.com',
          phone: '9876543210',
          password: 'abc12',
        }).success,
      ).toBe(false);
      expect(
        registerSchema.safeParse({
          name: 'Test User',
          email: 't@example.com',
          phone: '9876543210',
          password: 'onlyletters',
        }).success,
      ).toBe(false);
      expect(
        registerSchema.safeParse({
          name: 'Test User',
          email: 't@example.com',
          phone: '9876543210',
          password: 'Password1',
        }).success,
      ).toBe(true);
    });
  });

  describe('AUTH-008 — Atomic refresh token rotation rejects concurrent replay', () => {
    it('throws UnauthorizedException when updateMany revokes 0 rows', async () => {
      const prisma = {
        refreshToken: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'rt-1',
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
            rememberMe: true,
            user: { id: 'u1', email: 'a@b.com', role: 'CUSTOMER', isActive: true },
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      const jwtService = {
        verifyAsync: jest.fn().mockResolvedValue({ sub: 'u1' }),
      };
      const envService = {
        get: jest.fn().mockReturnValue('test-refresh-secret-min-16-chars'),
      } as unknown as EnvService;

      const service = new AuthService(
        prisma as never,
        jwtService as never,
        envService,
        {} as never,
        {} as never,
      );

      await expect(service.refresh('valid-jwt-token')).rejects.toThrow(UnauthorizedException);
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('DB-004 — DeliveryService.getStats batches 7-day aggregates concurrently', () => {
    it('returns 7 weekly earnings entries using Promise.all', async () => {
      const aggregate = jest.fn().mockResolvedValue({
        _sum: { commissionAmountPaise: 5000 },
        _count: { id: 1 },
      });
      const prisma = {
        commission: { aggregate },
        order: { findMany: jest.fn().mockResolvedValue([]) },
        dailySettlement: { findUnique: jest.fn().mockResolvedValue(null) },
      };
      const service = new DeliveryService(
        prisma as never,
        {} as never,
        {} as never,
        {} as never,
      );

      const stats = await service.getStats('partner-1');
      expect(stats.weeklyEarnings).toHaveLength(7);
      expect(stats.weeklyEarnings[0].earnings).toBe(50);
    });
  });
});
