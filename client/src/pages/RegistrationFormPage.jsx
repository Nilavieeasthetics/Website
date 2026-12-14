import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Lock,
  Send,
  Trash2,
  Upload
} from 'lucide-react';
import { optimizeImage } from '../lib/img';
import { isImageFile, readCompressedImageFile } from '../lib/imageUpload';
import '../registration-form.css';

function FieldImageUpload({ value, onChange, label, hasError }) {
  const inputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    if (!isImageFile(file)) {
      alert('Please choose a valid image file (PNG, JPG, WebP, or SVG).');
      return;
    }
    readCompressedImageFile(file).then(onChange).catch(() => alert('Could not read the selected image.'));
  };

  if (value) {
    return (
      <div className="rf-upload-preview">
        <img src={value} alt={label || 'Uploaded'} />
        <div className="rf-upload-actions">
          <button type="button" className="rf-btn-ghost" onClick={() => inputRef.current?.click()}>
            Replace image
          </button>
          <button
            type="button"
            className="rf-btn-ghost"
            onClick={() => onChange('')}
            style={{ color: '#b42318' }}
          >
            <Trash2 size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Remove
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.png,.jpg,.jpeg,.webp,.svg"
            hidden
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        className="rf-upload-box"
        style={hasError ? { borderColor: '#c24141' } : undefined}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFile(e.dataTransfer?.files?.[0]);
        }}
      >
        <Upload size={22} />
        <span>Click or drop image here</span>
        <small style={{ color: '#7c6b88' }}>PNG, JPG, WebP supported</small>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.png,.jpg,.jpeg,.webp,.svg"
        hidden
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </>
  );
}

/**
 * Shared registration form renderer used on both the public `/registeration` route
 * and inside the Admin "Live Preview" panel so the preview matches production 1:1.
 */
export function RegistrationFormView({ form, previewMode = false }) {
  const [answers, setAnswers] = useState({});
  const [paymentScreenshot, setPaymentScreenshot] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const fields = Array.isArray(form?.fields) ? form.fields : [];
  const payment = form?.payment || {};
  const hasAnyRequired =
    fields.some((f) => f.required) || (payment.enabled && payment.allowScreenshot !== false && payment.requireScreenshot);

  const setAnswer = (fieldId, val) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: val }));
    setFieldErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  };

  const toggleCheckbox = (fieldId, option) => {
    const current = Array.isArray(answers[fieldId]) ? answers[fieldId] : [];
    const next = current.includes(option) ? current.filter((x) => x !== option) : [...current, option];
    setAnswer(fieldId, next);
  };

  const copyUpi = () => {
    if (!payment.upiId || !navigator.clipboard) return;
    navigator.clipboard.writeText(payment.upiId).then(() => {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }).catch(() => {});
  };

  const validateClient = () => {
    const errs = {};
    for (const f of fields) {
      const val = answers[f.id];
      if (f.type === 'checkbox') {
        if (f.required && (!Array.isArray(val) || val.length === 0)) {
          errs[f.id] = `Please select at least one option for "${f.label}".`;
        }
      } else if (f.type === 'image') {
        if (f.required && !val) {
          errs[f.id] = `Please upload "${f.label}".`;
        }
      } else {
        const text = String(val ?? '').trim();
        if (f.required && !text) {
          errs[f.id] = `Please fill in "${f.label}".`;
        } else if (text && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
          errs[f.id] = 'Please enter a valid email address.';
        }
      }
    }
    if (payment.enabled && payment.allowScreenshot !== false && payment.requireScreenshot && !paymentScreenshot) {
      errs.__paymentScreenshot = `Please upload "${payment.screenshotLabel || 'Payment Screenshot'}".`;
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validateClient()) {
      setSubmitError('Please complete all highlighted required fields.');
      return;
    }
    if (previewMode) {
      setSubmittedMsg(form.successMessage || 'Preview only — submissions are disabled in Preview mode.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/registration-form/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, paymentScreenshot })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not submit registration. Please try again.');
      }
      setSubmittedMsg(data.message || form.successMessage || 'Thank you! Your registration is submitted.');
      setAnswers({});
      setPaymentScreenshot('');
      setFieldErrors({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err.message || 'Could not submit registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!form) return null;

  if (form.isActive === false && !previewMode) {
    return (
      <div className="rf-container">
        <div className="rf-card rf-header-card">
          {form.bannerImage && (
            <div className="rf-banner">
              <img src={optimizeImage(form.bannerImage, 1200)} alt={form.title || 'Registration Banner'} />
            </div>
          )}
          <div className="rf-status-card">
            <div className="rf-status-icon"><Lock size={24} /></div>
            <h1 className="rf-title">{form.title || 'Registration Form'}</h1>
            <p className="rf-subtitle">{form.closedMessage || 'Registrations are currently closed.'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (submittedMsg) {
    return (
      <div className="rf-container">
        <div className="rf-card rf-header-card">
          {form.bannerImage && (
            <div className="rf-banner">
              <img src={optimizeImage(form.bannerImage, 1200)} alt={form.title || 'Registration Banner'} />
            </div>
          )}
          <div className="rf-status-card" role="status">
            <div className="rf-status-icon"><CheckCircle2 size={26} /></div>
            <h1 className="rf-title">{previewMode ? 'Preview Submission OK' : 'Registration Submitted'}</h1>
            <p className="rf-subtitle">{submittedMsg}</p>
            <button
              type="button"
              className="rf-submit-btn"
              onClick={() => setSubmittedMsg('')}
            >
              {previewMode ? 'Back to Preview' : 'Submit Another Response'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="rf-container" onSubmit={handleSubmit} noValidate>
      {previewMode && (
        <div className="rf-preview-banner">
          <span>Live Customer Preview (`/registeration`)</span>
          <span className="rf-preview-pill">{form.isActive === false ? 'Currently Closed' : 'Active'}</span>
        </div>
      )}

      <div className="rf-card rf-header-card">
        {form.bannerImage && (
          <div className="rf-banner">
            <img src={optimizeImage(form.bannerImage, 1200)} alt={form.title || 'Registration Banner'} />
          </div>
        )}
        <div className="rf-head-body">
          <span className="rf-eyebrow">Nilaviee Aesthetics &amp; Beauty Studio</span>
          <h1 className="rf-title">{form.title || 'Registration Form'}</h1>
          {form.subtitle && <p className="rf-subtitle">{form.subtitle}</p>}
          {hasAnyRequired && <p className="rf-req-note">* Indicates required question</p>}
        </div>
      </div>

      {fields.map((field) => {
        const err = fieldErrors[field.id];
        const val = answers[field.id];

        return (
          <div key={field.id} className={`rf-card rf-field-card ${err ? 'has-error' : ''}`}>
            <label className="rf-field-label" htmlFor={`rf-${field.id}`}>
              <span>{field.label}</span>
              {field.required && <span className="rf-star" aria-hidden="true">*</span>}
            </label>
            {field.helperText && <p className="rf-field-helper">{field.helperText}</p>}
            {field.imageUrl && (
              <div className="rf-field-media">
                <img src={optimizeImage(field.imageUrl, 900)} alt={field.label} />
              </div>
            )}

            {field.type === 'textarea' && (
              <textarea
                id={`rf-${field.id}`}
                rows={3}
                className="rf-textarea"
                placeholder={field.placeholder || 'Your answer'}
                value={val || ''}
                onChange={(e) => setAnswer(field.id, e.target.value)}
              />
            )}

            {['text', 'email', 'tel', 'number', 'date'].includes(field.type) && (
              <input
                id={`rf-${field.id}`}
                type={field.type}
                className="rf-input"
                placeholder={field.placeholder || 'Your answer'}
                value={val || ''}
                onChange={(e) => setAnswer(field.id, e.target.value)}
              />
            )}

            {field.type === 'select' && (
              <select
                id={`rf-${field.id}`}
                className="rf-select"
                value={val || ''}
                onChange={(e) => setAnswer(field.id, e.target.value)}
              >
                <option value="">{field.placeholder || 'Choose an option'}</option>
                {(field.options || []).map((opt, idx) => (
                  <option key={idx} value={opt}>{opt}</option>
                ))}
              </select>
            )}

            {field.type === 'radio' && (
              <div className="rf-choice-list" role="radiogroup" aria-label={field.label}>
                {(field.options || []).map((opt, idx) => (
                  <label key={idx} className="rf-choice-item">
                    <input
                      type="radio"
                      name={`rf-${field.id}`}
                      value={opt}
                      checked={val === opt}
                      onChange={() => setAnswer(field.id, opt)}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            )}

            {field.type === 'checkbox' && (
              <div className="rf-choice-list" role="group" aria-label={field.label}>
                {(field.options || []).map((opt, idx) => {
                  const checked = Array.isArray(val) && val.includes(opt);
                  return (
                    <label key={idx} className="rf-choice-item">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheckbox(field.id, opt)}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {field.type === 'image' && (
              <FieldImageUpload
                label={field.label}
                value={val || ''}
                hasError={Boolean(err)}
                onChange={(img) => setAnswer(field.id, img)}
              />
            )}

            {err && <span className="rf-error-msg">{err}</span>}
          </div>
        );
      })}

      {payment.enabled && (
        <div className={`rf-card rf-payment-card ${fieldErrors.__paymentScreenshot ? 'has-error' : ''}`}>
          <div className="rf-payment-head">
            <h2>{payment.title || 'Payment & QR Verification'}</h2>
            {payment.amountLabel && <span className="rf-amount-pill">{payment.amountLabel}</span>}
          </div>

          {(payment.qrImage || payment.instructions || payment.upiId) && (
            <div className="rf-qr-grid">
              {payment.qrImage && (
                <div className="rf-qr-frame">
                  <img src={optimizeImage(payment.qrImage, 600)} alt="Payment QR Code" />
                </div>
              )}
              <div>
                {payment.instructions && <p className="rf-subtitle">{payment.instructions}</p>}
                {payment.upiId && (
                  <div className="rf-upi-row">
                    <span>UPI ID: <strong>{payment.upiId}</strong></span>
                    <button type="button" className="rf-copy-btn" onClick={copyUpi}>
                      <Copy size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {copiedUpi ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {payment.allowScreenshot !== false && (
            <div style={{ display: 'grid', gap: 8 }}>
              <label className="rf-field-label">
                <span>{payment.screenshotLabel || 'Upload Payment Screenshot'}</span>
                {payment.requireScreenshot && <span className="rf-star" aria-hidden="true">*</span>}
              </label>
              <FieldImageUpload
                label={payment.screenshotLabel || 'Payment Screenshot'}
                value={paymentScreenshot}
                hasError={Boolean(fieldErrors.__paymentScreenshot)}
                onChange={(img) => {
                  setPaymentScreenshot(img);
                  setFieldErrors((prev) => {
                    if (!prev.__paymentScreenshot) return prev;
                    const next = { ...prev };
                    delete next.__paymentScreenshot;
                    return next;
                  });
                }}
              />
              {fieldErrors.__paymentScreenshot && (
                <span className="rf-error-msg">{fieldErrors.__paymentScreenshot}</span>
              )}
            </div>
          )}
        </div>
      )}

      {submitError && (
        <div className="rf-alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{submitError}</span>
        </div>
      )}

      <div className="rf-submit-row">
        <button type="submit" className="rf-submit-btn" disabled={submitting}>
          {submitting ? <Loader2 size={17} className="spin" /> : <Send size={16} />}
          <span>{submitting ? 'Submitting…' : form.submitButtonText || 'Submit Registration'}</span>
        </button>
        {previewMode && (
          <span style={{ fontSize: '0.82rem', color: '#6b5a75' }}>
            Preview mode — real responses are disabled here.
          </span>
        )}
      </div>
    </form>
  );
}

export default function RegistrationFormPage() {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/registration-form', { cache: 'no-store' })
      .then((r) => r.json())
      .then((out) => {
        if (cancelled) return;
        if (out?.success && out.data) {
          setForm(out.data);
          document.title = `${out.data.title || 'Registration Form'} | Nilaviee`;
        } else {
          setError(out?.message || 'Registration form could not be loaded.');
        }
      })
      .catch(() => {
        if (!cancelled) setError('Unable to reach the server. Please try again shortly.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="rf-page">
      {loading && (
        <div className="rf-container">
          <div className="rf-card rf-status-card">
            <Loader2 size={28} className="spin" />
            <p className="rf-subtitle">Loading registration form…</p>
          </div>
        </div>
      )}
      {!loading && error && (
        <div className="rf-container">
          <div className="rf-alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}
      {!loading && !error && form && <RegistrationFormView form={form} />}
    </main>
  );
}
