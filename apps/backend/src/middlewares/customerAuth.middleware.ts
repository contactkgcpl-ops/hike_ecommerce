import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, AccessTokenPayload } from '../utils/jwt';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      customer?: AccessTokenPayload;
    }
  }
}

export const CUSTOMER_ACCESS_COOKIE = 'hike_customer_access_token';
export const CUSTOMER_REFRESH_COOKIE = 'hike_customer_refresh_token';

function extractCustomerToken(req: Request): string | null {
  const cookieToken = req.cookies?.[CUSTOMER_ACCESS_COOKIE];
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken;
  }
  return null;
}

export function requireCustomerAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractCustomerToken(req);
  if (!token) {
    next(new UnauthorizedError('Please sign in to your customer account to continue'));
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    if (!payload.roles.includes('CUSTOMER')) {
      next(new ForbiddenError('Customer account required'));
      return;
    }
    req.customer = payload;
    next();
  } catch {
    next(new UnauthorizedError('Customer session expired. Please sign in again.'));
  }
}

export function optionalCustomerAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractCustomerToken(req);
  if (token) {
    try {
      const payload = verifyAccessToken(token);
      if (payload.roles.includes('CUSTOMER')) {
        req.customer = payload;
      }
    } catch {
      // Ignore invalid/expired token for optional auth — treat as guest
    }
  }
  next();
}
