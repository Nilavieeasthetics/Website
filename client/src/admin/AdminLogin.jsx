import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, AlertCircle } from 'lucide-react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../config/firebase';
import { loginWithFirebase } from '../lib/api';
import './login.css';

const googleProvider = new GoogleAuthProvider();

export default function AdminLogin({ onLoginSuccess, onBackToSite, logoImageUrl = '', logoText = 'Nilaviee' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase sign-in is not configured. Set VITE_FIREBASE_* environment variables and redeploy.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = await loginWithFirebase(credential.user);
      onLoginSuccess(user);
    } catch (err) {
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/invalid-email'
      ) {
        setError('Invalid email or password. Use your Firebase administrator email or Sign in with Google below.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many failed sign-in attempts. Please wait a few minutes and try again.');
      } else if (err.code === 'auth/user-disabled') {
        setError('This administrator account has been disabled.');
      } else {
        setError(err.message || 'Sign-in failed. Please try again.');
      }
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase sign-in is not configured. Set VITE_FIREBASE_* environment variables and redeploy.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = await loginWithFirebase(result.user);
      onLoginSuccess(user);
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setError(err.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="al-page">
      <section className="al-card" aria-labelledby="al-title">
        <div className="al-brand">
          <img src={logoImageUrl || '/nilavi-gold-brand.png'} alt={logoText} />
        </div>

        <h1 id="al-title">Studio sign in</h1>
        <p className="al-sub">Sign in with your administrator email or Google account to manage the studio.</p>

        {error && (
          <div className="al-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <label className="al-field">
            <span>Admin Email</span>
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nilavee@gmail.com"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck="false"
              autoFocus
              required
            />
          </label>

          <label className="al-field">
            <span>Password</span>
            <div className="al-pass">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <button type="submit" className="al-submit" disabled={loading || !email.trim() || !password}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="al-divider"><span>or</span></div>

        <button
          type="button"
          className="al-google"
          onClick={handleGoogleSignIn}
          disabled={loading}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          <span>Sign in with Google</span>
        </button>

        <button type="button" className="al-back" onClick={onBackToSite}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to website</span>
        </button>
      </section>
    </main>
  );
}
