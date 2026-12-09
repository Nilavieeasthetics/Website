import React, { useState, useEffect } from 'react';
import { ArrowRight, Calendar, Menu, X } from 'lucide-react';
import { STUDIO } from '../lib/studio';
import { optimizeImage } from '../lib/img';
import BrandMarkText, { BrandTaglineRule } from './BrandMarkText';

const LINKS = [
  { label: 'Home', path: '/', match: (p, h) => p === '/' && h !== '#about' },
  { label: 'About Us', path: '/', hash: '#about', match: (p, h) => p === '/' && h === '#about' },
  { label: 'Services', path: '/services', match: (p) => p.startsWith('/services') },
  { label: 'Workshops & Training', path: '/workshops', match: (p) => p.startsWith('/workshops') },
  { label: 'Contact', path: '/contact', match: (p) => p.startsWith('/contact') }
];

export default function Header({
  logoText = STUDIO.tamilName,
  logoSubtitle = '',
  logoStyle = null,
  logoImageUrl = '',
  studio = STUDIO,
  currentPath = '/',
  onNavigate
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    const onResize = () => { if (window.innerWidth > 1080) setOpen(false); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const go = (path, anchor = '') => {
    setOpen(false);
    setHash(anchor);
    if (anchor && currentPath === '/') {
      const el = document.getElementById(anchor.slice(1));
      if (el) {
        window.history.replaceState(null, '', `/${anchor}`);
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60);
        return;
      }
    }
    if (onNavigate) onNavigate(path + anchor);
  };

  const logo = logoImageUrl ? optimizeImage(logoImageUrl, 320) : '/nilavi-gold-logo.png';
  const brandTitle = String(logoText || '').trim();
  const brandSub = String(logoSubtitle || '').trim();
  const isActive = (l) => l.match(currentPath, hash);

  const tel = (studio.phoneDisplay || STUDIO.phoneDisplay).replace(/\s/g, '');

  return (
    <>
      <div className="nv-topbar">
        <div className="nv-wrap nv-topbar-inner">
          <span>{studio.hours}</span>
          <span className="nv-topbar-dot" aria-hidden="true" />
          <span>{studio.locality}, {studio.city}</span>
          <span className="nv-topbar-dot nv-hide-sm" aria-hidden="true" />
          <a className="nv-hide-sm" href={`tel:${tel}`}>{studio.phoneDisplay}</a>
        </div>
      </div>

      <header className={`nv-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="nv-wrap nv-header-inner">
          <a
            href="/"
            className="nv-brand"
            onClick={(e) => { e.preventDefault(); go('/'); }}
            aria-label={`${brandTitle || studio.name} home`}
          >
            <img src={logo} alt={brandTitle || studio.name} className="nv-brand-logo" />
            {(brandTitle || brandSub) && (
              <span className="nv-brand-copy">
                {brandTitle && <BrandMarkText text={brandTitle} logoStyle={logoStyle} dark={false} className="nv-brand-text" wordmarkHeight={30} />}
                {brandSub && (
                  <>
                    <span className="nv-brand-sub">{brandSub}</span>
                    <BrandTaglineRule dark={false} />
                  </>
                )}
              </span>
            )}
          </a>

          <nav className="nv-nav" aria-label="Main navigation">
            {LINKS.map((l) => (
              <a
                key={l.label}
                href={l.path + (l.hash || '')}
                className={`nv-nav-link ${isActive(l) ? 'is-active' : ''}`}
                aria-current={isActive(l) ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); go(l.path, l.hash || ''); }}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="nv-header-actions">
            <a
              href="/book-appointment"
              className="nv-btn nv-btn-primary nv-btn-sm nv-header-cta"
              onClick={(e) => { e.preventDefault(); go('/book-appointment'); }}
            >
              <Calendar size={15} strokeWidth={1.8} />
              <span>Book Appointment</span>
            </a>
            <button
              type="button"
              className="nv-menu-btn"
              aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={open}
              aria-controls="nv-drawer"
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="nv-drawer" id="nv-drawer" role="dialog" aria-modal="true" aria-label="Site navigation">
          <div className="nv-drawer-head">
            <span className="nv-brand">
              <img src={logo} alt={brandTitle || studio.name} className="nv-brand-logo" />
              {(brandTitle || brandSub) && (
                <span className="nv-brand-copy">
                  {brandTitle && <BrandMarkText text={brandTitle} logoStyle={logoStyle} dark={true} className="nv-brand-text" wordmarkHeight={28} />}
                  {brandSub && (
                    <>
                      <span className="nv-brand-sub">{brandSub}</span>
                      <BrandTaglineRule dark={true} />
                    </>
                  )}
                </span>
              )}
            </span>
            <button type="button" className="nv-menu-btn" onClick={() => setOpen(false)} aria-label="Close navigation menu">
              <X size={22} />
            </button>
          </div>
          <nav className="nv-drawer-nav" aria-label="Mobile navigation">
            {LINKS.map((l) => (
              <a
                key={l.label}
                href={l.path + (l.hash || '')}
                className={`nv-drawer-link ${isActive(l) ? 'is-active' : ''}`}
                onClick={(e) => { e.preventDefault(); go(l.path, l.hash || ''); }}
              >
                <span>{l.label}</span>
                <ArrowRight size={18} strokeWidth={1.5} />
              </a>
            ))}
          </nav>
          <div className="nv-drawer-foot">
            <a
              href="/book-appointment"
              className="nv-btn nv-btn-primary nv-btn-block"
              onClick={(e) => { e.preventDefault(); go('/book-appointment'); }}
            >
              <Calendar size={16} strokeWidth={1.8} />
              <span>Book Appointment</span>
            </a>
            <p>{studio.hours}</p>
          </div>
        </div>
      )}
    </>
  );
}
