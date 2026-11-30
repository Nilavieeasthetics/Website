import React, { useState, useEffect } from 'react';

const DEFAULT_STUDIO_REVIEWS = [
  {
    id: 1,
    name: 'Priya Ramanathan',
    service: 'Hydra Glow Facial',
    quote: 'The hydra glow facial left my skin feeling deeply hydrated and soft for days. The studio ambiance in Tambaram is so serene and calming.',
    avatarInitial: 'P',
    featured: true
  },
  {
    id: 2,
    name: 'Kavitha S.',
    service: 'Bridal Makeup & Styling',
    quote: 'Nilavi did my reception look, and I received endless compliments. The makeup felt weightless and stayed pristine all through the evening.',
    avatarInitial: 'K',
    featured: false
  },
  {
    id: 3,
    name: 'Ananya M.',
    service: 'Hair Keratin & Saree Draping',
    quote: 'Incredible attention to detail with saree pleating and hair therapy. You genuinely feel pampered without any rush.',
    avatarInitial: 'A',
    featured: false
  }
];

export default function Reviews({ reviews: initialReviews = [] }) {
  const [reviewsList, setReviewsList] = useState(() => {
    return (Array.isArray(initialReviews) && initialReviews.length > 0)
      ? initialReviews
      : DEFAULT_STUDIO_REVIEWS;
  });

  useEffect(() => {
    fetch('/api/reviews')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          setReviewsList(data.data);
        }
      })
      .catch(() => {});
  }, []);

  if (!reviewsList || reviewsList.length === 0) {
    return null;
  }

  return (
    <section id="reviews">
      <div className="wrap">
        <div className="head">
          <div>
            <span className="section-eyebrow">Client Stories</span>
            <h2 className="rv">Kind <em>words</em></h2>
          </div>
          <p className="lead rv d1">From clients who keep coming back.</p>
        </div>

        <div className="quotes">
          {reviewsList.map((r, idx) => (
            <figure key={r.id || idx} className={`q ${r.featured ? 'feat' : ''} rv ${idx === 1 ? 'd1' : idx === 2 ? 'd2' : ''}`}>
              <div>
                <div className="stars">★★★★★</div>
                <blockquote>“{r.quote}”</blockquote>
              </div>
              <figcaption className="who">
                <span className="av">{r.avatarInitial || r.name?.[0] || 'N'}</span>
                <div>
                  <b>{r.name}</b>
                  <span>{r.service}</span>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
