import { AuthController } from '../src/auth/auth.module';
import type { EnvService } from '../src/config/env.module';

describe('AUTH-AUD-007 — Secure logout with expired/missing access token', () => {
  it('revokes refresh token from cookie and clears cookies with matching flags even when user is undefined', async () => {
    const authService = {
      logout: jest.fn().mockResolvedValue(undefined),
    };
    const envService = {
      get: jest.fn((key: string) => (key === 'COOKIE_SECURE' ? true : undefined)),
    } as unknown as EnvService;

    const controller = new AuthController(
      authService as never,
      envService,
      {} as never,
      {} as never,
    );

    const res = { clearCookie: jest.fn() };
    const req = { cookies: { swiftoo_refresh_token: 'refresh-tok-xyz' } };

    const out = await controller.logout({}, req as never, res as never, undefined);
    expect(out).toEqual({ success: true, message: 'Logged out successfully' });
    expect(authService.logout).toHaveBeenCalledWith('refresh-tok-xyz', undefined);
    expect(res.clearCookie).toHaveBeenCalledWith('swiftoo_access_token', {
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'none',
    });
    expect(res.clearCookie).toHaveBeenCalledWith('swiftoo_refresh_token', {
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'none',
    });
  });

  it('is safe and idempotent when neither body nor cookie token is provided', async () => {
    const authService = {
      logout: jest.fn().mockResolvedValue(undefined),
    };
    const envService = {
      get: jest.fn((key: string) => (key === 'COOKIE_SECURE' ? false : undefined)),
    } as unknown as EnvService;

    const controller = new AuthController(
      authService as never,
      envService,
      {} as never,
      {} as never,
    );
    const res = { clearCookie: jest.fn() };
    const out = await controller.logout({}, { cookies: {} } as never, res as never, undefined);
    expect(out.success).toBe(true);
    expect(authService.logout).toHaveBeenCalledWith(undefined, undefined);
    expect(res.clearCookie).toHaveBeenCalledWith('swiftoo_access_token', {
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
    });
  });
});
