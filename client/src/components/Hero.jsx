import React from 'react';
import { Calendar, ArrowUpRight, MapPin, Clock, Phone } from 'lucide-react';
import { optimizeImage, srcSet } from '../lib/img';
import { STUDIO } from '../lib/studio';
import { heroCopy, splitTitle } from '../lib/siteCopy';

export default function Hero({ heroImageUrl = '', settings = null, studio = STUDIO, onNavigate }) {
  const copy = heroCopy(settings);
  const titleLines = splitTitle(copy.title);
  const go = (e, path) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };

  return (
    <section className="nv-hero" id="hero">
      <div className="nv-wrap nv-hero-grid">
        <div className="nv-hero-copy">
          <p className="nv-hero-kicker">
            {copy.tagline.split(/\s*[·|]\s*/).filter(Boolean).map((part, i) => (<React.Fragment key={i}>{i > 0 && <i aria-hidden="true" />}<span>{part}</span></React.Fragment>))}
          </p>
          <h1 className="nv-hero-title">
            {titleLines[0]}
            {titleLines[1] && <em>{titleLines[1]}</em>}
          </h1>
          <p className="nv-hero-lead">{copy.subtitle}</p>
          <div className="nv-hero-actions">
            <a href="/book-appointment" className="nv-btn nv-btn-primary" onClick={(e) => go(e, '/book-appointment')}>
              <Calendar size={16} strokeWidth={1.8} />
              <span>Book appointment</span>
            </a>
            <a href="/services" className="nv-textlink" onClick={(e) => go(e, '/services')}>
              <span>Explore services</span>
              <ArrowUpRight size={17} strokeWidth={1.6} />
            </a>
          </div>
        </div>

        <div className="nv-hero-visual">
          <div className="nv-hero-arch">
            {heroImageUrl ? (
              <img
                src={optimizeImage(heroImageUrl, 900)}
                srcSet={srcSet(heroImageUrl, [480, 760, 1100])}
                sizes="(max-width: 900px) 92vw, 44vw"
                alt="Professional facial treatment at Nilaviee Aesthetics & Beauty Studio, Coimbatore"
                fetchpriority="high"
                decoding="async"
              />
            ) : (
              <div className="nv-hero-placeholder">
                <img src="/nilavi-gold-brand.png" alt="Nilaviee Aesthetics & Beauty Studio" />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="nv-wrap">
        <ul className="nv-facts-strip">
          <li><MapPin size={17} strokeWidth={1.5} /><span><small>Find us</small>{studio.locality}, {studio.city}</span></li>
          <li><Clock size={17} strokeWidth={1.5} /><span><small>Open</small>{studio.hours}</span></li>
          <li><Phone size={17} strokeWidth={1.5} /><span><small>Call or WhatsApp</small><a href={`tel:${(studio.phoneDisplay || '').replace(/\s/g, '')}`}>{studio.phoneDisplay}</a></span></li>
        </ul>
      </div>
    </section>
  );
}
