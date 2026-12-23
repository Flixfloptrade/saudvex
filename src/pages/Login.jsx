import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/ui/PasswordInput.jsx';
import { Shield, Globe } from '../components/ui/Icon.jsx';

export default function Login() {
  const { t, lang } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login({ email: form.email, password: form.password });
      // Return to where the customer came from (e.g. the support chat), else the dashboard.
      const redirect = params.get('redirect');
      const safe = redirect && redirect.startsWith('/') && !redirect.startsWith('//');
      navigate(safe ? redirect : '/account', { replace: true });
    } catch (err) {
      setError(err?.message || (lang === 'ar-SA' ? 'بيانات الدخول غير صحيحة.' : 'Email or password is incorrect.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="route-page">
      <section className="route-section">
        <div className="sv-container">
          <div style={{ maxWidth: 440, marginInline: 'auto' }}>
            <div className="sv-card" style={{ padding: 'clamp(24px,4vw,36px)' }}>
              <span className="sv-eyebrow">{t('nav.account')}</span>
              <h1 style={{ marginBottom: 6 }}>{t('auth.login')}</h1>
              <p className="sv-muted" style={{ marginTop: 0 }}>
                {lang === 'ar-SA'
                  ? 'سجّل الدخول للوصول إلى لوحتك وطلباتك واختبار الدفع.'
                  : 'Sign in to reach your dashboard, orders and the checkout flow.'}
              </p>

              <form onSubmit={onSubmit} style={{ marginTop: 18 }} noValidate>
                <div className="sv-field">
                  <label className="sv-label" htmlFor="login-email">{t('common.email')}</label>
                  <input
                    id="login-email"
                    className="sv-input"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(e) => set({ email: e.target.value })}
                  />
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="login-password">{t('common.password')}</label>
                  <PasswordInput
                    id="login-password"
                    autoComplete="current-password"
                    required
                    ar={lang === 'ar-SA'}
                    value={form.password}
                    onChange={(e) => set({ password: e.target.value })}
                  />
                </div>

                {error && <p className="sv-error" role="alert">{error}</p>}

                <button type="submit" className="sv-btn sv-btn--primary sv-btn--block sv-btn--lg" disabled={busy} style={{ marginTop: 6 }}>
                  {busy ? t('common.loading') : t('auth.login')}
                </button>
              </form>

              <hr className="sv-divider" />

              <p className="sv-center" style={{ margin: 0, fontSize: '0.92rem' }}>
                {t('auth.noAccount')}{' '}
                <Link
                  to={params.get('redirect') ? `/register?redirect=${encodeURIComponent(params.get('redirect'))}` : '/register'}
                  style={{ fontWeight: 700 }}
                >
                  {t('auth.register')}
                </Link>
              </p>
            </div>

            <div className="sv-row sv-row--wrap" style={{ gap: 16, marginTop: 14, justifyContent: 'center' }}>
              <span className="sv-trust__item"><Shield size={16} /> {lang === 'ar-SA' ? 'حماية بجلسات آمنة' : 'Secure sessions'}</span>
              <span className="sv-trust__item"><Globe size={16} /> {t('common.currencyNote')}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
