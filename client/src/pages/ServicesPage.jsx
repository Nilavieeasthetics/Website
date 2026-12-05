import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Search, Calendar, ArrowLeft, ArrowRight, Clock, CheckCircle2, ChevronDown } from 'lucide-react';
import ServiceCard from '../components/ServiceCard';
import Reveal from '../components/Reveal';
import WhatsAppIcon from '../components/WhatsAppIcon';
import useServices, { formatPrice } from '../lib/useServices';
import { serviceEnquiryMessage, generalEnquiryMessage, waLink } from '../lib/whatsapp';
import { STUDIO, WHATSAPP_NUMBER } from '../lib/studio';
import { setPageMeta, siteOrigin } from '../lib/seo';
import { PAGES, serviceMeta, serviceLd, breadcrumbLd, servicesListLd } from '../lib/seo-data';
import { optimizeImage } from '../lib/img';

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
      servicesImages={servicesImages}
      onNavigate={onNavigate}
      whatsappNumber={whatsappNumber}
    />
  );
}

function ServiceList({ services, loading, error, categories, servicesImages, onNavigate, whatsappNumber }) {
  const initialCat = useMemo(() => new URLSearchParams(window.location.search).get('category') || 'all', []);
  const [category, setCategory] = useState(initialCat);
  const [query, setQuery] = useState('');
  const menuBodyRef = useRef(null);

  const selectCategory = (id) => {
    setCategory(id);
    requestAnimationFrame(() => {
      const target = menuBodyRef.current;
      if (!target) return;
      const headerH = document.querySelector('.nv-header')?.offsetHeight || 76;
      const isStacked = window.innerWidth <= 820;
      const navH = isStacked ? (document.querySelector('.nv-menu-nav')?.offsetHeight || 0) : 0;
      const top = target.getBoundingClientRect().top + window.scrollY - headerH - navH - 20;
      if (window.scrollY > top) {
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    });
  };

  useEffect(() => {
    const origin = siteOrigin();
    setPageMeta({
      ...PAGES['/services'],
      path: '/services',
      jsonLd: [
        breadcrumbLd(origin, [{ name: 'Home', path: '/' }, { name: 'Services', path: '/services' }]),
        ...(services.length ? [servicesListLd(origin, services)] : [])
      ]
    });
  }, [services]);

  const tabs = useMemo(() => {
    const present = new Set(services.map((s) => norm(s.categoryId)));
    const firstImg = new Map();
    services.forEach((s) => {
      const key = norm(s.categoryId);
      if (key && s.imageUrl && !firstImg.has(key)) firstImg.set(key, s.imageUrl);
    });
    const list = (Array.isArray(categories) ? categories : [])
      .filter((c) => present.has(norm(c.id)))
      .map((c) => {
        const key = norm(c.id);
        return {
          ...c,
          imageUrl: c.image || servicesImages?.[c.id] || servicesImages?.[key] || firstImg.get(key) || ''
        };
      });
    return [{ id: 'all', name: 'All', imageUrl: '' }, ...list];
  }, [categories, services, servicesImages]);

  const visible = useMemo(() => {
    const q = norm(query);
    return services.filter((s) => {
      if (category !== 'all' && norm(s.categoryId) !== norm(category)) return false;
      if (!q) return true;
      return norm(s.name).includes(q) || norm(s.description).includes(q) || norm(s.categoryName).includes(q);
    });
  }, [services, category, query]);

  // Group by category so the menu reads like a treatment menu
  const groups = useMemo(() => {
    const cats = Array.isArray(categories) ? categories : [];
    const order = cats.map((c) => norm(c.id));
    const map = new Map();
    visible.forEach((s) => {
      const key = norm(s.categoryId);
      if (!map.has(key)) {
        const cat = cats.find((c) => norm(c.id) === key || norm(c.name) === key);
        const catImage = cat?.image || servicesImages?.[cat?.id] || servicesImages?.[key] || s.imageUrl || '';
        map.set(key, { id: key, name: s.categoryName, imageUrl: catImage, items: [] });
      } else if (!map.get(key).imageUrl && s.imageUrl) {
        map.get(key).imageUrl = s.imageUrl;
      }
      map.get(key).items.push(s);
    });
    return [...map.values()].sort((a, b) => {
      const ia = order.indexOf(a.id); const ib = order.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }, [visible, categories, servicesImages]);

  const countFor = (id) => (id === 'all' ? services.length : services.filter((s) => norm(s.categoryId) === norm(id)).length);

  return (
    <div className="nv-page">
      <section className="nv-menu-hero">
        <div className="nv-wrap nv-menu-hero-grid">
          <div>
            <span className="nv-eyebrow">The treatment menu</span>
            <h1 className="nv-page-title">Explore our <em>services</em></h1>
            <p className="nv-page-lead">Treatments designed around your skin, hair and wellness. Choose one to see details and book.</p>
          </div>
          <label className="nv-search">
            <Search size={17} aria-hidden="true" />
            <span className="nv-sr">Search services</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search treatments" />
          </label>
        </div>
      </section>

      <section className="nv-section nv-section-tight">
        <div className="nv-wrap nv-menu">
          <nav className="nv-menu-nav" aria-label="Filter by category">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={category === t.id}
                className={`${category === t.id ? 'is-active' : ''} ${t.imageUrl ? 'has-bg' : ''}`.trim()}
                onClick={() => selectCategory(t.id)}
              >
                {t.imageUrl && (
                  <span
                    className="nv-menu-nav-bg"
                    aria-hidden="true"
                    style={{ backgroundImage: `url("${optimizeImage(t.imageUrl, 640)}")` }}
                  />
                )}
                <span>{t.name}</span>
                <small>{countFor(t.id)}</small>
              </button>
            ))}
          </nav>

          <div className="nv-menu-body" ref={menuBodyRef}>
            {loading && services.length === 0 ? (
              <div className="nv-menu-group" aria-busy="true">
                {[0, 1, 2, 3].map((i) => <div key={i} className="nv-row nv-skeleton" />)}
              </div>
            ) : error && services.length === 0 ? (
              <div className="nv-empty">
                <p>We couldn't load the services just now. Please refresh, or message us on WhatsApp.</p>
                <a className="nv-btn nv-btn-outline" href={waLink(whatsappNumber, generalEnquiryMessage())} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon size={16} /><span>WhatsApp us</span>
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
              groups.map((g) => {
                const showHeadBg = category !== 'all' && Boolean(g.imageUrl);
                return (
                  <section key={`${category}-${g.id}`} className="nv-menu-group">
                    <div className={`nv-menu-group-head ${showHeadBg ? 'has-bg' : ''}`}>
                      {showHeadBg && (
                        <span
                          className="nv-menu-group-bg"
                          aria-hidden="true"
                          style={{ backgroundImage: `url("${optimizeImage(g.imageUrl, 640)}")` }}
                        />
                      )}
                      <h2>{g.name}</h2>
                      <span>{g.items.length} {g.items.length === 1 ? 'treatment' : 'treatments'}</span>
                    </div>
                    {g.items.map((s) => <ServiceRow key={s.id} service={s} onNavigate={onNavigate} />)}
                  </section>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function ServiceRow({ service, onNavigate }) {
  const href = `/services/${service.id}`;
  const open = (e) => { e.preventDefault(); onNavigate ? onNavigate(href) : (window.location.href = href); };
  return (
    <a href={href} onClick={open} className="nv-row">
      <span className="nv-row-thumb">
        {service.imageUrl
          ? <img src={optimizeImage(service.imageUrl, 240)} alt="" decoding="async" />
          : <img className="is-logo" src="/nilavi-gold-logo.png" alt="" />}
      </span>
      <span className="nv-row-main">
        <b>{service.name}</b>
        {service.description && <small>{service.description}</small>}
      </span>
      <span className="nv-row-dur">{service.dur && <><Clock size={14} /> {service.dur}</>}</span>
      <span className="nv-row-price">{Number.isFinite(Number(service.price)) && service.price >= 0 ? formatPrice(service.price) : ''}</span>
      <ArrowRight size={18} className="nv-row-arrow" aria-hidden="true" />
    </a>
  );
}
function ServiceDetail({ service, related, loading, onNavigate, whatsappNumber }) {
  useEffect(() => {
    const origin = siteOrigin();
    if (service) {
      const path = `/services/${service.id}`;
      const faqs = Array.isArray(service.faqs) ? service.faqs.filter((f) => f && f.q && f.a) : [];
      setPageMeta({
        ...serviceMeta(service, service.categoryName),
        image: service.imageUrl,
        path,
        type: 'article',
        jsonLd: [
          serviceLd(origin, service, service.categoryName),
          breadcrumbLd(origin, [{ name: 'Home', path: '/' }, { name: 'Services', path: '/services' }, { name: service.name, path }]),
          ...(faqs.length ? [{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
          }] : [])
        ]
      });
    } else if (!loading) {
      // Unknown service URL: keep it out of search results
      setPageMeta({ title: 'Service not found | Nilaviee', description: 'This service could not be found.', noindex: true });
    }
  }, [service, loading]);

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
              {service.price === 0 ? (<div><dt>Price</dt><dd>Free</dd></div>) : service.price > 0 && (<div><dt>From</dt><dd>{formatPrice(service.price)}</dd></div>)}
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
              <img src={optimizeImage(service.imageUrl, 1000)} alt={service.name} decoding="async" fetchpriority="high" />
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
