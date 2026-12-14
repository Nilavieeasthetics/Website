import express from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { requireAdmin } from '../middleware/auth.js';
import { uploadToCloudinary } from '../config/cloudinary.js';
import { RegistrationForm, RegistrationSubmission } from '../models/registrationForm.js';
import { cleanText } from '../utils/helpers.js';

const router = express.Router();

const ALLOWED_FIELD_TYPES = new Set([
  'text', 'textarea', 'email', 'tel', 'number', 'date', 'select', 'radio', 'checkbox', 'image'
]);
const ALLOWED_STATUSES = new Set(['new', 'verified', 'contacted']);

const isValidImageInput = (v) =>
  !v ||
  (typeof v === 'string' &&
    (/^https?:\/\//i.test(v) ||
      /^data:image\/(svg\+xml|png|jpe?g|webp|gif|avif|x-icon|vnd\.microsoft\.icon)[;,]/i.test(v)));

async function ensureForm() {
  let doc = await RegistrationForm.findOne({ key: 'default' });
  if (!doc) {
    doc = await RegistrationForm.create({ key: 'default' });
  }
  return doc;
}

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many submissions. Please wait a few minutes and try again.' }
});

/* ------------------------------ PUBLIC ------------------------------ */

router.get('/', async (_req, res) => {
  try {
    const form = await ensureForm();
    return res.json({ success: true, data: form });
  } catch (err) {
    console.error('[Registration Form GET Error]', err);
    return res.status(500).json({ success: false, message: 'Unable to load registration form right now.' });
  }
});

router.post('/submit', submitLimiter, async (req, res) => {
  try {
    const form = await ensureForm();
    if (!form.isActive) {
      return res.status(403).json({
        success: false,
        message: form.closedMessage || 'Registrations are currently closed.'
      });
    }

    const rawAnswers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const fields = Array.isArray(form.fields) ? form.fields : [];
    const preparedAnswers = [];

    for (const field of fields) {
      const val = rawAnswers[field.id];
      if (field.type === 'checkbox') {
        const arr = Array.isArray(val) ? val.map((v) => cleanText(v, 200)).filter(Boolean) : [];
        if (field.required && arr.length === 0) {
          return res.status(400).json({ success: false, message: `Please select at least one option for "${field.label}".` });
        }
        preparedAnswers.push({ fieldId: field.id, label: field.label, type: field.type, value: arr });
      } else if (field.type === 'image') {
        const imgVal = typeof val === 'string' ? val.trim() : '';
        if (imgVal && !isValidImageInput(imgVal)) {
          return res.status(400).json({ success: false, message: `Invalid image uploaded for "${field.label}".` });
        }
        if (field.required && !imgVal) {
          return res.status(400).json({ success: false, message: `Please upload an image for "${field.label}".` });
        }
        preparedAnswers.push({ fieldId: field.id, label: field.label, type: field.type, value: imgVal });
      } else {
        const textVal = cleanText(val ?? '', 2000);
        if (field.required && !textVal) {
          return res.status(400).json({ success: false, message: `Please fill in "${field.label}".` });
        }
        if (textVal && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(textVal)) {
          return res.status(400).json({ success: false, message: `Please enter a valid email for "${field.label}".` });
        }
        preparedAnswers.push({ fieldId: field.id, label: field.label, type: field.type, value: textVal });
      }
    }

    let paymentScreenshot = typeof req.body?.paymentScreenshot === 'string' ? req.body.paymentScreenshot.trim() : '';
    if (paymentScreenshot && !isValidImageInput(paymentScreenshot)) {
      return res.status(400).json({ success: false, message: 'Invalid payment screenshot image format.' });
    }
    if (form.payment?.enabled && form.payment?.requireScreenshot && !paymentScreenshot) {
      return res.status(400).json({
        success: false,
        message: `Please upload "${form.payment.screenshotLabel || 'Payment Screenshot'}" before submitting.`
      });
    }

    // Upload any base64 images (payment screenshot + image-type field answers) concurrently to Cloudinary
    const uploadTasks = [];
    if (paymentScreenshot && paymentScreenshot.startsWith('data:image/')) {
      uploadTasks.push(
        uploadToCloudinary(paymentScreenshot, 'nilavi/registrations').then((url) => {
          paymentScreenshot = url;
        })
      );
    }
    for (const ans of preparedAnswers) {
      if (ans.type === 'image' && typeof ans.value === 'string' && ans.value.startsWith('data:image/')) {
        uploadTasks.push(
          uploadToCloudinary(ans.value, 'nilavi/registrations').then((url) => {
            ans.value = url;
          })
        );
      }
    }
    if (uploadTasks.length > 0) {
      await Promise.all(uploadTasks);
    }

    const created = await RegistrationSubmission.create({
      formKey: form.key,
      answers: preparedAnswers,
      paymentScreenshot,
      status: 'new'
    });

    return res.status(201).json({
      success: true,
      message: form.successMessage || 'Thank you! Your registration has been submitted.',
      data: { id: created._id }
    });
  } catch (err) {
    console.error('[Registration Submit Error]', err);
    return res.status(500).json({ success: false, message: 'Could not submit registration right now. Please try again.' });
  }
});

/* ------------------------------ ADMIN ------------------------------ */

router.get('/admin', requireAdmin, async (_req, res) => {
  try {
    const [form, submissions] = await Promise.all([
      ensureForm(),
      RegistrationSubmission.find({ formKey: 'default' }).sort({ createdAt: -1 }).lean()
    ]);
    return res.json({ success: true, data: { form, submissions } });
  } catch (err) {
    console.error('[Registration Admin GET Error]', err);
    return res.status(500).json({ success: false, message: 'Could not load registration form settings.' });
  }
});

router.put('/admin', requireAdmin, async (req, res) => {
  try {
    const form = await ensureForm();
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    const bannerRaw = typeof body.bannerImage === 'string' ? body.bannerImage.trim() : form.bannerImage || '';
    const paymentIn = body.payment && typeof body.payment === 'object' ? body.payment : {};
    const qrRaw = typeof paymentIn.qrImage === 'string' ? paymentIn.qrImage.trim() : form.payment?.qrImage || '';

    if (!isValidImageInput(bannerRaw) || !isValidImageInput(qrRaw)) {
      return res.status(400).json({ success: false, message: 'Unsupported image format. Use PNG, JPG, WebP, or SVG.' });
    }

    const rawFields = Array.isArray(body.fields) ? body.fields : form.fields || [];
    const seenIds = new Set();
    const sanitizedFields = [];

    for (let i = 0; i < rawFields.length; i++) {
      const f = rawFields[i] || {};
      const label = cleanText(f.label, 160);
      if (!label) continue;
      let id = cleanText(f.id || '', 64)
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!id || seenIds.has(id)) {
        id = `field_${i + 1}_${Date.now().toString(36).slice(-4)}`;
      }
      seenIds.add(id);

      const type = ALLOWED_FIELD_TYPES.has(f.type) ? f.type : 'text';
      const options = Array.isArray(f.options)
        ? f.options.map((o) => cleanText(o, 160)).filter(Boolean)
        : [];
      const imgUrl = typeof f.imageUrl === 'string' ? f.imageUrl.trim() : '';
      if (imgUrl && !isValidImageInput(imgUrl)) {
        return res.status(400).json({ success: false, message: `Unsupported image format on field "${label}".` });
      }

      sanitizedFields.push({
        id,
        label,
        type,
        placeholder: cleanText(f.placeholder || '', 200),
        helperText: cleanText(f.helperText || '', 300),
        required: Boolean(f.required),
        options,
        imageUrl: imgUrl
      });
    }

    // Upload banner, QR image, and any field-level images concurrently to Cloudinary
    let bannerUrl = bannerRaw;
    let qrUrl = qrRaw;
    const uploads = [];
    if (bannerUrl.startsWith('data:image/')) {
      uploads.push(uploadToCloudinary(bannerUrl, 'nilavi/forms').then((u) => { bannerUrl = u; }));
    }
    if (qrUrl.startsWith('data:image/')) {
      uploads.push(uploadToCloudinary(qrUrl, 'nilavi/forms').then((u) => { qrUrl = u; }));
    }
    sanitizedFields.forEach((f) => {
      if (f.imageUrl && f.imageUrl.startsWith('data:image/')) {
        uploads.push(uploadToCloudinary(f.imageUrl, 'nilavi/forms').then((u) => { f.imageUrl = u; }));
      }
    });
    if (uploads.length > 0) {
      await Promise.all(uploads);
    }

    form.title = cleanText(body.title, 160) || 'Registration Form';
    form.subtitle = cleanText(body.subtitle ?? '', 1200);
    form.bannerImage = bannerUrl;
    form.isActive = body.isActive !== false;
    form.closedMessage = cleanText(body.closedMessage || '', 500) || 'Registrations are currently closed.';
    form.submitButtonText = cleanText(body.submitButtonText || '', 60) || 'Submit Registration';
    form.successMessage = cleanText(body.successMessage || '', 600) || 'Thank you! Your registration has been submitted.';
    form.payment = {
      enabled: Boolean(paymentIn.enabled),
      title: cleanText(paymentIn.title || '', 140) || 'Payment & QR Verification',
      instructions: cleanText(paymentIn.instructions ?? '', 800),
      upiId: cleanText(paymentIn.upiId || '', 120),
      amountLabel: cleanText(paymentIn.amountLabel || '', 80),
      qrImage: qrUrl,
      allowScreenshot: paymentIn.allowScreenshot !== false,
      requireScreenshot: Boolean(paymentIn.requireScreenshot),
      screenshotLabel: cleanText(paymentIn.screenshotLabel || '', 140) || 'Upload Payment Screenshot'
    };
    form.fields = sanitizedFields;

    await form.save();
    return res.json({ success: true, message: 'Registration form saved successfully!', data: form });
  } catch (err) {
    console.error('[Registration Admin PUT Error]', err);
    return res.status(500).json({ success: false, message: 'Could not save registration form.' });
  }
});

router.patch('/admin/submissions/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid submission ID.' });
    }
    const updates = {};
    if (req.body?.status !== undefined) {
      if (!ALLOWED_STATUSES.has(req.body.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status.' });
      }
      updates.status = req.body.status;
    }
    if (req.body?.notes !== undefined) {
      updates.notes = cleanText(req.body.notes, 500);
    }
    const updated = await RegistrationSubmission.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    if (!updated) return res.status(404).json({ success: false, message: 'Submission not found.' });
    return res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Registration Submission PATCH Error]', err);
    return res.status(500).json({ success: false, message: 'Could not update submission.' });
  }
});

router.delete('/admin/submissions/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid submission ID.' });
    }
    const deleted = await RegistrationSubmission.findByIdAndDelete(id).lean();
    if (!deleted) return res.status(404).json({ success: false, message: 'Submission not found.' });
    return res.json({ success: true, message: 'Submission deleted.' });
  } catch (err) {
    console.error('[Registration Submission DELETE Error]', err);
    return res.status(500).json({ success: false, message: 'Could not delete submission.' });
  }
});

export default router;
