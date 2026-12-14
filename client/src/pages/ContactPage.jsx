import React, { useState } from 'react';
import { MapPin, Phone, Clock, Navigation, Send, CheckCircle2, AlertCircle, Mail } from 'lucide-react';
import WhatsAppIcon from '../components/WhatsAppIcon';
import { STUDIO, WHATSAPP_NUMBER, mapsUrl, buildMapsEmbedUrl, safeUrl } from '../lib/studio';
import { contactFormMessage, generalEnquiryMessage, waLink } from '../lib/whatsapp';

const EMPTY = { name: '', phone: '', message: '' };

export default function ContactPage({ onNavigate, studio = STUDIO, whatsappNumber }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState('');

  const waNum = whatsappNumber || studio.whatsappNumber || WHATSAPP_NUMBER;
  const dirUrl = safeUrl(studio.mapsUrl) || mapsUrl;
  const igUrl = safeUrl(studio.instagram);
  const fbUrl = safeUrl(studio.facebook);
  const mapEmbed = studio.mapEmbedUrl || buildMapsEmbedUrl(studio);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((x) => ({ ...x, [name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Please enter your name.';
    if (form.phone.replace(/\D/g, '').length < 10) errs.phone = 'Please enter a 10-digit phone number.';
    if (!form.message.trim()) errs.message = 'Please write a short message.';
    return errs;
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError('');
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSending(true);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, topic: 'General Inquiry', source: 'website' })
      });
      const data = await res.json();
      if (data.success) { setSent(true); setForm(EMPTY); }
      else setServerError(data.message || 'We could not send your message. Please use WhatsApp instead.');
    } catch {
      setServerError('Network problem. Please reach us on WhatsApp or phone.');
    } finally {
      setSending(false);
    }
  };

  const tel = (studio.phoneDisplay || STUDIO.phoneDisplay).replace(/\s/g, '');
  const hasText = Boolean(form.name.trim() || form.message.trim());
  const waHref = waLink(waNum, hasText ? contactFormMessage({ ...form, phone: form.phone.trim() }) : generalEnquiryMessage());

  return (
    <div className="ct-page">
      <section className="bk-page-hero">
        <div className="nv-wrap">
          <span className="bk-page-eyebrow">Contact</span>
          <h1 className="bk-page-title">Say hello, or <em>pay us a visit.</em></h1>
          <p className="bk-page-lead">Questions about a treatment or finding the studio? Call, message us on WhatsApp, or drop in.</p>
        </div>
      </section>

      <section className="ct-section">
        <div className="nv-wrap">
          <div className="ct-tiles">
            <div className="ct-tile">
              <MapPin size={20} strokeWidth={1.5} />
              <h2>Visit</h2>
              <p>{studio.address}</p>
              {dirUrl && <a href={dirUrl} target="_blank" rel="noopener noreferrer" className="nv-textlink"><Navigation size={14} /> Get directions</a>}
            </div>
            <div className="ct-tile">
              <Phone size={20} strokeWidth={1.5} />
              <h2>Call or WhatsApp</h2>
              <p><a href={`tel:${tel}`}>{studio.phoneDisplay}</a></p>
              {waNum && <a href={waLink(waNum, generalEnquiryMessage())} target="_blank" rel="noopener noreferrer" className="nv-textlink"><WhatsAppIcon size={14} strokeWidth={1.8} /> Chat now</a>}
            </div>
            <div className="ct-tile">
              <Clock size={20} strokeWidth={1.5} />
              <h2>Hours</h2>
              <p>{studio.hours}</p>
              {studio.hoursNote && <span className="ct-muted">{studio.hoursNote}</span>}
            </div>
            {igUrl && (
              <div className="ct-tile">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
                <h2>Instagram</h2>
                <p>{studio.instagramHandle ? `@${studio.instagramHandle}` : 'Instagram'}</p>
                <a href={igUrl} target="_blank" rel="noopener noreferrer" className="nv-textlink">Follow us</a>
              </div>
            )}
            {fbUrl && (
              <div className="ct-tile">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
                <h2>Facebook</h2>
                <p>{studio.facebookHandle || studio.name}</p>
                <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="nv-textlink">Follow us</a>
              </div>
            )}
            {studio.email && (
              <div className="ct-tile">
                <Mail size={20} strokeWidth={1.5} />
                <h2>Email</h2>
                <p>
                  <a href={`mailto:${studio.email}`}>
                    {studio.email.includes('@')
                      ? <>{studio.email.split('@')[0]}@<wbr />{studio.email.split('@').slice(1).join('@')}</>
                      : studio.email}
                  </a>
                </p>
              </div>
            )}
          </div>

          <div className="ct-split">
            <div className="ct-map">
              <iframe
                title={`Map showing ${studio.legalName}`}
                src={mapEmbed}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <form className="ct-form" onSubmit={submit} noValidate>
              <h2>Send a message</h2>

              {sent && (
                <div className="ct-form-alert-success" role="status">
                  <CheckCircle2 size={18} />
                  <span>Thank you. We will get back to you shortly.</span>
                </div>
              )}
              {serverError && (
                <div className="ct-form-alert-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{serverError}</span>
                </div>
              )}

              <div className="bk-form-group">
                <label htmlFor="ct-name" className="bk-form-label">Name</label>
                <input id="ct-name" name="name" type="text" autoComplete="name" className={`bk-form-input ${errors.name ? 'has-error' : ''}`} value={form.name} onChange={change} />
                {errors.name && <span className="bk-form-error-msg">{errors.name}</span>}
              </div>
              <div className="bk-form-group">
                <label htmlFor="ct-phone" className="bk-form-label">Phone</label>
                <input id="ct-phone" name="phone" type="tel" autoComplete="tel" className={`bk-form-input ${errors.phone ? 'has-error' : ''}`} value={form.phone} onChange={change} />
                {errors.phone && <span className="bk-form-error-msg">{errors.phone}</span>}
              </div>
              <div className="bk-form-group">
                <label htmlFor="ct-message" className="bk-form-label">Message</label>
                <textarea id="ct-message" name="message" rows="3" className={`bk-form-textarea ${errors.message ? 'has-error' : ''}`} value={form.message} onChange={change} />
                {errors.message && <span className="bk-form-error-msg">{errors.message}</span>}
              </div>

              <div className="ct-form-actions">
                <button type="submit" disabled={sending} className="nv-btn nv-btn-primary">
                  <Send size={15} /><span>{sending ? 'Sending…' : 'Send message'}</span>
                </button>
                <a className="nv-textlink" href={waHref} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon size={15} strokeWidth={1.8} /> Or use WhatsApp
                </a>
              </div>
            </form>
          </div>

          <p className="ct-book">
            Prefer to reserve a time?{' '}
            <a href="/book-appointment" onClick={(e) => { e.preventDefault(); onNavigate('/book-appointment'); }}>Book an appointment online</a>.
          </p>
        </div>
      </section>
    </div>
  );
}
