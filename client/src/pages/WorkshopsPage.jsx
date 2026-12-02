import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, Calendar, Clock, MapPin, Monitor, Users, CheckCircle2, ChevronDown, ArrowRight } from 'lucide-react';
import Reveal from '../components/Reveal';
import WhatsAppIcon from '../components/WhatsAppIcon';
import WorkshopRegistration from '../components/WorkshopRegistration';
import { waLink, generalEnquiryMessage } from '../lib/whatsapp';
import { STUDIO, WHATSAPP_NUMBER } from '../lib/studio';
import { setPageMeta } from '../lib/seo';
import { readCachedWorkshops, fetchWorkshops } from '../lib/siteCache';
import {
  STATUS_LABELS, formatPrice, formatDate, formatTimeRange, workshopEnquiryMessage
} from '../lib/workshops';

export default function WorkshopsPage({ onNavigate, currentPath = '/workshops', whatsappNumber = WHATSAPP_NUMBER }) {
  const slug = currentPath.startsWith('/workshops/') ? decodeURIComponent(currentPath.split('/')[2] || '') : '';
  return slug
    ? <WorkshopDetail key={slug} slug={slug} onNavigate={onNavigate} whatsappNumber={whatsappNumber} />
    : <WorkshopList onNavigate={onNavigate} whatsappNumber={whatsappNumber} />;
}

const go = (onNavigate) => (e, path) => {
  e.preventDefault();
  if (onNavigate) onNavigate(path); else window.location.href = path;
};

function StatusBadge({ status }) {
  return <span className={`nv-status nv-status-${status}`}>{STATUS_LABELS[status] || status}</span>;
}

function FormatBadge({ w }) {
  const online = w.deliveryType === 'online';
  return (
    <span className="nv-format">
      {online ? <Monitor size={13} /> : <MapPin size={13} />}
      {online ? 'Online' : 'Offline'}
    </span>
  );
}

function Fee({ w }) {
  if (!w.fee && !w.currentFee) return <span className="nv-ws-fee-tba">Fee to be announced</span>;
  const discounted = w.currentFee < w.fee;
  return (
    <span className="nv-ws-fee">
      <b>{formatPrice(w.currentFee)}</b>
      {discounted && <s>{formatPrice(w.fee)}</s>}
      {w.currentFeeType === 'early_bird' && <em>Early bird</em>}
    </span>
  );
}

/* ----------------------------- list page ----------------------------- */

function WorkshopList({ onNavigate, whatsappNumber }) {
  const [items, setItems] = useState(readCachedWorkshops);
  const [error, setError] = useState(false);
  const nav = go(onNavigate);

  useEffect(() => {
    setPageMeta({
      title: 'Workshops & Training | Nilaviee Beauty Studio, Coimbatore',
      description: 'Professional beauty workshops and hands-on training at Nilaviee, Periyanaickenpalayam, Coimbatore. Saree draping, facial training, skincare, makeup and more.'
    });
    let cancelled = false;
    fetchWorkshops().then((data) => {
      if (cancelled) return;
      if (Array.isArray(data)) setItems(data);
      else if (items === null) setError(true);
    });
    return () => { cancelled = true; };
  }, []);

  const upcoming = useMemo(() => (items || []).filter((w) => w.status !== 'completed'), [items]);
  const heroImage = (upcoming.find((w) => w.featured && w.coverImage) || upcoming.find((w) => w.coverImage))?.coverImage;

  return (
    <div className="nv-page">
      <section className="nv-ws-hero">
        <div className="nv-wrap nv-ws-hero-grid">
          <div>
            <span className="nv-eyebrow nv-eyebrow-light">Nilaviee Academy</span>
            <h1 className="nv-ws-title">Learn. Practice. <em>Master.</em></h1>
            <p className="nv-ws-lead">
              Explore professional beauty workshops and hands-on training experiences designed to develop your skills and confidence.
            </p>
            <a href="#upcoming" className="nv-btn nv-btn-gold" onClick={(e) => { e.preventDefault(); document.getElementById('upcoming')?.scrollIntoView({ behavior: 'smooth' }); }}>
              <span>Explore Upcoming Workshops</span><ArrowDown size={16} />
            </a>
          </div>
          {heroImage && (
            <div className="nv-ws-hero-media"><img src={heroImage} alt="" decoding="async" fetchpriority="high" /></div>
          )}
        </div>
      </section>

      <section id="upcoming" className="nv-section">
        <div className="nv-wrap">
          {items === null && !error ? (
            <div className="nv-ws-list" aria-busy="true">
              {[0, 1].map((i) => <div key={i} className="nv-ws-card nv-skeleton" />)}
            </div>
          ) : error ? (
            <div className="nv-empty">
              <p>We couldn't load the workshops just now. Please refresh, or message us on WhatsApp.</p>
              <a className="nv-btn nv-btn-outline" href={waLink(whatsappNumber, generalEnquiryMessage())} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={16} /><span>WhatsApp Us</span>
              </a>
            </div>
          ) : upcoming.length === 0 ? (
            <div className="nv-ws-empty">
              <span className="nv-rule" aria-hidden="true" />
              <h2 className="nv-h2">Something Beautiful Is <em>Coming Soon.</em></h2>
              <p>Stay connected with Nilaviee for upcoming workshops and professional training opportunities.</p>
              <a className="nv-btn nv-btn-primary" href={waLink(whatsappNumber, 'Hello Nilaviee, please let me know when your next workshop is announced.')} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={17} /><span>Enquire on WhatsApp</span>
              </a>
            </div>
          ) : (
            <>
              <Reveal className="nv-section-head">
                <div>
                  <span className="nv-eyebrow">Upcoming</span>
                  <h2 className="nv-h2">Workshops &amp; <em>training.</em></h2>
                </div>
              </Reveal>
              <div className="nv-ws-list">
                {upcoming.map((w) => <WorkshopCard key={w.id} w={w} nav={nav} />)}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function WorkshopCard({ w, nav }) {
  const href = `/workshops/${w.slug}`;
  const time = formatTimeRange(w.startTime, w.endTime);
  return (
    <Reveal as="article" className="nv-ws-card">
      <a href={href} onClick={(e) => nav(e, href)} className="nv-ws-card-media" tabIndex={-1} aria-hidden="true">
        {w.coverImage ? <img src={w.coverImage} alt="" decoding="async" />
          : <span className="nv-card-fallback"><img src="/nilavi-gold-logo.png" alt="" /></span>}
        {w.date && (
          <span className="nv-ws-date">
            <b>{formatDate(w.date, { day: 'numeric' })}</b>
            <span>{formatDate(w.date, { month: 'short' })}</span>
          </span>
        )}
      </a>
      <div className="nv-ws-card-body">
        <div className="nv-ws-tags">
          <StatusBadge status={w.status} />
          <FormatBadge w={w} />
          {w.category && <span className="nv-card-cat">{w.category}</span>}
        </div>
        <h3 className="nv-card-title"><a href={href} onClick={(e) => nav(e, href)}>{w.title}</a></h3>
        {w.shortDescription && <p className="nv-card-desc">{w.shortDescription}</p>}
        <ul className="nv-ws-facts">
          {w.date && <li><Calendar size={15} />{formatDate(w.date)}</li>}
          {(w.duration || time) && <li><Clock size={15} />{[w.duration, time].filter(Boolean).join(' · ')}</li>}
          {w.deliveryType === 'offline' && w.venue?.city && <li><MapPin size={15} />{[w.venue.name, w.venue.city].filter(Boolean).join(', ')}</li>}
          {w.seatsLeft !== undefined && w.seatsLeft !== null && w.canRegister && <li><Users size={15} />{w.seatsLeft} {w.seatsLeft === 1 ? 'seat' : 'seats'} left</li>}
        </ul>
        <div className="nv-card-foot">
          <Fee w={w} />
          <a href={href} onClick={(e) => nav(e, href)} className="nv-link">View Details <ArrowRight size={15} /></a>
        </div>
      </div>
    </Reveal>
  );
}

/* ---------------------------- detail page ---------------------------- */

function WorkshopDetail({ slug, onNavigate, whatsappNumber }) {
  const [w, setW] = useState(() => readCachedWorkshops()?.find((x) => x.slug === slug)); // undefined = loading, null = not found
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const nav = go(onNavigate);

  const load = useCallback(() => {
    fetch(`/api/workshops/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (r.status === 404) { setW(null); return; }
        const res = await r.json();
        if (res.success) setW(res.data); else setError(true);
      })
      .catch(() => setError(true));
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (w) {
      setPageMeta({
        title: `${w.title} | Nilaviee Workshops, Coimbatore`,
        description: (w.shortDescription || w.description || `${w.title} at Nilaviee Aesthetics & Beauty Studio.`).slice(0, 155),
        image: w.coverImage,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: w.title,
          startDate: w.date ? `${w.date}${w.startTime ? `T${w.startTime}` : ''}` : undefined,
          eventAttendanceMode: w.deliveryType === 'online' ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
          location: w.deliveryType === 'online'
            ? { '@type': 'VirtualLocation', url: window.location.href }
            : { '@type': 'Place', name: w.venue?.name || STUDIO.legalName, address: [w.venue?.address, w.venue?.city || STUDIO.city].filter(Boolean).join(', ') },
          image: w.coverImage || undefined,
          description: w.shortDescription || undefined,
          organizer: { '@type': 'Organization', name: STUDIO.legalName },
          offers: w.currentFee > 0 ? { '@type': 'Offer', priceCurrency: 'INR', price: w.currentFee } : undefined
        }
      });
    }
  }, [w]);

  if (w === undefined && !error) {
    return <div className="nv-page"><section className="nv-section"><div className="nv-wrap nv-empty" aria-busy="true"><p>Loading workshop…</p></div></section></div>;
  }
  if (!w) {
    return (
      <div className="nv-page"><section className="nv-section"><div className="nv-wrap nv-empty">
        <p>{error ? 'We couldn’t load this workshop. Please try again.' : 'We couldn’t find that workshop.'}</p>
        <a href="/workshops" className="nv-btn nv-btn-outline" onClick={(e) => nav(e, '/workshops')}><ArrowLeft size={16} /><span>All workshops</span></a>
      </div></section></div>
    );
  }

  const time = formatTimeRange(w.startTime, w.endTime);
  const online = w.deliveryType === 'online';
  const wa = waLink(whatsappNumber, workshopEnquiryMessage(w));
  const regLabel = w.canRegister ? 'Register Now' : STATUS_LABELS[w.status];
  const info = [
    w.date && ['Date', formatDate(w.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    w.startTime && ['Start time', formatTimeRange(w.startTime, '')],
    w.endTime && ['End time', formatTimeRange(w.endTime, '')],
    w.duration && ['Duration', w.duration],
    ['Format', online ? 'Online workshop' : 'Offline workshop'],
    w.registrationDeadline && ['Register by', formatDate(w.registrationDeadline)],
    w.seatsLeft !== undefined && w.seatsLeft !== null && ['Seats available', String(w.seatsLeft)]
  ].filter(Boolean);

  return (
    <div className="nv-page">
      <section className="nv-ws-detail-hero">
        <div className="nv-wrap nv-detail-grid">
          <div className="nv-detail-copy">
            <a href="/workshops" className="nv-back nv-back-light" onClick={(e) => nav(e, '/workshops')}><ArrowLeft size={15} /> All workshops</a>
            <div className="nv-ws-tags">
              <StatusBadge status={w.status} /><FormatBadge w={w} />
              {w.category && <span className="nv-card-cat nv-card-cat-light">{w.category}</span>}
            </div>
            <h1 className="nv-ws-title nv-ws-title-sm">{w.title}</h1>
            {w.shortDescription && <p className="nv-ws-lead">{w.shortDescription}</p>}
            <ul className="nv-ws-facts nv-ws-facts-light">
              {w.date && <li><Calendar size={16} />{formatDate(w.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</li>}
              {(time || w.duration) && <li><Clock size={16} />{[time, w.duration].filter(Boolean).join(' · ')}</li>}
              <li>{online ? <Monitor size={16} /> : <MapPin size={16} />}{online ? `Online${w.online?.platform ? ` · ${w.online.platform}` : ''}` : [w.venue?.name, w.venue?.city].filter(Boolean).join(', ') || 'Offline'}</li>
            </ul>
            <div className="nv-ws-price"><Fee w={w} /></div>
            <div className="nv-hero-actions">
              <button type="button" className="nv-btn nv-btn-gold" disabled={!w.canRegister} onClick={() => setOpen(true)}>{regLabel}</button>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-ghost-light"><WhatsAppIcon size={17} /><span>WhatsApp Enquiry</span></a>
            </div>
          </div>
          <div className="nv-detail-media nv-ws-detail-media">
            {w.coverImage ? <img src={w.coverImage} alt={w.title} decoding="async" fetchpriority="high" />
              : <div className="nv-hero-placeholder"><img src="/nilavi-gold-brand.png" alt="" /></div>}
          </div>
        </div>
      </section>

      {w.description && (
        <section className="nv-section">
          <div className="nv-wrap nv-narrow">
            <Reveal>
              <span className="nv-eyebrow">About the workshop</span>
              <div className="nv-prose">{w.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
            </Reveal>
          </div>
        </section>
      )}

      {w.learningModules.length > 0 && (
        <section className="nv-section nv-section-blush">
          <div className="nv-wrap">
            <Reveal className="nv-section-head"><div><span className="nv-eyebrow">Curriculum</span><h2 className="nv-h2">What you’ll <em>learn.</em></h2></div></Reveal>
            <ol className="nv-modules">
              {w.learningModules.map((m, i) => (
                <Reveal as="li" key={i} className="nv-module" delay={(i % 3) * 80}>
                  <span className="nv-module-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  {m.image && <img src={m.image} alt="" loading="lazy" decoding="async" />}
                  <h3>{m.title}</h3>
                  {m.description && <p>{m.description}</p>}
                </Reveal>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(w.highlights.length > 0 || w.inclusions.length > 0 || w.requirements.length > 0) && (
        <section className="nv-section">
          <div className="nv-wrap nv-lists">
            {[['Highlights', w.highlights], ['What’s included', w.inclusions], ['What you’ll need', w.requirements]].map(([title, arr]) => arr.length > 0 && (
              <Reveal key={title}>
                <h2 className="nv-h3">{title}</h2>
                <ul className="nv-checks">{arr.map((x, i) => <li key={i}><CheckCircle2 size={18} strokeWidth={1.5} /><span>{x}</span></li>)}</ul>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <section className="nv-section nv-section-blush">
        <div className="nv-wrap nv-info-grid">
          <Reveal>
            <span className="nv-eyebrow">Workshop information</span>
            <dl className="nv-info">{info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              <div><dt>Fee</dt><dd><Fee w={w} /></dd></div>
            </dl>
          </Reveal>
          <Reveal delay={100} className="nv-venue">
            {online ? (
              <>
                <h2 className="nv-h3"><Monitor size={20} /> Online session</h2>
                {w.online?.platform && <p><b>Platform:</b> {w.online.platform}</p>}
                {w.online?.sessionInfo && <p>{w.online.sessionInfo}</p>}
                <p className="nv-note">Joining details are shared privately with confirmed participants.</p>
              </>
            ) : (
              <>
                <h2 className="nv-h3"><MapPin size={20} /> Venue</h2>
                {w.venue?.name && <p><b>{w.venue.name}</b></p>}
                {w.venue?.address && <p>{w.venue.address}</p>}
                {w.venue?.city && <p>{w.venue.city}</p>}
                {w.venue?.mapsUrl && /^https?:\/\//i.test(w.venue.mapsUrl) && (
                  <a href={w.venue.mapsUrl} target="_blank" rel="noopener noreferrer" className="nv-link">Open in Google Maps <ArrowRight size={15} /></a>
                )}
              </>
            )}
          </Reveal>
        </div>
      </section>

      {w.galleryImages.length > 0 && (
        <section className="nv-section">
          <div className="nv-wrap">
            <div className="nv-ws-gallery">{w.galleryImages.map((src, i) => <img key={i} src={src} alt={`${w.title} photo ${i + 1}`} loading="lazy" decoding="async" />)}</div>
          </div>
        </section>
      )}

      {w.faqs.length > 0 && (
        <section className="nv-section">
          <div className="nv-wrap nv-narrow">
            <h2 className="nv-h2 nv-center-text">Frequently asked <em>questions</em></h2>
            <div className="nv-faqs">
              {w.faqs.map((f, i) => (
                <div key={i} className={`nv-faq ${openFaq === i ? 'is-open' : ''}`}>
                  <button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}><span>{f.q}</span><ChevronDown size={18} /></button>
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
            <h2 className="nv-h2 nv-h2-light">Ready to Learn <em>Something New?</em></h2>
            <p className="nv-cta-text">Reserve your place and take the next step in your beauty journey.</p>
            <div className="nv-cta-actions">
              <button type="button" className="nv-btn nv-btn-gold" disabled={!w.canRegister} onClick={() => setOpen(true)}>{w.canRegister ? 'Register Now' : STATUS_LABELS[w.status]}</button>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-ghost-light"><WhatsAppIcon size={17} /><span>WhatsApp Enquiry</span></a>
            </div>
          </div>
        </div>
      </section>

      {open && <WorkshopRegistration workshop={w} onClose={() => setOpen(false)} onRegistered={load} />}
    </div>
  );
}
