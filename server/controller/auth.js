import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { UserModel } from '../models/user.js';
import { verifyFirebaseIdToken, updateFirebaseUserPassword } from '../config/firebase.js';
import { sendAdminOtpEmail } from '../utils/mailer.js';
import {
  COOKIE_NAME,
  cookieOptions,
  createSessionToken,
  getConfiguredAdminEmails,
  getOfficialAdminEmail,
  readBearerToken
} from '../middleware/auth.js';

const ALLOWED_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN'];
const OTP_TTL_MS = 10 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function hashSecretValue(scope, value) {
  return crypto
    .createHash('sha256')
    .update(`${scope}:${String(value).trim()}`)
    .digest('hex');
}

function hashOtp(email, otp) {
  return hashSecretValue(String(email).toLowerCase().trim(), otp);
}

function safeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export const Login = async (req, res) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization || '';
    const headerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const bodyToken = req.body?.idToken || req.body?.token || '';
    const hasPasswordBody = Boolean(req.body?.email && req.body?.password);
    // Never let an old session cookie shadow an explicit Firebase token or email+password login body
    const tokenToVerify = bodyToken || headerToken || (hasPasswordBody ? '' : readBearerToken(req));

    let email = String(req.body?.email || '').toLowerCase().trim();
    let firebaseUid = null;
    let displayName = '';
    let decodedFirebase = null;

    if (tokenToVerify) {
      try {
        const decoded = await verifyFirebaseIdToken(tokenToVerify);
        decodedFirebase = decoded;
        if (decoded.email_verified === false) {
          return res.status(403).json({
            success: false,
            message: 'Please verify your email address before signing in.'
          });
        }
        email = String(decoded.email || email).toLowerCase().trim();
        firebaseUid = decoded.uid;
        displayName = decoded.name || '';
      } catch (verifyErr) {
        const reason = String(verifyErr?.message || '');
        console.error('[Login Firebase Verify Error]', verifyErr?.code || '', reason);
        let clientMessage = 'Invalid or expired Firebase authentication token.';
        if (reason.includes('incorrect "aud"') || reason.includes('audience')) {
          clientMessage = 'Firebase project mismatch between frontend and backend. Ensure FIREBASE_PROJECT_ID matches VITE_FIREBASE_PROJECT_ID.';
        } else if (reason.includes('ENOTFOUND') || reason.includes('EAI_AGAIN') || reason.includes('network')) {
          clientMessage = 'Backend could not reach Google servers to verify the Firebase token. Check server internet/DNS access.';
        } else if (reason.includes('expired') || reason.includes('too early')) {
          clientMessage = 'Firebase session expired or device clock is out of sync. Refresh the page and sign in again.';
        }
        return res.status(401).json({
          success: false,
          message: clientMessage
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
      }).select('+password +passwordUpdatedAt +firebasePasswordSynced +loginAttempts +lockUntil');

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
          ? 'Access denied: This account does not have administrator privileges.'
          : 'Invalid email or password.'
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

    if (tokenToVerify && decodedFirebase) {
      const signInProvider = decodedFirebase.firebase?.sign_in_provider || '';
      if (user.password && signInProvider === 'password') {
        const isOutOfSync = user.firebasePasswordSynced !== true;
        const issuedBeforeReset =
          Boolean(user.passwordUpdatedAt) &&
          Boolean(decodedFirebase.auth_time) &&
          decodedFirebase.auth_time * 1000 < new Date(user.passwordUpdatedAt).getTime() - 5000;
        if (isOutOfSync || issuedBeforeReset) {
          return res.status(401).json({
            success: false,
            message: 'Invalid email or password.'
          });
        }
      }
    }

    if (!tokenToVerify) {
      const password = String(req.body?.password || '');
      if (!password) {
        return res.status(400).json({ success: false, message: 'Password is required.' });
      }
      if (!user.password) {
        return res.status(401).json({
          success: false,
          allowFirebaseFallback: isConfiguredAdmin || ALLOWED_ADMIN_ROLES.includes(user.role),
          message: 'Invalid email or password.'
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
    if (!sessionToken) {
      console.error('[Login] JWT signing secret is missing.');
      return res.status(503).json({
        success: false,
        message: 'Sign-in service is temporarily unavailable. Please try again later.'
      });
    }
    res.cookie(COOKIE_NAME, sessionToken, cookieOptions());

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

/**
 * Step 1: Sends a 6-digit OTP strictly to the official studio administrator email inbox.
 */
export const sendResetOtp = async (req, res) => {
  try {
    // Locked server-side to the single admin email configured in .env
    const email = getOfficialAdminEmail();
    if (!email) {
      console.error('[Send Reset OTP] ADMIN_EMAIL is not configured in server environment.');
      return res.status(503).json({
        success: false,
        message: 'Password recovery is temporarily unavailable. Please contact studio support.'
      });
    }

    let user = await UserModel.findOne({ email }).select('+otpLastSentAt');
    if (!user) {
      user = new UserModel({
        email,
        name: 'Nilaviee Official Admin',
        role: 'SUPER_ADMIN',
        isVerified: true,
        isActive: true
      });
    }

    if (!user.isActive || !ALLOWED_ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Official administrator account is disabled.'
      });
    }

    if (user.otpLastSentAt && Date.now() - new Date(user.otpLastSentAt).getTime() < OTP_COOLDOWN_MS) {
      return res.status(429).json({
        success: false,
        message: 'OTP was sent just now. Please wait 30 seconds before requesting another.'
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    user.otpHash = hashOtp(email, otp);
    user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    user.otpAttempts = 0;
    user.otpLastSentAt = new Date();
    await user.save();

    await sendAdminOtpEmail({ to: email, otp });

    return res.status(200).json({
      success: true,
      email,
      message: `A 6-digit verification code has been sent to ${email}. Please check your inbox and spam folder.`
    });
  } catch (error) {
    if (error.code === 'MAIL_NOT_CONFIGURED') {
      console.error('[Send Reset OTP Config Error]', error.message);
      return res.status(503).json({
        success: false,
        message: 'Email delivery is temporarily unavailable. Please try again later.'
      });
    }
    console.error('[Send Reset OTP Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to send verification code right now. Please try again shortly.'
    });
  }
};

/**
 * Step 2: Verifies the 6-digit OTP first and issues a one-time resetToken for Step 3.
 */
export const verifyResetOtp = async (req, res) => {
  try {
    const email = getOfficialAdminEmail();
    if (!email) {
      console.error('[Verify Reset OTP] ADMIN_EMAIL is not configured in server environment.');
      return res.status(503).json({
        success: false,
        message: 'Password recovery is temporarily unavailable. Please contact studio support.'
      });
    }
    const otp = String(req.body?.otp || '').replace(/\s+/g, '');

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Enter the complete 6-digit verification code.' });
    }

    const user = await UserModel.findOne({ email }).select('+otpHash +otpExpiresAt +otpAttempts');
    if (!user || !user.isActive || !ALLOWED_ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Administrator account not found.' });
    }

    if (!user.otpHash || !user.otpExpiresAt || new Date(user.otpExpiresAt).getTime() < Date.now()) {
      return res.status(400).json({ success: false, message: 'Verification code has expired. Please request a new code.' });
    }

    if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      user.otpHash = undefined;
      user.otpExpiresAt = undefined;
      await user.save();
      return res.status(429).json({ success: false, message: 'Too many invalid attempts. Please request a new code.' });
    }

    const candidateHash = hashOtp(email, otp);
    if (!safeEqualHex(candidateHash, user.otpHash)) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      const left = Math.max(0, OTP_MAX_ATTEMPTS - user.otpAttempts);
      return res.status(400).json({
        success: false,
        message: left > 0
          ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new code.'
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    user.resetTokenHash = hashSecretValue(`reset:${email}`, resetToken);
    user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    return res.status(200).json({
      success: true,
      resetToken,
      message: 'Code verified. Set your new password below.'
    });
  } catch (error) {
    console.error('[Verify Reset OTP Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Could not verify code right now. Please try again.'
    });
  }
};

/**
 * Step 3: Sets the new password using the verified resetToken and immediately signs admin in.
 */
export const resetPasswordWithOtp = async (req, res) => {
  try {
    const email = getOfficialAdminEmail();
    if (!email) {
      console.error('[Reset Password OTP] ADMIN_EMAIL is not configured in server environment.');
      return res.status(503).json({
        success: false,
        message: 'Password recovery is temporarily unavailable. Please contact studio support.'
      });
    }
    const resetToken = String(req.body?.resetToken || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!resetToken) {
      return res.status(400).json({ success: false, message: 'Verify your OTP code first before setting a new password.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const user = await UserModel.findOne({ email }).select('+resetTokenHash +resetTokenExpiresAt +password');
    if (!user || !user.isActive || !ALLOWED_ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Administrator account not found.' });
    }

    if (!user.resetTokenHash || !user.resetTokenExpiresAt || new Date(user.resetTokenExpiresAt).getTime() < Date.now()) {
      return res.status(400).json({ success: false, message: 'Reset session expired. Please verify a new OTP code.' });
    }

    const candidateResetHash = hashSecretValue(`reset:${email}`, resetToken);
    if (!safeEqualHex(candidateResetHash, user.resetTokenHash)) {
      return res.status(400).json({ success: false, message: 'Invalid verification session. Please verify OTP again.' });
    }

    // Sync password to Firebase Authentication if Admin service account credentials are configured
    const fbSync = await updateFirebaseUserPassword(email, newPassword).catch(() => ({ updated: false }));

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordUpdatedAt = new Date();
    user.firebasePasswordSynced = Boolean(fbSync?.updated);
    user.resetTokenHash = undefined;
    user.resetTokenExpiresAt = undefined;
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    user.lastLogin = new Date();
    await user.save();

    const sessionToken = createSessionToken(user);
    if (!sessionToken) {
      console.error('[Reset Password OTP] JWT signing secret is missing.');
      return res.status(503).json({
        success: false,
        message: 'Password updated, but sign-in session could not be initialized. Please sign in again.'
      });
    }
    res.cookie(COOKIE_NAME, sessionToken, cookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully. Signing you in…',
      firebaseSynced: Boolean(fbSync?.updated),
      token: sessionToken,
      user: {
        id: user._id,
        name: user.name || 'Studio Admin',
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('[Reset Password OTP Error]', error);
    return res.status(500).json({
      success: false,
      message: 'Could not reset password right now. Please try again.'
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
