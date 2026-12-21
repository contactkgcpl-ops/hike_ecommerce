import { Router, Response } from 'express';
import { authService } from './auth.service';
import { env } from '../../config/env';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  requireAuth,
} from '../../middlewares/auth.middleware';
import { authRateLimiter } from '../../middlewares/rateLimit.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '@hike/shared-validation';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { getDurationMs } from '../../utils/jwt';
import { logAdminActivity } from '../activity/activity.service';

export const authRouter = Router();

function getCookieBaseOptions() {
  const isProd = env.NODE_ENV === 'production' || env.COOKIE_SECURE;
  const sameSite: 'lax' | 'none' = isProd ? (env.COOKIE_DOMAIN ? 'lax' : 'none') : 'lax';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite,
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const baseOptions = getCookieBaseOptions();

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseOptions,
    maxAge: getDurationMs(env.JWT_ACCESS_EXPIRES_IN),
  });
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions,
    maxAge: getDurationMs(env.JWT_REFRESH_EXPIRES_IN),
  });
}

function clearAuthCookies(res: Response) {
  const options = getCookieBaseOptions();
  res.clearCookie(ACCESS_COOKIE_NAME, options);
  res.clearCookie(REFRESH_COOKIE_NAME, options);
}

authRouter.post(
  '/login',
  authRateLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.login({
      email: req.body.email,
      password: req.body.password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    await logAdminActivity({
      userId: result.user.id,
      action: 'AUTH_LOGIN',
      entityType: 'users',
      entityId: result.user.id,
      req,
    });
    sendSuccess(res, { user: result.user }, 'Signed in successfully');
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const refreshRaw = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    const result = await authService.refresh(refreshRaw, req.headers['user-agent'], req.ip);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { user: result.user }, 'Session refreshed');
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const refreshRaw = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logout(refreshRaw);
    clearAuthCookies(res);
    sendSuccess(res, { loggedOut: true }, 'Signed out successfully');
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await authService.getMe(req.user!.sub);
    sendSuccess(res, { user });
  }),
);

authRouter.put(
  '/profile',
  requireAuth,
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = await authService.updateProfile(req.user!.sub, req.body);
    sendSuccess(res, { user }, 'Profile updated successfully');
  }),
);

authRouter.post(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.changePassword(req.user!.sub, req.body.currentPassword, req.body.newPassword);
    clearAuthCookies(res);
    await logAdminActivity({
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'users',
      entityId: req.user!.sub,
      req,
    });
    sendSuccess(res, { changed: true }, 'Password updated. Please sign in again.');
  }),
);

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.forgotPassword(req.body.email);
    sendSuccess(res, { requested: true }, 'If an account matches that email, a reset link has been sent.');
  }),
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    sendSuccess(res, { reset: true }, 'Your password has been reset. You can now sign in.');
  }),
);
