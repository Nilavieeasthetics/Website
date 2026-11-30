import React, { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import Reveal from './Reveal';

// Only genuine reviews stored in the database are shown. With none, the
// section does not render at all.
export default function Reviews() {
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/reviews')
      .then((r) => r.json())
      .then((res) => {
        if (!cancelled && res.success && Array.isArray(res.data)) setReviews(res.data);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (reviews.length === 0) return null;

  return (
    <section id="reviews" className="nv-section nv-section-blush">
      <div className="nv-wrap">
        <Reveal className="nv-section-head nv-center">
          <div>
            <span className="nv-eyebrow">Client Stories</span>
            <h2 className="nv-h2">Kind <em>words.</em></h2>
          </div>
        </Reveal>
        <div className="nv-quotes">
          {reviews.slice(0, 6).map((r, i) => {
            const stars = Math.max(1, Math.min(5, Number(r.stars || r.rating) || 5));
            const text = r.quote || r.comment;
            const name = r.name || r.clientName;
            if (!text) return null;
            return (
              <Reveal as="figure" className="nv-quote" key={r.id || i} delay={(i % 3) * 90}>
                <div className="nv-stars" role="img" aria-label={`${stars} out of 5 stars`}>
                  {Array.from({ length: stars }).map((_, k) => <Star key={k} size={15} fill="currentColor" strokeWidth={0} />)}
                </div>
                <blockquote>“{text}”</blockquote>
                <figcaption>
                  <b>{name}</b>
                  {r.service && <span>{r.service}</span>}
                </figcaption>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
