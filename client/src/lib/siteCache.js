import { optimizeImage } from './img';

const KEYS = {
  settings: 'nilavi_site_settings',
  services: 'nilavi_services_data',
  workshops: 'nilavi_workshops_data',
  reviews: 'nilavi_reviews_data'
};

const mem = {};
const inflight = {};
const preloadedImages = new Set();

function readStorage(key, fallback = null) {
  if (key in mem) return mem[key];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    mem[key] = parsed;
    return parsed;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  mem[key] = value;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function preloadImage(url) {
  if (!url || typeof url !== 'string' || url.startsWith('data:') || preloadedImages.has(url)) return;
  preloadedImages.add(url);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}

export function preloadAllImages({ settings, services, workshops } = {}) {
  preloadImage('/nilavi-gold-logo.png');
  preloadImage('/nilavi-gold-brand.png');

  if (settings) {
    if (settings.heroImageUrl) preloadImage(optimizeImage(settings.heroImageUrl, 900));
    if (settings.logoImageUrl) preloadImage(settings.logoImageUrl);
    if (Array.isArray(settings.galleryImages)) {
      settings.galleryImages.forEach((g) => {
        if (g?.image) preloadImage(optimizeImage(g.image, 700));
      });
    }
    if (settings.servicesImages && typeof settings.servicesImages === 'object') {
      Object.values(settings.servicesImages).forEach((u) => {
        if (typeof u === 'string' && u) preloadImage(optimizeImage(u, 640));
      });
    }
    if (Array.isArray(settings.serviceCategories)) {
      settings.serviceCategories.forEach((c) => {
        if (c?.image) preloadImage(optimizeImage(c.image, 640));
      });
    }
  }

  if (Array.isArray(services)) {
    services.forEach((s) => {
      if (s?.active === false || !s?.image) return;
      preloadImage(optimizeImage(s.image, 240));
      preloadImage(optimizeImage(s.image, 640));
      preloadImage(optimizeImage(s.image, 1000));
    });
  }

  if (Array.isArray(workshops)) {
    workshops.forEach((w) => {
      if (w?.coverImage) preloadImage(w.coverImage);
    });
  }
}

function dedupeFetch(key, url, transform) {
  if (inflight[key]) return inflight[key];
  inflight[key] = fetch(url)
    .then((r) => r.json())
    .then((res) => {
      if (res && res.success && res.data !== undefined) {
        const val = transform ? transform(res.data) : res.data;
        writeStorage(key, val);
        return val;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      delete inflight[key];
    });
  return inflight[key];
}

export const readCachedSettings = () => readStorage(KEYS.settings, null);
export const readCachedServices = () => readStorage(KEYS.services, []);
export const readCachedWorkshops = () => readStorage(KEYS.workshops, null);
export const readCachedReviews = () => readStorage(KEYS.reviews, []);

export function fetchSettings() {
  return dedupeFetch(KEYS.settings, '/api/settings').then((data) => {
    if (data) preloadAllImages({ settings: data });
    return data;
  });
}

export function fetchServices() {
  return dedupeFetch(KEYS.services, '/api/services', (d) => (Array.isArray(d) ? d : [])).then((data) => {
    if (data) preloadAllImages({ services: data });
    return data;
  });
}

export function fetchWorkshops() {
  return dedupeFetch(KEYS.workshops, '/api/workshops', (d) => (Array.isArray(d) ? d : [])).then((data) => {
    if (data) preloadAllImages({ workshops: data });
    return data;
  });
}

export function fetchReviews() {
  return dedupeFetch(KEYS.reviews, '/api/reviews', (d) => (Array.isArray(d) ? d : []));
}

let prefetched = false;
export function prefetchAllSiteData() {
  preloadAllImages({
    settings: readCachedSettings(),
    services: readCachedServices(),
    workshops: readCachedWorkshops()
  });
  if (prefetched) return;
  prefetched = true;
  fetchSettings();
  fetchServices();
  fetchWorkshops();
  fetchReviews();
}
