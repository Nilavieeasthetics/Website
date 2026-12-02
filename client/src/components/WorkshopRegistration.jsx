import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, Loader2 } from 'lucide-react';

const PHONE_RE = /^\d{10}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Registration request modal. Submitting creates a *request*; the studio
// confirms through WhatsApp, so the copy never claims a confirmed seat.
export default function WorkshopRegistration({ workshop, onClose, onRegistered }) {
  const [form, setForm] = useState({ participantName: '', whatsappNumber: '', email: '', additionalMessage: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [done, setDone] = useState(false);
  const firstRef = useRef(null);
  const dialogRef = useRef(null);
  const lock = useRef(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    firstRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll('button, input, textarea, a[href]');
        if (!f.length) return;
        const first = f[0]; const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!form.participantName.trim()) e.participantName = 'Please enter your full name.';
    const digits = form.whatsappNumber.replace(/\D/g, '');
    const ten = digits.length > 10 ? digits.slice(-10) : digits;
    if (!PHONE_RE.test(ten)) e.whatsappNumber = 'Please enter a valid 10-digit WhatsApp number.';
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) e.email = 'Please enter a valid email or leave it blank.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (lock.current || submitting) return; // prevent accidental double submits
    setServerError('');
    if (!validate()) return;
    lock.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/workshops/${encodeURIComponent(workshop.slug)}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantName: form.participantName.trim(),
          whatsappNumber: form.whatsappNumber,
          email: form.email.trim(),
          additionalMessage: form.additionalMessage.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setDone(true);
        onRegistered?.();
      } else {
        setServerError(data.message || 'We could not complete your registration. Please try again.');
        if (data.code === 'FULL' || data.code === 'CLOSED') onRegistered?.();
      }
    } catch {
      setServerError('We could not reach the server. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
      lock.current = false;
    }
  };

  return (
    <div className="nv-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="nv-modal" role="dialog" aria-modal="true" aria-labelledby="ws-reg-title" ref={dialogRef}>
        <button type="button" className="nv-modal-close" onClick={onClose} aria-label="Close registration form"><X size={20} /></button>

        {done ? (
          <div className="nv-modal-done" role="status">
            <CheckCircle2 size={44} strokeWidth={1.3} />
            <h2 id="ws-reg-title" className="nv-h3">Your registration request has been received!</h2>
            <p>Our team will contact you through WhatsApp to confirm your registration.</p>
            <p className="nv-modal-thanks">Thank you for choosing Nilaviee.</p>
            <button type="button" className="nv-btn nv-btn-primary" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <span className="nv-eyebrow">Workshop registration</span>
            <h2 id="ws-reg-title" className="nv-h3">Reserve your place</h2>
            <div className="nv-field">
              <label htmlFor="ws-workshop">Workshop</label>
              <input id="ws-workshop" value={workshop.title} readOnly />
            </div>
            <div className="nv-field">
              <label htmlFor="ws-name">Full name <span aria-hidden="true">*</span></label>
              <input id="ws-name" ref={firstRef} value={form.participantName} onChange={set('participantName')}
                autoComplete="name" required aria-invalid={!!errors.participantName} aria-describedby={errors.participantName ? 'ws-name-err' : undefined} />
              {errors.participantName && <p className="nv-field-err" id="ws-name-err">{errors.participantName}</p>}
            </div>
            <div className="nv-field">
              <label htmlFor="ws-phone">WhatsApp number <span aria-hidden="true">*</span></label>
              <input id="ws-phone" type="tel" inputMode="tel" value={form.whatsappNumber} onChange={set('whatsappNumber')}
                autoComplete="tel" placeholder="10-digit mobile number" required aria-invalid={!!errors.whatsappNumber}
                aria-describedby={errors.whatsappNumber ? 'ws-phone-err' : 'ws-phone-hint'} />
              {errors.whatsappNumber
                ? <p className="nv-field-err" id="ws-phone-err">{errors.whatsappNumber}</p>
                : <p className="nv-field-hint" id="ws-phone-hint">We confirm your registration over WhatsApp.</p>}
            </div>
            <div className="nv-field">
              <label htmlFor="ws-email">Email <span className="nv-opt">(optional)</span></label>
              <input id="ws-email" type="email" value={form.email} onChange={set('email')} autoComplete="email" aria-invalid={!!errors.email} />
              {errors.email && <p className="nv-field-err">{errors.email}</p>}
            </div>
            <div className="nv-field">
              <label htmlFor="ws-msg">Message <span className="nv-opt">(optional)</span></label>
              <textarea id="ws-msg" rows={3} maxLength={1000} value={form.additionalMessage} onChange={set('additionalMessage')} />
            </div>
            {serverError && <p className="nv-form-err" role="alert">{serverError}</p>}
            <button type="submit" className="nv-btn nv-btn-primary nv-btn-block" disabled={submitting}>
              {submitting ? (<><Loader2 size={16} className="nv-spin" /><span>Submitting…</span></>) : <span>Submit registration</span>}
            </button>
            <p className="nv-field-hint nv-center-text">This is a registration request. Your place is confirmed only after our team contacts you.</p>
          </form>
        )}
      </div>
    </div>
  );
}
