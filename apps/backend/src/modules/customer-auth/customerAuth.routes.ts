import { Router, Response } from 'express';
import { customerAuthService } from './customerAuth.service';
import { env } from '../../config/env';
import {
  CUSTOMER_ACCESS_COOKIE,
  CUSTOMER_REFRESH_COOKIE,
  requireCustomerAuth,
} from '../../middlewares/customerAuth.middleware';
import { authRateLimiter } from '../../middlewares/rateLimit.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  changePasswordSchema,
  customerAddressSchema,
  customerLoginSchema,
  customerProfileUpdateSchema,
  customerRegisterSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  uuidSchema,
} from '@hike/shared-validation';
import { z } from 'zod';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { getDurationMs } from '../../utils/jwt';

export const customerRouter = Router();

function getCustomerCookieBaseOptions() {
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

function setCustomerCookies(res: Response, accessToken: string, refreshToken: string) {
  const baseOptions = getCustomerCookieBaseOptions();

  res.cookie(CUSTOMER_ACCESS_COOKIE, accessToken, {
    ...baseOptions,
    maxAge: getDurationMs(env.JWT_ACCESS_EXPIRES_IN),
  });
  res.cookie(CUSTOMER_REFRESH_COOKIE, refreshToken, {
    ...baseOptions,
    maxAge: getDurationMs(env.JWT_REFRESH_EXPIRES_IN),
  });
}

function clearCustomerCookies(res: Response) {
  const options = getCustomerCookieBaseOptions();
  res.clearCookie(CUSTOMER_ACCESS_COOKIE, options);
  res.clearCookie(CUSTOMER_REFRESH_COOKIE, options);
}

// Auth endpoints
customerRouter.post(
  '/auth/register',
  authRateLimiter,
  validate({ body: customerRegisterSchema }),
  asyncHandler(async (req, res) => {
    const result = await customerAuthService.register(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setCustomerCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { customer: result.customer }, 'Account created successfully', 201);
  }),
);

customerRouter.post(
  '/auth/login',
  authRateLimiter,
  validate({ body: customerLoginSchema }),
  asyncHandler(async (req, res) => {
    const result = await customerAuthService.login({
      email: req.body.email,
      password: req.body.password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setCustomerCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { customer: result.customer }, 'Welcome back!');
  }),
);

customerRouter.post(
  '/auth/refresh',
  asyncHandler(async (req, res) => {
    const refreshRaw = req.cookies?.[CUSTOMER_REFRESH_COOKIE];
    const result = await customerAuthService.refresh(refreshRaw, req.headers['user-agent'], req.ip);
    setCustomerCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { customer: result.customer }, 'Session refreshed');
  }),
);

customerRouter.post(
  '/auth/logout',
  asyncHandler(async (req, res) => {
    const refreshRaw = req.cookies?.[CUSTOMER_REFRESH_COOKIE];
    await customerAuthService.logout(refreshRaw);
    clearCustomerCookies(res);
    sendSuccess(res, { loggedOut: true }, 'Signed out successfully');
  }),
);

customerRouter.post(
  '/auth/forgot-password',
  authRateLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    await customerAuthService.forgotPassword(req.body.email);
    sendSuccess(res, { requested: true }, 'If an account matches that email, a reset link has been sent.');
  }),
);

customerRouter.post(
  '/auth/reset-password',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    await customerAuthService.resetPassword(req.body.token, req.body.newPassword);
    sendSuccess(res, { reset: true }, 'Password updated. You can now sign in.');
  }),
);

// Protected Customer Account endpoints
customerRouter.get(
  '/me',
  requireCustomerAuth,
  asyncHandler(async (req, res) => {
    const customer = await customerAuthService.getMe(req.customer!.sub);
    sendSuccess(res, { customer });
  }),
);

customerRouter.put(
  '/profile',
  requireCustomerAuth,
  validate({ body: customerProfileUpdateSchema }),
  asyncHandler(async (req, res) => {
    const customer = await customerAuthService.updateProfile(req.customer!.sub, req.body);
    sendSuccess(res, { customer }, 'Profile updated successfully');
  }),
);

customerRouter.post(
  '/change-password',
  requireCustomerAuth,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await customerAuthService.changePassword(req.customer!.sub, req.body.currentPassword, req.body.newPassword);
    clearCustomerCookies(res);
    sendSuccess(res, { changed: true }, 'Password changed. Please sign in again.');
  }),
);

customerRouter.get(
  '/addresses',
  requireCustomerAuth,
  asyncHandler(async (req, res) => {
    const addresses = await customerAuthService.listAddresses(req.customer!.sub);
    sendSuccess(res, addresses);
  }),
);

customerRouter.post(
  '/addresses',
  requireCustomerAuth,
  validate({ body: customerAddressSchema }),
  asyncHandler(async (req, res) => {
    const address = await customerAuthService.addAddress(req.customer!.sub, req.body);
    sendSuccess(res, address, 'Address saved', 201);
  }),
);

customerRouter.put(
  '/addresses/:id',
  requireCustomerAuth,
  validate({ params: z.object({ id: uuidSchema }), body: customerAddressSchema }),
  asyncHandler(async (req, res) => {
    const address = await customerAuthService.updateAddress(req.customer!.sub, req.params.id, req.body);
    sendSuccess(res, address, 'Address updated');
  }),
);

customerRouter.delete(
  '/addresses/:id',
  requireCustomerAuth,
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    await customerAuthService.deleteAddress(req.customer!.sub, req.params.id);
    sendSuccess(res, { deleted: true }, 'Address removed');
  }),
);

customerRouter.get(
  '/orders',
  requireCustomerAuth,
  asyncHandler(async (req, res) => {
    const orders = await customerAuthService.listOrders(req.customer!.sub);
    sendSuccess(res, orders);
  }),
);

customerRouter.get(
  '/orders/:orderNumber',
  requireCustomerAuth,
  asyncHandler(async (req, res) => {
    const order = await customerAuthService.getOrderDetail(req.customer!.sub, req.params.orderNumber);
    sendSuccess(res, order);
  }),
);

// Persistent per-customer shopping cart endpoints
customerRouter.get(
  '/cart',
  requireCustomerAuth,
  asyncHandler(async (req, res) => {
    const items = await customerAuthService.getCart(req.customer!.sub);
    sendSuccess(res, items);
  }),
);

customerRouter.post(
  '/cart/sync',
  requireCustomerAuth,
  validate({
    body: z.object({
      items: z
        .array(
          z.object({
            productId: uuidSchema,
            quantity: z.coerce.number().int().min(1).max(9999),
          }),
        )
        .default([]),
    }),
  }),
  asyncHandler(async (req, res) => {
    const items = await customerAuthService.syncCart(req.customer!.sub, req.body.items);
    sendSuccess(res, items, 'Cart synced with account');
  }),
);

customerRouter.put(
  '/cart/items',
  requireCustomerAuth,
  validate({
    body: z.object({
      productId: uuidSchema,
      quantity: z.coerce.number().int().min(0).max(9999),
    }),
  }),
  asyncHandler(async (req, res) => {
    const items = await customerAuthService.setCartItem(req.customer!.sub, req.body.productId, req.body.quantity);
    sendSuccess(res, items);
  }),
);

customerRouter.delete(
  '/cart/items/:productId',
  requireCustomerAuth,
  validate({ params: z.object({ productId: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    const items = await customerAuthService.removeCartItem(req.customer!.sub, req.params.productId);
    sendSuccess(res, items);
  }),
);

customerRouter.delete(
  '/cart',
  requireCustomerAuth,
  asyncHandler(async (req, res) => {
    await customerAuthService.clearCart(req.customer!.sub);
    sendSuccess(res, [], 'Cart cleared');
  }),
);
