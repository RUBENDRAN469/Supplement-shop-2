import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env, getAllowedClientOrigins, getPrimaryClientUrl } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { logger } from './config/logger.js';
import { requestLogger } from './middleware/requestLogger.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';
import { listBrands, listCategories, listProducts } from './services/catalog.service.js';
import apiRoutes from './routes/index.js';
import adminRoutes from './admin/routes/admin.routes.js';

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  app.use(async (_req, _res, next) => {
    try {
      if (env.MONGODB_URI) {
        await connectDatabase();
      }
    } catch (err) {
      logger.error('Database readiness middleware error.', { error: err.message });
    }
    next();
  });

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          'img-src': ["'self'", 'data:', 'blob:', 'https://cdn.shopify.com', 'https://res.cloudinary.com'],
        },
      },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      const host = req.header('x-forwarded-host') || req.header('host') || '';
      const proto = req.header('x-forwarded-proto') || req.protocol || 'https';
      const selfOrigin = host ? `${proto}://${host}` : '';
      const allowedOrigins = getAllowedClientOrigins();

      if (!origin || origin === selfOrigin || allowedOrigins.includes(origin)) {
        return callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
        });
      }

      return callback(new ApiError(403, 'Origin not allowed by CORS'));
    })
  );

  app.use(compression());
  app.use((req, res, next) => {
    const isMediaUpload = req.path.endsWith('/admin/media/upload');
    return express.json({
      limit: isMediaUpload ? '7mb' : '100kb',
      verify: (r, _res, buf) => {
        if (buf?.length && !isMediaUpload) {
          r.rawBody = buf.toString('utf8');
        }
      },
    })(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  // Cache policy middleware: cache public catalog GETs briefly, disable cache on private/cart/auth endpoints
  app.use(env.API_PREFIX, (req, res, next) => {
    const path = req.path || '';
    if (
      req.method === 'GET' &&
      (path.startsWith('/categories') || path.startsWith('/brands') || path.startsWith('/products'))
    ) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    } else if (
      path.startsWith('/auth') ||
      path.startsWith('/account') ||
      path.startsWith('/checkout') ||
      path.startsWith('/orders') ||
      path.startsWith('/cart') ||
      path.startsWith('/wishlist')
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.get('/sitemap.xml', async (_req, res, next) => {
    try {
      const primaryOrigin = getPrimaryClientUrl();
      const [categories, brands, productsRes] = await Promise.all([
        listCategories(),
        listBrands(),
        listProducts({ limit: 100, page: 1 }),
      ]);
      const staticPaths = [
        '/',
        '/shop',
        '/categories',
        '/brands',
        '/search',
        '/about',
        '/contact',
        '/faq',
        '/shipping-returns',
        '/privacy-policy',
        '/terms',
      ];
      const urls = [
        ...staticPaths,
        ...categories.map((c) => `/categories/${c.slug}`),
        ...brands.map((b) => `/brands/${b.slug}`),
        ...(productsRes.items || []).map((p) => `/products/${p.slug}`),
      ];
      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map((u) => `  <url><loc>${primaryOrigin}${u}</loc></url>`),
        '</urlset>',
      ].join('\n');
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.status(200).send(xml);
    } catch (err) {
      next(err);
    }
  });

  app.use(env.API_PREFIX, apiLimiter, apiRoutes);
  if (env.API_PREFIX !== '/api') {
    app.use('/api/admin', apiLimiter, adminRoutes);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
