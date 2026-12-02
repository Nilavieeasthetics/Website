// Pure helpers (no DOM) shared by the browser and the build-time prerender script:
// titles, descriptions and schema.org JSON-LD for every public page.
import { STUDIO } from './studio.js';

export const DEFAULT_TITLE = 'Nilaviee | Aesthetics & Beauty Studio in Coimbatore';
export const DEFAULT_DESC =
  'Nilaviee is an aesthetics and beauty studio in Periyanaickenpalayam, Coimbatore for facials, skin care, hair care and beauty treatments. Book an appointment or message us on WhatsApp.';

export const PAGES = {
  '/': { title: DEFAULT_TITLE, description: DEFAULT_DESC },
  '/services': {
    title: 'Services | Nilaviee Aesthetics & Beauty Studio, Coimbatore',
    description: 'Explore facials, skin care, hair care and beauty treatments at Nilaviee in Periyanaickenpalayam, Coimbatore. See prices and book online.'
  },
  '/workshops': {
    title: 'Workshops & Training | Nilaviee Beauty Studio, Coimbatore',
    description: 'Professional beauty workshops and hands-on training at Nilaviee, Periyanaickenpalayam, Coimbatore. Saree draping, facial training, skincare, makeup and more.'
  },
  '/contact': {
    title: 'Contact | Nilaviee Beauty Studio, Periyanaickenpalayam, Coimbatore',
    description: 'Visit or contact Nilaviee Aesthetics & Beauty Studio in Periyanaickenpalayam, Coimbatore. Call, WhatsApp or book online.'
  },
  '/book-appointment': {
    title: 'Book an Appointment | Nilaviee, Coimbatore',
    description: 'Request an appointment at Nilaviee Aesthetics & Beauty Studio, Coimbatore. Pick a treatment, date and time and we will confirm your slot.'
  }
};

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

export const serviceMeta = (s, categoryName = '') => ({
  title: `${s.name} in Coimbatore | Nilaviee`,
  description: clip(
    s.description || `${s.name}${categoryName ? ` (${categoryName})` : ''} at Nilaviee Aesthetics & Beauty Studio, ${STUDIO.locality}, ${STUDIO.city}.${s.price > 0 ? ` From ₹${s.price}.` : ''} Book online.`,
    155
  )
});

export const workshopMeta = (w) => ({
  title: `${w.title} | Nilaviee Workshops, Coimbatore`,
  description: clip(w.shortDescription || w.description || `${w.title} at Nilaviee Aesthetics & Beauty Studio.`, 155)
});

export const abs = (origin, path = '/') => `${String(origin || '').replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;

// Social previews and rich results want a JPEG/PNG at a sensible size
export function ogImage(url, origin = '') {
  if (!url || typeof url !== 'string' || url.startsWith('data:')) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/image/upload/') && !/\/image\/upload\/(f_|q_|w_|c_)/.test(url)) {
    return url.replace('/image/upload/', '/image/upload/f_jpg,q_auto,w_1200,c_limit/');
  }
  if (url.startsWith('/')) return abs(origin, url);
  return url;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function businessLd(origin, { image, logo, studio = STUDIO } = {}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': abs(origin, '/#business'),
    name: studio.legalName,
    alternateName: [studio.name, studio.tamilName],
    url: abs(origin, '/'),
    image: image || abs(origin, '/nilavi-gold-brand.png'),
    logo: logo || abs(origin, '/nilavi-gold-brand.png'),
    telephone: studio.phoneDisplay,
    description: DEFAULT_DESC,
    priceRange: '₹₹',
    address: {
      '@type': 'PostalAddress',
      streetAddress: studio.locality,
      addressLocality: studio.city,
      addressRegion: studio.region,
      addressCountry: studio.country
    },
    areaServed: studio.city,
    openingHoursSpecification: [{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: DAYS,
      opens: '09:30',
      closes: '21:00'
    }],
    sameAs: [studio.instagram, studio.facebook].filter(Boolean),
    hasMap: studio.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(studio.mapsQuery)}`
  };
}

export const websiteLd = (origin) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': abs(origin, '/#website'),
  name: STUDIO.legalName,
  url: abs(origin, '/'),
  inLanguage: 'en-IN',
  publisher: { '@id': abs(origin, '/#business') }
});

export const breadcrumbLd = (origin, items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: abs(origin, it.path)
  }))
});

export const servicesListLd = (origin, services) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Nilaviee treatments',
  itemListElement: services.slice(0, 50).map((s, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: abs(origin, `/services/${s.id}`),
    name: s.name
  }))
});

export const serviceLd = (origin, s, categoryName = '') => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: s.name,
  serviceType: categoryName || undefined,
  description: s.description || undefined,
  image: ogImage(s.imageUrl || s.image, origin) || undefined,
  url: abs(origin, `/services/${s.id}`),
  areaServed: STUDIO.city,
  provider: { '@id': abs(origin, '/#business') },
  offers: s.price > 0
    ? { '@type': 'Offer', priceCurrency: 'INR', price: s.price, availability: 'https://schema.org/InStock', url: abs(origin, `/book-appointment?service=${encodeURIComponent(s.id)}`) }
    : undefined
});
