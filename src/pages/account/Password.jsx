import { useEffect, useState } from 'react';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { changePassword } from '../../lib/api.js';
import { Lock, Check } from '../../components/ui/Icon.jsx';

function score(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[0-9]/.test(pw) && /[a-zA-Z]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}

export default function Password() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const ar = lang === 'ar-SA';

  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setError(null);
  }, [user]);

  const strength = score(form.newPassword);
  const strong = strength >= 4;
  const strengthLabel = form.newPassword
    ? (strength <= 1 ? (ar ? 'ضعيفة' : 'Weak') : strength <= 2 ? (ar ? 'متوسطة' : 'Fair') : strong ? (ar ? 'قوية' : 'Strong') : (ar ? 'جيدة' : 'Good'))
    : '';

  const submit = async (e) => {
    e.preventDefault();
    if (form.newPassword.length < 8) {
      setError(ar ? 'يجب أن تكون كلمة المرور ٨ أحرف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }
    if (form.newPassword !== form.confirm) {
      setError(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      push({ title: ar ? 'تم التحديث' : 'Updated', body: ar ? 'تم تغيير كلمة المرور بنجاح.' : 'Your password was changed successfully.', tone: 'ok' });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.security')}</h1>
          <p className="sv-muted">{ar ? 'غيّر كلمة مرور حسابك بشكل آمن.' : 'Securely change your account password.'}</p>
        </div>
        <span className="sv-badge"><Lock size={13} /> {ar ? 'محمي' : 'Protected'}</span>
      </header>

      <form className="sv-card" onSubmit={submit} style={{ maxWidth: 560 }}>
        <div className="settings-card__head">
          <div>
            <h3>{ar ? 'تغيير كلمة المرور' : 'Change password'}</h3>
            <p className="sv-muted">{ar ? 'أدخل كلمة المرور الحالية ثم الجديدة.' : 'Enter your current password, then a new one.'}</p>
          </div>
        </div>

        <div className="sv-field">
          <label className="sv-label">{ar ? 'كلمة المرور الحالية' : 'Current password'}</label>
          <input
            type="password"
            className="sv-input"
            value={form.currentPassword}
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
            autoComplete="current-password"
          />
        </div>

        <div className="sv-field">
          <label className="sv-label">{ar ? 'كلمة المرور الجديدة' : 'New password'}</label>
          <input
            type="password"
            className="sv-input"
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            autoComplete="new-password"
          />
          <div className="pw-strength" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`pw-strength__seg ${i < strength ? 'is-on' : ''} ${i < strength && strong ? 'is-strong' : ''}`}
              />
            ))}
          </div>
          {strengthLabel && (
            <span className={`sv-hint ${strong ? 'sv-up' : ''}`}>
              {ar ? 'القوة: ' : 'Strength: '}{strengthLabel}
            </span>
          )}
        </div>

        <div className="sv-field">
          <label className="sv-label">{ar ? 'تأكيد كلمة المرور' : 'Confirm password'}</label>
          <input
            type="password"
            className="sv-input"
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            autoComplete="new-password"
          />
          {form.confirm && form.confirm === form.newPassword && (
            <span className="sv-hint sv-up"><Check size={13} style={{ verticalAlign: '-2px' }} /> {ar ? 'متطابقتان' : 'Passwords match'}</span>
          )}
        </div>

        {error && <p className="sv-error">{error}</p>}

        <div className="sv-row" style={{ justifyContent: 'flex-end' }}>
          <button type="submit" className="sv-btn sv-btn--primary" disabled={submitting}>
            {submitting ? t('common.loading') : t('common.save')}
          </button>
        </div>
      </form>
    </>
  );
}
