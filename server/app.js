// Express Application Configuration (shared across local dev and Vercel serverless)
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure server/.env is loaded whether run from repo root or inside server/
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

import mongoose from 'mongoose';
import { connectdb } from './config/database.js';
import authRouter from './routes/auth.js';
import bookingsRouter from './routes/bookings.js';
import inquiriesRouter from './routes/inquiries.js';
import servicesRouter from './routes/services.js';
import reviewsRouter from './routes/reviews.js';
import crmRouter from './routes/crm.js';
import settingsRouter from './routes/settings.js';
import workshopsRouter from './routes/workshops.js';
import seoRouter from './routes/seo.js';

const app = express();

// Behind Vercel / any reverse proxy: needed for correct client IPs (rate limiting)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Defensive HTTP security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Smaller responses on any host (Vercel already compresses; other hosts do not)
app.use(compression());

// Restrictive CORS allowlist so untrusted third-party origins cannot send credentialed requests
const allowedOrigins = new Set(
  [
    'https://nilaviee.liftabit.in',
    'https://www.nilaviee.liftabit.in',
    process.env.SITE_URL,
    process.env.VITE_SITE_URL,
    ...(process.env.FRONTEND_URL || '').split(','),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
    ...(process.env.CORS_ORIGINS || '').split(','),
    ...(process.env.NODE_ENV !== 'production'
      ? ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173', 'http://localhost:2004']
      : [])
  ]
    .map((u) => {
      const cleaned = String(u || '').trim().replace(/^['"]|['"]$/g, '');
      if (!cleaned) return '';
      const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      try { return new URL(withProto).origin; } catch { return ''; }
    })
    .filter(Boolean)
);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

app.use(cookieParser());
// Allow larger payloads only for admin media upload endpoints; cap all other routes at 512kb
const uploadJsonParser = express.json({ limit: '35mb' });
app.use(['/api/settings', '/api/services', '/api/workshops'], uploadJsonParser);
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: true, limit: '512kb' }));

// Database connection middleware: ensures MongoDB Atlas is connected before handling any data route
app.use(async (req, res, next) => {
  if (req.path === '/' || req.path === '/api/health' || req.path === '/health') {
    return next();
  }
  try {
    await connectdb();
  } catch (err) {
    console.error('[Database Middleware Error]', err.message);
  }
  next();
});

// URL normalizer: ensure request paths match our /api route prefixes
app.use((req, res, next) => {
  if (req.url && !req.url.startsWith('/api') && req.url !== '/') {
    req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  }
  next();
});

// Public, read-only content is cached at the edge so repeat visits are instant.
// Anything requested with a sign-in token is never cached.
const PUBLIC_CACHEABLE = /^\/api\/(settings|services|reviews|workshops)\/?$/;
app.use((req, res, next) => {
  if (req.method === 'GET' && PUBLIC_CACHEABLE.test(req.path) && !req.headers.authorization && !req.query.all) {
    // Browsers always revalidate (so a visitor never sees stale content after an admin edit);
    // only the CDN keeps a copy for a few seconds, keyed per Origin so CORS headers stay accurate.
    res.vary('Origin');
    res.set('Cache-Control', 'public, max-age=0, must-revalidate');
    res.set('Vercel-CDN-Cache-Control', 'max-age=10, stale-while-revalidate=60');
  }
  next();
});

// Request logger for visibility
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.path} ${res.statusCode} - ${duration}ms`);
    }
  });
  next();
});

// Root & Health Checks
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Nilaviee Aesthetics & Beauty Studio API is operational',
    version: '2.0.0'
  });
});

app.get('/api/health', async (req, res) => {
  try {
    await connectdb();
  } catch (err) {
    console.error('[Health Check DB Connect]', err.message);
  }
  const dbState = mongoose.connection ? mongoose.connection.readyState : 0;
  const dbStatus = dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';
  res.json({
    status: 'healthy',
    database: dbStatus,
    hasMongoUri: Boolean(process.env.MONGO_URI || process.env.MONGODB_URI),
    studio: 'Nilaviee Aesthetics & Beauty Studio',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/inquiries', inquiriesRouter);
app.use('/api/services', servicesRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/crm', crmRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/workshops', workshopsRouter);
// robots.txt and sitemap.xml (reachable at /robots.txt, /sitemap.xml and under /api)
app.use('/api', seoRouter);

// 404 handler for API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

export default app;
