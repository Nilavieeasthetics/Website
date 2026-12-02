import crypto from 'crypto';
import rateLimiter from 'express-rate-limit';
import jwt from 'jsonwebtoken';

const SESSION_TTL = '12h';
const COOKIE = 'nilavee_token';

// Rate limiter to slow down password guessing on the sign-in route
export const LoginLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many sign-in attempts. Please try again in 15 minutes.'
  }
});

const isProduction = () =>
  process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

export const cookieOptions = () => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: isProduction() ? 'none' : 'lax',
  maxAge: 12 * 60 * 60 * 1000
});

export const COOKIE_NAME = COOKIE;

const jwtSecret = () => process.env.JWT_SECRETE || process.env.JWT_SECRET || '';

// Constant-time string comparison (hashes first so lengths never leak)
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Check a user id and password against ADMIN_USER / ADMIN_PASS (set in the
 * server environment). Returns the admin profile on success, null otherwise.
 * Throws when the server has no admin login configured.
 */
export function checkAdminCredentials(username, password) {
  const expectedUser = process.env.ADMIN_USER;
  const expectedPass = process.env.ADMIN_PASS;
  if (!expectedUser || !expectedPass || !jwtSecret()) {
    const err = new Error('Admin sign-in is not configured on the server. Set ADMIN_USER, ADMIN_PASS and JWT_SECRETE.');
    err.code = 'NOT_CONFIGURED';
    throw err;
  }
  const userOk = safeEqual(String(username || '').trim().toLowerCase(), expectedUser.trim().toLowerCase());
  const passOk = safeEqual(password || '', expectedPass);
  if (!userOk || !passOk) return null;
  return { username: expectedUser.trim(), name: 'Studio Admin', role: 'ADMIN' };
}

export function createSessionToken(admin) {
  return jwt.sign({ sub: admin.username, role: admin.role, kind: 'admin' }, jwtSecret(), { expiresIn: SESSION_TTL });
}

/** Reads the Bearer token from the Authorization header or the session cookie. */
export function readBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) return authHeader.slice(7).trim();
  if (req.cookies && req.cookies[COOKIE]) return req.cookies[COOKIE];
  return '';
}

/** Returns the admin profile for a valid session token, otherwise null. */
export function findSession(token) {
  if (!token || typeof token !== 'string' || !jwtSecret()) return null;
  try {
    const decoded = jwt.verify(token, jwtSecret());
    if (decoded.kind !== 'admin') return null;
    return { username: decoded.sub, name: 'Studio Admin', role: decoded.role || 'ADMIN' };
  } catch {
    return null;
  }
}

/** Rejects the request unless it carries a valid admin session. */
export function requireAdmin(req, res, next) {
  const admin = findSession(readBearerToken(req));
  if (!admin) {
    return res.status(401).json({ success: false, message: 'Your session has ended. Please sign in again.' });
  }
  req.admin = admin;
  next();
}

export const protectAdmin = requireAdmin;

/** Attaches the admin when signed in but never blocks the request. */
export function attachAdmin(req, res, next) {
  const admin = findSession(readBearerToken(req));
  if (admin) req.admin = admin;
  next();
}

export default {
  requireAdmin,
  protectAdmin,
  attachAdmin,
  LoginLimiter,
  readBearerToken,
  findSession,
  createSessionToken,
  checkAdminCredentials
};
