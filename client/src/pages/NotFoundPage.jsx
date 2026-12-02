import React, { useEffect } from 'react';
import { Home, ArrowRight } from 'lucide-react';
import { setPageMeta } from '../lib/seo';

export default function NotFoundPage({ onNavigate }) {
  // Unknown URLs must not be indexed (the app answers them with the normal shell)
  useEffect(() => {
    setPageMeta({ title: 'Page not found | Nilaviee', description: 'This page could not be found.', noindex: true });
  }, []);

  return (
    <section className="nv-section">
      <div className="nv-wrap nv-notfound">
        <span className="nv-eyebrow">404</span>
        <h1 className="nv-page-title">Page not <em>found</em></h1>
        <p className="nv-page-lead">The page you are looking for may have moved or no longer exists.</p>
        <div className="nv-hero-actions">
          <button type="button" className="nv-btn nv-btn-primary" onClick={() => onNavigate('/')}>
            <Home size={16} /><span>Back to home</span>
          </button>
          <button type="button" className="nv-textlink" onClick={() => onNavigate('/services')}>
            <span>Explore services</span><ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
