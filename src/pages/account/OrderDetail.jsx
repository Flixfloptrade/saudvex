import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders } from '../../lib/api.js';
import { usd, grams, dateShort, dateTime } from '../../lib/format.js';
import { Bar, ChevronRight, Truck, ArrowRight } from '../../components/ui/Icon.jsx';

function statusLabel(order, ar) {
  const ps = order.paymentStatus;
  if (order.status === 'paid' || ps === 'confirmed') return { cls: 'sv-badge--ok', dot: 'paid', label: ar ? 'مدفوع' : 'Paid' };
  if (ps === 'failed') return { cls: 'sv-badge--danger', dot: 'failed', label: ar ? 'فشل' : 'Failed' };
  if (ps === 'awaiting_admin_approval') return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'بانتظار التأكيد' : 'Awaiting confirmation' };
  if (order.status === 'cancelled') return { cls: 'sv-badge--mute', dot: 'neutral', label: ar ? 'ملغى' : 'Cancelled' };
  return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'قيد الانتظار' : 'Pending' };
}

function custodyLabel(custody, ar) {
  return custody === 'delivery' ? (ar ? 'توصيل' : 'Delivery') : (ar ? 'خزانة' : 'Vault');
}

function payLabel(method, ar) {
  if (method === 'crypto') return ar ? 'عملات رقمية' : 'Crypto';
  if (method === 'card') return ar ? 'بطاقة' : 'Card';
  return ar ? 'تحويل بنكي' : 'Bank transfer';
}

function stageLabel(stage, ar) {
  const map = {
    not_started: ar ? 'لم يبدأ' : 'Not started',
    processing: ar ? 'قيد التجهيز' : 'Processing',
    packed: ar ? 'تم التغليف' : 'Packed',
    reserved: ar ? 'محجوز' : 'Reserved',
    shipped: ar ? 'تم الشحن' : 'Shipped',
    ready: ar ? 'جاهز في الخزانة' : 'Ready in vault',
    delivered: ar ? 'تم التسليم' : 'Delivered',
    held: ar ? 'محفوظ في الخزانة' : 'Held in vault',
  };
  return map[stage] || stage;
}

export default function OrderDetail() {
  const { t, lang } = useI18n();
  const { id } = useParams();
  const ar = lang === 'ar-SA';
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getAccountOrders()
      .then((d) => {
        if (!active) return;
        setOrder((d.orders || []).find((o) => o.id === id) || null);
      })
      .catch(() => active && setOrder(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <>
        <header className="account-content__head"><div><h1>{t('common.order')}</h1></div></header>
        <div className="sv-card sv-skeleton" style={{ height: 200 }} />
        <div className="sv-card sv-skeleton" style={{ height: 260 }} />
      </>
    );
  }

  if (!order) {
    return (
      <>
        <header className="account-content__head"><div><h1>{t('common.order')}</h1></div></header>
        <div className="account-empty">
          <div className="sv-empty-illustration"><Bar size={30} /></div>
          <h3>{ar ? 'لم يتم العثور على الطلب' : 'Order not found'}</h3>
          <p>{ar ? 'قد يكون هذا الطلب غير موجود أو غير مرتبط بحسابك.' : 'This order may not exist or is not linked to your account.'}</p>
          <Link to="/account/orders" className="sv-btn sv-btn--primary sv-btn--sm">{t('account.orders')}</Link>
        </div>
      </>
    );
  }

  const s = statusLabel(order, ar);
  const method = order.custody || order.method;

  return (
    <>
      <header className="account-content__head">
        <div>
          <span className="sv-eyebrow">{t('common.order')}</span>
          <h1>{order.id}</h1>
          <p className="sv-muted">{dateTime(order.createdAt)}</p>
        </div>
        <Link to="/account/orders" className="sv-btn sv-btn--outline sv-btn--sm">
          {t('account.orders')} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      <div className="route-cols">
        <div className="sv-stack" style={{ gap: 20 }}>
          <div className="sv-card">
            <div className="settings-card__head">
              <div>
                <h3>{ar ? 'ملخّص الطلب' : 'Order summary'}</h3>
                <p className="sv-muted">{ar ? 'بيانات الطلب وحالة التنفيذ.' : 'Order details and fulfillment status.'}</p>
              </div>
              <span className={`sv-badge ${s.cls}`}>
                <span className={`status-dot status-dot--${s.dot}`} /> {s.label}
              </span>
            </div>
            <dl className="sv-keyvalue">
              <dt>{t('common.order')}</dt>
              <dd>{order.id}</dd>
              <dt>{t('common.date')}</dt>
              <dd>{dateShort(order.createdAt)}</dd>
              <dt>{t('common.delivery')}</dt>
              <dd>{custodyLabel(order.custody, ar)}</dd>
              <dt>{ar ? 'طريقة الدفع' : 'Payment method'}</dt>
              <dd>{payLabel(order.paymentMethod, ar)}</dd>
              <dt>{ar ? 'حالة الدفع' : 'Payment status'}</dt>
              <dd><span className={`status-dot status-dot--${s.dot}`} /> {s.label}</dd>
              <dt>{ar ? 'مرحلة التنفيذ' : 'Fulfillment stage'}</dt>
              <dd>{stageLabel(order.fulfillment?.stage, ar)}</dd>
            </dl>
          </div>

          <div className="sv-card">
            <h3 style={{ marginBottom: 14 }}>{ar ? 'العناصر' : 'Items'}</h3>
            <div className="sv-table-wrap">
              <table className="sv-table">
                <thead>
                  <tr>
                    <th>{ar ? 'المنتج' : 'Product'}</th>
                    <th className="num">{ar ? 'سعر الوحدة' : 'Unit price'}</th>
                    <th className="num">{t('common.qty')}</th>
                    <th className="num">{ar ? 'الإجمالي' : 'Line total'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.items || []).map((it) => (
                    <tr key={it.id}>
                      <td>
                        <div>{ar ? it.name?.ar : it.name?.en}</div>
                        <div className="sv-muted" style={{ fontSize: '0.78rem' }}>
                          {(it.metal === 'gold' ? (ar ? 'ذهب' : 'Gold') : (ar ? 'فضة' : 'Silver'))} · {grams(it.weightG)}
                        </div>
                      </td>
                      <td className="num sv-num">{usd(it.unitPrice)}</td>
                      <td className="num sv-num">{it.qty}</td>
                      <td className="num sv-num">{usd(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="route-sticky">
          <div className="sv-card">
            <h3 style={{ fontSize: '1.1rem' }}>{ar ? 'الملخّص المالي' : 'Totals'}</h3>
            <dl className="sv-keyvalue" style={{ marginTop: 12 }}>
              <dt>{t('common.subtotal')}</dt>
              <dd className="sv-num">{usd(order.subtotal)}</dd>
              <dt>{t('common.fees')}</dt>
              <dd className="sv-num">{usd(order.fees)}</dd>
              <dt>{t('common.tax')}</dt>
              <dd className="sv-num">{usd(order.taxEstimate)}</dd>
              <dt>{t('common.total')}</dt>
              <dd className="sv-num sv-price">{usd(order.total)}</dd>
            </dl>
            <hr className="sv-divider" />
            <Link to={`/account/orders/${order.id}/tracking`} className="sv-btn sv-btn--primary sv-btn--block">
              <Truck size={17} /> {ar ? 'تتبّع الطلب' : 'Track order'} <ChevronRight size={16} data-flip="rtl" />
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
