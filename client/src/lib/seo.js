import { STUDIO } from './studio';
import { DEFAULT_TITLE, DEFAULT_DESC, abs, ogImage } from './seo-data';

// Public address of the site: VITE_SITE_URL when set, otherwise whatever domain it is served from
export const siteOrigin = () =>
  (import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '');

function setMeta(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!value) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

// Updates everything search engines and link previews read for the current route:
// title, description, canonical URL, robots, Open Graph, Twitter card and JSON-LD.
// (A client-routed app: the prerendered HTML carries the same values for crawlers
// that do not run JavaScript.)
export function setPageMeta({ title = DEFAULT_TITLE, description = DEFAULT_DESC, image, jsonLd, path, noindex = false, type = 'website' } = {}) {
  const origin = siteOrigin();
  const cleanPath = path || window.location.pathname.replace(/\/+$/, '') || '/';
  const url = abs(origin, cleanPath);
  const img = ogImage(image, origin) || abs(origin, '/nilavi-gold-brand.png');

  document.title = title;
  setMeta('name', 'description', description);
  setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1');
  setLink('canonical', noindex ? '' : url);

  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:type', type);
  setMeta('property', 'og:site_name', STUDIO.legalName);
  setMeta('property', 'og:locale', 'en_IN');
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:image', img);
  setMeta('property', 'og:image:alt', title);
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'twitter:image', img);

  // Replace any JSON-LD (prerendered or from the previous route) with this route's
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((n) => n.remove());
  const blocks = (Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter(Boolean);
  blocks.forEach((block, i) => {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.id = `nv-jsonld-${i}`;
    s.textContent = JSON.stringify(block);
    document.head.appendChild(s);
  });
}

export const resetPageMeta = () => setPageMeta();
