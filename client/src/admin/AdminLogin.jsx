import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { loginAdmin } from '../lib/api';
import './login.css';

export default function AdminLogin({ onLoginSuccess, onBackToSite, logoImageUrl = '', logoText = 'Nilaviee' }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const user = await loginAdmin(username.trim(), password);
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message);
      setPassword('');
      setLoading(false);
    }
  };

  return (
    <main className="al-page">
      <section className="al-card" aria-labelledby="al-title">
        <div className="al-brand">
          {logoImageUrl ? (
            <img src={logoImageUrl} alt={logoText} />
          ) : (
            <img src="/nilavi-gold-brand.png" alt={logoText} />
          )}
        </div>

        <h1 id="al-title">Studio sign in</h1>
        <p className="al-sub">Enter your user ID and password to manage the studio.</p>

        {error && (
          <div className="al-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <label className="al-field">
            <span>User ID</span>
            <input
              type="text"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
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
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          <button type="submit" className="al-submit" disabled={loading || !username.trim() || !password}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <button type="button" className="al-back" onClick={onBackToSite}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to website</span>
        </button>
      </section>
    </main>
  );
}
