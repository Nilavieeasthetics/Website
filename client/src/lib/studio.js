// Single source of truth for studio details used across the public site.
// Change a value here and the header, footer, contact page and WhatsApp
// messages all follow.

export const STUDIO = {
  name: 'Nilavee',
  tamilName: 'நிலவீ',
  legalName: 'Nilavee Aesthetics & Beauty Studio',
  tagline: 'Aesthetics & Beauty Studio',
  locality: 'Periyanaickenpalayam',
  city: 'Coimbatore',
  region: 'Tamil Nadu',
  country: 'IN',
  address: 'Periyanaickenpalayam, Coimbatore, Tamil Nadu',
  mapsQuery: 'Nilavee Aesthetics Periyanaickenpalayam Coimbatore',
  phoneDisplay: '+91 63836 43060',
  hours: 'Tue – Sun · 9:30 AM – 7:30 PM',
  instagram: import.meta.env.VITE_INSTAGRAM_URL || '',
  email: import.meta.env.VITE_STUDIO_EMAIL || '',
};

export const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '916383643060';

export const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STUDIO.mapsQuery)}`;
