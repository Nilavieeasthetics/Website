import React from 'react';
import { DEFAULT_LOGO_STYLE, isExactTamilWordmark, resolveLogoStyle } from '../lib/brandStyle';

/**
 * Renders the brand wordmark: uses the sculpted Tamil wordmark graphic when
 * text is "நிலவீ"/"நிலவி" with the logo-match font (or default serif), and
 * renders live typography whenever a specific font is chosen.
 */
export default function BrandMarkText({
  text = '',
  logoStyle = null,
  dark = false,
  className = '',
  wordmarkHeight = 28,
  style = {}
}) {
  const clean = String(text || '').trim();
  if (!clean) return null;

  const s = { ...DEFAULT_LOGO_STYLE, ...(logoStyle && typeof logoStyle === 'object' ? logoStyle : {}) };
  const resolved = resolveLogoStyle(s, { dark });
  const usesSculptedWordmark =
    isExactTamilWordmark(clean) &&
    (!s.font || s.font === 'Nilavi Logo Serif' || s.font === 'Cormorant Garamond');

  if (!usesSculptedWordmark) {
    return (
      <span className={className} style={{ ...style, ...resolved }}>
        {clean}
      </span>
    );
  }

  const design = s.design || 'classic';
  const height = style.height || wordmarkHeight;
  const aspectRatio = 1316 / 498;
  const width = Math.round(Number(height) * aspectRatio);

  if (design === 'logo-gold') {
    return (
      <span className={`${className} nv-brand-wordmark-wrap`.trim()} style={{ display: 'inline-flex', alignItems: 'center', ...style }}>
        <img
          src="/nilavi-tamil-wordmark.png"
          alt={clean}
          className="nv-brand-wordmark-img"
          style={{
            height,
            width: 'auto',
            display: 'block',
            objectFit: 'contain',
            filter: resolved.filter
          }}
        />
      </span>
    );
  }

  const isGoldDesign =
    design === 'gold' ||
    design === 'gold-italic' ||
    design === 'gold-caps' ||
    design === 'shadow-glow';

  const goldGradient = dark
    ? 'linear-gradient(180deg, #FFF5C0 0%, #F5C767 55%, #C68B1E 100%)'
    : 'linear-gradient(180deg, #C89222 0%, #76550C 100%)';

  const transforms = [];
  if (design === 'italic' || design === 'gold-italic') transforms.push('skewX(-8deg)');
  if (design === 'uppercase' || design === 'gold-caps') transforms.push('scale(1.06)');
  if (design === 'spaced') transforms.push('scaleX(1.13)');

  const maskCss = {
    display: 'inline-block',
    width,
    height,
    backgroundColor: isGoldDesign ? undefined : (resolved.color || style.color || 'currentColor'),
    backgroundImage: isGoldDesign ? goldGradient : undefined,
    WebkitMaskImage: "url('/nilavi-tamil-wordmark.png')",
    maskImage: "url('/nilavi-tamil-wordmark.png')",
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'left center',
    maskPosition: 'left center',
    flexShrink: 0,
    transform: transforms.length ? transforms.join(' ') : undefined
  };

  const wrapperCss = {};
  if (resolved.borderBottom) {
    wrapperCss.borderBottom = resolved.borderBottom;
    wrapperCss.paddingBottom = resolved.paddingBottom || '3px';
  }
  if (resolved.border) {
    wrapperCss.border = resolved.border;
    wrapperCss.padding = resolved.padding || '5px 12px';
    wrapperCss.borderRadius = resolved.borderRadius || '999px';
  }
  if (design === 'shadow-glow') {
    wrapperCss.filter = dark
      ? 'drop-shadow(0 2px 10px rgba(255, 226, 153, 0.45))'
      : 'drop-shadow(0 2px 8px rgba(118, 85, 12, 0.32))';
  } else if (design === 'uppercase' || design === 'gold-caps') {
    wrapperCss.filter = dark
      ? 'drop-shadow(0 0.5px 0 rgba(245, 199, 103, 0.6))'
      : 'drop-shadow(0 0.5px 0 rgba(44, 20, 59, 0.35))';
  }

  return (
    <span
      className={`${className} nv-brand-wordmark-wrap`.trim()}
      role="img"
      aria-label={clean}
      style={{ display: 'inline-flex', alignItems: 'center', ...style, ...wrapperCss }}
    >
      <span className="nv-brand-wordmark" aria-hidden="true" style={maskCss} />
    </span>
  );
}

/**
 * Centered line — 4-point star — line ornament shown beneath the brand tagline.
 */
export function BrandTaglineRule({ dark = false, className = '', style = {} }) {
  const lineColor = dark ? 'rgba(245, 199, 103, 0.72)' : 'rgba(158, 114, 30, 0.72)';
  const starColor = dark ? '#F5C767' : '#A8781C';
  return (
    <span
      className={`nv-brand-ornament ${className}`.trim()}
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        width: '76%',
        minWidth: 68,
        maxWidth: 120,
        marginTop: 1,
        ...style
      }}
    >
      <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${lineColor})` }} />
      <svg width="8" height="8" viewBox="0 0 10 10" fill={starColor} style={{ flex: 'none', display: 'block' }}>
        <path d="M5 0 L6.35 3.65 L10 5 L6.35 6.35 L5 10 L3.65 6.35 L0 5 L3.65 3.65 Z" />
      </svg>
      <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${lineColor}, transparent)` }} />
    </span>
  );
}
