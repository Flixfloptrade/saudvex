import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { updateProfile, changePassword, getCities, getStates, verifyPostal } from '../../lib/api.js';
import { Check, Shield, Info, ArrowRight, Lock, Doc } from '../../components/ui/Icon.jsx';
import { useMyVerification } from '../../lib/kyc.js';
import PhoneInput from '../../components/ui/PhoneInput.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import CityCombobox from '../../components/ui/CityCombobox.jsx';
import { COUNTRIES, countryName, flagEmoji, dialFor, DIAL_CODES } from '../../lib/countries.js';

// The dialling code embedded in a stored phone value ("+966 51234567" → "966").
// The longest matching dial wins so "+971 …" is not read as "+9".
function dialFromPhone(value) {
  const raw = String(value || '');
  if (!raw.startsWith('+')) return '';
  const digits = raw.slice(1).replace(/\D/g, '');
  return DIAL_CODES.filter((d) => digits.startsWith(d)).sort((a, b) => b.length - a.length)[0] || '';
}

// Loose, accent-insensitive comparison used to check whether a validated postal
// code actually belongs to the city the customer picked.
function sameCity(a, b) {
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const x = norm(a);
  const y = norm(b);
  return Boolean(x && y) && (x.includes(y) || y.includes(x));
}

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
  const [addr, setAddr] = useState({
    line1: user?.savedAddress?.line1 || '',
    city: user?.savedAddress?.city || '',
    state: user?.savedAddress?.state || '',
    postal: user?.savedAddress?.postal || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleteEmail, setDeleteEmail] = useState('');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState(null);
  const [cities, setCities] = useState([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [states, setStates] = useState([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [postalAvailable, setPostalAvailable] = useState(null); // null until the country loads
  const [stateCustom, setStateCustom] = useState(false); // "Other — type your region" mode
  const [postalCheck, setPostalCheck] = useState(null); // null | { state, detected }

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
    setAddr({
      line1: user.savedAddress?.line1 || '',
      city: user.savedAddress?.city || '',
      state: user.savedAddress?.state || '',
      postal: user.savedAddress?.postal || '',
    });
  }, [user]);

  // True when the chosen region is one we recognise for the country — only then
  // can the city list be narrowed to it.
  const stateInList = states.some((s) => s.name === addr.state);
  const cityStateParam = stateInList ? addr.state : '';

  // Load the city list for the selected country — narrowed to the chosen region
  // once one is picked, otherwise the whole country so no customer is blocked.
  // Served from a day-long server cache.
  useEffect(() => {
    if (!profile.country) {
      setCities([]);
      return undefined;
    }
    let cancelled = false;
    setCitiesLoading(true);
    getCities(profile.country, cityStateParam)
      .then((list) => { if (!cancelled) setCities(list); })
      .catch(() => { if (!cancelled) setCities([]); })
      .finally(() => { if (!cancelled) setCitiesLoading(false); });
    return () => { cancelled = true; };
  }, [profile.country, cityStateParam]);

  // Load the region/state list for the selected country. The same response
  // tells us whether postal verification is offered for it — when it is not,
  // the region becomes the way we verify the address.
  useEffect(() => {
    if (!profile.country) {
      setStates([]);
      setPostalAvailable(null);
      return undefined;
    }
    let cancelled = false;
    setStatesLoading(true);
    getStates(profile.country)
      .then((res) => {
        if (cancelled) return;
        setStates(res.states);
        setPostalAvailable(res.postalAvailable);
      })
      .catch(() => { if (!cancelled) setStates([]); })
      .finally(() => { if (!cancelled) setStatesLoading(false); });
    return () => { cancelled = true; };
  }, [profile.country]);

  // Verify the postal code once a city has been chosen and a code entered.
  // Debounced so we check the finished value rather than every keystroke.
  useEffect(() => {
    const postal = addr.postal.trim();
    const city = addr.city.trim();
    if (!postal || !city) {
      setPostalCheck(null);
      return undefined;
    }
    let cancelled = false;
    const wait = setTimeout(() => {
      setPostalCheck({ state: 'checking' });
      verifyPostal(profile.country, postal)
        .then((res) => {
          if (cancelled) return;
          if (!res?.available) return setPostalCheck({ state: 'unavailable' });
          if (res.valid === false) return setPostalCheck({ state: 'invalid' });
          if (res.valid !== true) return setPostalCheck({ state: 'unverified' });
          const places = res.places || [];
          const match = places.find((p) => sameCity(p.name, city));
          setPostalCheck({ state: match ? 'valid' : 'mismatch', detected: match?.state || '' });
        })
        .catch(() => { if (!cancelled) setPostalCheck({ state: 'unverified' }); });
    }, 600);
    return () => { cancelled = true; clearTimeout(wait); };
  }, [addr.postal, addr.city, profile.country]);

  // Auto-fill the region from a verified postal code: when the postal lookup
  // reports the region and we recognise it for this country, select it so the
  // customer does not have to.
  useEffect(() => {
    const detected = postalCheck?.detected;
    if (!detected) return;
    const known = states.some((s) => sameCity(s.name, detected));
    if (known && !sameCity(addr.state, detected)) {
      setAddr((a) => ({ ...a, state: detected }));
      setStateCustom(false);
    }
  }, [postalCheck, states, addr.state]);

  // The stored phone carries its own country code. When the customer picks a
  // country that dials differently, the two are out of sync — surface a note and
  // require them to match before the profile can be saved.
  const phoneMismatch = Boolean(profile.phone) && dialFromPhone(profile.phone) !== dialFor(profile.country);

  // Region/state handling for the delivery address.
  const stateCustomMode = stateCustom || (Boolean(addr.state) && !stateInList && !statesLoading);
  // Nudge the customer to pick a region first so the city list can be narrowed;
  // the full country list is still offered as a fallback.
  const cityPlaceholder = stateInList
    ? (ar ? 'ابحث عن مدينة في هذه المنطقة' : 'Search a city in this region')
    : (states.length ? (ar ? 'اختر المنطقة لتضييق المدن' : 'Select a region to narrow cities') : (ar ? 'ابحث عن مدينة' : 'Search a city'));
  const addrAny = Boolean(addr.line1.trim() || addr.city.trim() || addr.state.trim() || addr.postal.trim());
  // For countries the postal provider does not cover, the region is the way we
  // verify the address: a recognised region clears it. If the country has no
  // region data at all we do not block saving.
  const needStateVerify = postalAvailable === false && states.length > 0;
  const addressVerified = !needStateVerify || !addrAny || stateInList;

  const postalNote = (() => {
    if (!addrAny) return null;
    if (needStateVerify) {
      return stateInList
        ? { tone: 'ok', text: ar ? 'تم التحقق من العنوان عبر المنطقة.' : 'Address verified by region.' }
        : { tone: 'warn', text: ar ? 'اختر منطقتك / ولايتك للتحقق من العنوان قبل الحفظ.' : 'Select your region to verify this address before saving.' };
    }
    if (!postalCheck) return null;
    switch (postalCheck.state) {
      case 'checking':
        return { tone: 'muted', text: ar ? 'جارٍ التحقق من الرمز البريدي…' : 'Verifying postal code…' };
      case 'valid':
        return { tone: 'ok', text: ar ? 'تم التحقق من الرمز البريدي.' : 'Postal code verified.' };
      case 'mismatch':
        return { tone: 'warn', text: ar ? 'الرمز البريدي صالح لكنه لا يخصّ المدينة المختارة.' : 'Postal code is valid but does not belong to the selected city.' };
      case 'invalid':
        return { tone: 'danger', text: ar ? 'لم يتم العثور على هذا الرمز البريدي في هذه الدولة.' : 'Postal code not found for this country.' };
      case 'unavailable':
        return { tone: 'muted', text: ar ? 'التحقق من الرمز البريدي غير متاح لهذه الدولة.' : 'Postal verification is not available for this country.' };
      default:
        return { tone: 'muted', text: ar ? 'تعذّر التحقق من الرمز البريدي حالياً.' : 'Postal code could not be verified right now.' };
    }
  })();

  const saveProfile = async (e) => {
    e.preventDefault();
    if (phoneMismatch) {
      push({
        title: t('common.notAvailable'),
        body: ar
          ? 'يجب أن يتطابق رمز هاتف الدولة مع الدولة المختارة للحفظ.'
          : 'Your phone country code must match the selected country before saving.',
        tone: 'danger',
      });
      return;
    }
    if (!addressVerified) {
      push({
        title: t('common.notAvailable'),
        body: ar
          ? 'اختر منطقتك / ولايتك للتحقق من عنوان التوصيل قبل الحفظ.'
          : 'Select your region to verify the delivery address before saving.',
        tone: 'danger',
      });
      return;
    }
    setSavingProfile(true);
    try {
      // The delivery address lives on the profile; only send it when there is
      // something to store (or one already exists) so we never overwrite a
      // checkout address with an empty object.
      const patch = { ...profile };
      const hasAddress = Boolean(addr.line1.trim() || addr.city.trim() || addr.postal.trim());
      if (hasAddress || user?.savedAddress) {
        patch.savedAddress = { ...addr, country: profile.country };
      }
      const res = await updateProfile(patch);
      updateUser(res?.user || patch);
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

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 8) {
      setPwError(ar ? 'يجب أن تكون كلمة المرور ٨ أحرف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }
    if (pw.newPassword !== pw.confirm) {
      setPwError(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setSavingPw(true);
    setPwError(null);
    try {
      await changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      push({ title: ar ? 'تم التحديث' : 'Updated', body: ar ? 'تم تغيير كلمة المرور بنجاح.' : 'Your password was changed successfully.', tone: 'ok' });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setPwError(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const verified = !!(user?.identityProviderVerified && user?.verificationStatus === 'verified');
  const kyc = user?.kyc || { identityComplete: false, addressComplete: false };
  // Merge server flags with the server-backed submitted/approved steps.
  const stepDone = (key, serverFlag) => serverFlag || kycStore[key]?.status === 'approved';
  const deleteReady = deleteConfirm.trim().toUpperCase() === 'DELETE' && deleteEmail.trim().toLowerCase() === (user?.email || '').toLowerCase();

  const pwStrength = (() => {
    const v = pw.newPassword;
    let s = 0;
    if (v.length >= 8) s++;
    if (v.length >= 12) s++;
    if (/[0-9]/.test(v) && /[a-zA-Z]/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v)) s++;
    return Math.min(4, s);
  })();
  const pwStrong = pwStrength >= 4;
  const pwStrengthLabel = pw.newPassword
    ? (pwStrength <= 1 ? (ar ? 'ضعيفة' : 'Weak') : pwStrength <= 2 ? (ar ? 'متوسطة' : 'Fair') : pwStrong ? (ar ? 'قوية' : 'Strong') : (ar ? 'جيدة' : 'Good'))
    : '';

  const documents = [
    {
      id: 'custody',
      title: ar ? 'كشف الحفظ' : 'Custody statement',
      desc: ar ? 'ملخّص حيازاتك المحفوظة.' : 'A summary of your held holdings.',
      badge: 'sv-badge--ok',
      status: ar ? 'متاح' : 'Available',
    },
    {
      id: 'confirmations',
      title: ar ? 'تأكيدات الطلبات' : 'Order confirmations',
      desc: ar ? 'تأكيد لكل طلب يتم إنشاؤه.' : 'A confirmation for each order created.',
      badge: 'sv-badge--mute',
      status: ar ? 'عند الطلب' : 'On order',
    },
    {
      id: 'kyc',
      title: ar ? 'إيصال التحقق' : 'KYC receipt',
      desc: ar ? 'إيصال التحقق من الهوية.' : 'Your identity verification receipt.',
      badge: verified ? 'sv-badge--ok' : 'sv-badge--warn',
      status: verified ? (ar ? 'متاح' : 'Available') : (ar ? 'بانتظار التحقق' : 'Pending'),
    },
  ];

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

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{t('common.fullName')}</label>
              <input className="sv-input" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
            </div>
            <div className="sv-field">
              <label className="sv-label">{t('common.email')}</label>
              <input className="sv-input" value={user?.email || ''} readOnly disabled />
            </div>
          </div>

          <div className="form-row">
            <PhoneInput
              label={t('common.phone')}
              value={profile.phone}
              onChange={(phone) => setProfile({ ...profile, phone })}
              country={profile.country}
              lang={lang}
            />
            <div className="sv-field">
              <label className="sv-label">{t('common.country')}</label>
              <select className="sv-select" value={profile.country} onChange={(e) => setProfile({ ...profile, country: e.target.value })}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{flagEmoji(c.code)} {countryName(c.code, lang)}</option>)}
              </select>
            </div>
          </div>

          {phoneMismatch && (
            <p className="sv-error" role="alert">
              {ar
                ? 'رمز هاتف الدولة لا يطابق الدولة المختارة — يجب أن يتطابقا للحفظ.'
                : 'The phone country code does not match the selected country — they must match to save.'}
            </p>
          )}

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

          <div className="settings-subhead">{ar ? 'عنوان التوصيل' : 'Delivery address'}</div>

          <div className="sv-field">
            <label className="sv-label">{ar ? 'العنوان' : 'Address line'}</label>
            <input
              className="sv-input"
              value={addr.line1}
              onChange={(e) => setAddr({ ...addr, line1: e.target.value })}
              placeholder={ar ? 'الشارع، المبنى' : 'Street, building'}
              autoComplete="address-line1"
            />
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label" htmlFor="addr-state">{ar ? 'المنطقة / الولاية' : 'Region / State'}</label>
              {stateCustomMode ? (
                <>
                  <input
                    id="addr-state"
                    className="sv-input"
                    value={addr.state}
                    onChange={(e) => setAddr({ ...addr, state: e.target.value })}
                    placeholder={ar ? 'اكتب منطقتك' : 'Type your region'}
                    autoComplete="address-level1"
                  />
                  <button
                    type="button"
                    className="sv-combo__back"
                    onClick={() => { setStateCustom(false); setAddr({ ...addr, state: '', city: '' }); }}
                  >
                    {ar ? 'اختر من القائمة' : 'Choose from list'}
                  </button>
                </>
              ) : (
                <select
                  id="addr-state"
                  className="sv-select"
                  value={addr.state}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '__other__') { setStateCustom(true); setAddr({ ...addr, state: '', city: '' }); }
                    else if (v !== addr.state) setAddr({ ...addr, state: v, city: '' });
                  }}
                  autoComplete="address-level1"
                >
                  <option value="">{statesLoading ? (ar ? 'جارٍ التحميل…' : 'Loading…') : (ar ? 'اختر المنطقة' : 'Select region')}</option>
                  {states.map((s) => <option key={s.code || s.name} value={s.name}>{s.name}</option>)}
                  <option value="__other__">{ar ? 'أخرى — اكتب منطقتك' : 'Other — type your region'}</option>
                </select>
              )}
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="addr-city">{ar ? 'المدينة' : 'City'}</label>
              <CityCombobox
                id="addr-city"
                value={addr.city}
                onChange={(city) => setAddr({ ...addr, city })}
                cities={cities}
                loading={citiesLoading}
                lang={lang}
                placeholder={cityPlaceholder}
              />
            </div>
          </div>

          <div className="sv-field">
            <label className="sv-label" htmlFor="addr-postal">{ar ? 'الرمز البريدي' : 'Postal code'}</label>
            <input
              id="addr-postal"
              className="sv-input"
              value={addr.postal}
              onChange={(e) => setAddr({ ...addr, postal: e.target.value })}
              autoComplete="postal-code"
            />
          </div>

          {postalNote && (
            <p className={`postal-note postal-note--${postalNote.tone}`} role="status">{postalNote.text}</p>
          )}

          <div className="sv-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="sv-btn sv-btn--primary" disabled={savingProfile || phoneMismatch || !addressVerified}>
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

        <div className="sv-card sv-card--span">
          <div className="settings-card__head">
            <div>
              <h3>{t('account.documents')}</h3>
              <p className="sv-muted">{ar ? 'مستندات وكشوف حسابك.' : 'Your account documents and statements.'}</p>
            </div>
          </div>
          <div className="account-list">
            {documents.map((d) => (
              <div className="account-list__item" key={d.id}>
                <div className="sv-row" style={{ gap: 14 }}>
                  <span className="sv-avatar" aria-hidden="true"><Doc size={18} /></span>
                  <div>
                    <b>{d.title}</b>
                    <div className="sv-muted" style={{ fontSize: '0.82rem' }}>{d.desc}</div>
                  </div>
                </div>
                <div className="sv-row sv-row--wrap" style={{ gap: 12 }}>
                  <span className={`sv-badge ${d.badge}`}>{d.status}</span>
                  <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" disabled title={ar ? 'غير متاح' : 'Unavailable'}>
                    <Doc size={15} /> {ar ? 'تنزيل' : 'Download'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form className="sv-card" onSubmit={savePassword}>
          <div className="settings-card__head">
            <div>
              <h3>{t('account.security')}</h3>
              <p className="sv-muted">{ar ? 'غيّر كلمة مرور حسابك بشكل آمن.' : 'Securely change your account password.'}</p>
            </div>
            <span className="sv-badge"><Lock size={13} /> {ar ? 'محمي' : 'Protected'}</span>
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{ar ? 'كلمة المرور الحالية' : 'Current password'}</label>
              <PasswordInput
                ar={ar}
                value={pw.currentPassword}
                onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
                autoComplete="current-password"
              />
            </div>
            <div className="sv-field">
              <label className="sv-label">{ar ? 'كلمة المرور الجديدة' : 'New password'}</label>
              <PasswordInput
                ar={ar}
                value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
                autoComplete="new-password"
              />
              <div className="pw-strength" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`pw-strength__seg ${i < pwStrength ? 'is-on' : ''} ${i < pwStrength && pwStrong ? 'is-strong' : ''}`}
                  />
                ))}
              </div>
              {pwStrengthLabel && (
                <span className={`sv-hint ${pwStrong ? 'sv-up' : ''}`}>
                  {ar ? 'القوة: ' : 'Strength: '}{pwStrengthLabel}
                </span>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="sv-field">
              <label className="sv-label">{ar ? 'تأكيد كلمة المرور' : 'Confirm password'}</label>
              <PasswordInput
                ar={ar}
                value={pw.confirm}
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                autoComplete="new-password"
              />
              {pw.confirm && pw.confirm === pw.newPassword && (
                <span className="sv-hint sv-up"><Check size={13} style={{ verticalAlign: '-2px' }} /> {ar ? 'متطابقتان' : 'Passwords match'}</span>
              )}
            </div>
          </div>

          {pwError && <p className="sv-error">{pwError}</p>}

          <div className="sv-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="sv-btn sv-btn--primary" disabled={savingPw}>
              {savingPw ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>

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
