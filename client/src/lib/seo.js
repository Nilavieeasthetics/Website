import { STUDIO } from './studio';

const DEFAULT_TITLE = 'Nilavee | Aesthetics & Beauty Studio in Coimbatore';
const DEFAULT_DESC = 'Nilavee is an aesthetics and beauty studio in Periyanaickenpalayam, Coimbatore for facials, skin care, hair care and beauty treatments. Book an appointment or message us on WhatsApp.';

function setMeta(attr, key, value) {
  if (!value) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

// Updates title, description, Open Graph tags and an optional JSON-LD block for
// the current route (this is a client-routed app).
export function setPageMeta({ title = DEFAULT_TITLE, description = DEFAULT_DESC, image, jsonLd } = {}) {
  document.title = title;
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:type', 'website');
  setMeta('property', 'og:site_name', STUDIO.legalName);
  setMeta('property', 'og:url', window.location.href);
  if (image) setMeta('property', 'og:image', image);

  let ld = document.getElementById('nv-jsonld');
  if (jsonLd) {
    if (!ld) {
      ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.id = 'nv-jsonld';
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify(jsonLd);
  } else if (ld) {
    ld.remove();
  }
}

export const resetPageMeta = () => setPageMeta();
