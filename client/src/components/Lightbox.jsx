import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { optimizeImage } from '../lib/img';

export default function Lightbox({ items, currentIndex, onClose, onNavigate }) {
  const item = items[currentIndex];
  const total = items.length;
  const touchX = useRef(null);
  const closeRef = useRef(null);

  const go = (dir) => onNavigate((currentIndex + dir + total) % total);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Lock page scroll while open and put focus inside the dialog
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Warm the neighbouring photos so arrow-key browsing feels instant
  useEffect(() => {
    [1, -1].forEach((d) => {
      const n = items[(currentIndex + d + total) % total];
      if (n?.image) new Image().src = optimizeImage(n.image, 1400);
    });
  }, [currentIndex, items, total]);

  if (!item) return null;

  return (
    <div
      className="lbx"
      role="dialog"
      aria-modal="true"
      aria-label={item.title || 'Gallery photo'}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
    >
      <button ref={closeRef} type="button" className="lbx-btn lbx-close" aria-label="Close" onClick={onClose}>
        <X size={22} />
      </button>
      {total > 1 && (
        <button type="button" className="lbx-btn lbx-prev" aria-label="Previous photo" onClick={() => go(-1)}>
          <ChevronLeft size={26} />
        </button>
      )}

      <figure className="lbx-fig">
        <img src={optimizeImage(item.image, 1400)} alt={item.title || 'Studio photo'} />
        <figcaption>
          <b>{item.title}</b>
          {item.subtitle && <small>{item.subtitle}</small>}
          <span className="lbx-count">{currentIndex + 1} / {total}</span>
        </figcaption>
      </figure>

      {total > 1 && (
        <button type="button" className="lbx-btn lbx-next" aria-label="Next photo" onClick={() => go(1)}>
          <ChevronRight size={26} />
        </button>
      )}
    </div>
  );
}
