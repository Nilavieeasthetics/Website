import React from 'react';
import { Calendar, HeartHandshake, Sparkles, ShieldCheck, Gem, Users, Leaf } from 'lucide-react';
import Reveal from './Reveal';
import WhatsAppIcon from './WhatsAppIcon';
import { STUDIO, WHATSAPP_NUMBER } from '../lib/studio';
import { generalEnquiryMessage, waLink } from '../lib/whatsapp';

export function Intro({ imageUrl = '' }) {
  return (
    <section id="about" className="nv-section nv-section-blush">
      <div className="nv-wrap nv-intro">
        <Reveal className="nv-intro-media">
          {imageUrl ? (
            <img src={imageUrl} alt="Inside the Nilavee studio" loading="lazy" decoding="async" />
          ) : (
            <div className="nv-intro-fallback"><img src="/nilavi-gold-brand.png" alt="Nilavee" /></div>
          )}
        </Reveal>
        <Reveal className="nv-intro-copy" delay={120}>
          <span className="nv-eyebrow">About Nilavee</span>
          <h2 className="nv-h2">A calm studio for <em>considered</em> beauty.</h2>
          <p>
            Nilavee is an aesthetics and beauty studio in {STUDIO.locality}, {STUDIO.city}. We bring together professional
            skin and hair care, facials, beauty treatments and wellness in one unhurried space.
          </p>
          <p>
            Every visit starts with listening: your skin, your hair and what you want from the treatment. From there we
            plan care that suits you, using professional products and a careful, hygienic approach.
          </p>
          <span className="nv-rule" aria-hidden="true" />
        </Reveal>
      </div>
    </section>
  );
}

const REASONS = [
  { icon: Sparkles, title: 'Professional care', text: 'Treatments carried out with training, attention and respect for your skin and hair.' },
  { icon: HeartHandshake, title: 'Personalised solutions', text: 'A consultation first, so the plan fits you rather than a standard menu.' },
  { icon: Gem, title: 'Quality products', text: 'Professional-grade products chosen for the treatment, not the label.' },
  { icon: ShieldCheck, title: 'Hygiene and comfort', text: 'A clean, calm studio where you can switch off and be looked after.' },
  { icon: Leaf, title: 'Modern treatments', text: 'Current skin and beauty treatments alongside classic care.' },
  { icon: Users, title: 'Customer-focused', text: 'Clear communication from your first enquiry to aftercare.' }
];

export function WhyChoose() {
  return (
    <section className="nv-section">
      <div className="nv-wrap">
        <Reveal className="nv-section-head nv-center">
          <div>
            <span className="nv-eyebrow">Why Nilavee</span>
            <h2 className="nv-h2">Care you can <em>trust.</em></h2>
          </div>
        </Reveal>
        <ul className="nv-why">
          {REASONS.map(({ icon: Icon, title, text }, i) => (
            <Reveal as="li" key={title} className="nv-why-item" delay={(i % 3) * 90}>
              <span className="nv-why-icon"><Icon size={22} strokeWidth={1.4} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FinalCta({ onNavigate }) {
  return (
    <section className="nv-section nv-cta-wrap">
      <div className="nv-wrap">
        <Reveal className="nv-cta">
          <span className="nv-eyebrow nv-eyebrow-light">Nilavee · {STUDIO.city}</span>
          <h2 className="nv-h2 nv-h2-light">Your Beauty Journey <em>Starts Here.</em></h2>
          <div className="nv-cta-actions">
            <a
              href="/book-appointment"
              className="nv-btn nv-btn-gold"
              onClick={(e) => { e.preventDefault(); onNavigate ? onNavigate('/book-appointment') : (window.location.href = '/book-appointment'); }}
            >
              <Calendar size={16} strokeWidth={1.8} /><span>Book Your Appointment</span>
            </a>
            <a
              href={waLink(WHATSAPP_NUMBER, generalEnquiryMessage())}
              target="_blank"
              rel="noopener noreferrer"
              className="nv-btn nv-btn-ghost-light"
            >
              <WhatsAppIcon size={17} strokeWidth={1.8} /><span>Chat With Us on WhatsApp</span>
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
