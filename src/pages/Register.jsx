import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { usd } from '../lib/format.js';
import PasswordInput from '../components/ui/PasswordInput.jsx';
import { COUNTRIES, countryName, flagEmoji } from '../lib/countries.js';
import { Vault, Truck, Globe, Scale, Check } from '../components/ui/Icon.jsx';

export default function Register() {
  const { t, lang } = useI18n();
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', country: 'SA', custody: 'vault' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ar = lang === 'ar-SA';

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setError(ar ? 'يجب أن تكون كلمة المرور ٨ أحرف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await signup({ fullName: form.fullName, email: form.email, password: form.password, country: form.country, locale: lang });
      // Return to where the customer came from (e.g. the support chat), else the dashboard.
      const redirect = params.get('redirect');
      const safe = redirect && redirect.startsWith('/') && !redirect.startsWith('//');
      navigate(safe ? redirect : '/account', { replace: true });
    } catch (err) {
      setError(err?.message || (lang === 'ar-SA' ? 'تعذّر إنشاء الحساب. حاول مرة أخرى.' : 'Could not create the account. Please try again.'));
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
              <span className="sv-eyebrow">{t('auth.register')}</span>
              <h1 style={{ marginBottom: 6 }}>{t('auth.register')}</h1>
              <p className="sv-muted" style={{ marginTop: 0 }}>
                {lang === 'ar-SA'
                  ? 'أنشئ حساباً لبناء سلّتك وإتمام الدفع الآمن.'
                  : 'Create an account to build your cart and complete our secure checkout.'}
              </p>

              <form onSubmit={onSubmit} style={{ marginTop: 18 }} noValidate>
                <div className="sv-field">
                  <label className="sv-label" htmlFor="reg-name">{t('common.fullName')}</label>
                  <input
                    id="reg-name"
                    className="sv-input"
                    type="text"
                    autoComplete="name"
                    required
                    value={form.fullName}
                    onChange={(e) => set({ fullName: e.target.value })}
                  />
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="reg-email">{t('common.email')}</label>
                  <input
                    id="reg-email"
                    className="sv-input"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(e) => set({ email: e.target.value })}
                  />
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="reg-country">{t('common.country')}</label>
                  <select
                    id="reg-country"
                    className="sv-select"
                    value={form.country}
                    onChange={(e) => set({ country: e.target.value })}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {flagEmoji(c.code)} {countryName(c.code, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="reg-password">{t('common.password')}</label>
                  <PasswordInput
                    id="reg-password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    ar={ar}
                    value={form.password}
                    onChange={(e) => set({ password: e.target.value })}
                  />
                  <span className="sv-hint">
                    {ar ? '٨ أحرف على الأقل. تُخزَّن كلمات المرور كتجزئة scrypt.' : 'At least 8 characters. Passwords are stored as a scrypt hash.'}
                  </span>
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="reg-confirm-password">
                    {ar ? 'تأكيد كلمة المرور' : 'Re-enter password'}
                  </label>
                  <PasswordInput
                    id="reg-confirm-password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    ar={ar}
                    value={form.confirmPassword}
                    onChange={(e) => set({ confirmPassword: e.target.value })}
                  />
                  {form.confirmPassword && form.confirmPassword === form.password && (
                    <span className="sv-hint sv-up">
                      <Check size={13} style={{ verticalAlign: '-2px' }} /> {ar ? 'متطابقتان' : 'Passwords match'}
                    </span>
                  )}
                  {form.confirmPassword && form.confirmPassword !== form.password && (
                    <span className="sv-hint" style={{ color: 'var(--negative)' }}>
                      {ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.'}
                    </span>
                  )}
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="reg-custody">{t('auth.prefer')}</label>
                  <select
                    id="reg-custody"
                    className="sv-select"
                    value={form.custody}
                    onChange={(e) => set({ custody: e.target.value })}
                  >
                    <option value="vault">{lang === 'ar-SA' ? 'الخزانة المؤمّنة' : 'Insured vault custody'}</option>
                    <option value="delivery">{lang === 'ar-SA' ? 'التوصيل المدرّع' : 'Armoured delivery'}</option>
                  </select>
                  <span className="sv-hint">{lang === 'ar-SA' ? 'تفضيل مرئي فقط — يمكنك تغييره في أي وقت.' : 'Visual preference only — you can change it anytime.'}</span>
                </div>

                <div className="sv-row" style={{ gap: 10, marginBottom: 14 }}>
                  <span className="sv-pill"><Vault size={15} /> {t('common.vault')} {usd(10)}</span>
                  <span className="sv-pill"><Truck size={15} /> {t('common.delivery')} {usd(25)}</span>
                </div>

                {error && <p className="sv-error" role="alert">{error}</p>}

                <button type="submit" className="sv-btn sv-btn--primary sv-btn--block sv-btn--lg" disabled={busy} style={{ marginTop: 6 }}>
                  {busy ? t('common.loading') : t('auth.register')}
                </button>
              </form>

              <hr className="sv-divider" />

              <p className="sv-center" style={{ margin: 0, fontSize: '0.92rem' }}>
                {t('auth.haveAccount')} <Link to="/login" style={{ fontWeight: 700 }}>{t('auth.login')}</Link>
              </p>
            </div>

            <div className="sv-row sv-row--wrap sv-center" style={{ gap: 16, marginTop: 14, justifyContent: 'center' }}>
              <span className="sv-trust__item"><Globe size={16} /> {lang === 'ar-SA' ? 'العربية والإنجليزية' : 'Arabic & English'}</span>
              <span className="sv-trust__item"><Scale size={16} /> {t('common.currencyNote')}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
