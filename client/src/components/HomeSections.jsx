import React from 'react';
import { Calendar, ArrowUpRight } from 'lucide-react';
import Reveal from './Reveal';
import WhatsAppIcon from './WhatsAppIcon';
import { optimizeImage } from '../lib/img';
import { STUDIO, WHATSAPP_NUMBER } from '../lib/studio';
import { generalEnquiryMessage, waLink } from '../lib/whatsapp';

const STEPS = [
  { n: '01', title: 'We listen', text: 'Your skin, your hair and what you want from the visit.' },
  { n: '02', title: 'We plan', text: 'A treatment chosen for you, not picked from a standard menu.' },
  { n: '03', title: 'We care', text: 'Professional products, careful hands and a clean, calm room.' }
];

export function Intro({ imageUrl = '', studio = STUDIO }) {
  return (
    <section id="about" className="nv-section nv-intro-section">
      <div className="nv-wrap nv-intro">
        <Reveal className="nv-intro-media">
          <div className="nv-intro-frame">
            {imageUrl ? (
              <img src={optimizeImage(imageUrl, 900)} alt="Inside the Nilaviee studio" decoding="async" />
            ) : (
              <div className="nv-intro-fallback"><img src="/nilavi-gold-brand.png" alt="Nilaviee" /></div>
            )}
          </div>
        </Reveal>
        <Reveal className="nv-intro-copy" delay={120}>
          <span className="nv-eyebrow">About the studio</span>
          <h2 className="nv-h2">A calm place for <em>considered</em> beauty.</h2>
          <p>
            Nilaviee is an aesthetics and beauty studio in {studio.locality}, {studio.city}. Skin and hair care, facials,
            beauty treatments and wellness, together in one unhurried space.
          </p>
          <ol className="nv-steps-list">
            {STEPS.map((s) => (
              <li key={s.n}>
                <span className="nv-step-n">{s.n}</span>
                <div><b>{s.title}</b><p>{s.text}</p></div>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}

const REASONS = [
  { title: 'Professional care', text: 'Treatments carried out with training, attention and respect for your skin and hair.' },
  { title: 'Personalised solutions', text: 'A consultation first, so the plan fits you rather than a standard menu.' },
  { title: 'Quality products', text: 'Professional-grade products chosen for the treatment, not the label.' },
  { title: 'Hygiene and comfort', text: 'A clean, calm studio where you can switch off and be looked after.' },
  { title: 'Modern treatments', text: 'Current skin and beauty treatments alongside classic care.' },
  { title: 'Customer-focused', text: 'Clear communication from your first enquiry to aftercare.' }
];

export function WhyChoose() {
  return (
    <section className="nv-section nv-why-section">
      <div className="nv-wrap nv-why-layout">
        <Reveal className="nv-why-head">
          <span className="nv-eyebrow nv-eyebrow-light">Why Nilaviee</span>
          <h2 className="nv-h2 nv-h2-light">Care you can <em>trust.</em></h2>
          <p>Six things we hold to on every visit.</p>
        </Reveal>
        <ol className="nv-why">
          {REASONS.map(({ title, text }, i) => (
            <Reveal as="li" key={title} className="nv-why-item" delay={(i % 2) * 80}>
              <span className="nv-why-n">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function FinalCta({ onNavigate, studio = STUDIO, whatsappNumber = WHATSAPP_NUMBER }) {
  return (
    <section className="nv-section nv-cta-wrap">
      <div className="nv-wrap">
        <Reveal className="nv-cta">
          <div className="nv-cta-copy">
            <span className="nv-eyebrow nv-eyebrow-light">Nilaviee · {studio.city}</span>
            <h2 className="nv-h2 nv-h2-light">Your beauty journey <em>starts here.</em></h2>
            <p>{studio.hours}<br />{studio.locality}, {studio.city}</p>
          </div>
          <div className="nv-cta-actions">
            <a
              href="/book-appointment"
              className="nv-btn nv-btn-gold"
              onClick={(e) => { e.preventDefault(); onNavigate ? onNavigate('/book-appointment') : (window.location.href = '/book-appointment'); }}
            >
              <Calendar size={16} strokeWidth={1.8} /><span>Book your appointment</span>
            </a>
            <a
              href={waLink(whatsappNumber, generalEnquiryMessage())}
              target="_blank"
              rel="noopener noreferrer"
              className="nv-btn nv-btn-ghost-light"
            >
              <WhatsAppIcon size={17} strokeWidth={1.8} /><span>Chat on WhatsApp</span>
              <ArrowUpRight size={15} />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
