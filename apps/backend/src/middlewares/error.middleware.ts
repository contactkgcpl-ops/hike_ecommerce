import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { MulterError } from 'multer';
import { AppError } from '../utils/errors';
import { logger } from '../config/logger';
import { env } from '../config/env';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  // Known application errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.details ? { errors: err.details } : {}),
    });
    return;
  }

  // Zod validation errors
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors: err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  // Multer upload errors
  if (err instanceof MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File exceeds maximum allowed size (${env.MAX_UPLOAD_FILE_SIZE_MB}MB)`
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Too many files uploaded at once'
          : err.message;
    res.status(400).json({
      success: false,
      message,
      code: 'UPLOAD_ERROR',
    });
    return;
  }

  // Prisma initialization / connection errors (never leak DB paths or stack traces)
  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    logger.error({ err, path: req.originalUrl, method: req.method }, 'Database connection/initialization error');
    res.status(503).json({
      success: false,
      message: 'Database connection failed. Please verify DATABASE_URL and ensure PostgreSQL is running and migrated.',
      code: 'DATABASE_UNAVAILABLE',
    });
    return;
  }

  // Prisma known request errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
      res.status(409).json({
        success: false,
        message: `A record with this ${target} already exists`,
        code: 'UNIQUE_CONSTRAINT',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        message: 'Requested record was not found',
        code: 'NOT_FOUND',
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        success: false,
        message: 'Operation violates related record constraints',
        code: 'FOREIGN_KEY_CONSTRAINT',
      });
      return;
    }
  }

  // Log unexpected errors internally without leaking details to client
  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled server error');

  res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'An unexpected error occurred' : (err as Error)?.message || 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: 'ROUTE_NOT_FOUND',
  });
}
