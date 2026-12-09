import React from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import { formatPrice } from '../lib/useServices';
import Reveal from './Reveal';
import { optimizeImage, srcSet } from '../lib/img';

// Shared card for the home page and the services listing.
export default function ServiceCard({ service, onNavigate, delay = 0, cta = 'Explore Service' }) {
  const href = `/services/${service.id}`;
  const open = (e) => {
    e.preventDefault();
    if (onNavigate) onNavigate(href);
    else window.location.href = href;
  };

  return (
    <Reveal as="article" className="nv-card" delay={delay}>
      <a href={href} onClick={open} className="nv-card-media" tabIndex={-1} aria-hidden="true">
        {service.imageUrl ? (
          <img
            src={optimizeImage(service.imageUrl, 640)}
            srcSet={srcSet(service.imageUrl, [400, 640, 960])}
            sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="nv-card-fallback"><img src="/nilavi-gold-logo.png" alt="" /></span>
        )}
      </a>
      <div className="nv-card-body">
        <span className="nv-card-cat">{service.categoryName}</span>
        <h3 className="nv-card-title">
          <a href={href} onClick={open}>{service.name}</a>
        </h3>
        {service.description && <p className="nv-card-desc">{service.description}</p>}
        <div className="nv-card-foot">
          <span className="nv-card-meta">
            {Number.isFinite(Number(service.price)) && service.price >= 0 && <b>{formatPrice(service.price)}</b>}
            {service.dur && <span><Clock size={13} /> {service.dur}</span>}
          </span>
          <a href={href} onClick={open} className="nv-link">
            {cta} <ArrowRight size={15} />
          </a>
        </div>
      </div>
    </Reveal>
  );
}
