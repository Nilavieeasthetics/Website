import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus, X, Pencil, Eye, Copy, Trash2, Lock, Unlock, Globe, EyeOff, Download, Search, Loader2, ImagePlus, MessageCircle, GraduationCap
} from 'lucide-react';
import { adminFetch } from '../lib/api';
import { openWhatsApp } from '../lib/whatsapp';
import {
  STATUS_LABELS, REG_STATUS_LABELS, formatPrice, formatDate, registrationReplyMessage
} from '../lib/workshops';

const WS_STATUS_OPTIONS = [
  ['upcoming', 'Upcoming (registration not open yet)'],
  ['registration_open', 'Registration open'],
  ['registration_closed', 'Registration closed'],
  ['completed', 'Completed']
];

const EMPTY = {
  title: '', slug: '', category: '', shortDescription: '', description: '', coverImage: '', galleryImages: [],
  date: '', startTime: '', endTime: '', duration: '', registrationDeadline: '',
  deliveryType: 'offline',
  venue: { name: '', address: '', city: '', mapsUrl: '' },
  online: { platform: '', sessionInfo: '', joiningInstructions: '', meetingLink: '' },
  fee: '', offerFee: '', earlyBirdFee: '', earlyBirdUntil: '',
  maxParticipants: '', showSeats: false,
  learningModules: [], requirementsText: '', highlightsText: '', inclusionsText: '', faqs: [],
  status: 'upcoming', published: false, featured: false
};

const lines = (t) => String(t || '').split('\n').map((s) => s.trim()).filter(Boolean);

// Downscale in the browser so uploads stay small whether or not Cloudinary is configured
function fileToDataUrl(file, max = 1600) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Please choose an image file.')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => {
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') { resolve(reader.result); return; }
      const img = new Image();
      img.onerror = () => reject(new Error('Could not read the image.'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.84));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function toForm(w) {
  return {
    ...EMPTY, ...w,
    fee: w.fee || '', offerFee: w.offerFee || '', earlyBirdFee: w.earlyBirdFee || '', maxParticipants: w.maxParticipants || '',
    venue: { ...EMPTY.venue, ...(w.venue || {}) },
    online: { ...EMPTY.online, ...(w.online || {}) },
    galleryImages: w.galleryImages || [],
    learningModules: (w.learningModules || []).map((m) => ({ ...m })),
    faqs: (w.faqs || []).map((f) => ({ ...f })),
    requirementsText: (w.requirements || []).join('\n'),
    highlightsText: (w.highlights || []).join('\n'),
    inclusionsText: (w.inclusions || []).join('\n')
  };
}

function toPayload(f) {
  const { requirementsText, highlightsText, inclusionsText, id, _id, registrations, seatsLeft, publicStatus, seatsTaken, createdAt, updatedAt, __v, ...rest } = f;
  return {
    ...rest,
    requirements: lines(requirementsText), highlights: lines(highlightsText), inclusions: lines(inclusionsText),
    fee: Number(f.fee) || 0, offerFee: Number(f.offerFee) || 0, earlyBirdFee: Number(f.earlyBirdFee) || 0,
    maxParticipants: Number(f.maxParticipants) || 0
  };
}

const badge = (status) => (
  <span className={`wsa-badge wsa-${status}`}>{STATUS_LABELS[status] || REG_STATUS_LABELS[status] || status}</span>
);

export default function WorkshopsAdmin({ onCountChange }) {
  const [view, setView] = useState('workshops');
  const [workshops, setWorkshops] = useState([]);
  const [regs, setRegs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null); // form object | null
  const [detail, setDetail] = useState(null);   // registration | null
  const [filters, setFilters] = useState({ search: '', workshop: '', status: 'all', from: '', to: '' });

  const flash = (type, text) => { setNotice({ type, text }); setTimeout(() => setNotice(null), 5000); };

  const loadWorkshops = useCallback(async () => {
    const res = await adminFetch('/api/workshops/admin/list');
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) setWorkshops(data.data); else flash('error', data.message || 'Could not load workshops.');
  }, []);

  const buildQuery = useCallback((extra = {}) => {
    const p = new URLSearchParams();
    Object.entries({ ...filters, ...extra }).forEach(([k, v]) => { if (v && v !== 'all') p.set(k, v); });
    return p.toString();
  }, [filters]);

  const loadRegs = useCallback(async () => {
    const res = await adminFetch(`/api/workshops/admin/registrations?${buildQuery()}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setRegs(data.data);
      if (onCountChange && typeof data.newCount === 'number') onCountChange(data.newCount);
    } else flash('error', data.message || 'Could not load registrations.');
  }, [buildQuery, onCountChange]);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadWorkshops(), loadRegs()]).catch(() => flash('error', 'Could not reach the server.')).finally(() => setLoading(false));
  }, [loadWorkshops, loadRegs]);

  /* ---- workshop actions ---- */
  const patchWorkshop = async (w, body, okText) => {
    const res = await adminFetch(`/api/workshops/admin/${w.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) { flash('success', okText); loadWorkshops(); } else flash('error', data.message || 'Update failed.');
  };
  const duplicate = async (w) => {
    const res = await adminFetch(`/api/workshops/admin/${w.id}/duplicate`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) { flash('success', 'Copy created as a draft.'); loadWorkshops(); } else flash('error', data.message || 'Could not duplicate.');
  };
  const remove = async (w) => {
    if (!window.confirm(`Delete “${w.title}”? This cannot be undone.`)) return;
    let res = await adminFetch(`/api/workshops/admin/${w.id}`, { method: 'DELETE' });
    let data = await res.json().catch(() => ({}));
    if (res.status === 409 && data.code === 'HAS_REGISTRATIONS') {
      if (!window.confirm(`${data.message}\n\nDelete the workshop and all its registrations permanently?`)) return;
      res = await adminFetch(`/api/workshops/admin/${w.id}?force=true`, { method: 'DELETE' });
      data = await res.json().catch(() => ({}));
    }
    if (res.ok && data.success) { flash('success', 'Workshop deleted.'); loadWorkshops(); loadRegs(); } else flash('error', data.message || 'Could not delete.');
  };

  const exportCsv = async () => {
    const res = await adminFetch(`/api/workshops/admin/registrations?${buildQuery({ format: 'csv' })}`);
    if (!res.ok) { flash('error', 'Export failed.'); return; }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url; a.download = 'workshop-registrations.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const workshopOptions = useMemo(() => workshops.map((w) => [w.id, w.title]), [workshops]);

  return (
    <div className="wsa">
      {notice && <div className={`wsa-notice wsa-notice-${notice.type}`} role="status">{notice.text}</div>}

      <div className="wsa-tabs" role="tablist">
        <button role="tab" aria-selected={view === 'workshops'} className={view === 'workshops' ? 'is-active' : ''} onClick={() => setView('workshops')}>
          <GraduationCap size={15} /> Workshops ({workshops.length})
        </button>
        <button role="tab" aria-selected={view === 'registrations'} className={view === 'registrations' ? 'is-active' : ''} onClick={() => setView('registrations')}>
          <MessageCircle size={15} /> Registrations ({regs.length})
        </button>
      </div>

      {view === 'workshops' && (
        <div className="pro-table-container">
          <div className="pro-table-toolbar">
            <span style={{ fontSize: '.84rem', fontWeight: 600 }}>All workshops</span>
            <button className="pro-btn pro-btn-gold pro-btn-sm" onClick={() => setEditing({ ...EMPTY })}><Plus size={14} /><span>New Workshop</span></button>
          </div>
          <div className="pro-table-responsive">
            <table className="pro-table">
              <thead>
                <tr><th>Workshop</th><th>Date</th><th>Format</th><th>Fee</th><th>Registrations</th><th>Seats left</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {workshops.map((w) => (
                  <tr key={w.id}>
                    <td>
                      <b style={{ fontSize: '.86rem' }}>{w.title}</b>
                      <div className="wsa-sub">{w.published ? 'Published' : 'Draft'}{w.featured ? ' · Featured' : ''}</div>
                    </td>
                    <td>{formatDate(w.date) || '—'}</td>
                    <td>{w.deliveryType === 'online' ? 'Online' : 'Offline'}</td>
                    <td>{w.fee ? formatPrice(w.offerFee > 0 && w.offerFee < w.fee ? w.offerFee : w.fee) : '—'}</td>
                    <td>{w.registrations}</td>
                    <td>{w.seatsLeft === null ? '∞' : w.seatsLeft}</td>
                    <td>{badge(w.publicStatus)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="wsa-actions">
                        <a className={`pro-btn-action ${w.published ? '' : 'is-disabled'}`} href={w.published ? `/workshops/${w.slug}` : undefined} target="_blank" rel="noopener noreferrer" title={w.published ? 'View public page' : 'Publish to view the public page'} aria-disabled={!w.published}><Eye size={13} /><span>View</span></a>
                        <button className="pro-btn-action" onClick={() => setEditing(toForm(w))}><Pencil size={13} /><span>Edit</span></button>
                        <button className="pro-btn-action" onClick={() => patchWorkshop(w, { published: !w.published }, w.published ? 'Workshop unpublished.' : 'Workshop published.')}>
                          {w.published ? <EyeOff size={13} /> : <Globe size={13} />}<span>{w.published ? 'Unpublish' : 'Publish'}</span>
                        </button>
                        {w.status === 'registration_open'
                          ? <button className="pro-btn-action" onClick={() => patchWorkshop(w, { status: 'registration_closed' }, 'Registration closed.')}><Lock size={13} /><span>Close</span></button>
                          : w.status !== 'completed' && <button className="pro-btn-action" onClick={() => patchWorkshop(w, { status: 'registration_open' }, 'Registration opened.')}><Unlock size={13} /><span>Open</span></button>}
                        <button className="pro-btn-action" onClick={() => duplicate(w)} title="Duplicate"><Copy size={13} /></button>
                        <button className="pro-btn-action delete" onClick={() => remove(w)} title="Delete"><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && workshops.length === 0 && (
                  <tr><td colSpan="8" className="pro-table-empty"><GraduationCap size={32} /><h4>No workshops yet</h4><p>Create your first workshop. It appears on the website once published.</p></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'registrations' && (
        <div className="pro-table-container">
          <div className="pro-table-toolbar wsa-filters">
            <label className="wsa-search"><Search size={14} /><input className="pro-input" placeholder="Search name, WhatsApp or email" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} aria-label="Search registrations" /></label>
            <select className="pro-select" value={filters.workshop} onChange={(e) => setFilters({ ...filters, workshop: e.target.value })} aria-label="Filter by workshop">
              <option value="">All workshops</option>{workshopOptions.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
            </select>
            <select className="pro-select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} aria-label="Filter by status">
              <option value="all">All statuses</option>{Object.entries(REG_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input className="pro-input wsa-date" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} aria-label="Registered from" />
            <input className="pro-input wsa-date" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} aria-label="Registered to" />
            <button className="pro-btn pro-btn-secondary pro-btn-sm" onClick={exportCsv}><Download size={14} /><span>Export CSV</span></button>
          </div>
          <div className="pro-table-responsive">
            <table className="pro-table">
              <thead><tr><th>Participant</th><th>WhatsApp</th><th>Email</th><th>Workshop</th><th>Registered</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {regs.map((r) => (
                  <tr key={r.id} className="clickable" onClick={() => setDetail(r)}>
                    <td><b style={{ fontSize: '.86rem' }}>{r.participantName}</b></td>
                    <td>{r.whatsappNumber}</td>
                    <td>{r.email || '—'}</td>
                    <td>{r.workshopTitle}</td>
                    <td>{formatDate(String(r.registeredAt).slice(0, 10))}</td>
                    <td>{badge(r.registrationStatus)}</td>
                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <button className="pro-btn-action wa" onClick={() => setDetail(r)}><MessageCircle size={13} /><span>Contact via WhatsApp</span></button>
                    </td>
                  </tr>
                ))}
                {!loading && regs.length === 0 && (
                  <tr><td colSpan="7" className="pro-table-empty"><MessageCircle size={32} /><h4>No registrations found</h4><p>New workshop registrations will appear here.</p></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && <WorkshopForm initial={editing} onClose={() => setEditing(null)} onSaved={(msg) => { setEditing(null); flash('success', msg); loadWorkshops(); }} />}
      {detail && <RegistrationModal reg={detail} onClose={() => setDetail(null)} onChanged={(updated) => { setDetail(updated); loadRegs(); loadWorkshops(); }} onError={(m) => flash('error', m)} />}
    </div>
  );
}

/* ------------------------- registration modal ------------------------ */

function RegistrationModal({ reg, onClose, onChanged, onError }) {
  const [message, setMessage] = useState(() => registrationReplyMessage(reg, reg.workshopTitle));
  const [markContacted, setMarkContacted] = useState(reg.registrationStatus === 'new' || reg.registrationStatus === 'pending');
  const [notes, setNotes] = useState(reg.adminNotes || '');
  const [busy, setBusy] = useState(false);

  const update = async (body) => {
    setBusy(true);
    try {
      const res = await adminFetch(`/api/workshops/admin/registrations/${reg.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) { onChanged({ ...reg, ...data.data }); return true; }
      onError(data.message || 'Update failed.');
    } finally { setBusy(false); }
    return false;
  };

  // WhatsApp is opened by an explicit admin click. We cannot know it was delivered,
  // so the only status change offered is "Contacted", and only if the admin ticks it.
  const sendWhatsApp = async () => {
    openWhatsApp(reg.whatsappNumber, message);
    if (markContacted && reg.registrationStatus !== 'contacted' && reg.registrationStatus !== 'confirmed') await update({ registrationStatus: 'contacted' });
  };

  const rows = [
    ['WhatsApp', reg.whatsappNumber], ['Email', reg.email || '—'], ['Workshop', reg.workshopTitle],
    ['Registered', new Date(reg.registeredAt).toLocaleString('en-IN')],
    ['Contacted', reg.contactedAt ? new Date(reg.contactedAt).toLocaleString('en-IN') : '—'],
    ['Confirmed', reg.confirmedAt ? new Date(reg.confirmedAt).toLocaleString('en-IN') : '—']
  ];

  return (
    <div className="pro-modal-backdrop" onClick={onClose}>
      <div className="pro-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Registration details">
        <div className="pro-modal-header">
          <div><h3>{reg.participantName}</h3><p>{reg.workshopTitle}</p></div>
          <button className="pro-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="pro-modal-body">
          <dl className="wsa-dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {reg.additionalMessage && <div className="wsa-quote"><b>Participant’s message</b><p>{reg.additionalMessage}</p></div>}

          <div className="pro-form-group">
            <label className="pro-form-label" htmlFor="wsa-status">Registration status</label>
            <select id="wsa-status" className="pro-select" value={reg.registrationStatus} disabled={busy} onChange={(e) => update({ registrationStatus: e.target.value })}>
              {Object.entries(REG_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <p className="wsa-hint">Registrations are never confirmed automatically. Set “Confirmed” after you have spoken to the participant.</p>
          </div>

          <div className="pro-form-group">
            <label className="pro-form-label" htmlFor="wsa-msg">WhatsApp message (editable)</label>
            <textarea id="wsa-msg" className="pro-input" rows={8} value={message} onChange={(e) => setMessage(e.target.value)} />
            <label className="wsa-check"><input type="checkbox" checked={markContacted} onChange={(e) => setMarkContacted(e.target.checked)} /> Mark as “Contacted” when I open WhatsApp</label>
            <p className="wsa-hint">This opens WhatsApp with the message ready. You send it yourself; delivery is not tracked.</p>
          </div>

          <div className="pro-form-group">
            <label className="pro-form-label" htmlFor="wsa-notes">Internal notes</label>
            <textarea id="wsa-notes" className="pro-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (reg.adminNotes || '') && update({ adminNotes: notes })} />
          </div>
        </div>
        <div className="pro-modal-footer">
          <button className="pro-btn pro-btn-secondary" onClick={onClose}>Close</button>
          <button className="pro-btn pro-btn-gold" onClick={sendWhatsApp} disabled={busy || !message.trim()}><MessageCircle size={15} /><span>CONTACT VIA WHATSAPP</span></button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- workshop form -------------------------- */

// Module-level so inputs keep focus between keystrokes
function Field({ label, children, hint }) {
  return (<div className="pro-form-group"><label className="pro-form-label">{label}</label>{children}{hint && <p className="wsa-hint">{hint}</p>}</div>);
}

function WorkshopForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isEdit = Boolean(initial.id);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setIn = (g, k) => (e) => setF((p) => ({ ...p, [g]: { ...p[g], [k]: e.target.value } }));

  const pickImage = async (file, apply) => {
    try { apply(await fileToDataUrl(file)); } catch (e) { setError(e.message); }
  };
  const updateItem = (key, i, patch) => setF((p) => ({ ...p, [key]: p[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    if (!f.title.trim()) { setError('Please enter a workshop title.'); return; }
    setSaving(true);
    try {
      const res = await adminFetch(isEdit ? `/api/workshops/admin/${initial.id}` : '/api/workshops/admin', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(toPayload(f))
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) onSaved(isEdit ? 'Workshop updated.' : 'Workshop created.');
      else setError(data.message || 'Could not save the workshop.');
    } catch { setError('Could not reach the server.'); } finally { setSaving(false); }
  };

  return (
    <div className="pro-modal-backdrop" onClick={onClose}>
      <div className="pro-modal-card wsa-form-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit workshop' : 'New workshop'}>
        <div className="pro-modal-header">
          <div><h3>{isEdit ? 'Edit Workshop' : 'New Workshop'}</h3><p>Published workshops appear on the website automatically.</p></div>
          <button className="pro-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="pro-modal-body wsa-form-body">
            <h4 className="wsa-sec">Basic information</h4>
            <div className="pro-form-row">
              <Field label="Title *"><input className="pro-input" value={f.title} onChange={set('title')} required /></Field>
              <Field label="Slug" hint="Used in the web address. Leave blank to generate it."><input className="pro-input" value={f.slug} onChange={set('slug')} placeholder="saree-draping-workshop" /></Field>
            </div>
            <div className="pro-form-row">
              <Field label="Category"><input className="pro-input" value={f.category} onChange={set('category')} placeholder="e.g. Saree Draping" /></Field>
              <Field label="Duration"><input className="pro-input" value={f.duration} onChange={set('duration')} placeholder="e.g. 3 hours" /></Field>
            </div>
            <Field label="Short description"><textarea className="pro-input" rows={2} maxLength={400} value={f.shortDescription} onChange={set('shortDescription')} /></Field>
            <Field label="Full description"><textarea className="pro-input" rows={5} value={f.description} onChange={set('description')} /></Field>
            <Field label="Cover image">
              <div className="wsa-img-row">
                {f.coverImage && <img src={f.coverImage} alt="Cover preview" className="wsa-thumb" />}
                <label className="pro-btn pro-btn-secondary pro-btn-sm"><ImagePlus size={14} /><span>{f.coverImage ? 'Change' : 'Upload'}</span>
                  <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && pickImage(e.target.files[0], (u) => setF((p) => ({ ...p, coverImage: u })))} /></label>
                {f.coverImage && <button type="button" className="pro-btn pro-btn-secondary pro-btn-sm" onClick={() => setF({ ...f, coverImage: '' })}>Remove</button>}
              </div>
            </Field>
            <Field label={`Gallery images (${f.galleryImages.length}/8)`}>
              <div className="wsa-img-row">
                {f.galleryImages.map((src, i) => (
                  <span key={i} className="wsa-thumb-wrap"><img src={src} alt={`Gallery ${i + 1}`} className="wsa-thumb" /><button type="button" aria-label="Remove image" onClick={() => setF({ ...f, galleryImages: f.galleryImages.filter((_, j) => j !== i) })}><X size={12} /></button></span>
                ))}
                {f.galleryImages.length < 8 && <label className="pro-btn pro-btn-secondary pro-btn-sm"><ImagePlus size={14} /><span>Add</span>
                  <input type="file" accept="image/*" multiple hidden onChange={async (e) => { const files = [...e.target.files].slice(0, 8 - f.galleryImages.length); const urls = []; for (const file of files) { try { urls.push(await fileToDataUrl(file)); } catch (er) { setError(er.message); } } setF((p) => ({ ...p, galleryImages: [...p.galleryImages, ...urls] })); e.target.value = ''; }} /></label>}
              </div>
            </Field>

            <h4 className="wsa-sec">Schedule</h4>
            <div className="pro-form-row">
              <Field label="Date"><input type="date" className="pro-input" value={f.date} onChange={set('date')} /></Field>
              <Field label="Registration deadline"><input type="date" className="pro-input" value={f.registrationDeadline} onChange={set('registrationDeadline')} /></Field>
            </div>
            <div className="pro-form-row">
              <Field label="Start time"><input type="time" className="pro-input" value={f.startTime} onChange={set('startTime')} /></Field>
              <Field label="End time"><input type="time" className="pro-input" value={f.endTime} onChange={set('endTime')} /></Field>
            </div>

            <h4 className="wsa-sec">Delivery</h4>
            <div className="wsa-seg" role="radiogroup" aria-label="Delivery type">
              {[['offline', 'Offline Workshop'], ['online', 'Online Workshop']].map(([v, l]) => (
                <label key={v} className={f.deliveryType === v ? 'is-on' : ''}><input type="radio" name="dt" value={v} checked={f.deliveryType === v} onChange={set('deliveryType')} />{l}</label>
              ))}
            </div>
            {f.deliveryType === 'offline' ? (
              <>
                <div className="pro-form-row">
                  <Field label="Venue name"><input className="pro-input" value={f.venue.name} onChange={setIn('venue', 'name')} /></Field>
                  <Field label="City"><input className="pro-input" value={f.venue.city} onChange={setIn('venue', 'city')} /></Field>
                </div>
                <Field label="Complete address"><textarea className="pro-input" rows={2} value={f.venue.address} onChange={setIn('venue', 'address')} /></Field>
                <Field label="Google Maps link (optional)"><input className="pro-input" type="url" value={f.venue.mapsUrl} onChange={setIn('venue', 'mapsUrl')} placeholder="https://maps.google.com/…" /></Field>
              </>
            ) : (
              <>
                <div className="pro-form-row">
                  <Field label="Online platform"><input className="pro-input" value={f.online.platform} onChange={setIn('online', 'platform')} placeholder="Zoom, Google Meet…" /></Field>
                  <Field label="Session information (public)"><input className="pro-input" value={f.online.sessionInfo} onChange={setIn('online', 'sessionInfo')} /></Field>
                </div>
                <div className="wsa-private">
                  <b><Lock size={13} /> Private: never shown on the website</b>
                  <Field label="Meeting link"><input className="pro-input" value={f.online.meetingLink} onChange={setIn('online', 'meetingLink')} /></Field>
                  <Field label="Joining instructions"><textarea className="pro-input" rows={2} value={f.online.joiningInstructions} onChange={setIn('online', 'joiningInstructions')} /></Field>
                  <p className="wsa-hint">Share these with confirmed participants yourself, for example over WhatsApp.</p>
                </div>
              </>
            )}

            <h4 className="wsa-sec">Pricing &amp; capacity</h4>
            <div className="pro-form-row">
              <Field label="Regular fee (₹)"><input type="number" min="0" className="pro-input" value={f.fee} onChange={set('fee')} /></Field>
              <Field label="Offer fee (₹, optional)"><input type="number" min="0" className="pro-input" value={f.offerFee} onChange={set('offerFee')} /></Field>
            </div>
            <div className="pro-form-row">
              <Field label="Early-bird fee (₹, optional)"><input type="number" min="0" className="pro-input" value={f.earlyBirdFee} onChange={set('earlyBirdFee')} /></Field>
              <Field label="Early-bird valid until"><input type="date" className="pro-input" value={f.earlyBirdUntil} onChange={set('earlyBirdUntil')} /></Field>
            </div>
            <div className="pro-form-row">
              <Field label="Maximum participants" hint="Leave blank or 0 for unlimited. New registrations stop when the limit is reached."><input type="number" min="0" className="pro-input" value={f.maxParticipants} onChange={set('maxParticipants')} /></Field>
              <Field label="Seat display"><label className="wsa-check"><input type="checkbox" checked={f.showSeats} onChange={set('showSeats')} /> Show available seats on the website</label></Field>
            </div>

            <h4 className="wsa-sec">Content</h4>
            <div className="wsa-mods">
              <label className="pro-form-label">What you’ll learn (modules)</label>
              {f.learningModules.map((m, i) => (
                <div key={i} className="wsa-mod">
                  <div className="wsa-mod-head"><b>{String(i + 1).padStart(2, '0')}</b>
                    <input className="pro-input" placeholder="Module title" value={m.title} onChange={(e) => updateItem('learningModules', i, { title: e.target.value })} />
                    <button type="button" className="pro-btn-action delete" aria-label="Remove module" onClick={() => setF({ ...f, learningModules: f.learningModules.filter((_, j) => j !== i) })}><Trash2 size={13} /></button></div>
                  <textarea className="pro-input" rows={2} placeholder="Description (optional)" value={m.description} onChange={(e) => updateItem('learningModules', i, { description: e.target.value })} />
                  <div className="wsa-img-row">
                    {m.image && <img src={m.image} alt="" className="wsa-thumb" />}
                    <label className="pro-btn pro-btn-secondary pro-btn-sm"><ImagePlus size={14} /><span>{m.image ? 'Change image' : 'Add image'}</span>
                      <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && pickImage(e.target.files[0], (u) => updateItem('learningModules', i, { image: u }))} /></label>
                    {m.image && <button type="button" className="pro-btn pro-btn-secondary pro-btn-sm" onClick={() => updateItem('learningModules', i, { image: '' })}>Remove image</button>}
                  </div>
                </div>
              ))}
              <button type="button" className="pro-btn pro-btn-secondary pro-btn-sm" onClick={() => setF({ ...f, learningModules: [...f.learningModules, { title: '', description: '', image: '' }] })}><Plus size={14} /><span>Add module</span></button>
            </div>
            <Field label="What participants need to bring (one per line)"><textarea className="pro-input" rows={3} value={f.requirementsText} onChange={set('requirementsText')} /></Field>
            <Field label="Highlights (one per line)"><textarea className="pro-input" rows={3} value={f.highlightsText} onChange={set('highlightsText')} /></Field>
            <Field label="Included benefits (one per line)"><textarea className="pro-input" rows={3} value={f.inclusionsText} onChange={set('inclusionsText')} /></Field>
            <div className="wsa-mods">
              <label className="pro-form-label">FAQs</label>
              {f.faqs.map((q, i) => (
                <div key={i} className="wsa-mod">
                  <div className="wsa-mod-head"><input className="pro-input" placeholder="Question" value={q.q} onChange={(e) => updateItem('faqs', i, { q: e.target.value })} />
                    <button type="button" className="pro-btn-action delete" aria-label="Remove FAQ" onClick={() => setF({ ...f, faqs: f.faqs.filter((_, j) => j !== i) })}><Trash2 size={13} /></button></div>
                  <textarea className="pro-input" rows={2} placeholder="Answer" value={q.a} onChange={(e) => updateItem('faqs', i, { a: e.target.value })} />
                </div>
              ))}
              <button type="button" className="pro-btn pro-btn-secondary pro-btn-sm" onClick={() => setF({ ...f, faqs: [...f.faqs, { q: '', a: '' }] })}><Plus size={14} /><span>Add FAQ</span></button>
            </div>

            <h4 className="wsa-sec">Publishing</h4>
            <div className="pro-form-row">
              <Field label="Registration status">
                <select className="pro-select" value={f.status} onChange={set('status')}>{WS_STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </Field>
              <Field label="Visibility">
                <label className="wsa-check"><input type="checkbox" checked={f.published} onChange={set('published')} /> Published (visible on the website)</label>
                <label className="wsa-check"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> Featured workshop</label>
              </Field>
            </div>
            {error && <p className="wsa-error" role="alert">{error}</p>}
          </div>
          <div className="pro-modal-footer">
            <button type="button" className="pro-btn pro-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="pro-btn pro-btn-gold" disabled={saving}>{saving ? <Loader2 size={15} className="wsa-spin" /> : null}<span>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create workshop'}</span></button>
          </div>
        </form>
      </div>
    </div>
  );
}
