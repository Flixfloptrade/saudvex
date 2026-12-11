import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { updateProfile } from '../../lib/api.js';
import { Check, Shield, Info, ArrowRight } from '../../components/ui/Icon.jsx';
import { useMyVerification } from '../../lib/kyc.js';

const COUNTRIES = [
  { code: 'SA', ar: 'السعودية', en: 'Saudi Arabia' },
  { code: 'AE', ar: 'الإمارات', en: 'United Arab Emirates' },
  { code: 'GB', ar: 'المملكة المتحدة', en: 'United Kingdom' },
  { code: 'US', ar: 'الولايات المتحدة', en: 'United States' },
];

function Switch({ on, onClick, label }) {
  return (
    <button
      type="button"
      className={`sv-switch ${on ? 'is-on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
    />
  );
}

export default function Settings() {
  const { t, lang } = useI18n();
  const { user, updateUser } = useAuth();
  const { push } = useToast();
  const ar = lang === 'ar-SA';
  const { submissions: kycStore } = useMyVerification(); // server-backed; reflects staff review

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    country: user?.country || 'SA',
    locale: user?.locale || 'ar-SA',
    checkoutPreference: user?.checkoutPreference || 'vault',
  });
  const [prefs, setPrefs] = useState(user?.notificationPrefs || { priceAlerts: true, orderUpdates: true, marketing: false });
  const [savingProfile, setSavingProfile] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleteEmail, setDeleteEmail] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfile({
      fullName: user.fullName || '',
      phone: user.phone || '',
      country: user.country || 'SA',
      locale: user.locale || 'ar-SA',
      checkoutPreference: user.checkoutPreference || 'vault',
    });
    setPrefs(user.notificationPrefs || { priceAlerts: true, orderUpdates: true, marketing: false });
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateProfile({ ...profile });
      updateUser(res?.user || { ...profile });
      push({ title: ar ? 'تم الحفظ' : 'Saved', body: ar ? 'تم تحديث ملفك الشخصي.' : 'Your profile was updated.', tone: 'ok' });
    } catch (err) {
      push({ title: t('common.notAvailable'), body: err.message, tone: 'danger' });
    } finally {
      setSavingProfile(false);
    }
  };

  const togglePref = async (key) => {
    const previous = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      const res = await updateProfile({ notificationPrefs: next });
      updateUser(res?.user || { notificationPrefs: next });
    } catch (err) {
      setPrefs(previous);
      push({ title: t('common.notAvailable'), body: err.message, tone: 'danger' });
    }
  };

  const verified = !!(user?.identityProviderVerified && user?.verificationStatus === 'verified');
  const kyc = user?.kyc || { identityComplete: false, addressComplete: false };
  // Merge server flags with the server-backed submitted/approved steps.
  const stepDone = (key, serverFlag) => serverFlag || kycStore[key]?.status === 'approved';
  const deleteReady = deleteConfirm.trim().toUpperCase() === 'DELETE' && deleteEmail.trim().toLowerCase() === (user?.email || '').toLowerCase();

  const prefRows = [
    { key: 'priceAlerts', title: ar ? 'تنبيهات الأسعار' : 'Price alerts', desc: ar ? 'تنبيهك عند تحرّك الأسعار.' : 'Notify you when prices move.' },
    { key: 'orderUpdates', title: ar ? 'تحديثات الطلبات' : 'Order updates', desc: ar ? 'تحديثات حالة طلباتك ودفعها.' : 'Updates on your order and payment status.' },
    { key: 'marketing', title: ar ? 'الرسائل التسويقية' : 'Marketing messages', desc: ar ? 'عروض ومستجدات المنصة.' : 'Offers and platform news.' },
  ];

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.settings')}</h1>
          <p className="sv-muted">{ar ? 'إدارة ملفك الشخصي وتفضيلاتك.' : 'Manage your profile and preferences.'}</p>
        </div>
        {verified && <span className="sv-badge sv-badge--ok"><Check size={13} /> {t('account.verified')}</span>}
      </header>

      <div className="settings-grid">
        <form className="sv-card" onSubmit={saveProfile}>
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'الملف الشخصي' : 'Profile'}</h3>
              <p className="sv-muted">{ar ? 'بياناتك الأساسية.' : 'Your basic details.'}</p>
            </div>
          </div>

          <div className="sv-field">
            <label className="sv-label">{t('common.fullName')}</label>
            <input className="sv-input" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
          </div>
          <div className="sv-field">
            <label className="sv-label">{t('common.email')}</label>
            <input className="sv-input" value={user?.email || ''} readOnly disabled />
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{t('common.phone')}</label>
              <input className="sv-input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            </div>
            <div className="sv-field">
              <label className="sv-label">{t('common.country')}</label>
              <select className="sv-select" value={profile.country} onChange={(e) => setProfile({ ...profile, country: e.target.value })}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{ar ? c.ar : c.en}</option>)}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{ar ? 'اللغة' : 'Language'}</label>
              <select className="sv-select" value={profile.locale} onChange={(e) => setProfile({ ...profile, locale: e.target.value })}>
                <option value="ar-SA">{ar ? 'العربية' : 'Arabic'}</option>
                <option value="en-US">{ar ? 'الإنجليزية' : 'English'}</option>
              </select>
            </div>
            <div className="sv-field">
              <label className="sv-label">{t('auth.prefer')}</label>
              <select className="sv-select" value={profile.checkoutPreference} onChange={(e) => setProfile({ ...profile, checkoutPreference: e.target.value })}>
                <option value="vault">{t('common.vault')}</option>
                <option value="delivery">{t('common.delivery')}</option>
              </select>
            </div>
          </div>

          <div className="sv-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="sv-btn sv-btn--primary" disabled={savingProfile}>
              {savingProfile ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>

        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{t('account.notifications')}</h3>
              <p className="sv-muted">{ar ? 'تحكّم في الإشعارات التي تصلك.' : 'Control the notifications you receive.'}</p>
            </div>
          </div>
          {prefRows.map((row) => (
            <div className="toggle-row" key={row.key}>
              <div className="toggle-row__text">
                <b>{row.title}</b>
                <span>{row.desc}</span>
              </div>
              <Switch on={!!prefs[row.key]} onClick={() => togglePref(row.key)} label={row.title} />
            </div>
          ))}
        </div>

        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{t('account.verification')}</h3>
              <p className="sv-muted">{ar ? 'بيانات للعرض فقط — تُدار عبر مزوّد الهوية.' : 'Read-only — managed by the identity provider.'}</p>
            </div>
            {verified ? (
              <span className="sv-badge sv-badge--ok"><Check size={13} /> {t('account.verified')}</span>
            ) : (
              <span className="sv-badge sv-badge--warn"><Shield size={13} /> {t('account.unverified')}</span>
            )}
          </div>

          <dl className="sv-keyvalue">
            <dt>{ar ? 'موثّق من المزوّد' : 'Provider verified'}</dt>
            <dd>{user?.identityProviderVerified ? (ar ? 'نعم' : 'Yes') : (ar ? 'لا' : 'No')}</dd>
            <dt>{ar ? 'حالة التحقق' : 'Verification status'}</dt>
            <dd>{user?.verificationStatus || 'unverified'}</dd>
          </dl>

          <div className="checklist" style={{ marginTop: 14 }}>
            {[
              { key: 'identity', label: ar ? 'الهوية' : 'Identity', flag: kyc.identityComplete },
              { key: 'address', label: ar ? 'العنوان' : 'Address', flag: kyc.addressComplete },
            ].map((row) => {
              const sub = kycStore[row.key];
              const done = stepDone(row.key, row.flag);
              const statusText = done
                ? (ar ? 'مكتمل' : 'Complete')
                : sub?.status === 'pending'
                  ? (ar ? 'قيد المراجعة' : 'Pending review')
                  : sub?.status === 'rejected'
                    ? (ar ? 'مرفوض' : 'Rejected')
                    : (ar ? 'غير مكتمل' : 'Incomplete');
              return (
                <div key={row.key} className={`checklist__item ${done ? 'is-done' : ''}`}>
                  <span className="checklist__tick">{done ? <Check size={13} /> : null}</span>
                  <div className="checklist__body">
                    <b>{row.label}</b>
                    <span>{statusText}</span>
                  </div>
                  {sub?.status && !done ? (
                    <span className={`sv-badge ${sub.status === 'rejected' ? 'sv-badge--danger' : 'sv-badge--warn'}`} style={{ marginInlineStart: 'auto', alignSelf: 'center' }}>
                      {sub.status === 'rejected' ? (ar ? 'مرفوض' : 'Rejected') : (ar ? 'قيد المراجعة' : 'Pending')}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="sv-row" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
            <Link to="/account/verification" className="sv-btn sv-btn--primary">
              {verified
                ? (ar ? 'عرض التحقق' : 'View verification')
                : (ar ? 'بدء التحقق' : 'Start verification')}
              <ArrowRight size={16} data-flip="rtl" />
            </Link>
          </div>
        </div>

        <div className="sv-card danger-zone">
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'منطقة الخطر' : 'Danger zone'}</h3>
              <p className="sv-muted">{ar ? 'حذف الحساب نهائياً.' : 'Permanently delete your account.'}</p>
            </div>
          </div>

          <div className="sv-notice sv-notice--warn" style={{ marginBottom: 16 }}>
            <Info size={18} />
            <span>{ar ? 'يُعالج حذف الحساب بواسطة فريق الدعم بعد التحقق من الهوية.' : 'Account deletion is processed by our support team after identity verification.'}</span>
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{ar ? 'اكتب DELETE للتأكيد' : 'Type DELETE to confirm'}</label>
              <input className="sv-input" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder="DELETE" />
            </div>
            <div className="sv-field">
              <label className="sv-label">{ar ? 'بريد الحساب' : 'Account email'}</label>
              <input className="sv-input" value={deleteEmail} onChange={(e) => setDeleteEmail(e.target.value)} placeholder={user?.email || ''} />
            </div>
          </div>

          <button
            type="button"
            className="sv-btn sv-btn--outline"
            disabled={!deleteReady}
            onClick={() => push({ title: ar ? 'طلب حذف الحساب' : 'Account deletion', body: ar ? 'لإتمام الحذف، تواصل مع فريق الدعم.' : 'To complete deletion, contact our support team.', tone: 'gold' })}
          >
            {ar ? 'حذف الحساب' : 'Delete account'}
          </button>
        </div>
      </div>
    </>
  );
}
