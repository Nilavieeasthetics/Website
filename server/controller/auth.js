import {
  COOKIE_NAME,
  checkAdminCredentials,
  cookieOptions,
  createSessionToken
} from '../middleware/auth.js';

export const Login = (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Enter your user ID and password.' });
  }

  try {
    const admin = checkAdminCredentials(username, password);
    if (!admin) {
      return res.status(401).json({ success: false, message: 'User ID or password is incorrect.' });
    }
    const token = createSessionToken(admin);
    res.cookie(COOKIE_NAME, token, cookieOptions());
    return res.status(200).json({ success: true, token, user: admin });
  } catch (err) {
    if (err.code === 'NOT_CONFIGURED') {
      console.error('[Login]', err.message);
      return res.status(503).json({ success: false, message: err.message });
    }
    console.error('[Login Error]', err);
    return res.status(500).json({ success: false, message: 'Could not sign in. Please try again.' });
  }
};

export const GetUser = (req, res) => {
  if (!req.admin) return res.status(401).json({ success: false, message: 'Not signed in.' });
  return res.status(200).json({ success: true, user: req.admin });
};

export const logoutAdmin = (req, res) => {
  const { maxAge, ...clearOptions } = cookieOptions();
  res.clearCookie(COOKIE_NAME, clearOptions);
  return res.status(200).json({ success: true, message: 'Signed out.' });
};
