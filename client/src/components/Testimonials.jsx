import React, { useEffect, useState } from 'react';
import { Star, PenLine, Check } from 'lucide-react';
import Reveal from './Reveal';
import { readCachedReviews, fetchReviews } from '../lib/siteCache';

const initialOf = (name = '') => (name.trim()[0] || 'N').toUpperCase();

function StarRow({ value, size = 15 }) {
  return (
    <div className="tm-stars" role="img" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={size} fill={i < value ? 'currentColor' : 'none'} strokeWidth={i < value ? 0 : 1.4} />
      ))}
    </div>
  );
}

function ShareForm({ onDone }) {
  const [form, setForm] = useState({ name: '', service: '', quote: '', stars: 5, website: '' });
  const [state, setState] = useState({ status: 'idle', message: '' });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      const res = await fetch('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not send right now.');
      setState({ status: 'done', message: data.message || 'Thank you for your kind words.' });
      onDone?.();
    } catch (err) {
      setState({ status: 'error', message: err.message });
    }
  };

  if (state.status === 'done') {
    return (
      <div className="tm-thanks" role="status">
        <span><Check size={20} /></span>
        <p>{state.message}</p>
      </div>
    );
  }

  return (
    <form className="tm-form" onSubmit={submit}>
      <div className="tm-form-row">
        <label>
          <span>Your name</span>
          <input value={form.name} onChange={set('name')} required minLength={2} maxLength={60} autoComplete="name" />
        </label>
        <label>
          <span>Treatment <i>(optional)</i></span>
          <input value={form.service} onChange={set('service')} maxLength={80} placeholder="e.g. Hydra facial" />
        </label>
      </div>

      <div className="tm-rate" role="radiogroup" aria-label="Your rating">
        <span>Rating</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={form.stars === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={n <= form.stars ? 'on' : ''}
            onClick={() => setForm((f) => ({ ...f, stars: n }))}
          >
            <Star size={22} fill={n <= form.stars ? 'currentColor' : 'none'} strokeWidth={n <= form.stars ? 0 : 1.4} />
          </button>
        ))}
      </div>

      <label>
        <span>Your experience</span>
        <textarea value={form.quote} onChange={set('quote')} required minLength={10} maxLength={600} rows={4} />
      </label>

      {/* Honeypot: hidden from people, tempting to bots */}
      <input className="tm-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} name="website" />

      {state.status === 'error' && <p className="tm-error" role="alert">{state.message}</p>}

      <button type="submit" className="nv-btn nv-btn-primary" disabled={state.status === 'sending'}>
        {state.status === 'sending' ? 'Sending…' : 'Send testimonial'}
      </button>
      <p className="tm-note">It will appear on the website after we have read it.</p>
    </form>
  );
}

const filterReviews = (list) => (Array.isArray(list) ? list : []).filter((r) => (r.quote || r.comment) && (r.name || r.clientName));

export default function Testimonials() {
  const [reviews, setReviews] = useState(() => filterReviews(readCachedReviews()));
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchReviews().then((data) => {
      if (!cancelled && Array.isArray(data)) {
        setReviews(filterReviews(data));
      }
    });
    return () => { cancelled = true; };
  }, []);

  const [lead, ...rest] = reviews;
  const leadText = lead && (lead.quote || lead.comment);
  const leadName = lead && (lead.name || lead.clientName);
  const leadStars = lead ? Math.max(1, Math.min(5, Number(lead.stars || lead.rating) || 5)) : 5;

  return (
    <section id="testimonials" className="tm-section">
      <div className="nv-wrap">
        <Reveal className="tm-head">
          <span className="nv-eyebrow">Testimonials</span>
          <h2 className="nv-h2">Kind words from <em>our clients</em></h2>
        </Reveal>

        {lead && (
          <Reveal as="figure" className="tm-lead">
            <span className="tm-mark" aria-hidden="true">“</span>
            <blockquote>{leadText}</blockquote>
            <figcaption>
              <span className="tm-avatar">{initialOf(leadName)}</span>
              <span>
                <b>{leadName}</b>
                {lead.service && <small>{lead.service}</small>}
              </span>
              <StarRow value={leadStars} />
            </figcaption>
          </Reveal>
        )}

        {rest.length > 0 && (
          <div className="tm-grid">
            {rest.slice(0, 6).map((r, i) => {
              const stars = Math.max(1, Math.min(5, Number(r.stars || r.rating) || 5));
              const name = r.name || r.clientName;
              return (
                <Reveal as="figure" className="tm-card" key={r.id || i} delay={(i % 3) * 80}>
                  <StarRow value={stars} size={14} />
                  <blockquote>{r.quote || r.comment}</blockquote>
                  <figcaption>
                    <span className="tm-avatar">{initialOf(name)}</span>
                    <span>
                      <b>{name}</b>
                      {r.service && <small>{r.service}</small>}
                    </span>
                  </figcaption>
                </Reveal>
              );
            })}
          </div>
        )}

        <Reveal className="tm-share">
          {!formOpen ? (
            <>
              <p>{reviews.length ? 'Visited us recently?' : 'Been to Nilaviee? We would love to hear how it went.'}</p>
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => setFormOpen(true)}>
                <PenLine size={16} strokeWidth={1.8} />
                <span>Share your experience</span>
              </button>
            </>
          ) : (
            <ShareForm />
          )}
        </Reveal>
      </div>
    </section>
  );
}
