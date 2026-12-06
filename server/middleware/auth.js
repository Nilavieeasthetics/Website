import rateLimiter from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/user.js';
import { verifyFirebaseIdToken } from '../config/firebase.js';

const SESSION_TTL = '12h';
const COOKIE = 'nilavee_token';
const ALLOWED_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN'];

export const COOKIE_NAME = COOKIE;

const isProduction = () =>
  process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

export const cookieOptions = () => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: 'lax',
  maxAge: 12 * 60 * 60 * 1000
});

export const jwtSecret = () => process.env.JWT_SECRETE || process.env.JWT_SECRET || '';

export const getConfiguredAdminEmails = () => {
  const raw = process.env.ADMIN_EMAIL || process.env.OFFICIAL_ADMIN_EMAIL || '';
  return raw
    .toLowerCase()
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
};

export const getOfficialAdminEmail = () => {
  const raw = process.env.ADMIN_EMAIL || process.env.OFFICIAL_ADMIN_EMAIL || '';
  return raw.toLowerCase().split(',').map((e) => e.trim()).filter(Boolean)[0] || '';
};

// Rate limiter to slow down brute-force sign-in attempts
export const LoginLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again after 15 minutes.'
  }
});

/**
 * Extracts Bearer token from request Authorization header or session cookie.
 */
export function readBearerToken(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies[COOKIE]) {
    return req.cookies[COOKIE];
  }
  return '';
}

export function createSessionToken(user) {
  const secret = jwtSecret();
  if (!secret) return '';
  return jwt.sign(
    {
      id: user._id ? String(user._id) : undefined,
      sub: user.email || user.username,
      email: user.email,
      name: user.name || 'Studio Admin',
      role: user.role || 'SUPER_ADMIN',
      kind: 'admin'
    },
    secret,
    { expiresIn: SESSION_TTL }
  );
}

/**
 * Verifies a signed HMAC session JWT synchronously when available.
 */
export function findSession(token) {
  const secret = jwtSecret();
  if (!token || typeof token !== 'string' || !secret) return null;
  try {
    const decoded = jwt.verify(token.trim(), secret);
    if (decoded.kind !== 'admin' || !ALLOWED_ADMIN_ROLES.includes(decoded.role || 'ADMIN')) return null;
    return {
      id: decoded.id || decoded.sub,
      email: decoded.email || decoded.sub,
      name: decoded.name || 'Studio Admin',
      role: decoded.role || 'ADMIN'
    };
  } catch {
    return null;
  }
}

/**
 * Core security verifier:
 * 1. Verifies Firebase ID Token (primary) or server-signed session JWT.
 * 2. Validates user existence & active status against MongoDB or ADMIN_EMAIL allowlist.
 * 3. Enforces SUPER_ADMIN or ADMIN role.
 */
async function authenticateUser(req) {
  const token = readBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, message: 'Authorization token missing. Please sign in.' };
  }

  let email = '';
  let firebaseUid = '';
  let decodedFirebaseToken = null;

  try {
    const decodedFirebase = await verifyFirebaseIdToken(token);
    decodedFirebaseToken = decodedFirebase;
    if (decodedFirebase.email_verified === false) {
      return {
        ok: false,
        status: 403,
        message: 'Access denied: Please verify your email address before signing in.'
      };
    }
    email = (decodedFirebase.email || '').toLowerCase().trim();
    firebaseUid = decodedFirebase.uid;
    req.firebaseUser = decodedFirebase;
  } catch {
    const secret = jwtSecret();
    if (secret) {
      try {
        const decodedJwt = jwt.verify(token, secret);
        if (decodedJwt.kind === 'admin' && ALLOWED_ADMIN_ROLES.includes(decodedJwt.role || 'ADMIN')) {
          const admin = {
            id: decodedJwt.id || decodedJwt.sub,
            email: decodedJwt.email || decodedJwt.sub,
            name: decodedJwt.name || 'Studio Admin',
            role: decodedJwt.role || 'ADMIN'
          };
          req.admin = admin;
          return { ok: true, user: admin };
        }
        if (decodedJwt.id) {
          const user = await UserModel.findById(decodedJwt.id);
          if (user && user.isActive && ALLOWED_ADMIN_ROLES.includes(user.role)) {
            req.user = user;
            req.admin = {
              id: user._id,
              email: user.email,
              name: user.name || 'Studio Admin',
              role: user.role
            };
            return { ok: true, user: req.admin };
          }
        }
      } catch {
        // Fall through to 401
      }
    }

    return {
      ok: false,
      status: 401,
      message: 'Invalid or expired session token. Please sign in again.'
    };
  }

  const adminEmails = getConfiguredAdminEmails();
  const isConfiguredAdmin = Boolean(email && adminEmails.includes(email));
  let user = null;

  try {
    user = await UserModel.findOne({
      $or: [
        ...(firebaseUid ? [{ firebaseUid }] : []),
        ...(email ? [{ email }] : [])
      ]
    }).select('+password +passwordUpdatedAt +firebasePasswordSynced');

    if (!user && isConfiguredAdmin) {
      user = new UserModel({
        firebaseUid,
        email,
        name: req.firebaseUser?.name || 'Nilavi Admin',
        role: 'SUPER_ADMIN',
        isActive: true,
        lastLogin: new Date()
      });
      await user.save();
    }
  } catch (err) {
    console.error('[Auth Middleware] Database lookup notice:', err.message);
  }

  if (!user) {
    if (isConfiguredAdmin) {
      const admin = {
        id: firebaseUid,
        email,
        name: req.firebaseUser?.name || 'Studio Admin',
        role: 'SUPER_ADMIN'
      };
      req.admin = admin;
      return { ok: true, user: admin };
    }
    return {
      ok: false,
      status: 403,
      message: 'Access denied: Your account does not have administrator privileges.'
    };
  }

  if (!user.isActive) {
    return {
      ok: false,
      status: 403,
      message: 'Your administrator account has been deactivated.'
    };
  }

  if (!ALLOWED_ADMIN_ROLES.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      message: 'Access denied: Administrator privileges required.'
    };
  }

  if (decodedFirebaseToken?.firebase?.sign_in_provider === 'password' && user.password) {
    const isOutOfSync = user.firebasePasswordSynced !== true;
    const issuedBeforeReset =
      Boolean(user.passwordUpdatedAt) &&
      Boolean(decodedFirebaseToken.auth_time) &&
      decodedFirebaseToken.auth_time * 1000 < new Date(user.passwordUpdatedAt).getTime() - 5000;
    if (isOutOfSync || issuedBeforeReset) {
      return {
        ok: false,
        status: 401,
        message: 'Your session has expired. Please sign in again.'
      };
    }
  }

  if (!user.firebaseUid && firebaseUid) {
    user.firebaseUid = firebaseUid;
    user.save().catch(() => {});
  }

  req.user = user;
  req.admin = {
    id: user._id || firebaseUid,
    email: user.email,
    name: user.name || 'Studio Admin',
    role: user.role
  };

  return { ok: true, user: req.admin };
}

export async function requireAdmin(req, res, next) {
  const result = await authenticateUser(req);
  if (!result.ok) {
    return res.status(result.status).json({
      success: false,
      message: result.message
    });
  }
  next();
}

export const protectAdmin = requireAdmin;

export async function attachAdmin(req, res, next) {
  try {
    await authenticateUser(req);
  } catch {
    // Non-blocking for public endpoints
  }
  next();
}

export default {
  COOKIE_NAME,
  cookieOptions,
  requireAdmin,
  protectAdmin,
  attachAdmin,
  LoginLimiter,
  readBearerToken,
  createSessionToken,
  findSession,
  getConfiguredAdminEmails,
  getOfficialAdminEmail
};
