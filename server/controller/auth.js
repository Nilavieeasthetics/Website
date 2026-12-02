import bcrypt from 'bcryptjs';
import { UserModel } from '../models/user.js';
import { verifyFirebaseIdToken } from '../config/firebase.js';
import {
  COOKIE_NAME,
  cookieOptions,
  createSessionToken,
  getConfiguredAdminEmails,
  readBearerToken
} from '../middleware/auth.js';

const ALLOWED_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN'];

export const Login = async (req, res) => {
  try {
    const bearerToken = readBearerToken(req);
    const bodyToken = req.body?.idToken || req.body?.token;
    const tokenToVerify = bearerToken || bodyToken;

    let email = String(req.body?.email || '').toLowerCase().trim();
    let firebaseUid = null;
    let displayName = '';

    if (tokenToVerify) {
      try {
        const decoded = await verifyFirebaseIdToken(tokenToVerify);
        email = String(decoded.email || email).toLowerCase().trim();
        firebaseUid = decoded.uid;
        displayName = decoded.name || '';
      } catch {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired Firebase authentication token.'
        });
      }
    }

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email or Firebase authentication token is required.'
      });
    }

    const adminEmails = getConfiguredAdminEmails();
    const isConfiguredAdmin = Boolean(email && adminEmails.includes(email));

    let user = null;
    try {
      user = await UserModel.findOne({
        $or: [
          ...(firebaseUid ? [{ firebaseUid }] : []),
          { email }
        ]
      }).select('+password +loginAttempts +lockUntil');

      if (!user && isConfiguredAdmin) {
        user = new UserModel({
          firebaseUid: firebaseUid || undefined,
          email,
          name: displayName || 'Nilavi Admin',
          role: 'SUPER_ADMIN',
          isActive: true,
          lastLogin: new Date()
        });
        await user.save();
      }
    } catch (dbErr) {
      console.warn('[Login] DB user lookup notice:', dbErr.message);
    }

    // If Firebase verified the email and it's in the admin allowlist even without DB user record
    if (!user && tokenToVerify && isConfiguredAdmin) {
      const adminProfile = {
        id: firebaseUid,
        name: displayName || 'Studio Admin',
        email,
        role: 'SUPER_ADMIN'
      };
      const sessionToken = createSessionToken(adminProfile) || tokenToVerify;
      res.cookie(COOKIE_NAME, sessionToken, cookieOptions());
      return res.status(200).json({
        success: true,
        message: 'Authentication successful',
        token: sessionToken,
        user: adminProfile
      });
    }

    if (!user || !user.isActive) {
      return res.status(tokenToVerify ? 403 : 401).json({
        success: false,
        message: tokenToVerify
          ? 'Access denied: This Google/Firebase account does not have administrator privileges.'
          : 'Account not found or has been disabled.'
      });
    }

    if (!ALLOWED_ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Administrator privileges required.'
      });
    }

    if (user.lockUntil && user.lockUntil > Date.now()) {
      return res.status(423).json({
        success: false,
        message: 'Too many failed attempts. Account locked temporarily.'
      });
    }

    if (!tokenToVerify) {
      const password = String(req.body?.password || '');
      if (!password) {
        return res.status(400).json({ success: false, message: 'Password is required.' });
      }
      if (!user.password) {
        return res.status(401).json({
          success: false,
          message: 'Please sign in via Firebase Email or Google Sign-In.'
        });
      }
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        user.loginAttempts = (user.loginAttempts || 0) + 1;
        if (user.loginAttempts >= 5) {
          user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        await user.save();
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }
    }

    user.loginAttempts = 0;
    user.lockUntil = undefined;
    user.lastLogin = new Date();
    if (firebaseUid && !user.firebaseUid) user.firebaseUid = firebaseUid;
    if (displayName && !user.name) user.name = displayName;
    await user.save();

    const adminProfile = {
      id: user._id,
      name: user.name || 'Studio Admin',
      email: user.email,
      role: user.role
    };

    const sessionToken = createSessionToken(user) || tokenToVerify;
    if (sessionToken) {
      res.cookie(COOKIE_NAME, sessionToken, cookieOptions());
    }

    return res.status(200).json({
      success: true,
      message: 'Authentication successful',
      token: sessionToken,
      user: adminProfile
    });
  } catch (error) {
    console.error('[Login Controller Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication.'
    });
  }
};

export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const existing = await UserModel.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const user = new UserModel({
      name: name || '',
      email: cleanEmail,
      password: hashedPassword,
      role: 'CUSTOMER',
      isActive: true
    });

    await user.save();
    return res.status(201).json({ success: true, message: 'Account registered successfully.' });
  } catch (error) {
    console.error('[Register Error]', error);
    return res.status(500).json({ success: false, message: 'Failed to register account.' });
  }
};

export const GetUser = (req, res) => {
  if (!req.admin && !req.user) {
    return res.status(401).json({ success: false, message: 'Not signed in.' });
  }
  const user = req.admin || {
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role
  };
  return res.status(200).json({ success: true, user });
};

export const logoutAdmin = (req, res) => {
  const { maxAge, ...clearOptions } = cookieOptions();
  res.clearCookie(COOKIE_NAME, clearOptions);
  return res.status(200).json({ success: true, message: 'Signed out.' });
};
