import { signOut } from 'firebase/auth';
import { auth } from '../config/firebase';

const TOKEN_KEY = 'nilavi_admin_token';

let unauthorizedHandler = null;

export const getAdminToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setAdminToken = (token) => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable */
  }
};

export const clearAdminToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
};

export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

export async function adminFetch(url, options = {}) {
  let token = getAdminToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res = await fetch(url, { ...options, headers });

  // Refresh Firebase ID token once if it expired while the browser stayed open
  if (res.status === 401 && auth?.currentUser) {
    try {
      const freshToken = await auth.currentUser.getIdToken(true);
      setAdminToken(freshToken);
      headers.Authorization = `Bearer ${freshToken}`;
      res = await fetch(url, { ...options, headers });
    } catch {
      /* fall through to unauthorized handling */
    }
  }

  if (res.status === 401) {
    clearAdminToken();
    if (unauthorizedHandler) unauthorizedHandler();
  }
  return res;
}

// Verify a signed-in Firebase user with the backend and persist the session token
export async function loginWithFirebase(firebaseUser) {
  const idToken = await firebaseUser.getIdToken(true);
  setAdminToken(idToken);

  const postLogin = () =>
    fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ idToken, email: firebaseUser.email })
    });

  let res;
  try {
    res = await postLogin();
    if (res.status === 502 || res.status === 503) {
      await new Promise((r) => setTimeout(r, 1200));
      res = await postLogin();
    }
  } catch {
    clearAdminToken();
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }

  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }

  if (!res.ok || !data.success || !data.user) {
    clearAdminToken();
    await signOut(auth).catch(() => {});
    if (res.status === 403) {
      throw new Error(data.message || 'Access Denied: This account is not registered with administrator privileges.');
    }
    throw new Error(data.message || 'Sign-in verification failed. Please try again.');
  }

  setAdminToken(data.token || idToken);
  return data.user;
}

// Fallback email + password login against server/MongoDB (supports passwords updated via Email OTP)
export async function loginWithPassword(email, password) {
  let res;
  try {
    res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok || !data.success || !data.user || !data.token) {
    const err = new Error(data.message || 'Invalid email or password.');
    err.allowFirebaseFallback = Boolean(data.allowFirebaseFallback);
    throw err;
  }
  setAdminToken(data.token);
  return data.user;
}

// Step 1 of Forgot Password: send a 6-digit OTP to the authorized admin email
export async function sendPasswordResetOtp(email) {
  let res;
  try {
    res = await fetch('/api/auth/forgot-password/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Could not send OTP. Please try again.');
  }
  return data;
}

// Step 2 of Forgot Password: verify 6-digit OTP first and return a one-time resetToken
export async function verifyPasswordResetOtp(otp) {
  let res;
  try {
    res = await fetch('/api/auth/forgot-password/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp })
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok || !data.success || !data.resetToken) {
    throw new Error(data.message || 'Invalid verification code. Please try again.');
  }
  return data;
}

// Step 3 of Forgot Password: set new password using verified resetToken and sign in immediately
export async function resetPasswordWithOtp({ resetToken, newPassword }) {
  let res;
  try {
    res = await fetch('/api/auth/forgot-password/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetToken, newPassword })
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok || !data.success || !data.token || !data.user) {
    throw new Error(data.message || 'Could not update password.');
  }
  setAdminToken(data.token);
  return data.user;
}

// Ask the server whether the stored token is still a live session
export async function verifyAdminSession() {
  if (!getAdminToken()) return null;
  try {
    const res = await fetch('/api/auth/verify', {
      headers: { Authorization: `Bearer ${getAdminToken()}` }
    });
    if (!res.ok) {
      clearAdminToken();
      return null;
    }
    const data = await res.json();
    return data.user || { username: 'admin', role: 'ADMIN' };
  } catch {
    return null;
  }
}

export async function logoutAdmin() {
  const token = getAdminToken();
  clearAdminToken();
  if (auth) await signOut(auth).catch(() => {});
  if (!token) return;
  try {
    await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  } catch {
    /* already signed out locally */
  }
}
