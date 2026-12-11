import { useEffect, useState } from 'react';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { updateProfile } from '../../lib/api.js';
import { Bell } from '../../components/ui/Icon.jsx';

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

export default function Notifications() {
  const { t, lang } = useI18n();
  const { user, updateUser } = useAuth();
  const { push } = useToast();
  const ar = lang === 'ar-SA';

  const [prefs, setPrefs] = useState(user?.notificationPrefs || { priceAlerts: true, orderUpdates: true, marketing: false });

  useEffect(() => {
    if (user?.notificationPrefs) setPrefs(user.notificationPrefs);
  }, [user]);

  const toggle = async (key) => {
    const previous = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      const res = await updateProfile({ notificationPrefs: next });
      updateUser(res?.user || { notificationPrefs: next });
      push({ title: ar ? 'تم الحفظ' : 'Saved', body: ar ? 'تم تحديث تفضيلاتك.' : 'Your preferences were updated.', tone: 'ok' });
    } catch (err) {
      setPrefs(previous);
      push({ title: t('common.notAvailable'), body: err.message, tone: 'danger' });
    }
  };

  const rows = [
    { key: 'priceAlerts', title: ar ? 'تنبيهات الأسعار' : 'Price alerts', desc: ar ? 'تنبيهك عند تحرّك أسعار الذهب والفضة.' : 'Notify you when gold and silver prices move.' },
    { key: 'orderUpdates', title: ar ? 'تحديثات الطلبات' : 'Order updates', desc: ar ? 'تحديثات حالة الطلبات وحالة الدفع.' : 'Updates on order and payment status.' },
    { key: 'marketing', title: ar ? 'الرسائل التسويقية' : 'Marketing messages', desc: ar ? 'عروض ومستجدات المنصة.' : 'Offers and platform news.' },
  ];

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.notifications')}</h1>
          <p className="sv-muted">{ar ? 'اختر الإشعارات التي ترغب بتلقّيها.' : 'Choose which notifications you want to receive.'}</p>
        </div>
        <span className="sv-badge"><Bell size={13} /> {ar ? 'مفضّلات' : 'Preferences'}</span>
      </header>

      <div className="sv-card" style={{ maxWidth: 680 }}>
        {rows.map((row) => (
          <div className="toggle-row" key={row.key}>
            <div className="toggle-row__text">
              <b>{row.title}</b>
              <span>{row.desc}</span>
            </div>
            <Switch on={!!prefs[row.key]} onClick={() => toggle(row.key)} label={row.title} />
          </div>
        ))}
      </div>
    </>
  );
}
