import express from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { requireAdmin } from '../middleware/auth.js';
import { uploadToCloudinary } from '../config/cloudinary.js';
import { Workshop, WorkshopRegistration, WORKSHOP_STATUSES, REGISTRATION_STATUSES } from '../models/workshop.js';
import { cleanText, isDateStr, isValidPhone, normalizePhone } from '../utils/helpers.js';

const router = express.Router();

/* ------------------------------ helpers ------------------------------ */

// Today in India (the studio's timezone), YYYY-MM-DD, independent of server TZ
const istToday = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isId = (v) => mongoose.Types.ObjectId.isValid(String(v));

const slugify = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

async function uniqueSlug(base, excludeId = null) {
  const root = slugify(base) || 'workshop';
  let slug = root;
  let n = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await Workshop.findOne({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }).select('_id').lean()) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

const seatsLeft = (w) => (w.maxParticipants > 0 ? Math.max(0, w.maxParticipants - (w.seatsTaken || 0)) : null);

// What a visitor can actually do, derived from admin settings and live capacity
export function effectiveStatus(w, today = istToday()) {
  if (w.status === 'completed' || (w.date && w.date < today)) return 'completed';
  if (w.status === 'upcoming') return 'upcoming';
  if (w.status === 'registration_closed') return 'registration_closed';
  if (w.registrationDeadline && w.registrationDeadline < today) return 'registration_closed';
  const left = seatsLeft(w);
  if (left === 0) return 'fully_booked';
  if (left !== null && (left <= 3 || left <= Math.ceil(w.maxParticipants * 0.2))) return 'filling_fast';
  return 'registration_open';
}

const canRegister = (status) => status === 'registration_open' || status === 'filling_fast';

function currentFee(w, today = istToday()) {
  if (w.earlyBirdFee > 0 && w.earlyBirdUntil && w.earlyBirdUntil >= today) return { amount: w.earlyBirdFee, label: 'early_bird' };
  if (w.offerFee > 0 && w.offerFee < w.fee) return { amount: w.offerFee, label: 'offer' };
  return { amount: w.fee, label: 'regular' };
}

// Public projection: no private meeting details, no seat counters unless the admin chose to show them
function toPublic(w) {
  const today = istToday();
  const status = effectiveStatus(w, today);
  const fee = currentFee(w, today);
  const isOnline = w.deliveryType === 'online';
  return {
    id: String(w._id),
    slug: w.slug,
    title: w.title,
    category: w.category,
    shortDescription: w.shortDescription,
    description: w.description,
    coverImage: w.coverImage,
    galleryImages: w.galleryImages || [],
    date: w.date,
    startTime: w.startTime,
    endTime: w.endTime,
    duration: w.duration,
    registrationDeadline: w.registrationDeadline,
    deliveryType: w.deliveryType,
    venue: isOnline ? undefined : w.venue,
    online: isOnline ? { platform: w.online?.platform || '', sessionInfo: w.online?.sessionInfo || '' } : undefined,
    fee: w.fee,
    offerFee: w.offerFee,
    earlyBirdFee: w.earlyBirdUntil && w.earlyBirdUntil >= today ? w.earlyBirdFee : 0,
    earlyBirdUntil: w.earlyBirdUntil && w.earlyBirdUntil >= today ? w.earlyBirdUntil : '',
    currentFee: fee.amount,
    currentFeeType: fee.label,
    seatsLeft: w.showSeats ? seatsLeft(w) : undefined,
    learningModules: w.learningModules || [],
    requirements: w.requirements || [],
    highlights: w.highlights || [],
    inclusions: w.inclusions || [],
    faqs: w.faqs || [],
    featured: Boolean(w.featured),
    status,
    canRegister: canRegister(status)
  };
}

const list = (v, max = 40, len = 300) => (Array.isArray(v) ? v : [])
  .map((x) => cleanText(x, len)).filter(Boolean).slice(0, max);

async function storeImage(value, folder = 'nilavi/workshops') {
  const v = cleanText(value, 12 * 1024 * 1024);
  if (!v) return '';
  return v.startsWith('data:image/') ? uploadToCloudinary(v, folder) : v;
}

// Validate and normalise an admin payload. Returns { error } or { data }.
async function buildWorkshopData(body, { partial = false } = {}) {
  const d = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
  const text = (k, max) => { if (has(k) || !partial) d[k] = cleanText(body[k], max); };

  text('title', 160);
  if (!partial && !d.title) return { error: 'A workshop title is required.' };
  if (partial && has('title') && !d.title) return { error: 'The workshop title cannot be empty.' };
  text('category', 80);
  text('shortDescription', 400);
  text('description', 8000);
  text('duration', 60);

  if (has('date') || !partial) {
    d.date = cleanText(body.date, 10);
    if (d.date && !isDateStr(d.date)) return { error: 'Please enter a valid workshop date.' };
  }
  for (const k of ['registrationDeadline', 'earlyBirdUntil']) {
    if (has(k) || !partial) {
      d[k] = cleanText(body[k], 10);
      if (d[k] && !isDateStr(d[k])) return { error: `Please enter a valid ${k === 'earlyBirdUntil' ? 'early-bird end date' : 'registration deadline'}.` };
    }
  }
  for (const k of ['startTime', 'endTime']) {
    if (has(k) || !partial) {
      d[k] = cleanText(body[k], 5);
      if (d[k] && !TIME_RE.test(d[k])) return { error: 'Times must be in HH:MM format.' };
    }
  }
  if (d.startTime && d.endTime && d.endTime <= d.startTime) return { error: 'End time must be after the start time.' };

  if (has('slug') && cleanText(body.slug, 80)) {
    const s = slugify(body.slug);
    if (!SLUG_RE.test(s)) return { error: 'The slug may only contain letters, numbers and hyphens.' };
    d.slug = s;
  }

  if (has('deliveryType') || !partial) {
    d.deliveryType = body.deliveryType === 'online' ? 'online' : 'offline';
  }
  if (has('venue') || !partial) {
    const v = body.venue || {};
    d.venue = {
      name: cleanText(v.name, 160), address: cleanText(v.address, 400), city: cleanText(v.city, 80),
      mapsUrl: cleanText(v.mapsUrl, 500)
    };
    if (d.venue.mapsUrl && !/^https?:\/\//i.test(d.venue.mapsUrl)) return { error: 'The Google Maps link must start with http:// or https://.' };
  }
  if (has('online') || !partial) {
    const o = body.online || {};
    d.online = {
      platform: cleanText(o.platform, 80), sessionInfo: cleanText(o.sessionInfo, 1000),
      joiningInstructions: cleanText(o.joiningInstructions, 2000), meetingLink: cleanText(o.meetingLink, 500)
    };
  }

  for (const k of ['fee', 'offerFee', 'earlyBirdFee']) {
    if (has(k) || !partial) {
      const n = Number(body[k] || 0);
      if (!Number.isFinite(n) || n < 0) return { error: 'Fees must be zero or a positive number.' };
      d[k] = Math.round(n);
    }
  }
  if (has('maxParticipants') || !partial) {
    const n = Number(body.maxParticipants || 0);
    if (!Number.isInteger(n) || n < 0) return { error: 'Maximum participants must be a whole number (0 for unlimited).' };
    d.maxParticipants = n;
  }
  if (has('showSeats') || !partial) d.showSeats = Boolean(body.showSeats);

  if (has('status') || !partial) {
    const s = body.status || 'upcoming';
    if (!WORKSHOP_STATUSES.includes(s)) return { error: `Status must be one of: ${WORKSHOP_STATUSES.join(', ')}.` };
    d.status = s;
  }
  if (has('published') || !partial) d.published = Boolean(body.published);
  if (has('featured') || !partial) d.featured = Boolean(body.featured);

  if (has('requirements') || !partial) d.requirements = list(body.requirements);
  if (has('highlights') || !partial) d.highlights = list(body.highlights);
  if (has('inclusions') || !partial) d.inclusions = list(body.inclusions);
  if (has('faqs') || !partial) {
    d.faqs = (Array.isArray(body.faqs) ? body.faqs : [])
      .map((f) => ({ q: cleanText(f?.q, 300), a: cleanText(f?.a, 2000) })).filter((f) => f.q && f.a).slice(0, 30);
  }
  if (has('learningModules') || !partial) {
    const mods = (Array.isArray(body.learningModules) ? body.learningModules : []).slice(0, 30);
    d.learningModules = [];
    for (const m of mods) {
      const title = cleanText(m?.title, 200);
      if (!title) continue;
      // eslint-disable-next-line no-await-in-loop
      d.learningModules.push({ title, description: cleanText(m?.description, 1500), image: await storeImage(m?.image, 'nilavee/workshops/modules') });
    }
  }
  if (has('coverImage') || !partial) d.coverImage = await storeImage(body.coverImage);
  if (has('galleryImages') || !partial) {
    d.galleryImages = [];
    for (const img of (Array.isArray(body.galleryImages) ? body.galleryImages : []).slice(0, 8)) {
      // eslint-disable-next-line no-await-in-loop
      const url = await storeImage(img);
      if (url) d.galleryImages.push(url);
    }
  }
  return { data: d };
}

/* ------------------------------ PUBLIC ------------------------------- */

router.get('/', async (req, res) => {
  try {
    const all = await Workshop.find({ published: true }).sort({ date: 1 }).lean();
    res.json({ success: true, count: all.length, data: all.map(toPublic) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Could not load workshops.' });
  }
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many registration attempts. Please try again in a few minutes.' }
});

/* ------------------------------- ADMIN ------------------------------- */
// Declared before '/:slug' so "admin" is never treated as a slug.

router.get('/admin/list', requireAdmin, async (req, res) => {
  try {
    const items = await Workshop.find().sort({ date: -1, createdAt: -1 }).lean();
    const counts = await WorkshopRegistration.aggregate([
      { $group: { _id: '$workshopId', total: { $sum: 1 }, active: { $sum: { $cond: [{ $ne: ['$registrationStatus', 'cancelled'] }, 1, 0] } } } }
    ]);
    const byId = Object.fromEntries(counts.map((c) => [String(c._id), c]));
    const today = istToday();
    res.json({
      success: true,
      data: items.map((w) => ({
        ...w,
        id: String(w._id),
        registrations: byId[String(w._id)]?.total || 0,
        seatsLeft: seatsLeft(w),
        publicStatus: effectiveStatus(w, today)
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/admin', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await buildWorkshopData(req.body || {});
    if (error) return res.status(400).json({ success: false, message: error });
    data.slug = await uniqueSlug(data.slug || data.title);
    const created = await Workshop.create(data);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/admin/:id', requireAdmin, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Workshop not found.' });
    const existing = await Workshop.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ success: false, message: 'Workshop not found.' });

    const { data, error } = await buildWorkshopData(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ success: false, message: error });
    if (data.slug && data.slug !== existing.slug) {
      if (await Workshop.findOne({ slug: data.slug, _id: { $ne: existing._id } }).select('_id').lean()) {
        return res.status(409).json({ success: false, message: 'That slug is already used by another workshop.' });
      }
    }
    if (data.maxParticipants !== undefined && data.maxParticipants > 0 && data.maxParticipants < (existing.seatsTaken || 0)) {
      return res.status(400).json({ success: false, message: `${existing.seatsTaken} seats are already taken; the maximum cannot be lower than that.` });
    }
    // seatsTaken is owned by the registration workflow, never by this form
    delete data.seatsTaken;
    const updated = await Workshop.findByIdAndUpdate(existing._id, { $set: data }, { new: true, runValidators: true }).lean();
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/admin/:id/duplicate', requireAdmin, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Workshop not found.' });
    const src = await Workshop.findById(req.params.id).lean();
    if (!src) return res.status(404).json({ success: false, message: 'Workshop not found.' });
    const { _id, createdAt, updatedAt, __v, seatsTaken, ...rest } = src;
    const title = `${src.title} (Copy)`;
    const copy = await Workshop.create({
      ...rest, title, slug: await uniqueSlug(title), seatsTaken: 0, published: false, featured: false, status: 'upcoming'
    });
    res.status(201).json({ success: true, data: copy });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/admin/:id', requireAdmin, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Workshop not found.' });
    const regs = await WorkshopRegistration.countDocuments({ workshopId: req.params.id });
    if (regs > 0 && req.query.force !== 'true') {
      return res.status(409).json({
        success: false, code: 'HAS_REGISTRATIONS', registrations: regs,
        message: `This workshop has ${regs} registration${regs === 1 ? '' : 's'}. Deleting it will permanently delete them too.`
      });
    }
    const deleted = await Workshop.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Workshop not found.' });
    await WorkshopRegistration.deleteMany({ workshopId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Registrations -----------------------------------------------------------

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

router.get('/admin/registrations', requireAdmin, async (req, res) => {
  try {
    const { workshop, status, search, from, to, format } = req.query;
    const q = {};
    if (workshop && isId(workshop)) q.workshopId = workshop;
    if (status && status !== 'all' && REGISTRATION_STATUSES.includes(status)) q.registrationStatus = status;
    if (from || to) {
      q.registeredAt = {};
      if (isDateStr(from)) q.registeredAt.$gte = new Date(`${from}T00:00:00+05:30`);
      if (isDateStr(to)) q.registeredAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
      if (!Object.keys(q.registeredAt).length) delete q.registeredAt;
    }
    if (search) {
      const s = String(search).trim().slice(0, 80);
      const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const digits = s.replace(/\D/g, '');
      q.$or = [{ participantName: { $regex: esc, $options: 'i' } }, { email: { $regex: esc, $options: 'i' } }];
      if (digits) q.$or.push({ whatsappNumber: { $regex: digits } });
    }
    const rows = await WorkshopRegistration.find(q).sort({ registeredAt: -1 }).limit(2000).lean();
    const data = rows.map((r) => ({ ...r, id: String(r._id), workshopId: String(r.workshopId) }));

    if (format === 'csv') {
      const head = ['Participant', 'WhatsApp', 'Email', 'Workshop', 'Status', 'Registered', 'Contacted', 'Confirmed', 'Message'];
      const lines = [head.map(csvCell).join(',')].concat(rows.map((r) => [
        r.participantName, r.whatsappNumber, r.email, r.workshopTitle, r.registrationStatus,
        r.registeredAt?.toISOString(), r.contactedAt?.toISOString() || '', r.confirmedAt?.toISOString() || '', r.additionalMessage
      ].map(csvCell).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="workshop-registrations.csv"');
      return res.send(`﻿${lines.join('\r\n')}`);
    }
    const newCount = await WorkshopRegistration.countDocuments({ registrationStatus: 'new' });
    res.json({ success: true, count: data.length, newCount, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/admin/registrations/:id', requireAdmin, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Registration not found.' });
    const reg = await WorkshopRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ success: false, message: 'Registration not found.' });

    const next = req.body.registrationStatus;
    if (req.body.adminNotes !== undefined) reg.adminNotes = cleanText(req.body.adminNotes, 1000);

    if (next && next !== reg.registrationStatus) {
      if (!REGISTRATION_STATUSES.includes(next)) {
        return res.status(400).json({ success: false, message: `Status must be one of: ${REGISTRATION_STATUSES.join(', ')}.` });
      }
      const wasCancelled = reg.registrationStatus === 'cancelled';
      if (next === 'cancelled') {
        // Free the seat and the duplicate key
        await Workshop.updateOne({ _id: reg.workshopId, seatsTaken: { $gt: 0 } }, { $inc: { seatsTaken: -1 } });
        reg.dupKey = undefined;
      } else if (wasCancelled) {
        // Reactivating: take a seat again, atomically, respecting capacity
        const taken = await Workshop.findOneAndUpdate(
          { _id: reg.workshopId, $expr: { $or: [{ $eq: ['$maxParticipants', 0] }, { $lt: ['$seatsTaken', '$maxParticipants'] }] } },
          { $inc: { seatsTaken: 1 } }
        );
        if (!taken) return res.status(409).json({ success: false, message: 'This workshop is full, so the registration cannot be reactivated. Increase the maximum participants first.' });
        reg.dupKey = `${reg.workshopId}:${normalizePhone(reg.whatsappNumber)}`;
      }
      reg.registrationStatus = next;
      if (next === 'contacted' && !reg.contactedAt) reg.contactedAt = new Date();
      if (next === 'confirmed') {
        reg.confirmedAt = new Date();
        if (!reg.contactedAt) reg.contactedAt = reg.confirmedAt;
      }
    }
    try {
      await reg.save();
    } catch (e) {
      if (e?.code === 11000) {
        await Workshop.updateOne({ _id: reg.workshopId }, { $inc: { seatsTaken: -1 } });
        return res.status(409).json({ success: false, message: 'This participant already has another active registration for this workshop.' });
      }
      throw e;
    }
    res.json({ success: true, data: { ...reg.toObject(), id: String(reg._id) } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/admin/registrations/:id', requireAdmin, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Registration not found.' });
    const reg = await WorkshopRegistration.findByIdAndDelete(req.params.id);
    if (!reg) return res.status(404).json({ success: false, message: 'Registration not found.' });
    if (reg.registrationStatus !== 'cancelled') {
      await Workshop.updateOne({ _id: reg.workshopId, seatsTaken: { $gt: 0 } }, { $inc: { seatsTaken: -1 } });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/* ------------------------ PUBLIC (by slug) --------------------------- */

router.get('/:slug', async (req, res) => {
  try {
    const w = await Workshop.findOne({ slug: String(req.params.slug).toLowerCase(), published: true }).lean();
    if (!w) return res.status(404).json({ success: false, message: 'Workshop not found.' });
    res.json({ success: true, data: toPublic(w) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Could not load the workshop.' });
  }
});

router.post('/:slug/register', registerLimiter, async (req, res) => {
  let seatTaken = false;
  let workshop = null;
  try {
    const participantName = cleanText(req.body.participantName, 120);
    const whatsappNumber = normalizePhone(req.body.whatsappNumber);
    const email = cleanText(req.body.email, 160);
    const additionalMessage = cleanText(req.body.additionalMessage, 1000);

    if (!participantName) return res.status(400).json({ success: false, message: 'Please enter your full name.' });
    if (!isValidPhone(whatsappNumber)) return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit WhatsApp number.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Please enter a valid email address or leave it blank.' });

    const slug = String(req.params.slug).toLowerCase();
    workshop = await Workshop.findOne({ slug, published: true }).lean();
    if (!workshop) return res.status(404).json({ success: false, message: 'Workshop not found.' });

    const status = effectiveStatus(workshop);
    if (status === 'fully_booked') return res.status(409).json({ success: false, code: 'FULL', message: 'Sorry, this workshop is fully booked.' });
    if (!canRegister(status)) return res.status(409).json({ success: false, code: 'CLOSED', message: 'Registration is not open for this workshop.' });

    // Atomic seat reservation: only succeeds while a seat is genuinely free
    const reserved = await Workshop.findOneAndUpdate(
      {
        _id: workshop._id, published: true, status: 'registration_open',
        $expr: { $or: [{ $eq: ['$maxParticipants', 0] }, { $lt: ['$seatsTaken', '$maxParticipants'] }] }
      },
      { $inc: { seatsTaken: 1 } }
    );
    if (!reserved) {
      return res.status(409).json({ success: false, code: 'FULL', message: 'Sorry, the last seat was just taken. This workshop is now fully booked.' });
    }
    seatTaken = true;

    const registration = await WorkshopRegistration.create({
      workshopId: workshop._id,
      workshopTitle: workshop.title,
      participantName,
      whatsappNumber,
      email,
      additionalMessage,
      registrationStatus: 'new',
      dupKey: `${workshop._id}:${whatsappNumber}`
    });
    seatTaken = false;

    // Deliberately minimal: never echo private data or imply confirmation
    res.status(201).json({
      success: true,
      data: { id: String(registration._id), workshopTitle: workshop.title, registrationStatus: 'new' }
    });
  } catch (err) {
    if (seatTaken && workshop) {
      await Workshop.updateOne({ _id: workshop._id, seatsTaken: { $gt: 0 } }, { $inc: { seatsTaken: -1 } }).catch(() => {});
    }
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, code: 'DUPLICATE', message: 'This WhatsApp number is already registered for this workshop. Our team will be in touch.' });
    }
    res.status(500).json({ success: false, message: 'We could not complete your registration. Please try again or message us on WhatsApp.' });
  }
});

export default router;
