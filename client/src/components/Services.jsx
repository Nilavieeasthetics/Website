import React from 'react';
import { ArrowRight } from 'lucide-react';
import ServiceCard from './ServiceCard';
import Reveal from './Reveal';
import useServices from '../lib/useServices';

// Home page: a short, live selection from the services the admin manages.
export default function Services({ onNavigate, servicesImages = {}, serviceCategories = [] }) {
  const { services, loading } = useServices(serviceCategories, servicesImages);

  // One service per category first so the grid shows the range, then fill up.
  const featured = React.useMemo(() => {
    const seen = new Set();
    const first = [];
    const rest = [];
    services.forEach((s) => {
      if (!seen.has(s.categoryId)) { seen.add(s.categoryId); first.push(s); } else rest.push(s);
    });
    return [...first, ...rest].slice(0, 6);
  }, [services]);

  if (!loading && featured.length === 0) return null;

  return (
    <section id="services" className="nv-section">
      <div className="nv-wrap">
        <Reveal className="nv-section-head">
          <div>
            <span className="nv-eyebrow">Our Services</span>
            <h2 className="nv-h2">Treatments designed around <em>you.</em></h2>
          </div>
          <a
            href="/services"
            className="nv-btn nv-btn-outline"
            onClick={(e) => { e.preventDefault(); onNavigate ? onNavigate('/services') : (window.location.href = '/services'); }}
          >
            <span>View All Services</span><ArrowRight size={16} />
          </a>
        </Reveal>

        {loading && featured.length === 0 ? (
          <div className="nv-grid" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="nv-card nv-skeleton" />)}
          </div>
        ) : (
          <div className="nv-grid">
            {featured.map((s, i) => (
              <ServiceCard key={s.id} service={s} onNavigate={onNavigate} delay={(i % 3) * 90} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
