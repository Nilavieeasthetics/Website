import React, { useState, useMemo } from 'react';
import Lightbox from './Lightbox';

export default function Gallery({ galleryImages = [] }) {
  const [filter, setFilter] = useState('all');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const tiles = Array.isArray(galleryImages) ? galleryImages : [];

  const galleryCategories = useMemo(() => {
    const set = new Set(['all']);
    tiles.forEach(t => {
      if (t.cat) set.add(t.cat.toLowerCase().trim());
    });
    return Array.from(set);
  }, [tiles]);

  if (tiles.length === 0) {
    return null;
  }

  const visibleTiles = tiles.filter(t => filter === 'all' || t.cat === filter);

  const openLightbox = (indexInVisible) => {
    setLightboxIndex(indexInVisible);
  };

  const closeLightbox = () => {
    setLightboxIndex(null);
  };

  return (
    <section className="gallery" id="gallery">
      <div className="wrap">
        <div className="head">
          <div>
            <span className="section-eyebrow">Studio Portfolio</span>
            <h2 className="rv">Recent <em>work</em></h2>
          </div>
          <p className="lead rv d1">
            Real client transformations in facials, hair colour, manicures, and bridal looks from our studio.
          </p>
        </div>

        <div className="filters rv" role="group" aria-label="Filter gallery">
          {galleryCategories.map((cat) => (
            <button
              key={cat}
              className="chipf"
              aria-pressed={filter === cat}
              onClick={() => setFilter(cat)}
            >
              {cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        <div className="grid" id="grid">
          {visibleTiles.map((t, idx) => (
            <button
              key={t.id}
              className={t.classes}
              aria-label={t.title}
              onClick={() => openLightbox(idx)}
            >
              <span className="art">
                <img
                  src={t.image}
                  alt={t.title}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </span>
              <span className="cap">
                {t.title}
                <small>{t.subtitle}</small>
              </span>
            </button>
          ))}
        </div>
      </div>

      {lightboxIndex !== null && (
        <Lightbox
          items={visibleTiles}
          currentIndex={lightboxIndex}
          onClose={closeLightbox}
          onNavigate={setLightboxIndex}
        />
      )}
    </section>
  );
}
