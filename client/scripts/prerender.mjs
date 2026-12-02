// Runs after `vite build`. For every public page it writes a copy of the built
// index.html whose <head> already holds that page's title, description, canonical
// URL, Open Graph / Twitter tags and JSON-LD, plus a <noscript> summary of the
// content. Crawlers and link-preview bots that do not run JavaScript then see
// real, page-specific information. The React app still takes over in the browser.
//
// Data comes straight from MongoDB when MONGO_URI is available at build time,
// otherwise from PRERENDER_API_URL (a running API), otherwise only the static
// pages are generated. This script never fails the build.
//
// Set SITE_URL (for example https://www.yourdomain.com) so canonical and
// social-image URLs are absolute.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  PAGES, serviceMeta, workshopMeta, businessLd, websiteLd, breadcrumbLd, servicesListLd, serviceLd, abs, ogImage
} from '../src/lib/seo-data.js';
import { STUDIO } from '../src/lib/studio.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '..', 'dist');
const serverDir = path.resolve(here, '..', '..', 'server');

const origin = (
  process.env.SITE_URL ||
  process.env.VITE_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
).replace(/\/+$/, '');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (blocks) => blocks.filter(Boolean).map((b) => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('\n    ');

async function loadFromMongo() {
  if (!process.env.MONGO_URI && !process.env.MONGODB_URI) {
    try { (await import('dotenv')).default.config({ path: path.join(serverDir, '.env') }); } catch { /* optional */ }
  }
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) return null;
  const mongoose = (await import('mongoose')).default;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    const load = async (rel) => (await import(pathToFileURL(path.join(serverDir, rel)).href)).default;
    const [Service, Settings, Workshop] = await Promise.all([load('models/service.js'), load('models/settings.js'), load('models/workshop.js')]);
    const [services, settings, workshops] = await Promise.all([
      Service.find({ active: { $ne: false } }).lean(),
      Settings.findOne().lean(),
      Workshop.find({ published: true }).lean()
    ]);
    return { services, settings: settings || {}, workshops };
  } finally {
    await mongoose.disconnect();
  }
}

async function loadFromApi() {
  const base = (process.env.PRERENDER_API_URL || '').replace(/\/+$/, '');
  if (!base) return null;
  const get = async (p) => (await fetch(`${base}${p}`)).json();
  const [s, st, w] = await Promise.all([get('/api/services'), get('/api/settings'), get('/api/workshops')]);
  return { services: s.data || [], settings: st.data || {}, workshops: w.data || [] };
}

async function loadData() {
  for (const [name, fn] of [['MongoDB', loadFromMongo], ['API', loadFromApi]]) {
    try {
      const data = await fn();
      if (data) { console.log(`[prerender] data loaded from ${name}`); return data; }
    } catch (err) {
      console.warn(`[prerender] ${name} unavailable: ${err.message}`);
    }
  }
  console.warn('[prerender] no data source, generating static pages only');
  return { services: [], settings: {}, workshops: [] };
}

function headTags({ title, description, route, image, jsonLd, type = 'website' }) {
  const url = origin ? abs(origin, route) : '';
  const img = ogImage(image, origin) || (origin ? abs(origin, '/nilavi-gold-brand.png') : '');
  const absImg = img.startsWith('http') ? img : '';
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />',
    url && `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:site_name" content="${esc(STUDIO.legalName)}" />`,
    '<meta property="og:locale" content="en_IN" />',
    url && `<meta property="og:url" content="${esc(url)}" />`,
    absImg && `<meta property="og:image" content="${esc(absImg)}" />`,
    absImg && `<meta property="og:image:alt" content="${esc(title)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    absImg && `<meta name="twitter:image" content="${esc(absImg)}" />`,
    ld(jsonLd)
  ].filter(Boolean).join('\n    ');
}

const NAV = [['/', 'Home'], ['/services', 'Services'], ['/workshops', 'Workshops & Training'], ['/book-appointment', 'Book an appointment'], ['/contact', 'Contact']];

function bodyHtml({ h1, intro, items = [] }) {
  const nav = NAV.map(([p, l]) => `<a href="${p}">${esc(l)}</a>`).join(' · ');
  const list = items.length
    ? `<ul>${items.map((i) => `<li><a href="${esc(i.href)}">${esc(i.label)}</a>${i.note ? ` — ${esc(i.note)}` : ''}</li>`).join('')}</ul>`
    : '';
  return `<noscript><main><h1>${esc(h1)}</h1><p>${esc(intro)}</p>${list}<p>${esc(STUDIO.legalName)}, ${esc(STUDIO.address)}. ${esc(STUDIO.hours)}. Phone / WhatsApp: ${esc(STUDIO.phoneDisplay)}.</p><nav>${nav}</nav></main></noscript>`;
}

function render(template, page) {
  let html = template
    .replace(/<!--seo-head-->[\s\S]*?<!--\/seo-head-->/, headTags(page))
    .replace(/<!--seo-body--><!--\/seo-body-->/, bodyHtml(page));
  html = html.replace(/<html lang="[^"]*"/, '<html lang="en-IN"');
  return html;
}

function write(route, html) {
  const file = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route.replace(/^\//, ''), 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

async function main() {
  const indexPath = path.join(dist, 'index.html');
  if (!fs.existsSync(indexPath)) { console.warn('[prerender] dist/index.html not found, skipping'); return; }
  const template = fs.readFileSync(indexPath, 'utf8');
  if (!template.includes('<!--seo-head-->')) { console.warn('[prerender] markers missing in index.html, skipping'); return; }

  const { services, settings, workshops } = await loadData();
  const cats = Array.isArray(settings.serviceCategories) ? settings.serviceCategories : [];
  const imgMap = settings.servicesImages || {};
  const norm = (v) => String(v || '').toLowerCase().trim();
  const enriched = services.map((s) => {
    const cat = cats.find((c) => norm(c.id) === norm(s.category) || norm(c.name) === norm(s.category));
    return { ...s, categoryName: cat?.name || s.category || 'Treatment', imageUrl: s.image || cat?.image || imgMap[s.category] || '' };
  });

  const crumbs = (...items) => breadcrumbLd(origin, [{ name: 'Home', path: '/' }, ...items]);
  let count = 0;
  const out = (route, page) => { write(route, render(template, { ...page, route })); count += 1; };

  out('/', {
    ...PAGES['/'],
    image: settings.heroImageUrl,
    jsonLd: [businessLd(origin, { image: ogImage(settings.heroImageUrl, origin) || undefined, logo: ogImage(settings.logoImageUrl, origin) || undefined }), websiteLd(origin)],
    h1: 'Nilaviee Aesthetics & Beauty Studio, Coimbatore',
    intro: PAGES['/'].description,
    items: enriched.slice(0, 12).map((s) => ({ href: `/services/${s.id}`, label: s.name, note: s.categoryName }))
  });
  out('/services', {
    ...PAGES['/services'],
    image: settings.heroImageUrl,
    jsonLd: [crumbs({ name: 'Services', path: '/services' }), enriched.length ? servicesListLd(origin, enriched) : null],
    h1: 'Services',
    intro: PAGES['/services'].description,
    items: enriched.map((s) => ({ href: `/services/${s.id}`, label: s.name, note: s.categoryName }))
  });
  out('/workshops', {
    ...PAGES['/workshops'],
    jsonLd: [crumbs({ name: 'Workshops', path: '/workshops' })],
    h1: 'Workshops & Training',
    intro: PAGES['/workshops'].description,
    items: workshops.map((w) => ({ href: `/workshops/${w.slug}`, label: w.title }))
  });
  out('/contact', { ...PAGES['/contact'], jsonLd: [crumbs({ name: 'Contact', path: '/contact' }), businessLd(origin)], h1: 'Contact', intro: PAGES['/contact'].description });
  out('/book-appointment', { ...PAGES['/book-appointment'], jsonLd: [crumbs({ name: 'Book an appointment', path: '/book-appointment' })], h1: 'Book an appointment', intro: PAGES['/book-appointment'].description });

  enriched.filter((s) => /^[\w.-]+$/.test(String(s.id))).forEach((s) => {
    const route = `/services/${s.id}`;
    const meta = serviceMeta(s, s.categoryName);
    out(route, {
      ...meta,
      image: s.imageUrl,
      type: 'article',
      jsonLd: [serviceLd(origin, s, s.categoryName), crumbs({ name: 'Services', path: '/services' }, { name: s.name, path: route })],
      h1: s.name,
      intro: s.description || meta.description,
      items: [{ href: `/book-appointment?service=${encodeURIComponent(s.id)}`, label: 'Book this treatment' }]
    });
  });

  workshops.filter((w) => /^[\w.-]+$/.test(String(w.slug))).forEach((w) => {
    const route = `/workshops/${w.slug}`;
    const meta = workshopMeta(w);
    out(route, {
      ...meta,
      image: w.coverImage,
      jsonLd: [crumbs({ name: 'Workshops', path: '/workshops' }, { name: w.title, path: route })],
      h1: w.title,
      intro: w.shortDescription || w.description || meta.description
    });
  });

  console.log(`[prerender] wrote ${count} pages${origin ? ` for ${origin}` : ' (set SITE_URL for absolute canonical URLs)'}`);
}

main().catch((err) => console.warn('[prerender] skipped:', err.message)).finally(() => process.exit(0));
