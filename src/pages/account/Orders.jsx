import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders } from '../../lib/api.js';
import { usd, dateShort } from '../../lib/format.js';
import { Bar, ArrowRight } from '../../components/ui/Icon.jsx';

function statusInfo(order, ar) {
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

// Delivery orders progress through three stages the customer can follow.
function fulfillmentLabel(order, ar) {
  if ((order.custody || order.method) !== 'delivery') return '—';
  if (order.paymentStatus !== 'confirmed' && order.status !== 'paid') return '—';
  const map = {
    processing: ar ? 'قيد التجهيز' : 'Processing',
    packed: ar ? 'تم التغليف' : 'Packed',
    shipped: ar ? 'تم الشحن' : 'Shipped',
  };
  return map[order.fulfillment?.stage] || (ar ? 'قيد التجهيز' : 'Processing');
}

export default function Orders() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  const [orders, setOrders] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getAccountOrders()
      .then((d) => active && setOrders(d.orders || []))
      .catch(() => active && setOrders([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.orders')}</h1>
          <p className="sv-muted">{ar ? 'تتبّع طلباتك وتفاصيلها.' : 'Track your orders and their details.'}</p>
        </div>
        <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">
          {ar ? 'تصفّح المتجر' : 'Browse shop'} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      {loading ? (
        <div className="sv-card sv-skeleton" style={{ height: 260 }} />
      ) : orders && orders.length ? (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>{t('common.order')}</th>
                <th>{t('common.date')}</th>
                <th>{ar ? 'طريقة الحفظ' : 'Method'}</th>
                <th className="num">{t('common.total')}</th>
                <th>{t('common.status')}</th>
                <th>{ar ? 'حالة التنفيذ' : 'Fulfillment'}</th>
                <th>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const s = statusInfo(o, ar);
                return (
                  <tr key={o.id}>
                    <td><b>{o.id}</b></td>
                    <td className="sv-num">{dateShort(o.createdAt)}</td>
                    <td>{custodyLabel(o.custody, ar)}</td>
                    <td className="num sv-num">{usd(o.total)}</td>
                    <td>
                      <span className={`sv-badge ${s.cls}`}>
                        <span className={`status-dot status-dot--${s.dot}`} /> {s.label}
                      </span>
                    </td>
                    <td className="sv-muted">{fulfillmentLabel(o, ar)}</td>
                    <td>
                      <Link to={`/account/orders/${o.id}`} className="sv-btn sv-btn--outline sv-btn--sm">
                        {t('common.viewDetails')}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="account-empty">
          <div className="sv-empty-illustration"><Bar size={30} /></div>
          <h3>{t('common.empty')}</h3>
          <p>{ar ? 'لم تقم بأي طلب بعد.' : 'You have not placed any orders yet.'}</p>
          <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">{ar ? 'تصفّح المتجر' : 'Browse shop'}</Link>
        </div>
      )}
    </>
  );
}
