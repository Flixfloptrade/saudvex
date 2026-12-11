import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { getPaymentStatus } from '../lib/api.js';
import { Check, Shield, Bolt, ArrowRight, Wallet } from '../components/ui/Icon.jsx';
import { usd, paymentStatusLabel } from '../lib/format.js';

export default function CheckoutSuccess() {
  const { t, lang } = useI18n();
  const [params] = useSearchParams();
  const orderId = params.get('order');
  const { clear } = useCart();
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    const poll = () => getPaymentStatus(orderId).then((d) => active && setStatus(d)).catch(() => {});
    poll();
    const id = window.setInterval(poll, 4000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [orderId]);

  const confirmed = status?.confirmed;

  return (
    <div className="route-section">
      <div className="sv-container" style={{ maxWidth: 720 }}>
        <div className="sv-card sv-center" style={{ padding: 'clamp(28px,5vw,48px)' }}>
          <span className="sv-empty-illustration" style={{ width: 72, height: 72 }}>
            {confirmed ? <Check size={34} /> : <Bolt size={32} />}
          </span>
          <h1 style={{ fontSize: 'clamp(1.6rem,4vw,2.4rem)' }}>{t('success.title')}</h1>
          <p className="sv-lead" style={{ marginInline: 'auto' }}>{t('success.body')}</p>

          {orderId && (
            <div className="sv-panel" style={{ marginTop: 18, textAlign: 'start' }}>
              <dl className="sv-keyvalue">
                <dt>{t('common.order')}</dt><dd className="sv-num">{orderId}</dd>
                <dt>{t('common.status')}</dt>
                <dd>
                  <span className={`status-dot ${confirmed ? 'status-dot--paid' : 'status-dot--pending'}`} />
                  {confirmed ? (lang === 'ar-SA' ? 'مدفوع ومؤكد' : 'Paid & confirmed') : t('success.pending')}
                </dd>
                {status?.paymentStatus && <><dt>{t('checkout.step.payment')}</dt><dd>{paymentStatusLabel(status.paymentStatus, lang === 'ar-SA')}</dd></>}
              </dl>
            </div>
          )}

          <div className="sv-notice sv-notice--gold" style={{ marginTop: 16, textAlign: 'start' }}>
            <Shield size={18} />
            <span>{t('home.feature.minimum.body')}</span>
          </div>

          <div className="sv-row" style={{ justifyContent: 'center', marginTop: 22, flexWrap: 'wrap' }}>
            <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" onClick={() => navigate('/account/orders')}>
              {t('success.return')} <ArrowRight size={18} data-flip="rtl" />
            </button>
            {orderId && (
              <Link to={`/account/orders/${orderId}/tracking`} className="sv-btn sv-btn--outline sv-btn--lg">
                <Wallet size={17} /> {t('success.track')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
