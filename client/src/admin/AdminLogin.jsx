import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Eye, EyeOff, AlertCircle, CheckCircle2, Mail, ShieldCheck, KeyRound } from 'lucide-react';
import { signInWithEmailAndPassword, sendEmailVerification, signOut } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../config/firebase';
import {
  loginWithFirebase,
  loginWithPassword,
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithOtp
} from '../lib/api';
import './login.css';

const FORGOT_STEPS = [
  { id: 'forgot-email', num: 1, label: 'Send OTP' },
  { id: 'forgot-verify', num: 2, label: 'Verify OTP' },
  { id: 'forgot-newpass', num: 3, label: 'New Password' }
];

export default function AdminLogin({ onLoginSuccess, onBackToSite, logoImageUrl = '', logoText = 'Nilaviee' }) {
  const [mode, setMode] = useState('login'); // 'login' | 'forgot-email' | 'forgot-verify' | 'forgot-newpass'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resetToken, setResetToken] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const otpInputRefs = useRef([]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    if (nextMode === 'login') {
      setOtpDigits(['', '', '', '', '', '']);
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const otpCode = otpDigits.join('');

  const handleOtpDigitChange = (index, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }
    if (cleaned.length > 1) {
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i += 1) {
        next[i] = cleaned[i] || '';
      }
      setOtpDigits(next);
      const focusIdx = Math.min(cleaned.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) next[i] = pasted[i];
    setOtpDigits(next);
    otpInputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setNotice('');
    setLoading(true);
    const cleanEmail = email.trim();

    try {
      try {
        const user = await loginWithPassword(cleanEmail, password);
        onLoginSuccess(user);
        return;
      } catch (pwdErr) {
        if (!pwdErr?.allowFirebaseFallback || !isFirebaseConfigured || !auth) {
          throw pwdErr;
        }
      }

      try {
        const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await credential.user.reload().catch(() => {});
        const activeUser = auth.currentUser || credential.user;
        if (!activeUser.emailVerified) {
          let sentMsg = 'Please verify your email address before signing in. Check your inbox (and spam folder) for a verification link.';
          try {
            await sendEmailVerification(activeUser);
            sentMsg = `Your email address requires verification before signing in. A verification link has been sent to ${cleanEmail} — please check your inbox and spam folder.`;
          } catch (verifySendErr) {
            if (verifySendErr?.code === 'auth/too-many-requests') {
              sentMsg = `A verification link was already sent to ${cleanEmail}. Please check your inbox and spam folder, verify your email, and sign in again.`;
            }
          } finally {
            await signOut(auth).catch(() => {});
          }
          setNotice(sentMsg);
          return;
        }
        const user = await loginWithFirebase(activeUser);
        onLoginSuccess(user);
        return;
      } catch (fbErr) {
        if (fbErr.code === 'auth/too-many-requests') {
          throw new Error('Too many failed sign-in attempts. Please wait a few minutes and try again.');
        }
        if (fbErr.code === 'auth/user-disabled') {
          throw new Error('This administrator account has been disabled.');
        }
        if (
          fbErr.code === 'auth/invalid-credential' ||
          fbErr.code === 'auth/wrong-password' ||
          fbErr.code === 'auth/user-not-found'
        ) {
          throw new Error('Invalid email or password.');
        }
        throw fbErr;
      }
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    if (loading || resendCooldown > 0) return;
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await sendPasswordResetOtp();
      if (res.email) setOtpSentTo(res.email);
      setNotice(res.message || 'A 6-digit verification code has been sent to the registered studio email.');
      setOtpDigits(['', '', '', '', '', '']);
      setResetToken('');
      setResendCooldown(30);
      setMode('forgot-verify');
      setTimeout(() => otpInputRefs.current[0]?.focus(), 60);
    } catch (err) {
      setError(err.message || 'Could not send OTP right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (otpCode.length !== 6) {
      setError('Enter the complete 6-digit code from your email.');
      return;
    }
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await verifyPasswordResetOtp(otpCode);
      setResetToken(res.resetToken);
      setNotice(res.message || 'Code verified. Create your new password below.');
      setNewPassword('');
      setConfirmPassword('');
      setMode('forgot-newpass');
    } catch (err) {
      setError(err.message || 'Incorrect verification code.');
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => otpInputRefs.current[0]?.focus(), 60);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewPassword = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setNotice('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const user = await resetPasswordWithOtp({
        resetToken,
        newPassword
      });
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message || 'Could not set password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const currentStepIdx = FORGOT_STEPS.findIndex((s) => s.id === mode);

  return (
    <main className="al-page">
      <section className="al-card" aria-labelledby="al-title">
        <div className="al-brand">
          <img src={logoImageUrl || '/nilavi-gold-brand.png'} alt={logoText} />
        </div>

        {currentStepIdx >= 0 && (
          <nav className="al-stepper" aria-label="Password reset steps">
            {FORGOT_STEPS.map((step, idx) => {
              const state = idx < currentStepIdx ? 'is-done' : idx === currentStepIdx ? 'is-active' : '';
              return (
                <div key={step.id} className={`al-step ${state}`}>
                  <span className="al-step-num">{idx < currentStepIdx ? '✓' : step.num}</span>
                  <span className="al-step-label">{step.label}</span>
                </div>
              );
            })}
          </nav>
        )}

        <h1 id="al-title">
          {mode === 'login'
            ? 'Studio sign in'
            : mode === 'forgot-email'
              ? 'Verify studio account'
              : mode === 'forgot-verify'
                ? 'Enter verification code'
                : 'Set new password'}
        </h1>
        <p className="al-sub">
          {mode === 'login'
            ? 'Sign in with your administrator email and password to manage the studio.'
            : mode === 'forgot-email'
              ? 'We will send a 6-digit security code exclusively to the official studio email.'
              : mode === 'forgot-verify'
                ? 'Enter the 6-digit OTP sent to your official administrator inbox.'
                : 'Identity verified. Choose a strong password to access your dashboard.'}
        </p>

        {error && (
          <div className="al-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="al-success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleSubmit} noValidate>
            <label className="al-field">
              <span>Admin Email</span>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter administrator email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
                autoFocus
                required
              />
            </label>

            <div className="al-field">
              <div className="al-field-head">
                <label htmlFor="al-password">Password</label>
                <button
                  type="button"
                  className="al-link-inline"
                  onClick={() => switchMode('forgot-email')}
                >
                  Forgot password?
                </button>
              </div>
              <div className="al-pass">
                <input
                  id="al-password"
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
            </div>

            <button type="submit" className="al-submit" disabled={loading || !email.trim() || !password}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        {mode === 'forgot-email' && (
          <form onSubmit={handleSendOtp} noValidate>
            <div className="al-field">
              <span>Official Admin Email</span>
              <div className="al-locked-card">
                <span className="al-locked-icon" aria-hidden="true">
                  <Mail size={17} />
                </span>
                <div className="al-locked-meta">
                  <div className="al-locked-addr">{otpSentTo || 'Official Studio Administrator'}</div>
                  <div className="al-locked-note">
                    <ShieldCheck size={13} aria-hidden="true" />
                    <span>Protected administrator inbox</span>
                  </div>
                </div>
              </div>
            </div>

            <button type="submit" className="al-submit" disabled={loading || resendCooldown > 0}>
              {loading
                ? 'Sending OTP…'
                : resendCooldown > 0
                  ? `Wait ${resendCooldown}s…`
                  : 'Send OTP to email'}
            </button>

            <button
              type="button"
              className="al-secondary"
              onClick={() => switchMode('login')}
              disabled={loading}
            >
              Back to sign in
            </button>
          </form>
        )}

        {mode === 'forgot-verify' && (
          <form onSubmit={handleVerifyOtp} noValidate>
            <div className="al-field">
              <span>6-Digit Verification Code</span>
              <div className="al-otp-grid" onPaste={handleOtpPaste} role="group" aria-label="6-digit verification code">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { otpInputRefs.current[idx] = el; }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    aria-label={`OTP digit ${idx + 1}`}
                    className={`al-otp-box ${digit ? 'is-filled' : ''}`}
                    value={digit}
                    onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    disabled={loading}
                  />
                ))}
              </div>
            </div>

            <button type="submit" className="al-submit" disabled={loading || otpCode.length !== 6}>
              {loading ? 'Verifying code…' : 'Verify OTP'}
            </button>

            <div className="al-otp-actions">
              <button
                type="button"
                className="al-link-inline"
                onClick={handleSendOtp}
                disabled={loading || resendCooldown > 0}
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend OTP'}
              </button>
              <button
                type="button"
                className="al-link-inline"
                onClick={() => switchMode('login')}
                disabled={loading}
              >
                Back to sign in
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot-newpass' && (
          <form onSubmit={handleSaveNewPassword} noValidate>
            <div className="al-verified-pill">
              <KeyRound size={14} aria-hidden="true" />
              <span>{otpSentTo ? `Identity verified for ${otpSentTo}` : 'Identity verified'}</span>
            </div>

            <label className="al-field">
              <span>New Password</span>
              <div className="al-pass">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  name="newPassword"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  autoFocus
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((s) => !s)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <label className="al-field">
              <span>Confirm New Password</span>
              <input
                type={showNewPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                required
              />
            </label>

            <button
              type="submit"
              className="al-submit"
              disabled={loading || newPassword.length < 6 || newPassword !== confirmPassword}
            >
              {loading ? 'Updating & Signing in…' : 'Set password & sign in'}
            </button>

            <button
              type="button"
              className="al-secondary"
              onClick={() => switchMode('login')}
              disabled={loading}
            >
              Cancel
            </button>
          </form>
        )}

        <button type="button" className="al-back" onClick={onBackToSite}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to website</span>
        </button>
      </section>
    </main>
  );
}
