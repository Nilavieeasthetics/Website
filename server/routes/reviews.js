import express from 'express';
import rateLimit from 'express-rate-limit';
import { findSession, readBearerToken, requireAdmin } from '../middleware/auth.js';
import Review from '../models/review.js';
import { pick } from '../utils/helpers.js';

const router = express.Router();

// GET all reviews from MongoDB (or only approved)
router.get('/', async (req, res) => {
  try {
    const { all } = req.query;
    let query = {};
    // Unapproved reviews are only visible to signed-in staff
    if (!all || !findSession(readBearerToken(req))) {
      query = { approved: { $ne: false } };
    }
    const list = await Review.find(query).sort({ createdAt: -1 }).lean();
    res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    console.warn('[Reviews GET] Falling back to empty array:', err.message);
    res.json({ success: true, count: 0, data: [] });
  }
});

// Public: a client shares their experience. It stays hidden until the studio approves it.
const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You have sent several testimonials already. Please try again later.' }
});

router.post('/submit', submitLimiter, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 60);
    const quote = String(req.body?.quote || '').trim().slice(0, 600);
    const service = String(req.body?.service || '').trim().slice(0, 80);
    const stars = Math.max(1, Math.min(5, Number(req.body?.stars) || 5));

    // Hidden honeypot field: real visitors never fill it in
    if (req.body?.website) return res.status(201).json({ success: true });
    if (name.length < 2 || quote.length < 10) {
      return res.status(400).json({ success: false, message: 'Please add your name and a few words about your visit.' });
    }

    await Review.create({
      id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name,
      clientName: name,
      service: service || 'Studio visit',
      stars,
      rating: stars,
      quote,
      comment: quote,
      avatarInitial: name[0].toUpperCase(),
      approved: false
    });
    res.status(201).json({ success: true, message: 'Thank you. Your words will appear on the website once we have read them.' });
  } catch (err) {
    console.error('[Review submit]', err.message);
    res.status(500).json({ success: false, message: 'Could not send your testimonial right now. Please try again.' });
  }
});

// POST new review to MongoDB
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { name, service, stars, quote, avatarInitial } = req.body;
    if (!name || !quote) {
      return res.status(400).json({ success: false, message: 'Name and quote are required' });
    }
    // Added by the studio: shown on the website unless explicitly hidden
    const approved = req.body.approved !== false;

    const id = `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newRev = await Review.create({
      id,
      name,
      clientName: name,
      service: service || 'General Service',
      stars: Number(stars) || 5,
      rating: Number(stars) || 5,
      quote,
      comment: quote,
      avatarInitial: avatarInitial || name[0]?.toUpperCase() || 'N',
      featured: Boolean(req.body.featured),
      approved
    });

    res.status(201).json({ success: true, data: newRev });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH review in MongoDB
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = pick(req.body, ['name', 'service', 'stars', 'quote', 'avatarInitial', 'featured', 'approved']);
    if (updates.name) updates.clientName = updates.name;
    if (updates.stars) updates.rating = updates.stars;
    if (updates.quote) updates.comment = updates.quote;

    const updated = await Review.findOneAndUpdate(
      { $or: [{ id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }] },
      { $set: updates },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE review from MongoDB
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Review.findOneAndDelete({ $or: [{ id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }] });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    res.json({ success: true, message: 'Review deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
