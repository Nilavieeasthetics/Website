import React, { useMemo, useState } from 'react';
import Reveal from './Reveal';
import Lightbox from './Lightbox';
import { optimizeImage, srcSet } from '../lib/img';

const norm = (v) => String(v || '').toLowerCase().trim();
const label = (v) => (v === 'all' ? 'All' : v.charAt(0).toUpperCase() + v.slice(1));

export default function Gallery({ galleryImages = [] }) {
  const [filter, setFilter] = useState('all');
  const [openIndex, setOpenIndex] = useState(null);

  const tiles = useMemo(
    () => (Array.isArray(galleryImages) ? galleryImages : []).filter((t) => t && t.image),
    [galleryImages]
  );

  const categories = useMemo(() => {
    const set = new Set();
    tiles.forEach((t) => { if (t.cat) set.add(norm(t.cat)); });
    return ['all', ...set];
  }, [tiles]);

  const visible = useMemo(
    () => tiles.filter((t) => filter === 'all' || norm(t.cat) === filter),
    [tiles, filter]
  );

  if (tiles.length === 0) return null;

  return (
    <section className="gl-section" id="gallery">
      <div className="nv-wrap">
        <Reveal className="gl-head">
          <div>
            <span className="nv-eyebrow">Gallery</span>
            <h2 className="nv-h2">A look inside <em>the studio</em></h2>
          </div>
          {categories.length > 2 && (
            <div className="gl-filters" role="group" aria-label="Filter gallery">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={filter === cat}
                  onClick={() => setFilter(cat)}
                >
                  {label(cat)}
                </button>
              ))}
            </div>
          )}
        </Reveal>

        <div className="gl-masonry">
          {visible.map((t, idx) => (
            <button
              key={t.id ?? idx}
              type="button"
              className="gl-item"
              aria-label={`View ${t.title || 'photo'}`}
              onClick={() => setOpenIndex(idx)}
            >
              <img
                src={optimizeImage(t.image, 700)}
                srcSet={srcSet(t.image, [400, 700, 1000])}
                sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 25vw"
                alt={t.title || 'Studio photo'}
                loading="lazy"
                decoding="async"
              />
              {(t.title || t.subtitle) && (
                <span className="gl-cap">
                  <b>{t.title}</b>
                  {t.subtitle && <small>{t.subtitle}</small>}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {openIndex !== null && (
        <Lightbox
          items={visible}
          currentIndex={openIndex}
          onClose={() => setOpenIndex(null)}
          onNavigate={setOpenIndex}
        />
      )}
    </section>
  );
}
