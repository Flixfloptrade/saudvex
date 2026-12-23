import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getNotifications, markNotificationsRead } from '../../lib/api.js';
import { playChime } from '../../lib/sound.js';
import { usd, relative } from '../../lib/format.js';
import { Bell, ChevronRight } from '../ui/Icon.jsx';

const KYC_STEP = {
  identity: { en: 'Identity document', ar: 'وثيقة الهوية' },
  address: { en: 'Proof of address', ar: 'إثبات العنوان' },
  liveness: { en: 'Liveness check', ar: 'فحص الحيوية' },
};

const PROFILE_FIELD = {
  fullName: { en: 'Full name', ar: 'الاسم الكامل' },
  phone: { en: 'Phone number', ar: 'رقم الهاتف' },
  country: { en: 'Country', ar: 'الدولة' },
  email: { en: 'Email address', ar: 'البريد الإلكتروني' },
  savedAddress: { en: 'Saved address', ar: 'العنوان المحفوظ' },
};

const KIND_LABEL = {
  news: { en: 'News', ar: 'أخبار' },
  order: { en: 'Order', ar: 'طلب' },
  payment: { en: 'Payment', ar: 'دفع' },
  verify: { en: 'Verification', ar: 'توثيق' },
  security: { en: 'Security', ar: 'أمان' },
  vault: { en: 'Vault', ar: 'الخزنة' },
  info: { en: 'Info', ar: 'معلومة' },
};

function fieldList(fields, ar) {
  return (fields || [])
    .map((f) => (PROFILE_FIELD[f] ? (ar ? PROFILE_FIELD[f].ar : PROFILE_FIELD[f].en) : f))
    .join(' · ');
}

// Turn a stored notification (type + data) into localised display text.
function notifText(n, ar) {
  const d = n.data || {};
  switch (n.type) {
    case 'news.daily': {
      const seg = (m, en, arName) => {
        if (!m) return null;
        const up = (m.changePct || 0) >= 0;
        return `${ar ? arName : en} ${usd(m.price)} (${up ? '▲' : '▼'} ${Math.abs(m.changePct || 0).toFixed(2)}%)`;
      };
      const body = [seg(d.gold, 'Gold', 'الذهب'), seg(d.silver, 'Silver', 'الفضة')]
        .filter(Boolean)
        .join('  ·  ');
      return {
        kind: 'news',
        tone: 'info',
        title: ar ? 'أخبار الذهب والفضة اليوم' : "Today's gold & silver news",
        body,
        href: '/prices',
      };
    }
    case 'order.placed':
      return {
        kind: 'order',
        tone: 'info',
        title: ar ? 'تم استلام طلبك' : 'Order received',
        body: `${d.reference} · ${usd(d.total || 0)}`,
        href: `/account/orders/${d.orderId}`,
      };
    case 'order.paid':
      return {
        kind: 'payment',
        tone: 'success',
        title: ar ? 'تم تأكيد الدفع' : 'Payment confirmed',
        body: `${d.reference} · ${usd(d.total || 0)}`,
        href: `/account/orders/${d.orderId}`,
      };
    case 'kyc.approved':
      return {
        kind: 'verify',
        tone: 'success',
        title: ar ? 'تم توثيق هويتك' : 'Identity verified',
        body: KYC_STEP[d.step] ? (ar ? KYC_STEP[d.step].ar : KYC_STEP[d.step].en) : '',
        href: '/account/verification',
      };
    case 'kyc.rejected':
      return {
        kind: 'verify',
        tone: 'warning',
        title: ar ? 'تحتاج مستنداتك إلى مراجعة' : 'Verification needs attention',
        body: d.note || (KYC_STEP[d.step] ? (ar ? KYC_STEP[d.step].ar : KYC_STEP[d.step].en) : ''),
        href: '/account/verification',
      };
    case 'account.password':
      return {
        kind: 'security',
        tone: 'warning',
        title: ar ? 'تم تغيير كلمة المرور' : 'Password changed',
        body: ar ? 'إذا لم تكن أنت، فأمّن حسابك فوراً.' : "If this wasn't you, secure your account immediately.",
        href: '/account/settings/password',
      };
    case 'account.profile':
      return {
        kind: 'security',
        tone: 'warning',
        title: ar ? 'تم تحديث بيانات الحساب' : 'Account details updated',
        body: fieldList(d.fields, ar),
        href: '/account/settings',
      };
    case 'vault.liquidated': {
      const metalName = d.metal === 'gold' ? (ar ? 'الذهب' : 'Gold') : (ar ? 'الفضة' : 'Silver');
      return {
        kind: 'vault',
        tone: 'success',
        title: d.mode === 'sell'
          ? (ar ? 'تم بيع المعدن' : 'Metal sold')
          : (ar ? 'تم التحويل إلى رصيدك' : 'Converted to your balance'),
        body: `${metalName} · ${usd(d.usd || 0)}`,
        href: '/account/funds',
      };
    }
    default:
      return {
        kind: 'info',
        tone: 'info',
        title: ar ? 'إشعار' : 'Notification',
        body: '',
        href: '/account/notifications',
      };
  }
}

export default function NotificationsBell() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const ar = lang === 'ar-SA';

  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState({ unread: 0, notifications: [] });
  const wrapRef = useRef(null);
  // Unread count we last alerted on, so the chime plays only when it grows.
  const prevUnreadRef = useRef(null);

  // Load on sign-in and refresh periodically so new activity shows up.
  useEffect(() => {
    if (!user) {
      setFeed({ unread: 0, notifications: [] });
      return undefined;
    }
    let alive = true;
    const load = async () => {
      try {
        const res = await getNotifications();
        if (alive) setFeed({ unread: res.unread || 0, notifications: res.notifications || [] });
      } catch {
        /* keep the last good feed */
      }
    };
    load();
    const id = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [user]);

  // Chime when a new notification arrives. The baseline is set on first read so
  // existing unread items do not beep on page load.
  useEffect(() => {
    if (!user) {
      prevUnreadRef.current = null;
      return;
    }
    if (prevUnreadRef.current === null) {
      prevUnreadRef.current = feed.unread;
      return;
    }
    if (feed.unread > prevUnreadRef.current) playChime();
    prevUnreadRef.current = feed.unread;
  }, [feed.unread, user]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && user && feed.unread > 0) {
      setFeed((f) => ({ unread: 0, notifications: f.notifications.map((n) => ({ ...n, read: true })) }));
      markNotificationsRead().catch(() => {});
    }
  }

  const count = feed.unread;

  return (
    <div className="sv-notif" ref={wrapRef}>
      <button
        type="button"
        className="sv-icon-btn"
        onClick={toggleOpen}
        aria-label={t('account.notifications')}
        aria-expanded={open}
        title={t('account.notifications')}
      >
        <Bell size={20} />
        {count > 0 && <span className="sv-icon-btn__count">{count > 9 ? '9+' : count}</span>}
      </button>

      <div className={`sv-notif__panel${open ? ' is-open' : ''}`} role="dialog" aria-label={t('account.notifications')}>
        <div className="sv-notif__head">
          <strong>{t('account.notifications')}</strong>
          <Link to="/account/notifications" onClick={() => setOpen(false)} className="sv-notif__manage">
            {ar ? 'إدارة' : 'Manage'}
          </Link>
        </div>

        {!user ? (
          <div className="sv-notif__empty">
            <p>{ar ? 'سجّل الدخول لعرض إشعاراتك.' : 'Sign in to see your notifications.'}</p>
            <Link to="/login" onClick={() => setOpen(false)} className="sv-btn sv-btn--primary sv-btn--sm">
              {t('auth.login')} <ChevronRight size={15} data-flip="rtl" />
            </Link>
          </div>
        ) : feed.notifications.length === 0 ? (
          <div className="sv-notif__empty">
            <p>{ar ? 'لا توجد إشعارات بعد.' : 'No notifications yet.'}</p>
            <p className="sv-muted" style={{ fontSize: '0.8rem' }}>
              {ar
                ? 'شغّل الرسائل التسويقية لتلقّي أخبار الذهب والفضة تلقائياً.'
                : 'Turn on marketing messages to get automatic gold and silver news.'}
            </p>
          </div>
        ) : (
          <ul className="sv-notif__list">
            {feed.notifications.map((n) => {
              const v = notifText(n, ar);
              return (
                <li key={n.id}>
                  <Link to={v.href} className="sv-notif__row" onClick={() => setOpen(false)}>
                    <span className={`sv-notif__dot is-${v.tone}`} aria-hidden="true" />
                    <div className="sv-notif__body">
                      <div className="sv-notif__meta">
                        <span className={`sv-notif__tag is-${v.tone}`}>
                          {ar ? KIND_LABEL[v.kind].ar : KIND_LABEL[v.kind].en}
                        </span>
                        <span className="sv-notif__time">{relative(n.at, ar)}</span>
                      </div>
                      <b>{v.title}</b>
                      {v.body && <span className="sv-muted">{v.body}</span>}
                    </div>
                    <ChevronRight size={15} className="sv-notif__chev" data-flip="rtl" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
