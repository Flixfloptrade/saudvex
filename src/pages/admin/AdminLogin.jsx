import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { adminLogin } from '../../lib/api.js';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import { Info, Lock, Shield, User } from '../../components/ui/Icon.jsx';
import LanguageToggle from '../../components/layout/LanguageToggle.jsx';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { push } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    const user = email.trim();
    if (!user || !password) {
      setError('Enter your email and password to continue.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await adminLogin(user, password);
      localStorage.setItem('sv-admin', res?.token || '');
      push({ title: 'Signed in', body: 'Welcome to the Saudvex staff console.', tone: 'gold' });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err?.message || 'Email or password is incorrect.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-login">
      <div className="admin-login__card sv-card">
        <div className="sv-row sv-row--between" style={{ marginBottom: 18 }}>
          <div className="sv-row" style={{ gap: 10 }}>
            <span className="sv-avatar">S</span>
            <div>
              <strong style={{ display: 'block' }}>Saudvex Admin</strong>
              <span className="sv-muted" style={{ fontSize: '0.74rem' }}>
                Staff console access
              </span>
            </div>
          </div>
          <LanguageToggle />
        </div>

        <span className="sv-eyebrow">Secure area</span>
        <h1 style={{ margin: '8px 0 6px', fontSize: '1.5rem' }}>Admin sign in</h1>
        <p className="sv-lead" style={{ fontSize: '0.92rem', marginBottom: 20 }}>
          Sign in with your staff email and password to manage orders, inventory, pricing and customers.
        </p>

        <form onSubmit={onSubmit}>
          <div className="sv-field">
            <label className="sv-label" htmlFor="admin-email">
              <User size={14} style={{ verticalAlign: '-2px', marginInlineEnd: 6 }} />
              Email
            </label>
            <input
              id="admin-email"
              className="sv-input"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="sv-field">
            <label className="sv-label" htmlFor="admin-password">
              <Lock size={14} style={{ verticalAlign: '-2px', marginInlineEnd: 6 }} />
              Password
            </label>
            <PasswordInput
              id="admin-password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
            />
            <span className="sv-hint">Your session is stored locally under the key &ldquo;sv-admin&rdquo;.</span>
          </div>

          {error && (
            <p className="sv-error" style={{ marginBottom: 12 }} role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="sv-btn sv-btn--primary sv-btn--block" disabled={busy}>
            <Shield size={16} /> {busy ? 'Verifying…' : 'Sign in'}
          </button>
        </form>

        <p className="sv-muted" style={{ fontSize: '0.76rem', marginTop: 18, display: 'flex', gap: 8 }}>
          <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          Restricted to authorised staff. All admin actions are recorded in the audit log.
        </p>
      </div>
    </div>
  );
}
