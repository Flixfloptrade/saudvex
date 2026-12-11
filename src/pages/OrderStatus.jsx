import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { getPaymentStatus } from '../lib/api.js';
import PageHead from '../components/PageHead.jsx';
import { relative, paymentStatusLabel, orderStatusLabel } from '../lib/format.js';
import { Check, Bolt, Shield, Wallet, ArrowRight, Refresh, Info } from '../components/ui/Icon.jsx';

export default function OrderStatus() {
  const { t, lang } = useI18n();
  const { id } = useParams();

  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const poll = useCallback(async () => {
    if (!id) return;
    try {
      const d = await getPaymentStatus(id);
      setStatus(d);
      setError('');
    } catch (e) {
      setError(e?.message || (lang === 'ar-SA' ? 'تعذّر تحميل حالة الطلب.' : 'Could not load the order status.'));
    } finally {
      setLoading(false);
    }
  }, [id, lang]);

  useEffect(() => {
    poll();
    const timer = window.setInterval(poll, 5000);
    return () => window.clearInterval(timer);
  }, [poll]);

  const confirmed = !!status?.confirmed;

  const steps = [
    { title: lang === 'ar-SA' ? 'تم إنشاء الطلب' : 'Order created', done: true, active: false },
    { title: lang === 'ar-SA' ? 'بانتظار الدفع' : 'Awaiting payment', done: confirmed, active: !confirmed },
    { title: lang === 'ar-SA' ? 'تم تأكيد الدفع' : 'Payment confirmed', done: confirmed, active: false },
    { title: lang === 'ar-SA' ? 'الحجز والتنفيذ' : 'Reserved & fulfilled', done: confirmed, active: false },
  ];

  const statusLabel = confirmed
    ? (lang === 'ar-SA' ? 'مدفوع ومؤكد' : 'Paid & confirmed')
    : t('success.pending');

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('common.order')}
        title={lang === 'ar-SA' ? 'حالة الطلب' : 'Order status'}
        lead={lang === 'ar-SA'
          ? 'تتبّع حالة الدفع والتنفيذ مباشرةً. تُحدَّث الحالة تلقائياً كل بضع ثوانٍ.'
          : 'Track payment and fulfillment in real time. The status refreshes automatically every few seconds.'}
        crumbs={[{ label: t('nav.account'), to: '/account' }, { label: t('common.order') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            {/* Timeline */}
            <div className="sv-card">
              <div className="route-title-row" style={{ marginBottom: 16 }}>
                <div>
                  <span className="sv-eyebrow">{t('common.status')}</span>
                  <h2 style={{ margin: 0 }}>{statusLabel}</h2>
                </div>
                <span className={`sv-badge ${confirmed ? 'sv-badge--ok' : 'sv-badge--warn'}`}>
                  {confirmed ? <Check size={13} /> : <Bolt size={13} />} {paymentStatusLabel(status?.paymentStatus, lang === 'ar-SA')}
                </span>
              </div>

              <div className="timeline">
                {steps.map((s, i) => (
                  <div className="timeline__step" key={i}>
                    <div className="timeline__rail">
                      <span className={`timeline__dot ${s.done ? 'is-done' : ''}`}>{s.done ? <Check size={15} /> : i + 1}</span>
                      {i < steps.length - 1 && <span className="timeline__line" />}
                    </div>
                    <div className="timeline__body">
                      <b style={{ color: s.active ? 'var(--gi-gold)' : undefined }}>{s.title}</b>
                      <span>{s.done
                        ? (lang === 'ar-SA' ? 'مكتمل' : 'Completed')
                        : s.active
                          ? (lang === 'ar-SA' ? 'قيد المعالجة' : 'In progress')
                          : (lang === 'ar-SA' ? 'في الانتظار' : 'Pending')}</span>
                    </div>
                  </div>
                ))}
              </div>

              {error && <p className="sv-error" style={{ marginTop: 8 }}>{error}</p>}
            </div>

            {/* Details */}
            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <h3 style={{ marginTop: 0, fontSize: '1.1rem' }}>{lang === 'ar-SA' ? 'تفاصيل الطلب' : 'Order details'}</h3>
                <dl className="sv-keyvalue" style={{ marginTop: 8 }}>
                  <dt>{t('common.order')}</dt>
                  <dd className="sv-num">{id}</dd>
                  <dt>{t('common.status')}</dt>
                  <dd>{orderStatusLabel(status?.status, lang === 'ar-SA')}</dd>
                  <dt>{t('checkout.step.payment')}</dt>
                  <dd>{paymentStatusLabel(status?.paymentStatus, lang === 'ar-SA')}</dd>
                  <dt>{lang === 'ar-SA' ? 'آخر تحديث' : 'Last refreshed'}</dt>
                  <dd>{status?.updatedAt ? relative(status.updatedAt) : '—'}</dd>
                </dl>

                <div className="sv-stack" style={{ gap: 8, marginTop: 16 }}>
                  <button type="button" className="sv-btn sv-btn--outline sv-btn--block sv-btn--sm" onClick={poll} disabled={loading}>
                    <Refresh size={16} /> {loading ? t('common.loading') : (lang === 'ar-SA' ? 'تحديث الحالة' : 'Refresh status')}
                  </button>
                  {id && (
                    <Link to={`/account/orders/${id}/tracking`} className="sv-btn sv-btn--primary sv-btn--block sv-btn--sm">
                      <Wallet size={16} /> {t('success.track')}
                    </Link>
                  )}
                  <Link to="/" className="sv-btn sv-btn--ghost sv-btn--block sv-btn--sm">
                    <ArrowRight size={16} data-flip="rtl" /> {t('nav.home')}
                  </Link>
                </div>

                <div className="sv-notice" style={{ marginTop: 14 }}>
                  <Shield size={18} />
                  <span>{t('success.body')}</span>
                </div>
              </div>

              <div className="sv-notice" style={{ marginTop: 14 }}>
                <Info size={18} />
                <span>{lang === 'ar-SA'
                  ? 'تُحجز السبائك فقط بعد تأكيد دفعتك.'
                  : 'Bullion is reserved only after your payment is confirmed.'}</span>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
