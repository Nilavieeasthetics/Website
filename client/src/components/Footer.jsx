import React from 'react';
import { MapPin, Phone, Mail, Clock, ArrowUpRight, Navigation } from 'lucide-react';
import WhatsAppIcon from './WhatsAppIcon';
import { STUDIO, WHATSAPP_NUMBER, mapsUrl, safeUrl } from '../lib/studio';
import { optimizeImage } from '../lib/img';
import { generalEnquiryMessage, waLink } from '../lib/whatsapp';
import BrandMarkText, { BrandTaglineRule } from './BrandMarkText';

export default function Footer({ onNavigate, logoText = STUDIO.tamilName, logoSubtitle = '', logoStyle = null, logoImageUrl = '', studio = STUDIO, serviceCategories = [] }) {
  const go = (e, path) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };
  const cats = (Array.isArray(serviceCategories) ? serviceCategories : []).slice(0, 6);
  const brandTitle = String(logoText || '').trim();
  const brandSub = String(logoSubtitle || '').trim();
  const tel = (studio.phoneDisplay || STUDIO.phoneDisplay).replace(/\s/g, '');
  const waNumber = studio.whatsappNumber || WHATSAPP_NUMBER;
  const igUrl = safeUrl(studio.instagram);
  const fbUrl = safeUrl(studio.facebook);
  const dirUrl = safeUrl(studio.mapsUrl) || mapsUrl;

  return (
    <footer className="nv-footer">
      <div className="nv-wrap">
        <div className="nv-footer-grid">
          <div className="nv-footer-brand">
            <a href="/" className="nv-footer-brand-link" onClick={(e) => go(e, '/')} aria-label={`${brandTitle || studio.name} home`}>
              <img src={logoImageUrl ? optimizeImage(logoImageUrl, 320) : '/nilavi-gold-logo.png'} alt={brandTitle || studio.name} loading="lazy" decoding="async" className="nv-footer-logo" />
              {(brandTitle || brandSub) && (
                <span className="nv-footer-brand-copy">
                  {brandTitle && <BrandMarkText text={brandTitle} logoStyle={logoStyle} dark={true} className="nv-footer-brand-text" wordmarkHeight={36} />}
                  {brandSub && (
                    <>
                      <span className="nv-footer-brand-sub">{brandSub}</span>
                      <BrandTaglineRule dark={true} />
                    </>
                  )}
                </span>
              )}
            </a>
            <p>
              {studio.legalName} in {studio.locality}, {studio.city}. Personalised skin, hair and beauty care in a calm, hygienic studio.
            </p>
            <div className="nv-footer-social">
              {waNumber && (
                <a href={waLink(waNumber, generalEnquiryMessage())} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">
                  <WhatsAppIcon size={18} strokeWidth={1.8} />
                </a>
              )}
              {igUrl && (
                <a href={igUrl} target="_blank" rel="noopener noreferrer" aria-label={`${studio.name} on Instagram`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
                </a>
              )}
              {fbUrl && (
                <a href={fbUrl} target="_blank" rel="noopener noreferrer" aria-label={`${studio.name} on Facebook`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
                </a>
              )}
            </div>
          </div>

          <nav className="nv-footer-col" aria-label="Footer navigation">
            <h2 className="nv-footer-title">Explore</h2>
            <ul>
              <li><a href="/" onClick={(e) => go(e, '/')}>Home</a></li>
              <li><a href="/#about" onClick={(e) => go(e, '/#about')}>About Us</a></li>
              <li><a href="/services" onClick={(e) => go(e, '/services')}>Services</a></li>
              <li><a href="/workshops" onClick={(e) => go(e, '/workshops')}>Workshops &amp; Training</a></li>
              <li><a href="/contact" onClick={(e) => go(e, '/contact')}>Contact</a></li>
              <li><a href="/book-appointment" onClick={(e) => go(e, '/book-appointment')}>Book Appointment</a></li>
            </ul>
          </nav>

          <nav className="nv-footer-col" aria-label="Service categories">
            <h2 className="nv-footer-title">Services</h2>
            <ul>
              {cats.length > 0 ? cats.map((c) => (
                <li key={c.id}>
                  <a href={`/services?category=${encodeURIComponent(c.id)}`} onClick={(e) => go(e, `/services?category=${encodeURIComponent(c.id)}`)}>
                    {c.name}
                  </a>
                </li>
              )) : (
                <li><a href="/services" onClick={(e) => go(e, '/services')}>View all services</a></li>
              )}
            </ul>
          </nav>

          <div className="nv-footer-col">
            <h2 className="nv-footer-title">Visit</h2>
            <ul className="nv-footer-contact">
              <li><MapPin size={16} /><a href={dirUrl} target="_blank" rel="noopener noreferrer">{studio.address}</a></li>
              <li><Phone size={16} /><a href={`tel:${tel}`}>{studio.phoneDisplay}</a></li>
              {igUrl && <li><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /></svg><a href={igUrl} target="_blank" rel="noopener noreferrer">{studio.instagramHandle ? `@${studio.instagramHandle}` : 'Instagram'}</a></li>}
              {fbUrl && <li><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg><a href={fbUrl} target="_blank" rel="noopener noreferrer">{studio.facebookHandle || 'Facebook'}</a></li>}
              {studio.email && <li><Mail size={16} /><a href={`mailto:${studio.email}`}>{studio.email}</a></li>}
              <li><Clock size={16} /><span>{studio.hours}</span></li>
            </ul>
            {dirUrl && <a className="nv-footer-directions" href={dirUrl} target="_blank" rel="noopener noreferrer"><Navigation size={14} /> Get directions</a>}
          </div>
        </div>

        <div className="nv-footer-bottom">
          <span>© {new Date().getFullYear()} {studio.legalName}. All rights reserved.</span>
          {dirUrl && (
            <a href={dirUrl} target="_blank" rel="noopener noreferrer">
              Open in Google Maps <ArrowUpRight size={13} />
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
