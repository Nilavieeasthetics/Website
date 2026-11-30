import React from 'react';
import { MapPin, Phone, Mail, Clock, ArrowUpRight } from 'lucide-react';
import WhatsAppIcon from './WhatsAppIcon';
import { STUDIO, WHATSAPP_NUMBER, mapsUrl } from '../lib/studio';
import { generalEnquiryMessage, waLink } from '../lib/whatsapp';

export default function Footer({ onNavigate, logoText = STUDIO.tamilName, logoImageUrl = '', serviceCategories = [] }) {
  const go = (e, path) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };
  const cats = (Array.isArray(serviceCategories) ? serviceCategories : []).slice(0, 6);
  const tel = STUDIO.phoneDisplay.replace(/\s/g, '');

  return (
    <footer className="nv-footer">
      <div className="nv-wrap">
        <div className="nv-footer-grid">
          <div className="nv-footer-brand">
            <a href="/" onClick={(e) => go(e, '/')} aria-label={`${STUDIO.name} home`}>
              <img src={logoImageUrl || '/nilavi-gold-logo.png'} alt={logoText || STUDIO.name} className="nv-footer-logo" />
            </a>
            <p>
              {STUDIO.legalName} in {STUDIO.locality}, {STUDIO.city}. Personalised skin, hair and beauty care in a calm, hygienic studio.
            </p>
            <div className="nv-footer-social">
              <a href={waLink(WHATSAPP_NUMBER, generalEnquiryMessage())} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">
                <WhatsAppIcon size={18} strokeWidth={1.8} />
              </a>
              {STUDIO.instagram && (
                <a href={STUDIO.instagram} target="_blank" rel="noopener noreferrer" aria-label="Nilavee on Instagram">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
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
              <li><MapPin size={16} /><a href={mapsUrl} target="_blank" rel="noopener noreferrer">{STUDIO.address}</a></li>
              <li><Phone size={16} /><a href={`tel:${tel}`}>{STUDIO.phoneDisplay}</a></li>
              {STUDIO.email && <li><Mail size={16} /><a href={`mailto:${STUDIO.email}`}>{STUDIO.email}</a></li>}
              <li><Clock size={16} /><span>{STUDIO.hours}</span></li>
            </ul>
          </div>
        </div>

        <div className="nv-footer-bottom">
          <span>© {new Date().getFullYear()} {STUDIO.legalName}. All rights reserved.</span>
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
            Get directions <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
    </footer>
  );
}
