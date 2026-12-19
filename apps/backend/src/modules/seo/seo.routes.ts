import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { asyncHandler } from '../../utils/response';

export const seoRouter = Router();

seoRouter.get('/robots.txt', (_req, res) => {
  const siteUrl = env.FRONTEND_URL.replace(/\/$/, '');
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /checkout',
      'Disallow: /cart',
      `Sitemap: ${siteUrl}/sitemap.xml`,
    ].join('\n'),
  );
});

seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (_req, res) => {
    const siteUrl = env.FRONTEND_URL.replace(/\/$/, '');
    const [categories, products] = await Promise.all([
      prisma.category.findMany({ where: { isActive: true, deletedAt: null }, select: { slug: true, updatedAt: true } }),
      prisma.product.findMany({
        where: { isActive: true, status: 'ACTIVE', deletedAt: null },
        select: { slug: true, updatedAt: true },
      }),
    ]);

    const urls = [
      `<url><loc>${siteUrl}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${siteUrl}/products</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`,
      ...categories.map(
        (c) =>
          `<url><loc>${siteUrl}/products?category=${encodeURIComponent(c.slug)}</loc><lastmod>${c.updatedAt.toISOString()}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`,
      ),
      ...products.map(
        (p) =>
          `<url><loc>${siteUrl}/products/${encodeURIComponent(p.slug)}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`,
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  }),
);
