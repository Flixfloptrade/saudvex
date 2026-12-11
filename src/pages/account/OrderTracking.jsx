import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders, getPaymentStatus } from '../../lib/api.js';
import { dateTime, relative } from '../../lib/format.js';
import { Check, Truck, Bar, ArrowRight, Refresh } from '../../components/ui/Icon.jsx';

function paymentChip(paymentStatus, ar) {
  if (paymentStatus === 'confirmed') return { cls: 'sv-badge--ok', dot: 'paid', label: ar ? 'تم تأكيد الدفع' : 'Payment confirmed' };
  if (paymentStatus === 'failed') return { cls: 'sv-badge--danger', dot: 'failed', label: ar ? 'فشل الدفع' : 'Payment failed' };
  if (paymentStatus === 'awaiting_admin_approval') return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'بانتظار التأكيد' : 'Awaiting confirmation' };
  return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'الدفع قيد الانتظار' : 'Payment pending' };
}

export default function OrderTracking() {
  const { t, lang } = useI18n();
  const { id } = useParams();
  const ar = lang === 'ar-SA';
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pay, setPay] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getAccountOrders()
      .then((d) => active && setOrder((d.orders || []).find((o) => o.id === id) || null))
      .catch(() => active && setOrder(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  // Poll the server-authoritative payment status every 5s.
  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    const tick = () => {
      getPaymentStatus(id)
        .then((d) => active && setPay(d))
        .catch(() => {});
    };
    tick();
    const timer = window.setInterval(tick, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id]);

  if (loading) {
    return (
      <>
        <header className="account-content__head"><div><h1>{ar ? 'تتبّع الطلب' : 'Order tracking'}</h1></div></header>
        <div className="sv-card sv-skeleton" style={{ height: 320 }} />
      </>
    );
  }

  if (!order) {
    return (
      <>
        <header className="account-content__head"><div><h1>{ar ? 'تتبّع الطلب' : 'Order tracking'}</h1></div></header>
        <div className="account-empty">
          <div className="sv-empty-illustration"><Bar size={30} /></div>
          <h3>{ar ? 'لم يتم العثور على الطلب' : 'Order not found'}</h3>
          <Link to="/account/orders" className="sv-btn sv-btn--primary sv-btn--sm">{t('account.orders')}</Link>
        </div>
      </>
    );
  }

  const delivery = (order.custody || order.method) === 'delivery';
  // Delivery orders follow three fulfillment stages; vault orders show custody steps.
  const steps = delivery
    ? [
        { key: 'processing', label: ar ? 'قيد التجهيز' : 'Processing', desc: ar ? 'جارٍ تجهيز طلبك.' : 'We are getting your order ready.' },
        { key: 'packed', label: ar ? 'تم التغليف' : 'Packed', desc: ar ? 'طلبك مغلّف في المستودع.' : 'Your order is packed at the warehouse.' },
        { key: 'shipped', label: ar ? 'تم الشحن' : 'Shipped', desc: ar ? 'الطلب في طريقه إليك.' : 'Your order is on the way to you.' },
      ]
    : [
        { key: 'not_started', label: ar ? 'تم استلام الطلب' : 'Order placed', desc: ar ? 'بدأنا العمل على طلبك.' : 'We received your order.' },
        { key: 'processing', label: ar ? 'قيد المعالجة' : 'Processing', desc: ar ? 'جارٍ تجهيز طلبك.' : 'Your order is being prepared.' },
        { key: 'ready', label: ar ? 'جاهز في الخزانة' : 'Ready in vault', desc: ar ? 'تم تجهيز طلبك في الخزانة.' : 'Your order is ready in the vault.' },
        { key: 'held', label: ar ? 'محفوظ في الخزانة' : 'Held in vault', desc: ar ? 'طلبك محفوظ لدى أمين الحفظ.' : 'Your order is held in custody.' },
      ];

  const current = order.fulfillment?.stage || steps[0].key;
  let idx = steps.findIndex((st) => st.key === current);
  if (idx === -1) idx = 0;

  const chip = paymentChip(pay?.paymentStatus || order.paymentStatus, ar);

  return (
    <>
      <header className="account-content__head">
        <div>
          <span className="sv-eyebrow">{t('common.order')}</span>
          <h1>{order.id}</h1>
          <p className="sv-muted">{dateTime(order.createdAt)}</p>
        </div>
        <Link to={`/account/orders/${order.id}`} className="sv-btn sv-btn--outline sv-btn--sm">
          {t('common.viewDetails')} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      <div className="sv-card">
        <div className="settings-card__head">
          <div>
            <h3>{ar ? 'مراحل التنفيذ' : 'Fulfillment stages'}</h3>
            <p className="sv-muted">
              {ar ? 'تتحدّث حالة طلبك تلقائياً.' : 'Your order status updates automatically.'}
              {pay?.updatedAt ? ` · ${relative(pay.updatedAt)}` : ''}
            </p>
          </div>
          <span className={`sv-badge ${chip.cls}`}>
            <span className={`status-dot status-dot--${chip.dot}`} /> {chip.label}
          </span>
        </div>

        <div className="timeline">
          {steps.map((step, i) => (
            <div className="timeline__step" key={step.key}>
              <div className="timeline__rail">
                <div className={`timeline__dot ${i <= idx ? 'is-done' : ''}`}>
                  {i < idx ? <Check size={15} /> : i + 1}
                </div>
                {i < steps.length - 1 && <div className="timeline__line" />}
              </div>
              <div className="timeline__body">
                <b>{step.label}</b>
                <span>{step.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="sv-notice">
        {delivery ? <Truck size={18} /> : <Bar size={18} />}
        <span>
          {ar
            ? 'تتحدّث حالة الدفع تلقائياً. لا تُحجز القطع إلا بعد تأكيد دفعتك.'
            : 'Payment status refreshes automatically. Items are reserved only after your payment is confirmed.'}
        </span>
        <Refresh size={16} style={{ marginInlineStart: 'auto', opacity: 0.7 }} />
      </div>
    </>
  );
}
