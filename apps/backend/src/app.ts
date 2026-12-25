import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { allowedCorsOrigins, env } from './config/env';
import { logger } from './config/logger';
import { openApiSpec } from './config/swagger';
import { globalRateLimiter } from './middlewares/rateLimit.middleware';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

import { authRouter } from './modules/auth/auth.routes';
import { customerRouter } from './modules/customer-auth/customerAuth.routes';
import { publicCategoriesRouter, adminCategoriesRouter } from './modules/categories/categories.routes';
import { publicBrandsRouter, adminBrandsRouter } from './modules/brands/brands.routes';
import { publicProductsRouter, adminProductsRouter } from './modules/products/products.routes';
import { publicBannersRouter, adminBannersRouter } from './modules/banners/banners.routes';
import { publicOrdersRouter, adminOrdersRouter } from './modules/orders/orders.routes';
import { adminCustomersRouter } from './modules/customers/customers.routes';
import { adminDashboardRouter } from './modules/dashboard/dashboard.routes';
import { adminMediaRouter } from './modules/media/media.routes';
import { adminNotificationsRouter } from './modules/notifications/notification.routes';
import { publicSettingsRouter, adminSettingsRouter } from './modules/settings/settings.routes';
import { seoRouter } from './modules/seo/seo.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // CORS
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedCorsOrigins.includes(origin) || env.NODE_ENV !== 'production') {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );

  // Parsing & compression
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Structured HTTP logging
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    }),
  );

  // Global rate limit
  app.use('/api', globalRateLimiter);

  // Health & docs
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'hike-ecommerce-backend', timestamp: new Date().toISOString() });
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));

  // SEO endpoints
  app.use('/', seoRouter);

  // API v1 routes
  const v1 = express.Router();

  // Auth
  v1.use('/auth', authRouter);

  // Customer Auth & Account
  v1.use('/customer', customerRouter);

  // Public storefront APIs
  v1.use('/products', publicProductsRouter);
  v1.use('/categories', publicCategoriesRouter);
  v1.use('/brands', publicBrandsRouter);
  v1.use('/banners', publicBannersRouter);
  v1.use('/orders', publicOrdersRouter);
  v1.use('/settings', publicSettingsRouter);

  // Admin protected APIs
  v1.use('/admin/products', adminProductsRouter);
  v1.use('/admin/categories', adminCategoriesRouter);
  v1.use('/admin/brands', adminBrandsRouter);
  v1.use('/admin/banners', adminBannersRouter);
  v1.use('/admin/orders', adminOrdersRouter);
  v1.use('/admin/customers', adminCustomersRouter);
  v1.use('/admin/dashboard', adminDashboardRouter);
  v1.use('/admin/media', adminMediaRouter);
  v1.use('/admin/notifications', adminNotificationsRouter);
  v1.use('/admin/settings', adminSettingsRouter);

  app.use('/api/v1', v1);

  // Error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
