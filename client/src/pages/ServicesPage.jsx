import React, { useMemo, useState, useEffect } from 'react';
import { Search, Calendar, ArrowLeft, Clock, CheckCircle2, ChevronDown } from 'lucide-react';
import ServiceCard from '../components/ServiceCard';
import Reveal from '../components/Reveal';
import WhatsAppIcon from '../components/WhatsAppIcon';
import useServices, { formatPrice } from '../lib/useServices';
import { serviceEnquiryMessage, generalEnquiryMessage, waLink } from '../lib/whatsapp';
import { STUDIO, WHATSAPP_NUMBER } from '../lib/studio';
import { setPageMeta } from '../lib/seo';

const norm = (v) => String(v || '').toLowerCase().trim();

export default function ServicesPage({
  onNavigate,
  currentPath = '/services',
  servicesImages = {},
  serviceCategories = [],
  whatsappNumber = WHATSAPP_NUMBER
}) {
  const { services, loading, error } = useServices(serviceCategories, servicesImages);
  const detailId = currentPath.startsWith('/services/') ? decodeURIComponent(currentPath.split('/')[2] || '') : '';

  if (detailId) {
    return (
      <ServiceDetail
        service={services.find((s) => s.id === detailId)}
        related={services}
        loading={loading}
        onNavigate={onNavigate}
        whatsappNumber={whatsappNumber}
      />
    );
  }
  return (
    <ServiceList
      services={services}
      loading={loading}
      error={error}
      categories={serviceCategories}
      onNavigate={onNavigate}
      whatsappNumber={whatsappNumber}
    />
  );
}

function ServiceList({ services, loading, error, categories, onNavigate, whatsappNumber }) {
  const initialCat = useMemo(() => new URLSearchParams(window.location.search).get('category') || 'all', []);
  const [category, setCategory] = useState(initialCat);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setPageMeta({
      title: 'Services | Nilavee Aesthetics & Beauty Studio, Coimbatore',
      description: 'Explore facials, skin care, hair care and beauty treatments at Nilavee in Periyanaickenpalayam, Coimbatore.'
    });
  }, []);

  const tabs = useMemo(() => {
    const present = new Set(services.map((s) => norm(s.categoryId)));
    const list = (Array.isArray(categories) ? categories : []).filter((c) => present.has(norm(c.id)));
    return [{ id: 'all', name: 'All' }, ...list];
  }, [categories, services]);

  const visible = useMemo(() => {
    const q = norm(query);
    return services.filter((s) => {
      if (category !== 'all' && norm(s.categoryId) !== norm(category)) return false;
      if (!q) return true;
      return norm(s.name).includes(q) || norm(s.description).includes(q) || norm(s.categoryName).includes(q);
    });
  }, [services, category, query]);

  return (
    <div className="nv-page">
      <section className="nv-page-hero">
        <div className="nv-wrap">
          <span className="nv-eyebrow">Services</span>
          <h1 className="nv-page-title">Explore Our <em>Services</em></h1>
          <p className="nv-page-lead">Discover treatments designed around your beauty, skin and wellness needs.</p>

          <div className="nv-toolbar">
            <div className="nv-tabs" role="tablist" aria-label="Filter by category">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={category === t.id}
                  className={`nv-tab ${category === t.id ? 'is-active' : ''}`}
                  onClick={() => setCategory(t.id)}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <label className="nv-search">
              <Search size={17} aria-hidden="true" />
              <span className="nv-sr">Search services</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search services"
              />
            </label>
          </div>
        </div>
      </section>

      <section className="nv-section nv-section-tight">
        <div className="nv-wrap">
          {loading && services.length === 0 ? (
            <div className="nv-grid" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="nv-card nv-skeleton" />)}
            </div>
          ) : error && services.length === 0 ? (
            <div className="nv-empty">
              <p>We couldn't load the services just now. Please refresh, or message us on WhatsApp.</p>
              <a className="nv-btn nv-btn-outline" href={waLink(whatsappNumber, generalEnquiryMessage())} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={16} /><span>WhatsApp Us</span>
              </a>
            </div>
          ) : visible.length === 0 ? (
            <div className="nv-empty">
              <p>No services match your search.</p>
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => { setQuery(''); setCategory('all'); }}>
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <p className="nv-count" aria-live="polite">{visible.length} {visible.length === 1 ? 'service' : 'services'}</p>
              <div className="nv-grid">
                {visible.map((s, i) => (
                  <ServiceCard key={s.id} service={s} onNavigate={onNavigate} delay={(i % 3) * 80} cta="View Details" />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function ServiceDetail({ service, related, loading, onNavigate, whatsappNumber }) {
  useEffect(() => {
    if (service) {
      setPageMeta({
        title: `${service.name} in Coimbatore | Nilavee`,
        description: (service.description || `${service.name} at Nilavee Aesthetics & Beauty Studio, ${STUDIO.locality}, ${STUDIO.city}.`).slice(0, 155),
        image: service.imageUrl,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: service.name,
          description: service.description || undefined,
          image: service.imageUrl || undefined,
          areaServed: STUDIO.city,
          provider: { '@type': 'BeautySalon', name: STUDIO.legalName, address: { '@type': 'PostalAddress', addressLocality: STUDIO.locality, addressRegion: STUDIO.region, addressCountry: STUDIO.country } },
          offers: service.price > 0 ? { '@type': 'Offer', priceCurrency: 'INR', price: service.price } : undefined
        }
      });
    }
  }, [service]);

  const [openFaq, setOpenFaq] = useState(0);
  const go = (e, path) => { e.preventDefault(); onNavigate ? onNavigate(path) : (window.location.href = path); };

  if (!service) {
    return (
      <div className="nv-page">
        <section className="nv-section">
          <div className="nv-wrap nv-empty">
            <p>{loading ? 'Loading service…' : 'We couldn’t find that service.'}</p>
            {!loading && (
              <a href="/services" className="nv-btn nv-btn-outline" onClick={(e) => go(e, '/services')}>
                <ArrowLeft size={16} /><span>All services</span>
              </a>
            )}
          </div>
        </section>
      </div>
    );
  }

  // Optional, admin-managed content: shown only when it exists.
  const benefits = Array.isArray(service.benefits) ? service.benefits.filter(Boolean) : [];
  const steps = Array.isArray(service.steps) ? service.steps.filter(Boolean) : [];
  const faqs = Array.isArray(service.faqs) ? service.faqs.filter((f) => f && f.q && f.a) : [];
  const idealFor = service.idealFor || '';
  const more = related.filter((s) => s.id !== service.id && s.categoryId === service.categoryId).slice(0, 3);
  const bookHref = `/book-appointment?service=${encodeURIComponent(service.id)}`;
  const wa = waLink(whatsappNumber, serviceEnquiryMessage(service));

  return (
    <div className="nv-page">
      <section className="nv-detail-hero">
        <div className="nv-wrap nv-detail-grid">
          <div className="nv-detail-copy">
            <a href="/services" className="nv-back" onClick={(e) => go(e, '/services')}>
              <ArrowLeft size={15} /> All services
            </a>
            <span className="nv-eyebrow">{service.categoryName}</span>
            <h1 className="nv-page-title">{service.name}</h1>
            {service.description && <p className="nv-page-lead">{service.description}</p>}
            <dl className="nv-facts">
              {service.price > 0 && (<div><dt>From</dt><dd>{formatPrice(service.price)}</dd></div>)}
              {service.dur && (<div><dt>Duration</dt><dd><Clock size={14} /> {service.dur}</dd></div>)}
            </dl>
            <div className="nv-hero-actions">
              <a href={bookHref} className="nv-btn nv-btn-primary" onClick={(e) => go(e, bookHref)}>
                <Calendar size={16} /><span>Book This Service</span>
              </a>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-outline">
                <WhatsAppIcon size={17} /><span>WhatsApp Enquiry</span>
              </a>
            </div>
          </div>
          <div className="nv-detail-media">
            {service.imageUrl ? (
              <img src={service.imageUrl} alt={service.name} decoding="async" fetchpriority="high" />
            ) : (
              <div className="nv-hero-placeholder"><img src="/nilavi-gold-brand.png" alt="" /></div>
            )}
          </div>
        </div>
      </section>

      {(benefits.length > 0 || steps.length > 0 || idealFor) && (
        <section className="nv-section">
          <div className="nv-wrap nv-detail-sections">
            {benefits.length > 0 && (
              <Reveal>
                <h2 className="nv-h3">Benefits</h2>
                <ul className="nv-checks">
                  {benefits.map((b, i) => <li key={i}><CheckCircle2 size={18} strokeWidth={1.5} /><span>{b}</span></li>)}
                </ul>
              </Reveal>
            )}
            {steps.length > 0 && (
              <Reveal delay={80}>
                <h2 className="nv-h3">The treatment</h2>
                <ol className="nv-steps">
                  {steps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </Reveal>
            )}
            {idealFor && (
              <Reveal delay={160}>
                <h2 className="nv-h3">Who is it for?</h2>
                <p>{idealFor}</p>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="nv-section nv-section-blush">
          <div className="nv-wrap nv-narrow">
            <h2 className="nv-h2 nv-center">Frequently asked <em>questions</em></h2>
            <div className="nv-faqs">
              {faqs.map((f, i) => (
                <div key={i} className={`nv-faq ${openFaq === i ? 'is-open' : ''}`}>
                  <button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                    <span>{f.q}</span><ChevronDown size={18} />
                  </button>
                  {openFaq === i && <p>{f.a}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="nv-section nv-cta-wrap">
        <div className="nv-wrap">
          <div className="nv-cta">
            <h2 className="nv-h2 nv-h2-light">Book <em>{service.name}</em></h2>
            <div className="nv-cta-actions">
              <a href={bookHref} className="nv-btn nv-btn-gold" onClick={(e) => go(e, bookHref)}>
                <Calendar size={16} /><span>Book This Treatment</span>
              </a>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-ghost-light">
                <WhatsAppIcon size={17} /><span>WhatsApp Enquiry</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {more.length > 0 && (
        <section className="nv-section">
          <div className="nv-wrap">
            <h2 className="nv-h2">More in {service.categoryName}</h2>
            <div className="nv-grid">
              {more.map((s) => <ServiceCard key={s.id} service={s} onNavigate={onNavigate} cta="View Details" />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
