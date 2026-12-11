import { useState } from 'react';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { updateProfile } from '../../lib/api.js';
import { Globe, Plus } from '../../components/ui/Icon.jsx';

const COUNTRIES = [
  { code: 'SA', ar: 'السعودية', en: 'Saudi Arabia' },
  { code: 'AE', ar: 'الإمارات', en: 'United Arab Emirates' },
  { code: 'GB', ar: 'المملكة المتحدة', en: 'United Kingdom' },
  { code: 'US', ar: 'الولايات المتحدة', en: 'United States' },
];

export default function Addresses() {
  const { t, lang } = useI18n();
  const { user, updateUser } = useAuth();
  const { push } = useToast();
  const ar = lang === 'ar-SA';

  const saved = user?.savedAddress || null;
  const [editing, setEditing] = useState(!saved);
  const [form, setForm] = useState({
    line1: saved?.line1 || '',
    city: saved?.city || '',
    postal: saved?.postal || '',
    country: saved?.country || 'SA',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const countryLabel = (code) => {
    const c = COUNTRIES.find((x) => x.code === code);
    return c ? (ar ? c.ar : c.en) : code;
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.line1 || !form.city) {
      setError(ar ? 'يرجى إكمال العنوان والمدينة.' : 'Please complete the address line and city.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await updateProfile({ savedAddress: { ...form } });
      updateUser(res?.user || { savedAddress: { ...form } });
      push({ title: ar ? 'تم الحفظ' : 'Saved', body: ar ? 'تم تحديث العنوان المحفوظ.' : 'Your saved address was updated.', tone: 'ok' });
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.addresses')}</h1>
          <p className="sv-muted">{ar ? 'إدارة عنوان التوصيل المحفوظ.' : 'Manage your saved delivery address.'}</p>
        </div>
        {saved && !editing && (
          <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={() => setEditing(true)}>
            <Plus size={16} /> {ar ? 'تعديل العنوان' : 'Edit address'}
          </button>
        )}
      </header>

      {!editing && saved && (
        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'عنوان التوصيل' : 'Delivery address'}</h3>
              <p className="sv-muted">{ar ? 'يُستخدم عند اختيار التوصيل.' : 'Used when you choose delivery.'}</p>
            </div>
            <span className="sv-badge"><Globe size={13} /> {countryLabel(saved.country)}</span>
          </div>
          <dl className="sv-keyvalue">
            <dt>{ar ? 'العنوان' : 'Address'}</dt>
            <dd>{saved.line1}</dd>
            <dt>{ar ? 'المدينة' : 'City'}</dt>
            <dd>{saved.city}</dd>
            <dt>{ar ? 'الرمز البريدي' : 'Postal code'}</dt>
            <dd>{saved.postal || '—'}</dd>
            <dt>{t('common.country')}</dt>
            <dd>{countryLabel(saved.country)}</dd>
          </dl>
        </div>
      )}

      {editing && (
        <form className="sv-card" onSubmit={save} style={{ maxWidth: 640 }}>
          <div className="settings-card__head">
            <div>
              <h3>{saved ? (ar ? 'تعديل العنوان' : 'Edit address') : (ar ? 'إضافة عنوان' : 'Add address')}</h3>
              <p className="sv-muted">{ar ? 'سيُحفظ العنوان في ملفك.' : 'The address is saved to your profile.'}</p>
            </div>
          </div>

          <div className="sv-field">
            <label className="sv-label">{ar ? 'العنوان' : 'Address line'}</label>
            <input
              className="sv-input"
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              placeholder={ar ? 'الشارع، المبنى' : 'Street, building'}
            />
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{ar ? 'المدينة' : 'City'}</label>
              <input className="sv-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div className="sv-field">
              <label className="sv-label">{ar ? 'الرمز البريدي' : 'Postal code'}</label>
              <input className="sv-input" value={form.postal} onChange={(e) => setForm({ ...form, postal: e.target.value })} />
            </div>
          </div>

          <div className="sv-field">
            <label className="sv-label">{t('common.country')}</label>
            <select className="sv-select" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{ar ? c.ar : c.en}</option>
              ))}
            </select>
          </div>

          {error && <p className="sv-error">{error}</p>}

          <div className="sv-row" style={{ justifyContent: 'flex-end', gap: 12 }}>
            {saved && (
              <button type="button" className="sv-btn sv-btn--ghost" onClick={() => setEditing(false)} disabled={saving}>
                {t('common.cancel')}
              </button>
            )}
            <button type="submit" className="sv-btn sv-btn--primary" disabled={saving}>
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
