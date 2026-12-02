import React from 'react';
import { ArrowRight } from 'lucide-react';
import Reveal from './Reveal';
import useServices from '../lib/useServices';
import { optimizeImage, srcSet } from '../lib/img';

const norm = (v) => String(v || '').toLowerCase().trim();

// Home page: 4 live service categories + 1 "All Services" card in a single row.
export default function Services({ onNavigate, servicesImages = {}, serviceCategories = [] }) {
  const { services, loading } = useServices(serviceCategories, servicesImages);

  const go = (e, path) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };

  const categories = React.useMemo(() => {
    const counts = new Map();
    const firstImg = new Map();
    const fallbackCats = new Map();

    services.forEach((s) => {
      const key = norm(s.categoryId);
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
      if (!firstImg.has(key) && s.imageUrl) firstImg.set(key, s.imageUrl);
      if (!fallbackCats.has(key)) {
        fallbackCats.set(key, { id: s.categoryId, name: s.categoryName, description: '', image: s.imageUrl || '' });
      }
    });

    const configured = Array.isArray(serviceCategories) ? serviceCategories : [];
    const list = [];
    const used = new Set();

    configured.forEach((c) => {
      const key = norm(c.id || c.name);
      if (!key || used.has(key)) return;
      const count = counts.get(key) || 0;
      if (services.length > 0 && count === 0) return;
      used.add(key);
      list.push({
        id: c.id || key,
        name: c.name || c.id,
        description: c.description || '',
        imageUrl: c.image || servicesImages?.[c.id] || servicesImages?.[key] || firstImg.get(key) || '',
        count
      });
    });

    fallbackCats.forEach((c, key) => {
      if (used.has(key)) return;
      used.add(key);
      list.push({
        id: c.id,
        name: c.name,
        description: '',
        imageUrl: c.image || servicesImages?.[c.id] || servicesImages?.[key] || '',
        count: counts.get(key) || 0
      });
    });

    return list.slice(0, 4);
  }, [services, serviceCategories, servicesImages]);

  if (!loading && categories.length === 0 && services.length === 0) return null;

  return (
    <section id="services" className="nv-section">
      <div className="nv-wrap">
        <Reveal className="nv-section-head">
          <div>
            <span className="nv-eyebrow">Services</span>
            <h2 className="nv-h2">Treatments designed around <em>you.</em></h2>
          </div>
          <a
            href="/services"
            className="nv-textlink"
            onClick={(e) => go(e, '/services')}
          >
            <span>Full treatment menu</span><ArrowRight size={16} />
          </a>
        </Reveal>

        {loading && categories.length === 0 ? (
          <div className="nv-grid nv-grid-feature" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="nv-card nv-skeleton" />)}
          </div>
        ) : (
          <div className="nv-grid nv-grid-feature">
            {categories.map((cat, i) => {
              const href = `/services?category=${encodeURIComponent(cat.id)}`;
              return (
                <Reveal key={cat.id} as="article" className="nv-card" delay={i * 70}>
                  <a href={href} onClick={(e) => go(e, href)} className="nv-card-media" tabIndex={-1} aria-hidden="true">
                    {cat.imageUrl ? (
                      <img
                        src={optimizeImage(cat.imageUrl, 640)}
                        srcSet={srcSet(cat.imageUrl, [400, 640, 960])}
                        sizes="(max-width: 680px) 100vw, (max-width: 1024px) 50vw, 20vw"
                        alt=""
                        decoding="async"
                      />
                    ) : (
                      <span className="nv-card-fallback"><img src="/nilavi-gold-logo.png" alt="" /></span>
                    )}
                  </a>
                  <div className="nv-card-body">
                    {cat.count > 0 && (
                      <span className="nv-card-cat">
                        {cat.count} {cat.count === 1 ? 'Treatment' : 'Treatments'}
                      </span>
                    )}
                    <h3 className="nv-card-title">
                      <a href={href} onClick={(e) => go(e, href)}>{cat.name}</a>
                    </h3>
                    {cat.description && <p className="nv-card-desc">{cat.description}</p>}
                    <div className="nv-card-foot">
                      <a href={href} onClick={(e) => go(e, href)} className="nv-link">
                        Explore <ArrowRight size={15} />
                      </a>
                    </div>
                  </div>
                </Reveal>
              );
            })}

            <Reveal as="article" className="nv-card nv-card-all" delay={categories.length * 70}>
              <a href="/services" onClick={(e) => go(e, '/services')} className="nv-card-media nv-card-all-media" tabIndex={-1} aria-hidden="true">
                <span className="nv-card-all-inner">
                  <span className="nv-card-all-count">{services.length > 0 ? `${services.length}+` : 'All'}</span>
                  <span className="nv-card-all-label">Treatments</span>
                </span>
              </a>
              <div className="nv-card-body">
                <span className="nv-card-cat">Full Menu</span>
                <h3 className="nv-card-title">
                  <a href="/services" onClick={(e) => go(e, '/services')}>All Services</a>
                </h3>
                <p className="nv-card-desc">Explore our complete skin, hair, bridal and wellness menu.</p>
                <div className="nv-card-foot">
                  <a href="/services" onClick={(e) => go(e, '/services')} className="nv-link">
                    View All <ArrowRight size={15} />
                  </a>
                </div>
              </div>
            </Reveal>
          </div>
        )}
      </div>
    </section>
  );
}
