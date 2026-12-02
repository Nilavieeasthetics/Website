// Hero wording the studio can edit from the admin (Logo & Site Media > Hero copy).
// Older records still hold the placeholder text the first version shipped with;
// those are treated as "not set" so the site keeps its real wording.

export const HERO_DEFAULTS = {
  heroTagline: 'Aesthetics & Beauty Studio · Coimbatore',
  heroTitle: 'Reveal your | natural beauty.',
  heroSubtitle: 'Personalised skincare, hair and beauty treatments, planned around you and carried out without hurry.'
};

const LEGACY = new Set([
  'Aesthetics and beauty studio, Chennai',
  'Soft light for skin, hair and nails.',
  'Gentle, personalized and unhurried treatments planned around your skin, hair care, makeup, and wellness goals.'
]);

export const cleanCopy = (v) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return LEGACY.has(s) ? '' : s;
};

// Returns the hero wording to show: the admin's text when set, otherwise the default
export function heroCopy(settings) {
  const pick = (k) => cleanCopy(settings?.[k]) || HERO_DEFAULTS[k];
  return { tagline: pick('heroTagline'), title: pick('heroTitle'), subtitle: pick('heroSubtitle') };
}

// "Line one | line two" puts the second part in the gold italic. Without a "|",
// the last two words of a longer headline get it.
export function splitTitle(title) {
  const t = String(title || '').trim();
  const bar = t.split(/\s*[|\n]\s*/).filter(Boolean);
  if (bar.length >= 2) return [bar[0], bar.slice(1).join(' ')];
  const words = t.split(/\s+/);
  if (words.length >= 4) return [words.slice(0, -2).join(' '), words.slice(-2).join(' ')];
  return [t, ''];
}
