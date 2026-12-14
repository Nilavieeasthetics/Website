import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Eye,
  ImagePlus,
  Inbox,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Save,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { adminFetch } from '../lib/api';
import { isImageFile, readCompressedImageFile } from '../lib/imageUpload';
import { RegistrationFormView } from '../pages/RegistrationFormPage';

const FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'tel', label: 'Phone Number' },
  { value: 'email', label: 'Email' },
  { value: 'textarea', label: 'Long Answer' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown' },
  { value: 'radio', label: 'Multiple Choice' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'image', label: 'Image / Screenshot Upload' }
];

const CHOICE_TYPES = new Set(['select', 'radio', 'checkbox']);

function AdminImageBox({ value, onChange, label, emptyLabel = 'Click or drop image to upload', compact = false }) {
  const inputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    if (!isImageFile(file)) {
      alert('Please select a valid image file (PNG, JPG, WebP, SVG).');
      return;
    }
    readCompressedImageFile(file).then(onChange).catch(() => alert('Could not read image file.'));
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {label && <span style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--adm-text-secondary)' }}>{label}</span>}
      {value ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <img
            src={value}
            alt={label || 'Uploaded'}
            style={{
              width: compact ? 84 : 180,
              height: compact ? 64 : 100,
              objectFit: 'cover',
              borderRadius: 8,
              border: '1px solid var(--adm-border, #e5e7eb)',
              background: '#faf7f3'
            }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="pro-btn pro-btn-secondary pro-btn-sm" onClick={() => inputRef.current?.click()}>
              <Upload size={13} /> Replace
            </button>
            <button
              type="button"
              className="pro-btn pro-btn-sm"
              style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,.3)', background: 'transparent' }}
              onClick={() => onChange('')}
            >
              <Trash2 size={13} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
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
          style={{
            border: '1.5px dashed var(--adm-border, #d1d5db)',
            borderRadius: 10,
            padding: compact ? '12px 14px' : '18px 16px',
            background: '#faf7f3',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: 'var(--adm-text-secondary, #6b7280)',
            fontSize: '.84rem'
          }}
        >
          <ImagePlus size={18} />
          <span>{emptyLabel}</span>
        </div>
      )}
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
  );
}

export default function RegistrationFormAdmin({ onNotify, onNewCountChange }) {
  const [subTab, setSubTab] = useState('builder'); // 'builder' | 'preview' | 'responses'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [form, setForm] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [lightboxImg, setLightboxImg] = useState('');

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/registeration';
    return `${window.location.origin}/registeration`;
  }, []);

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onNotify) onNotify(msg, type);
    },
    [onNotify]
  );

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/registration-form/admin');
      const out = await res.json();
      if (res.ok && out?.success && out.data) {
        setForm(out.data.form);
        const list = Array.isArray(out.data.submissions) ? out.data.submissions : [];
        setSubmissions(list);
        if (onNewCountChange) {
          onNewCountChange(list.filter((s) => s.status === 'new').length);
        }
      } else {
        notify(out?.message || 'Could not load registration form.', 'error');
      }
    } catch {
      notify('Could not reach the studio server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, onNewCountChange]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleSave = async () => {
    if (!form || saving) return;
    if (!String(form.title || '').trim()) {
      notify('Please enter a form title.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await adminFetch('/api/registration-form/admin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.success && out.data) {
        setForm(out.data);
        notify('Registration form saved & published to /registeration!', 'success');
      } else {
        notify(out.message || 'Could not save registration form.', 'error');
      }
    } catch {
      notify('Could not reach the studio server.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addField = (type = 'text') => {
    const preset = FIELD_TYPES.find((t) => t.value === type) || FIELD_TYPES[0];
    const id = `field_${Date.now().toString(36)}`;
    const newField = {
      id,
      label: preset.label,
      type,
      placeholder: '',
      helperText: '',
      required: false,
      options: CHOICE_TYPES.has(type) ? ['Option 1', 'Option 2'] : [],
      imageUrl: ''
    };
    setForm((prev) => ({
      ...prev,
      fields: [...(prev?.fields || []), newField]
    }));
  };

  const updateField = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      fields: (prev.fields || []).map((f, i) => (i === idx ? { ...f, ...patch } : f))
    }));
  };

  const moveField = (idx, dir) => {
    setForm((prev) => {
      const list = [...(prev.fields || [])];
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= list.length) return prev;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return { ...prev, fields: list };
    });
  };

  const removeField = (idx) => {
    setForm((prev) => ({
      ...prev,
      fields: (prev.fields || []).filter((_, i) => i !== idx)
    }));
  };

  const updatePayment = (patch) => {
    setForm((prev) => ({
      ...prev,
      payment: { ...(prev?.payment || {}), ...patch }
    }));
  };

  const copyFormLink = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      notify('Copied /registeration link!', 'success');
      setTimeout(() => setCopiedLink(false), 2000);
    }).catch(() => {});
  };

  const updateSubmissionStatus = async (id, status) => {
    try {
      const res = await adminFetch(`/api/registration-form/admin/submissions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.success) {
        setSubmissions((prev) => {
          const next = prev.map((s) => (s._id === id ? { ...s, status } : s));
          if (onNewCountChange) onNewCountChange(next.filter((s) => s.status === 'new').length);
          return next;
        });
        notify(`Status marked as ${status}.`, 'success');
      }
    } catch {
      notify('Could not update response status.', 'error');
    }
  };

  const deleteSubmission = async (id) => {
    if (!window.confirm('Delete this registration response permanently?')) return;
    try {
      const res = await adminFetch(`/api/registration-form/admin/submissions/${id}`, { method: 'DELETE' });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.success) {
        setSubmissions((prev) => {
          const next = prev.filter((s) => s._id !== id);
          if (onNewCountChange) onNewCountChange(next.filter((s) => s.status === 'new').length);
          return next;
        });
        notify('Response deleted.', 'success');
      }
    } catch {
      notify('Could not delete response.', 'error');
    }
  };

  const filteredSubmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      const ansText = (s.answers || [])
        .map((a) => `${a.label || ''} ${Array.isArray(a.value) ? a.value.join(', ') : a.value || ''}`)
        .join(' ')
        .toLowerCase();
      return ansText.includes(q);
    });
  }, [submissions, search, statusFilter]);

  const exportCsv = () => {
    if (filteredSubmissions.length === 0) return;
    const allLabels = [];
    const seen = new Set();
    (form?.fields || []).forEach((f) => {
      if (!seen.has(f.label)) {
        seen.add(f.label);
        allLabels.push(f.label);
      }
    });
    filteredSubmissions.forEach((s) => {
      (s.answers || []).forEach((a) => {
        if (a.label && !seen.has(a.label)) {
          seen.add(a.label);
          allLabels.push(a.label);
        }
      });
    });

    const esc = (v) => {
      const str = Array.isArray(v) ? v.join('; ') : String(v ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const header = ['Submitted At', 'Status', ...allLabels, 'Payment Screenshot'].map(esc).join(',');
    const lines = filteredSubmissions.map((s) => {
      const byLabel = new Map((s.answers || []).map((a) => [a.label, a.value]));
      const row = [
        s.createdAt ? new Date(s.createdAt).toLocaleString('en-IN') : '',
        s.status || 'new',
        ...allLabels.map((lbl) => byLabel.get(lbl) ?? ''),
        s.paymentScreenshot || ''
      ];
      return row.map(esc).join(',');
    });

    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nilaviee-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="pro-card" style={{ padding: 48, textAlign: 'center' }}>
        <Loader2 size={26} className="spin" />
        <p style={{ marginTop: 10, color: 'var(--adm-text-secondary)' }}>Loading Form Registration builder…</p>
      </div>
    );
  }

  if (!form) return null;

  return (
    <div className="rfa-wrap">
      <div className="rfa-topbar">
        <div className="rfa-subtabs">
          <button
            type="button"
            className={`rfa-tab ${subTab === 'builder' ? 'is-active' : ''}`}
            onClick={() => setSubTab('builder')}
          >
            <Pencil size={14} /> Form Builder
          </button>
          <button
            type="button"
            className={`rfa-tab ${subTab === 'preview' ? 'is-active' : ''}`}
            onClick={() => setSubTab('preview')}
          >
            <Eye size={14} /> Live Preview
          </button>
          <button
            type="button"
            className={`rfa-tab ${subTab === 'responses' ? 'is-active' : ''}`}
            onClick={() => setSubTab('responses')}
          >
            <Inbox size={14} /> Responses ({submissions.length})
          </button>
        </div>

        <div className="rfa-actions">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '.82rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.isActive !== false}
              onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
            />
            <span>{form.isActive !== false ? 'Form Open' : 'Form Closed'}</span>
          </label>
          <button type="button" className="pro-btn pro-btn-secondary pro-btn-sm" onClick={copyFormLink}>
            {copiedLink ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedLink ? 'Copied' : 'Copy /registeration Link'}</span>
          </button>
          <a
            href="/registeration"
            target="_blank"
            rel="noopener noreferrer"
            className="pro-btn pro-btn-secondary pro-btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <ExternalLink size={13} />
            <span>Open Page</span>
          </a>
          <button type="button" className="pro-btn pro-btn-gold pro-btn-sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 size={13} className="spin" /> : <Save size={13} />}
            <span>{saving ? 'Saving…' : 'Save Form'}</span>
          </button>
        </div>
      </div>

      {subTab === 'builder' && (
        <>
          {/* 1. Banner & Header Details */}
          <div className="pro-card">
            <div className="pro-card-header">
              <div className="pro-card-title-group">
                <ClipboardList size={18} style={{ color: 'var(--adm-accent)' }} />
                <div>
                  <h3>Header, Top Banner &amp; Submit Button</h3>
                  <p>Customize the banner image, heading, button label, and messages shown on /registeration</p>
                </div>
              </div>
            </div>
            <div className="pro-card-body" style={{ display: 'grid', gap: 14 }}>
              <AdminImageBox
                label="Top Banner Image (Optional)"
                emptyLabel="Click or drop a top banner image for the form"
                value={form.bannerImage || ''}
                onChange={(bannerImage) => setForm((prev) => ({ ...prev, bannerImage }))}
              />

              <div className="rfa-grid-2">
                <label className="pro-form-group" style={{ margin: 0 }}>
                  <span>Form Title</span>
                  <input
                    type="text"
                    className="pro-input"
                    value={form.title || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Bridal & Aesthetic Workshop Registration"
                  />
                </label>
                <label className="pro-form-group" style={{ margin: 0 }}>
                  <span>Submit Button Text</span>
                  <input
                    type="text"
                    className="pro-input"
                    value={form.submitButtonText || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, submitButtonText: e.target.value }))}
                    placeholder="Submit Registration"
                  />
                </label>
              </div>

              <label className="pro-form-group" style={{ margin: 0 }}>
                <span>Form Description / Instructions</span>
                <textarea
                  rows={2}
                  className="pro-input"
                  style={{ height: 'auto', paddingTop: 10 }}
                  value={form.subtitle || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                  placeholder="Share schedule, fees, or general instructions for applicants"
                />
              </label>

              <div className="rfa-grid-2">
                <label className="pro-form-group" style={{ margin: 0 }}>
                  <span>Success Message (after submission)</span>
                  <input
                    type="text"
                    className="pro-input"
                    value={form.successMessage || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, successMessage: e.target.value }))}
                  />
                </label>
                <label className="pro-form-group" style={{ margin: 0 }}>
                  <span>Closed Message (when form is turned off)</span>
                  <input
                    type="text"
                    className="pro-input"
                    value={form.closedMessage || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, closedMessage: e.target.value }))}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 2. Dynamic Form Fields */}
          <div className="pro-card">
            <div className="pro-card-header">
              <div className="pro-card-title-group">
                <Plus size={18} style={{ color: 'var(--adm-accent)' }} />
                <div>
                  <h3>Form Questions &amp; Fields ({(form.fields || []).length})</h3>
                  <p>Add as many fields as you need, rename labels, mark required, or attach an image to any question</p>
                </div>
              </div>
            </div>
            <div className="pro-card-body" style={{ display: 'grid', gap: 14 }}>
              <div className="rfa-field-list">
                {(form.fields || []).map((field, idx) => (
                  <div key={field.id || idx} className="rfa-field-row">
                    <div className="rfa-field-head">
                      <span style={{ fontWeight: 700, fontSize: '.84rem', color: '#351044' }}>
                        Question {idx + 1}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '.8rem', fontWeight: 600, marginRight: 6, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(field.required)}
                            onChange={(e) => updateField(idx, { required: e.target.checked })}
                          />
                          Required
                        </label>
                        <button
                          type="button"
                          className="pro-btn pro-btn-secondary pro-btn-sm"
                          disabled={idx === 0}
                          onClick={() => moveField(idx, -1)}
                          title="Move up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="pro-btn pro-btn-secondary pro-btn-sm"
                          disabled={idx === (form.fields || []).length - 1}
                          onClick={() => moveField(idx, 1)}
                          title="Move down"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className="pro-btn pro-btn-sm"
                          style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,.3)', background: 'transparent' }}
                          onClick={() => removeField(idx)}
                          title="Delete field"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="rfa-grid-2">
                      <label className="pro-form-group" style={{ margin: 0 }}>
                        <span>Field Name / Question Label</span>
                        <input
                          type="text"
                          className="pro-input"
                          value={field.label || ''}
                          onChange={(e) => updateField(idx, { label: e.target.value })}
                          placeholder="e.g. Full Name, Course Selection"
                        />
                      </label>
                      <label className="pro-form-group" style={{ margin: 0 }}>
                        <span>Field Type</span>
                        <select
                          className="pro-input"
                          value={field.type || 'text'}
                          onChange={(e) => {
                            const nextType = e.target.value;
                            const patch = { type: nextType };
                            if (CHOICE_TYPES.has(nextType) && (!field.options || field.options.length === 0)) {
                              patch.options = ['Option 1', 'Option 2'];
                            }
                            updateField(idx, patch);
                          }}
                        >
                          {FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="rfa-grid-2">
                      <label className="pro-form-group" style={{ margin: 0 }}>
                        <span>Placeholder</span>
                        <input
                          type="text"
                          className="pro-input"
                          value={field.placeholder || ''}
                          onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                          placeholder="Optional hint inside input"
                        />
                      </label>
                      <label className="pro-form-group" style={{ margin: 0 }}>
                        <span>Helper Description</span>
                        <input
                          type="text"
                          className="pro-input"
                          value={field.helperText || ''}
                          onChange={(e) => updateField(idx, { helperText: e.target.value })}
                          placeholder="Optional note below question"
                        />
                      </label>
                    </div>

                    {CHOICE_TYPES.has(field.type) && (
                      <label className="pro-form-group" style={{ margin: 0 }}>
                        <span>Options (one per line or comma-separated)</span>
                        <textarea
                          rows={2}
                          className="pro-input"
                          style={{ height: 'auto', paddingTop: 8 }}
                          value={(field.options || []).join('\n')}
                          onChange={(e) => {
                            const opts = e.target.value
                              .split(/\n|,/)
                              .map((s) => s.trim())
                              .filter(Boolean);
                            updateField(idx, { options: opts });
                          }}
                          placeholder="Option 1&#10;Option 2"
                        />
                      </label>
                    )}

                    <AdminImageBox
                      compact
                      label="Attach Reference Image to This Question (Optional)"
                      emptyLabel="Optional: click or drop an image to show inside this question"
                      value={field.imageUrl || ''}
                      onChange={(imageUrl) => updateField(idx, { imageUrl })}
                    />
                  </div>
                ))}
              </div>

              <div className="rfa-add-bar">
                <span style={{ width: '100%', fontSize: '.8rem', fontWeight: 600, color: '#351044' }}>
                  Add New Field:
                </span>
                {FIELD_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className="pro-btn pro-btn-secondary pro-btn-sm"
                    onClick={() => addField(t.value)}
                  >
                    <Plus size={13} /> {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Optional QR & Payment Screenshot Section */}
          <div className="pro-card">
            <div className="pro-card-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: 10 }}>
                <div className="pro-card-title-group">
                  <QrCode size={18} style={{ color: 'var(--adm-accent)' }} />
                  <div>
                    <h3>Payment QR Code &amp; Screenshot Upload</h3>
                    <p>Optionally display a UPI QR code and collect a payment screenshot from registrants</p>
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '.84rem', fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.payment?.enabled)}
                    onChange={(e) => updatePayment({ enabled: e.target.checked })}
                  />
                  Enable Payment / QR Section
                </label>
              </div>
            </div>
            {form.payment?.enabled && (
              <div className="pro-card-body" style={{ display: 'grid', gap: 14 }}>
                <div className="rfa-grid-2">
                  <label className="pro-form-group" style={{ margin: 0 }}>
                    <span>Payment Section Title</span>
                    <input
                      type="text"
                      className="pro-input"
                      value={form.payment?.title || ''}
                      onChange={(e) => updatePayment({ title: e.target.value })}
                    />
                  </label>
                  <label className="pro-form-group" style={{ margin: 0 }}>
                    <span>Amount Badge (Optional, e.g. ₹499)</span>
                    <input
                      type="text"
                      className="pro-input"
                      value={form.payment?.amountLabel || ''}
                      onChange={(e) => updatePayment({ amountLabel: e.target.value })}
                      placeholder="₹499"
                    />
                  </label>
                </div>

                <div className="rfa-grid-2">
                  <label className="pro-form-group" style={{ margin: 0 }}>
                    <span>UPI ID (Optional, copy button shown to users)</span>
                    <input
                      type="text"
                      className="pro-input"
                      value={form.payment?.upiId || ''}
                      onChange={(e) => updatePayment({ upiId: e.target.value })}
                      placeholder="yourstudio@okicici"
                    />
                  </label>
                  <label className="pro-form-group" style={{ margin: 0 }}>
                    <span>Screenshot Field Label</span>
                    <input
                      type="text"
                      className="pro-input"
                      value={form.payment?.screenshotLabel || ''}
                      onChange={(e) => updatePayment({ screenshotLabel: e.target.value })}
                    />
                  </label>
                </div>

                <label className="pro-form-group" style={{ margin: 0 }}>
                  <span>Payment Instructions</span>
                  <textarea
                    rows={2}
                    className="pro-input"
                    style={{ height: 'auto', paddingTop: 10 }}
                    value={form.payment?.instructions || ''}
                    onChange={(e) => updatePayment({ instructions: e.target.value })}
                  />
                </label>

                <AdminImageBox
                  label="QR Code Image"
                  emptyLabel="Click or drop your UPI QR code image here"
                  value={form.payment?.qrImage || ''}
                  onChange={(qrImage) => updatePayment({ qrImage })}
                />

                <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '.84rem', fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={form.payment?.allowScreenshot !== false}
                      onChange={(e) => updatePayment({ allowScreenshot: e.target.checked })}
                    />
                    Allow customer to upload payment screenshot
                  </label>
                  {form.payment?.allowScreenshot !== false && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '.84rem', fontWeight: 600, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(form.payment?.requireScreenshot)}
                        onChange={(e) => updatePayment({ requireScreenshot: e.target.checked })}
                      />
                      Make payment screenshot required
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {subTab === 'preview' && (
        <div className="rf-page" style={{ borderRadius: 12, border: '1px solid var(--adm-border, #e5e7eb)' }}>
          <RegistrationFormView form={form} previewMode />
        </div>
      )}

      {subTab === 'responses' && (
        <div className="pro-card">
          <div className="pro-card-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: '#888' }} />
                  <input
                    type="text"
                    className="pro-input"
                    style={{ paddingLeft: 30, minWidth: 220 }}
                    placeholder="Search responses…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="pro-input"
                  style={{ width: 'auto' }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Status ({submissions.length})</option>
                  <option value="new">New</option>
                  <option value="verified">Verified</option>
                  <option value="contacted">Contacted</option>
                </select>
              </div>
              <button
                type="button"
                className="pro-btn pro-btn-secondary pro-btn-sm"
                disabled={filteredSubmissions.length === 0}
                onClick={exportCsv}
              >
                <Download size={13} /> Export CSV
              </button>
            </div>
          </div>

          <div className="pro-card-body" style={{ display: 'grid', gap: 12 }}>
            {filteredSubmissions.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--adm-text-secondary)', padding: 28 }}>
                No registration responses yet. Share <code>{shareUrl}</code> with clients.
              </p>
            ) : (
              filteredSubmissions.map((sub) => (
                <div key={sub._id} className="rfa-resp-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <span style={{ fontSize: '.78rem', color: 'var(--adm-text-secondary)' }}>
                      Submitted {sub.createdAt ? new Date(sub.createdAt).toLocaleString('en-IN') : ''}
                    </span>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <select
                        className="pro-input"
                        style={{ height: 32, width: 'auto', fontSize: '.8rem' }}
                        value={sub.status || 'new'}
                        onChange={(e) => updateSubmissionStatus(sub._id, e.target.value)}
                      >
                        <option value="new">New</option>
                        <option value="verified">Verified</option>
                        <option value="contacted">Contacted</option>
                      </select>
                      <button
                        type="button"
                        className="pro-btn pro-btn-sm"
                        style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,.3)', background: 'transparent' }}
                        onClick={() => deleteSubmission(sub._id)}
                        title="Delete response"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="rfa-resp-grid">
                    {(sub.answers || []).map((ans, i) => (
                      <div key={i} className="rfa-resp-item">
                        <small>{ans.label}</small>
                        {ans.type === 'image' && ans.value ? (
                          <button type="button" className="rfa-thumb-btn" onClick={() => setLightboxImg(ans.value)}>
                            <img src={ans.value} alt={ans.label} />
                            <span style={{ fontSize: '.76rem', paddingRight: 6 }}>View image</span>
                          </button>
                        ) : (
                          <span>
                            {Array.isArray(ans.value)
                              ? ans.value.join(', ') || '—'
                              : String(ans.value || '—')}
                          </span>
                        )}
                      </div>
                    ))}

                    {sub.paymentScreenshot && (
                      <div className="rfa-resp-item">
                        <small>Payment Screenshot</small>
                        <button type="button" className="rfa-thumb-btn" onClick={() => setLightboxImg(sub.paymentScreenshot)}>
                          <img src={sub.paymentScreenshot} alt="Payment Screenshot" />
                          <span style={{ fontSize: '.76rem', paddingRight: 6 }}>View receipt</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {lightboxImg && (
        <div className="pro-modal-backdrop" onClick={() => setLightboxImg('')}>
          <div
            className="pro-modal-card"
            style={{ maxWidth: 640, padding: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <b>Uploaded Image</b>
              <button type="button" className="pro-modal-close" onClick={() => setLightboxImg('')} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <img src={lightboxImg} alt="Uploaded proof" style={{ width: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 8 }} />
          </div>
        </div>
      )}
    </div>
  );
}
