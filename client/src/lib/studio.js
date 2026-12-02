// Single source of truth for studio details used across the public site.
// Values from siteSettings.websiteDetails (managed in Admin -> Website Details)
// override these defaults dynamically across the header, footer, contact page,
// booking page, and WhatsApp links.

export const STUDIO = {
  name: 'Nilaviee',
  tamilName: 'நிலவீ',
  legalName: 'Nilaviee Aesthetics & Beauty Studio',
  tagline: 'Aesthetics & Beauty Studio',
  locality: 'Periyanaickenpalayam',
  city: 'Coimbatore',
  region: 'Tamil Nadu',
  country: 'IN',
  address: 'Periyanaickenpalayam, Coimbatore, Tamil Nadu',
  mapsQuery: 'Nilaviee Aesthetics Periyanaickenpalayam Coimbatore',
  phoneDisplay: '+91 63836 43060',
  hours: 'Every day · 9:30 AM – 9:00 PM',
  hoursNote: 'Open all seven days',
  instagramHandle: 'nilaviee_asthetics',
  instagram: import.meta.env?.VITE_INSTAGRAM_URL || 'https://www.instagram.com/nilaviee_asthetics/',
  facebookHandle: '',
  facebook: '',
  email: import.meta.env?.VITE_STUDIO_EMAIL || ''
};

export const WHATSAPP_NUMBER = import.meta.env?.VITE_WHATSAPP_NUMBER || '916383643060';

export const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STUDIO.mapsQuery)}`;

export function isSafeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function safeUrl(raw) {
  const s = String(raw || '').trim();
  return isSafeHttpUrl(s) ? s : '';
}

export function extractIframeSrc(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/<iframe/i.test(s)) {
    const m = s.match(/src\s*=\s*["']([^"']+)["']/i);
    return m ? m[1].trim() : '';
  }
  return s;
}

export function normalizeWaDigits(raw, fallback = WHATSAPP_NUMBER) {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return fallback;
  return d.length === 10 ? `91${d}` : d;
}

export function formatPhoneDisplay(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const d = s.replace(/\D/g, '');
  const local = d.length === 12 && d.startsWith('91') ? d.slice(2) : (d.length === 11 && d.startsWith('0') ? d.slice(1) : d);
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return s;
}

export function buildMapsEmbedUrl(details = {}) {
  const embedCandidate = safeUrl(extractIframeSrc(details.mapEmbedUrl));
  if (embedCandidate && (/\/maps\/embed/i.test(embedCandidate) || /[?&]output=embed/i.test(embedCandidate))) {
    return embedCandidate;
  }
  const query = details.address || [details.locality, details.city, details.region].filter(Boolean).join(', ') || STUDIO.mapsQuery;
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

export function resolveStudio(siteSettings) {
  const w = siteSettings?.websiteDetails && typeof siteSettings.websiteDetails === 'object'
    ? siteSettings.websiteDetails
    : {};

  const phoneDisplay = formatPhoneDisplay(w.phoneDisplay) || STUDIO.phoneDisplay;
  const whatsappNumber = normalizeWaDigits(w.whatsappNumber || w.phoneDisplay, WHATSAPP_NUMBER);
  const locality = String(w.locality || '').trim() || STUDIO.locality;
  const city = String(w.city || '').trim() || STUDIO.city;
  const region = String(w.region || '').trim() || STUDIO.region;
  const address = String(w.address || '').trim() || [locality, city, region].filter(Boolean).join(', ') || STUDIO.address;
  const hours = String(w.hours || '').trim() || STUDIO.hours;
  const hoursNote = String(w.hoursNote || '').trim() || STUDIO.hoursNote;
  const email = w.email !== undefined ? String(w.email || '').trim() : STUDIO.email;

  const hasSavedInstagram = Object.prototype.hasOwnProperty.call(w, 'instagramUrl');
  const instagram = hasSavedInstagram ? safeUrl(w.instagramUrl) : safeUrl(STUDIO.instagram);
  const instagramHandle = String(w.instagramHandle ?? STUDIO.instagramHandle).trim().replace(/^@+/, '');

  const facebook = safeUrl(w.facebookUrl);
  const facebookHandle = String(w.facebookHandle || '').trim().replace(/^@+/, '');

  const customMapsUrl = safeUrl(w.mapsUrl);
  const resolvedMapsUrl = customMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || STUDIO.mapsQuery)}`;
  const mapEmbedUrl = buildMapsEmbedUrl({ ...w, address, locality, city, region });

  return {
    ...STUDIO,
    phoneDisplay,
    tel: phoneDisplay.replace(/\s+/g, ''),
    whatsappNumber,
    email,
    hours,
    hoursNote,
    locality,
    city,
    region,
    address,
    instagramHandle,
    instagram,
    facebookHandle,
    facebook,
    mapsUrl: resolvedMapsUrl,
    mapEmbedUrl
  };
}
