import express from 'express';
import Service from '../models/service.js';
import Workshop from '../models/workshop.js';

const router = express.Router();

// Public address of the site: SITE_URL or FRONTEND_URL when set, otherwise the domain the request came in on
function originOf(req) {
  const configured = process.env.SITE_URL || (process.env.FRONTEND_URL || '').split(',')[0].trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0];
  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0];
  return `${proto}://${host}`;
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=0, s-maxage=3600').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      // /api is left crawlable on purpose: Google needs it to render the page content
      '',
      `Sitemap: ${originOf(req)}/sitemap.xml`,
      ''
    ].join('\n')
  );
});

router.get('/sitemap.xml', async (req, res) => {
  const origin = originOf(req);
  const urls = [
    { loc: '/', priority: '1.0', changefreq: 'weekly' },
    { loc: '/services', priority: '0.9', changefreq: 'weekly' },
    { loc: '/workshops', priority: '0.7', changefreq: 'weekly' },
    { loc: '/contact', priority: '0.6', changefreq: 'yearly' },
    { loc: '/book-appointment', priority: '0.8', changefreq: 'yearly' }
  ];

  try {
    const [services, workshops] = await Promise.all([
      Service.find({ active: { $ne: false } }).select('id updatedAt').lean(),
      Workshop.find({ published: true }).select('slug updatedAt').lean()
    ]);
    services.forEach((s) => urls.push({ loc: `/services/${encodeURIComponent(s.id)}`, lastmod: s.updatedAt, priority: '0.8', changefreq: 'monthly' }));
    workshops.forEach((w) => urls.push({ loc: `/workshops/${encodeURIComponent(w.slug)}`, lastmod: w.updatedAt, priority: '0.6', changefreq: 'weekly' }));
  } catch (err) {
    console.warn('[Sitemap] Serving static pages only:', err.message);
  }

  const body = urls
    .map((u) => [
      '  <url>',
      `    <loc>${xml(origin + u.loc)}</loc>`,
      u.lastmod ? `    <lastmod>${new Date(u.lastmod).toISOString().slice(0, 10)}</lastmod>` : '',
      `    <changefreq>${u.changefreq}</changefreq>`,
      `    <priority>${u.priority}</priority>`,
      '  </url>'
    ].filter(Boolean).join('\n'))
    .join('\n');

  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
});

export default router;
