import React from 'react';
import { Calendar, ArrowRight } from 'lucide-react';

export default function Hero({ heroImageUrl = '', onNavigate }) {
  const go = (e, path) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };

  return (
    <section className="nv-hero" id="hero">
      <div className="nv-wrap nv-hero-grid">
        <div className="nv-hero-copy">
          <span className="nv-eyebrow">Aesthetics &amp; Beauty Studio · Coimbatore</span>
          <h1 className="nv-hero-title">
            Reveal Your <em>Natural Beauty.</em>
          </h1>
          <p className="nv-hero-lead">
            Experience personalised beauty, advanced skincare and professional wellness treatments at Nilavee.
          </p>
          <div className="nv-hero-actions">
            <a href="/book-appointment" className="nv-btn nv-btn-primary" onClick={(e) => go(e, '/book-appointment')}>
              <Calendar size={16} strokeWidth={1.8} />
              <span>Book Appointment</span>
            </a>
            <a href="/services" className="nv-btn nv-btn-outline" onClick={(e) => go(e, '/services')}>
              <span>Explore Services</span>
              <ArrowRight size={16} strokeWidth={1.8} />
            </a>
          </div>
        </div>

        <div className="nv-hero-visual">
          <div className="nv-hero-frame">
            {heroImageUrl ? (
              <img
                src={heroImageUrl}
                alt="Professional facial treatment at Nilavee Aesthetics & Beauty Studio, Coimbatore"
                fetchpriority="high"
                decoding="async"
              />
            ) : (
              <div className="nv-hero-placeholder">
                <img src="/nilavi-gold-brand.png" alt="Nilavee Aesthetics & Beauty Studio" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
