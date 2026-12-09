import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import Settings from '../models/settings.js';
import Service from '../models/service.js';
import { uploadToCloudinary } from '../config/cloudinary.js';
import { cleanText, escapeRegex, pick } from '../utils/helpers.js';

const router = express.Router();

const DEFAULT_LOGO_STYLE = {
  font: 'Cormorant Garamond',
  weight: '600',
  design: 'classic'
};

const ALLOWED_LOGO_FONTS = new Set([
  'Nilavi Logo Serif',
  'Cormorant Garamond', 'Playfair Display', 'Bodoni Moda', 'DM Serif Display', 'Italiana', 'Cinzel', 'Lora',
  'DM Sans', 'Montserrat', 'Poppins',
  'Great Vibes', 'Alex Brush', 'Parisienne', 'Allura', 'Sacramento',
  'Noto Serif Tamil', 'Tiro Tamil', 'Arima', 'Kavivanar', 'Baloo Thambi 2', 'Coiny', 'Meera Inimai',
  'Noto Sans Tamil', 'Catamaran', 'Hind Madurai', 'Anek Tamil', 'Mukta Malar'
]);
const ALLOWED_LOGO_WEIGHTS = new Set(['100', '200', '300', '400', '500', '600', '700', '800', '900']);
const ALLOWED_LOGO_DESIGNS = new Set([
  'classic', 'italic', 'uppercase', 'spaced', 'logo-gold', 'gold', 'gold-italic',
  'gold-caps', 'underline-gold', 'pill-outline', 'shadow-glow'
]);

function sanitizeLogoStyle(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    font: ALLOWED_LOGO_FONTS.has(s.font) ? s.font : DEFAULT_LOGO_STYLE.font,
    weight: ALLOWED_LOGO_WEIGHTS.has(String(s.weight)) ? String(s.weight) : DEFAULT_LOGO_STYLE.weight,
    design: ALLOWED_LOGO_DESIGNS.has(s.design) ? s.design : DEFAULT_LOGO_STYLE.design
  };
}

const DEFAULT_WEBSITE_DETAILS = {
  phoneDisplay: '+91 63836 43060',
  whatsappNumber: '916383643060',
  email: '',
  hours: 'Every day · 9:30 AM – 9:00 PM',
  hoursNote: 'Open all seven days',
  locality: 'Periyanaickenpalayam',
  city: 'Coimbatore',
  region: 'Tamil Nadu',
  address: 'Periyanaickenpalayam, Coimbatore, Tamil Nadu',
  mapsUrl: '',
  mapEmbedUrl: '',
  instagramHandle: 'nilaviee_asthetics',
  instagramUrl: 'https://www.instagram.com/nilaviee_asthetics/',
  facebookHandle: '',
  facebookUrl: ''
};

function extractIframeSrc(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/<iframe/i.test(s)) {
    const m = s.match(/src\s*=\s*["']([^"']+)["']/i);
    return m ? m[1].trim() : '';
  }
  return s;
}

function validateWebUrl(raw, label) {
  const val = cleanText(raw, 1000);
  if (!val) return { value: '' };
  try {
    const u = new URL(val);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return { error: `${label} must start with https:// or http://.` };
    }
    return { value: u.toString() };
  } catch {
    return { error: `Please enter a valid ${label} starting with https:// or http://.` };
  }
}

function formatPhoneDisplay(raw) {
  const s = cleanText(raw, 40);
  if (!s) return '';
  const d = s.replace(/\D/g, '');
  const local = d.length === 12 && d.startsWith('91') ? d.slice(2) : (d.length === 11 && d.startsWith('0') ? d.slice(1) : d);
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return s;
}

function sanitizeWebsiteDetails(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const d = {
    phoneDisplay: formatPhoneDisplay(src.phoneDisplay),
    whatsappNumber: String(src.whatsappNumber || '').replace(/\D/g, '').slice(0, 15),
    email: cleanText(src.email, 160),
    hours: cleanText(src.hours, 120),
    hoursNote: cleanText(src.hoursNote, 120),
    locality: cleanText(src.locality, 100),
    city: cleanText(src.city, 80),
    region: cleanText(src.region, 80),
    address: cleanText(src.address, 300),
    instagramHandle: cleanText(src.instagramHandle, 80).replace(/^@+/, ''),
    facebookHandle: cleanText(src.facebookHandle, 120).replace(/^@+/, '')
  };

  if (d.phoneDisplay && d.phoneDisplay.replace(/\D/g, '').length < 10) {
    return { error: 'Phone number must contain at least 10 digits.' };
  }
  if (d.whatsappNumber) {
    if (d.whatsappNumber.length === 10) d.whatsappNumber = `91${d.whatsappNumber}`;
    if (d.whatsappNumber.length < 10) {
      return { error: 'WhatsApp number must contain at least 10 digits.' };
    }
  }
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
    return { error: 'Please enter a valid email address or leave it blank.' };
  }

  for (const [key, label] of [
    ['mapsUrl', 'Google Maps link'],
    ['instagramUrl', 'Instagram link'],
    ['facebookUrl', 'Facebook link']
  ]) {
    const res = validateWebUrl(src[key], label);
    if (res.error) return { error: res.error };
    d[key] = res.value;
  }

  const embedRaw = extractIframeSrc(src.mapEmbedUrl);
  if (String(src.mapEmbedUrl || '').trim() && /<iframe/i.test(String(src.mapEmbedUrl)) && !embedRaw) {
    return { error: 'Could not read the map embed URL from that iframe snippet.' };
  }
  const embedRes = validateWebUrl(embedRaw, 'Google Maps embed link');
  if (embedRes.error) return { error: embedRes.error };
  d.mapEmbedUrl = embedRes.value;

  return { data: d };
}

const mergeWebsiteDetails = (saved) => ({
  ...DEFAULT_WEBSITE_DETAILS,
  ...(saved && typeof saved === 'object' ? saved : {})
});

const defaultSettings = {
  logoText: 'Nilaviee',
  logoSubtitle: 'Aesthetics & Beauty Studio',
  logoStyle: { ...DEFAULT_LOGO_STYLE },
  logoImageUrl: '',
  heroTagline: '',
  heroTitle: '',
  heroSubtitle: '',
  heroImageUrl: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80',
  websiteDetails: { ...DEFAULT_WEBSITE_DETAILS },
  serviceCategories: [],
  servicesImages: {},
  galleryImages: [
    { id: 1, cat: 'bridal', title: 'Bridal glow', subtitle: 'Makeup and skin prep', image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80', classes: 'tile arch-t tall' },
    { id: 2, cat: 'skin', title: 'Hydra glow facial', subtitle: 'Skin care', image: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=800&q=80', classes: 'tile' },
    { id: 3, cat: 'hair', title: 'Colour melt & styling', subtitle: 'Hair care', image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80', classes: 'tile' },
    { id: 4, cat: 'nails', title: 'Gold fleck gel set', subtitle: 'Nail artistry', image: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=800&q=80', classes: 'tile arch-t tall' },
    { id: 5, cat: 'hair', title: 'Keratin smoothing & spa', subtitle: 'Hair care', image: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=1000&q=80', classes: 'tile wide' },
    { id: 6, cat: 'skin', title: 'Brightening botanical facial', subtitle: 'Skin care', image: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=800&q=80', classes: 'tile' },
    { id: 7, cat: 'nails', title: 'Luxury french manicure', subtitle: 'Nail artistry', image: 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=800&q=80', classes: 'tile' },
    { id: 8, cat: 'bridal', title: 'Reception makeup & draping', subtitle: 'Bridal artistry', image: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=1000&q=80', classes: 'tile wide' }
  ]
};

// GET current site settings from MongoDB
router.get('/', async (req, res) => {
  try {
    let settings = await Settings.findOne().lean();
    if (!settings) {
      settings = await Settings.create(defaultSettings).catch(() => defaultSettings);
    }
    if (!settings.serviceCategories) {
      settings.serviceCategories = [];
    }
    if (settings.logoSubtitle === undefined) {
      settings.logoSubtitle = defaultSettings.logoSubtitle;
    }
    settings.logoStyle = sanitizeLogoStyle(settings.logoStyle);
    settings.websiteDetails = mergeWebsiteDetails(settings.websiteDetails);
    res.json({ success: true, data: settings });
  } catch (err) {
    console.warn('[Settings GET] Falling back to default settings:', err.message);
    res.json({ success: true, data: defaultSettings });
  }
});

const SETTINGS_FIELDS = [
  'logoText', 'logoSubtitle', 'logoStyle', 'logoImageUrl', 'heroTagline', 'heroTitle', 'heroSubtitle', 'heroImageUrl',
  'websiteDetails', 'serviceCategories', 'servicesImages', 'galleryImages'
];

// Save handler with Cloudinary upload & MongoDB persistence
const handleSaveSettings = async (req, res) => {
  try {
    const updates = pick(req.body, SETTINGS_FIELDS);

    if (updates.logoSubtitle !== undefined) {
      updates.logoSubtitle = cleanText(updates.logoSubtitle, 120);
    }

    if (updates.logoStyle !== undefined) {
      updates.logoStyle = sanitizeLogoStyle(updates.logoStyle);
    }

    if (updates.websiteDetails !== undefined) {
      const { data, error } = sanitizeWebsiteDetails(updates.websiteDetails);
      if (error) return res.status(400).json({ success: false, message: error });
      updates.websiteDetails = data;
    }

    // Logo, hero and photos may arrive as data URIs; only image types (including SVG) are accepted
    for (const key of ['logoImageUrl', 'heroImageUrl']) {
      const v = updates[key];
      if (typeof v === 'string' && v.startsWith('data:') && !/^data:image\/(svg\+xml|png|jpe?g|webp|gif|avif|x-icon|vnd\.microsoft\.icon)[;,]/i.test(v)) {
        return res.status(400).json({ success: false, message: 'That file type is not supported. Use SVG, PNG, JPG, WebP, GIF or ICO.' });
      }
    }

    // 1 & 2. Brand Logo & Hero Image (upload concurrently if base64)
    const [uploadedLogo, uploadedHero] = await Promise.all([
      updates.logoImageUrl && typeof updates.logoImageUrl === 'string' && updates.logoImageUrl.startsWith('data:image/')
        ? uploadToCloudinary(updates.logoImageUrl, 'nilavi/brand')
        : Promise.resolve(updates.logoImageUrl),
      updates.heroImageUrl && typeof updates.heroImageUrl === 'string' && updates.heroImageUrl.startsWith('data:image/')
        ? uploadToCloudinary(updates.heroImageUrl, 'nilavi/hero')
        : Promise.resolve(updates.heroImageUrl)
    ]);
    if (updates.logoImageUrl !== undefined) updates.logoImageUrl = uploadedLogo;
    if (updates.heroImageUrl !== undefined) updates.heroImageUrl = uploadedHero;

    // 3. Dynamic Categories (upload images concurrently if base64 & cascade delete removed categories)
    if (Array.isArray(updates.serviceCategories)) {
      const prevSettings = await Settings.findOne().select('serviceCategories').lean();
      if (prevSettings && Array.isArray(prevSettings.serviceCategories)) {
        const newCatKeys = new Set(updates.serviceCategories.map(c => (c.id || '').toLowerCase().trim()));
        const removedCats = prevSettings.serviceCategories.filter(c => c.id && !newCatKeys.has(c.id.toLowerCase().trim()));

        if (removedCats.length > 0) {
          await Promise.all(removedCats.map((rem) => {
            const remId = rem.id;
            const remName = rem.name;
            return Service.deleteMany({
              $or: [
                { category: remId },
                { category: remName },
                { category: { $regex: new RegExp(`^${escapeRegex(remId)}$`, 'i') } },
                { category: { $regex: new RegExp(`^${escapeRegex(remName)}$`, 'i') } }
              ]
            });
          }));
        }
      }

      await Promise.all(updates.serviceCategories.map(async (cat) => {
        if (cat.image && typeof cat.image === 'string' && cat.image.startsWith('data:image/')) {
          cat.image = await uploadToCloudinary(cat.image, 'nilavi/categories');
        }
      }));
      // Also sync servicesImages map for backwards compatibility
      if (!updates.servicesImages || typeof updates.servicesImages !== 'object') updates.servicesImages = {};
      for (const cat of updates.serviceCategories) {
        if (cat.id && cat.image) {
          updates.servicesImages[cat.id] = cat.image;
        }
      }
    }

    // Clean and upload servicesImages to Cloudinary concurrently if base64
    if (updates.servicesImages && typeof updates.servicesImages === 'object') {
      const cleanImgMap = {};
      const entries = updates.servicesImages instanceof Map
        ? Array.from(updates.servicesImages.entries())
        : Object.entries(updates.servicesImages);
      await Promise.all(entries.map(async ([k, v]) => {
        if (!k || k.startsWith('$')) return;
        if (typeof v === 'string' && v.startsWith('data:image/')) {
          cleanImgMap[k] = await uploadToCloudinary(v, 'nilavi/categories');
        } else {
          cleanImgMap[k] = v;
        }
      }));
      updates.servicesImages = cleanImgMap;
    }

    // 4. Gallery Images (upload images concurrently if base64)
    if (Array.isArray(updates.galleryImages)) {
      await Promise.all(updates.galleryImages.map(async (item) => {
        if (item.image && typeof item.image === 'string' && item.image.startsWith('data:image/')) {
          item.image = await uploadToCloudinary(item.image, 'nilavi/gallery');
        }
      }));
    }

    // Save directly to MongoDB
    const saved = await Settings.findOneAndUpdate(
      {},
      { $set: updates },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
    if (saved) {
      saved.logoStyle = sanitizeLogoStyle(saved.logoStyle);
      saved.websiteDetails = mergeWebsiteDetails(saved.websiteDetails);
    }

    res.json({
      success: true,
      data: saved,
      message: 'Site settings, dynamic categories, and media saved to MongoDB successfully.'
    });
  } catch (err) {
    console.error('[Settings Save Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

router.post('/', requireAdmin, handleSaveSettings);
router.put('/', requireAdmin, handleSaveSettings);

function isPublicHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
  if (h === '::1' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return false;
  return true;
}

async function probePublicUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { status: 'error', detail: 'Invalid URL format.' };
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !isPublicHost(parsed.hostname)) {
    return { status: 'error', detail: 'URL must be a public http:// or https:// address.' };
  }
  try {
    let current = parsed;
    let res;
    for (let hop = 0; hop <= 3; hop += 1) {
      res = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NilavieeLinkCheck/1.0)',
          Accept: 'text/html,application/xhtml+xml'
        }
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc || hop === 3) break;
        const nextUrl = new URL(loc, current);
        if ((nextUrl.protocol !== 'http:' && nextUrl.protocol !== 'https:') || !isPublicHost(nextUrl.hostname)) {
          return { status: 'error', detail: 'Redirect target is not a permitted public address.' };
        }
        current = nextUrl;
        continue;
      }
      break;
    }
    if (res.status >= 200 && res.status < 400) {
      return { status: 'ok', detail: `Working (HTTP ${res.status})` };
    }
    if (res.status === 404 || res.status === 410) {
      return { status: 'error', detail: `Broken link (HTTP ${res.status} Not Found)` };
    }
    if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 999) {
      return { status: 'warn', detail: `Valid URL (platform blocked bot check: HTTP ${res.status}) — click Test to verify` };
    }
    return { status: 'warn', detail: `Responded with HTTP ${res.status} — click Test to verify` };
  } catch (err) {
    return { status: 'error', detail: `Could not reach URL (${err?.name === 'TimeoutError' ? 'timed out' : err?.message || 'network error'})` };
  }
}

router.post('/check-website-details', requireAdmin, async (req, res) => {
  try {
    const raw = (req.body && req.body.websiteDetails) || {};
    const phoneDisplay = formatPhoneDisplay(raw.phoneDisplay);
    const phoneDigits = String(raw.phoneDisplay || '').replace(/\D/g, '');
    const waDigitsRaw = String(raw.whatsappNumber || '').replace(/\D/g, '');
    const waDigits = waDigitsRaw.length === 10 ? `91${waDigitsRaw}` : waDigitsRaw;
    const email = cleanText(raw.email, 160);
    const hours = cleanText(raw.hours, 120);
    const address = cleanText(raw.address, 300);

    const results = [];

    // 1. Display Phone
    if (!phoneDisplay) {
      results.push({ key: 'phone', label: 'Display Phone Number', status: 'error', detail: 'Phone number is empty.' });
    } else if (phoneDigits.length < 10) {
      results.push({ key: 'phone', label: 'Display Phone Number', status: 'error', detail: 'Must have at least 10 digits.' });
    } else {
      results.push({
        key: 'phone',
        label: 'Display Phone Number',
        status: 'ok',
        detail: `Formatted as ${phoneDisplay}`,
        testUrl: `tel:${phoneDisplay.replace(/\s+/g, '')}`
      });
    }

    // 2. WhatsApp
    if (!waDigits || waDigits.length < 10) {
      results.push({ key: 'whatsapp', label: 'WhatsApp Number', status: 'error', detail: 'Enter at least 10 digits (12 digits with country code e.g. 91...).' });
    } else {
      const waUrl = `https://wa.me/${waDigits}`;
      results.push({
        key: 'whatsapp',
        label: 'WhatsApp Link',
        status: 'ok',
        detail: `Ready (${waUrl})`,
        testUrl: waUrl
      });
    }

    // 3. Email (optional)
    if (!email) {
      results.push({ key: 'email', label: 'Studio Email', status: 'muted', detail: 'Left blank (hidden on website).' });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      results.push({ key: 'email', label: 'Studio Email', status: 'error', detail: 'Email format looks invalid.' });
    } else {
      results.push({ key: 'email', label: 'Studio Email', status: 'ok', detail: `Valid (${email})`, testUrl: `mailto:${email}` });
    }

    // 4. Hours & Address
    if (!hours || !address) {
      results.push({
        key: 'studioInfo',
        label: 'Hours & Address',
        status: 'error',
        detail: `${!hours ? 'Opening hours missing. ' : ''}${!address ? 'Display address missing.' : ''}`.trim()
      });
    } else {
      results.push({ key: 'studioInfo', label: 'Hours & Address', status: 'ok', detail: `${hours} · ${address}` });
    }

    // 5. External Links (checked in parallel)
    const mapsRaw = cleanText(raw.mapsUrl, 1000);
    const igRaw = cleanText(raw.instagramUrl, 1000);
    const fbRaw = cleanText(raw.facebookUrl, 1000);
    const embedRaw = extractIframeSrc(raw.mapEmbedUrl);

    const checkLinkItem = async (key, label, val, optionalMsg) => {
      if (!val) return { key, label, status: 'muted', detail: optionalMsg };
      const check = validateWebUrl(val, label);
      if (check.error) return { key, label, status: 'error', detail: check.error };
      const probe = await probePublicUrl(check.value);
      return { key, label, status: probe.status, detail: probe.detail, testUrl: check.value };
    };

    const [igRes, fbRes, mapsRes] = await Promise.all([
      checkLinkItem('instagram', 'Instagram Link', igRaw, 'Left blank (Instagram icon hidden on website).'),
      checkLinkItem('facebook', 'Facebook Link', fbRaw, 'Left blank (Facebook icon hidden on website).'),
      mapsRaw
        ? checkLinkItem('mapsUrl', 'Google Maps Link', mapsRaw, '')
        : Promise.resolve({
            key: 'mapsUrl',
            label: 'Google Maps Link',
            status: 'ok',
            detail: 'Using auto-generated Google Maps search link from your address.',
            testUrl: address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : ''
          })
    ]);
    results.push(igRes, fbRes, mapsRes);

    // 6. Map Embed
    if (!embedRaw) {
      results.push({
        key: 'mapEmbed',
        label: 'Contact Page Map Embed',
        status: 'ok',
        detail: 'Using auto-generated Google Maps embed from your address.'
      });
    } else {
      const embedCheck = validateWebUrl(embedRaw, 'Google Maps embed link');
      if (embedCheck.error) {
        results.push({ key: 'mapEmbed', label: 'Contact Page Map Embed', status: 'error', detail: embedCheck.error });
      } else if (/\/maps\/embed/i.test(embedCheck.value) || /[?&]output=embed/i.test(embedCheck.value)) {
        results.push({ key: 'mapEmbed', label: 'Contact Page Map Embed', status: 'ok', detail: 'Valid Google Maps embed URL.' });
      } else {
        results.push({
          key: 'mapEmbed',
          label: 'Contact Page Map Embed',
          status: 'warn',
          detail: 'Share links cannot be embedded in an iframe—falling back to address search map. Use Google Maps → Share → Embed a map.'
        });
      }
    }

    const errors = results.filter((r) => r.status === 'error').length;
    res.json({ success: true, ok: errors === 0, errors, results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Check failed.' });
  }
});

// DELETE Category & Cascade Delete all Treatments under that category
router.delete('/categories/:id', requireAdmin, async (req, res) => {
  try {
    const rawId = req.params.id;
    const catId = decodeURIComponent(rawId).trim();

    // 1. Fetch current settings as lean POJO
    const settings = await Settings.findOne().lean() || {};
    const categories = Array.isArray(settings.serviceCategories) ? settings.serviceCategories : [];

    // Find the category to be deleted
    const targetCat = categories.find(
      c => c.id === catId ||
           (c.id && c.id.toLowerCase() === catId.toLowerCase()) ||
           (c.name && c.name.toLowerCase() === catId.toLowerCase())
    );

    const actualId = targetCat ? targetCat.id : catId;
    const actualName = targetCat ? targetCat.name : catId;

    // 2. Filter out category from serviceCategories
    const updatedCategories = categories.filter(c => {
      const cId = (c.id || '').toLowerCase().trim();
      const cName = (c.name || '').toLowerCase().trim();
      const targetId = (actualId || '').toLowerCase().trim();
      const targetName = (actualName || '').toLowerCase().trim();
      const reqId = (catId || '').toLowerCase().trim();
      if (cId === targetId || cId === targetName || cId === reqId) return false;
      if (cName === targetId || cName === targetName || cName === reqId) return false;
      return true;
    });

    // 3. Remove from servicesImages cleanly (filtering out any internal '$' keys)
    const updatedServicesImages = {};
    if (settings.servicesImages) {
      const entries = settings.servicesImages instanceof Map
        ? Array.from(settings.servicesImages.entries())
        : Object.entries(settings.servicesImages);

      for (const [key, val] of entries) {
        if (!key || key.startsWith('$')) continue;
        const kLower = key.toLowerCase().trim();
        if (
          kLower !== actualId.toLowerCase().trim() &&
          kLower !== actualName.toLowerCase().trim() &&
          kLower !== catId.toLowerCase().trim()
        ) {
          updatedServicesImages[key] = val;
        }
      }
    }

    // 4. Update Settings in MongoDB
    const saved = await Settings.findOneAndUpdate(
      {},
      { $set: { serviceCategories: updatedCategories, servicesImages: updatedServicesImages } },
      { new: true, upsert: true }
    ).lean();

    // 5. Cascade delete all Services belonging to this category
    const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const deleteQuery = {
      $or: [
        { category: actualId },
        { category: actualName },
        { category: catId },
        { category: { $regex: new RegExp(`^${escapeRegex(actualId)}$`, 'i') } },
        { category: { $regex: new RegExp(`^${escapeRegex(actualName)}$`, 'i') } },
        { category: { $regex: new RegExp(`^${escapeRegex(catId)}$`, 'i') } }
      ]
    };

    const deleteResult = await Service.deleteMany(deleteQuery);

    res.json({
      success: true,
      data: saved,
      deletedServicesCount: deleteResult.deletedCount || 0,
      deletedCategory: { id: actualId, name: actualName },
      message: `Category "${actualName}" and ${deleteResult.deletedCount || 0} treatment(s) deleted permanently.`
    });
  } catch (err) {
    console.error('[Category Delete Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
