export const LOGO_FONTS = [
  { id: 'Nilavi Logo Serif', label: 'Nilavi Logo Match (நிலவி · Sculpted Serif)', stack: "'Noto Serif Tamil', 'Cinzel', 'Playfair Display', Georgia, serif" },
  { id: 'Cormorant Garamond', label: 'Cormorant Garamond (Editorial Serif)', stack: "'Cormorant Garamond', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'Playfair Display', label: 'Playfair Display (Classic Luxury Serif)', stack: "'Playfair Display', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'Bodoni Moda', label: 'Bodoni Moda (High-Fashion Serif)', stack: "'Bodoni Moda', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'DM Serif Display', label: 'DM Serif Display (Bold Editorial)', stack: "'DM Serif Display', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'Italiana', label: 'Italiana (Fine Boutique Serif)', stack: "'Italiana', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'Cinzel', label: 'Cinzel (Royal Engraved)', stack: "'Cinzel', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'Lora', label: 'Lora (Warm Contemporary Serif)', stack: "'Lora', 'Noto Serif Tamil', Georgia, serif" },
  { id: 'DM Sans', label: 'DM Sans (Modern Clean Sans)', stack: "'DM Sans', system-ui, sans-serif" },
  { id: 'Montserrat', label: 'Montserrat (Fashion Sans)', stack: "'Montserrat', system-ui, sans-serif" },
  { id: 'Poppins', label: 'Poppins (Geometric Sans)', stack: "'Poppins', system-ui, sans-serif" },
  { id: 'Great Vibes', label: 'Great Vibes (Signature Script)', stack: "'Great Vibes', cursive" },
  { id: 'Alex Brush', label: 'Alex Brush (Calligraphy Script)', stack: "'Alex Brush', cursive" },
  { id: 'Parisienne', label: 'Parisienne (Boutique Script)', stack: "'Parisienne', cursive" },
  { id: 'Allura', label: 'Allura (Graceful Script)', stack: "'Allura', cursive" },
  { id: 'Sacramento', label: 'Sacramento (Minimalist Script)', stack: "'Sacramento', cursive" },
  { id: 'Noto Serif Tamil', label: 'Noto Serif Tamil (தமிழ் Classic Serif)', stack: "'Noto Serif Tamil', 'Cormorant Garamond', serif" },
  { id: 'Tiro Tamil', label: 'Tiro Tamil (தமிழ் Book Serif)', stack: "'Tiro Tamil', 'Noto Serif Tamil', serif" },
  { id: 'Arima', label: 'Arima (தமிழ் Graceful Display)', stack: "'Arima', 'Noto Serif Tamil', cursive" },
  { id: 'Kavivanar', label: 'Kavivanar (தமிழ் Calligraphy)', stack: "'Kavivanar', 'Noto Serif Tamil', cursive" },
  { id: 'Baloo Thambi 2', label: 'Baloo Thambi 2 (தமிழ் Sculpted Bold)', stack: "'Baloo Thambi 2', 'Noto Serif Tamil', cursive" },
  { id: 'Coiny', label: 'Coiny (தமிழ் Heavy Display)', stack: "'Coiny', 'Noto Sans Tamil', cursive" },
  { id: 'Meera Inimai', label: 'Meera Inimai (தமிழ் Classical Script)', stack: "'Meera Inimai', 'Noto Serif Tamil', sans-serif" },
  { id: 'Noto Sans Tamil', label: 'Noto Sans Tamil (தமிழ் Clean Sans)', stack: "'Noto Sans Tamil', 'DM Sans', sans-serif" },
  { id: 'Catamaran', label: 'Catamaran (தமிழ் Bold Display)', stack: "'Catamaran', 'Noto Sans Tamil', sans-serif" },
  { id: 'Hind Madurai', label: 'Hind Madurai (தமிழ் Geometric)', stack: "'Hind Madurai', 'Noto Sans Tamil', sans-serif" },
  { id: 'Anek Tamil', label: 'Anek Tamil (தமிழ் Contemporary)', stack: "'Anek Tamil', 'Noto Sans Tamil', sans-serif" },
  { id: 'Mukta Malar', label: 'Mukta Malar (தமிழ் Modern)', stack: "'Mukta Malar', 'Noto Sans Tamil', sans-serif" }
];

export const SINGLE_WEIGHT_FONTS = new Set([
  'DM Serif Display', 'Italiana', 'Great Vibes', 'Alex Brush', 'Parisienne', 'Allura', 'Sacramento', 'Kavivanar', 'Tiro Tamil', 'Coiny', 'Meera Inimai'
]);

export const LOGO_WEIGHTS = [
  { id: '100', label: 'Thin (100)' },
  { id: '200', label: 'Extra-Light (200)' },
  { id: '300', label: 'Light (300)' },
  { id: '400', label: 'Regular (400)' },
  { id: '500', label: 'Medium (500)' },
  { id: '600', label: 'Semi-Bold (600)' },
  { id: '700', label: 'Bold (700)' },
  { id: '800', label: 'Extra-Bold (800)' },
  { id: '900', label: 'Black / Heavy (900)' }
];

export const LOGO_DESIGNS = [
  { id: 'classic', label: 'Classic Editorial' },
  { id: 'italic', label: 'Elegant Italic' },
  { id: 'uppercase', label: 'Luxury All-Caps' },
  { id: 'spaced', label: 'Wide Tracking Caps' },
  { id: 'logo-gold', label: '3D Gold Foil (Like Logo)' },
  { id: 'gold', label: 'Gold Accent' },
  { id: 'gold-italic', label: 'Italic Gold Accent' },
  { id: 'gold-caps', label: 'Gold Luxury Caps' },
  { id: 'underline-gold', label: 'Gold Underline Accent' },
  { id: 'pill-outline', label: 'Framed Crest Outline' },
  { id: 'shadow-glow', label: 'Soft Luxury Shadow' }
];

export const DEFAULT_LOGO_STYLE = {
  font: 'Cormorant Garamond',
  weight: '600',
  design: 'classic'
};

export function isExactTamilWordmark(text) {
  const clean = String(text || '').trim();
  return clean === 'நிலவீ' || clean === 'நிலவி';
}

export function resolveLogoStyle(logoStyle, { dark = false } = {}) {
  const s = { ...DEFAULT_LOGO_STYLE, ...(logoStyle && typeof logoStyle === 'object' ? logoStyle : {}) };
  const fontObj = LOGO_FONTS.find((f) => f.id === s.font) || LOGO_FONTS[0];
  const weight = LOGO_WEIGHTS.some((w) => w.id === String(s.weight)) ? Number(s.weight) : 600;
  const design = LOGO_DESIGNS.some((d) => d.id === s.design) ? s.design : 'classic';
  const gold = dark ? '#FFE49E' : 'var(--nv-gold-deep, #8A6A2C)';

  const isSingleWeight = SINGLE_WEIGHT_FONTS.has(fontObj.id);
  const style = {
    fontFamily: fontObj.stack,
    fontWeight: isSingleWeight ? 400 : weight,
    fontStyle: 'normal',
    textTransform: 'none',
    letterSpacing: '0.02em',
    fontSynthesis: 'weight'
  };

  if (design !== 'logo-gold') {
    if (isSingleWeight && weight >= 500) {
      const strokeMap = { 500: '0.18px', 600: '0.32px', 700: '0.48px', 800: '0.72px', 900: '0.95px' };
      if (strokeMap[weight]) style.WebkitTextStroke = `${strokeMap[weight]} currentColor`;
    } else if (!isSingleWeight && weight >= 800) {
      style.WebkitTextStroke = weight === 900 ? '0.35px currentColor' : '0.18px currentColor';
    }
  }

  if (design === 'italic') {
    style.fontStyle = 'italic';
  } else if (design === 'uppercase') {
    style.textTransform = 'uppercase';
    style.letterSpacing = '0.12em';
  } else if (design === 'spaced') {
    style.textTransform = 'uppercase';
    style.letterSpacing = '0.2em';
  } else if (design === 'logo-gold') {
    style.display = 'inline-block';
    style.backgroundImage = dark
      ? 'linear-gradient(180deg, #FFF7CC 0%, #F1CA66 36%, #D39B2D 68%, #9D6A10 100%)'
      : 'linear-gradient(180deg, #F5CF6B 0%, #C98E1D 42%, #8F5B09 76%, #B87B16 100%)';
    style.WebkitBackgroundClip = 'text';
    style.backgroundClip = 'text';
    style.WebkitTextFillColor = 'transparent';
    style.color = 'transparent';
    style.filter = dark
      ? 'drop-shadow(0 1px 0 rgba(90, 50, 4, 0.9)) drop-shadow(0 2px 8px rgba(0, 0, 0, 0.35))'
      : 'drop-shadow(0 1px 0 rgba(255, 244, 200, 0.75)) drop-shadow(0 2px 4px rgba(53, 16, 68, 0.22))';
  } else if (design === 'gold') {
    style.color = gold;
  } else if (design === 'gold-italic') {
    style.fontStyle = 'italic';
    style.color = gold;
  } else if (design === 'gold-caps') {
    style.textTransform = 'uppercase';
    style.letterSpacing = '0.14em';
    style.color = gold;
  } else if (design === 'underline-gold') {
    style.borderBottom = `1.5px solid ${gold}`;
    style.paddingBottom = '3px';
  } else if (design === 'pill-outline') {
    style.border = `1px solid ${dark ? 'rgba(229,204,150,.55)' : 'rgba(198,161,91,.65)'}`;
    style.padding = '5px 12px';
    style.borderRadius = '999px';
  } else if (design === 'shadow-glow') {
    style.color = gold;
    style.textShadow = dark ? '0 2px 12px rgba(229, 204, 150, 0.35)' : '0 2px 10px rgba(138, 106, 44, 0.22)';
  }

  return style;
}
