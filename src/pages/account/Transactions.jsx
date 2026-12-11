import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders } from '../../lib/api.js';
import { usd, dateShort } from '../../lib/format.js';
import { Activity, ArrowRight } from '../../components/ui/Icon.jsx';

function statusInfo(order, ar) {
  const ps = order.paymentStatus;
  if (order.status === 'paid' || ps === 'confirmed') return { cls: 'sv-badge--ok', dot: 'paid', label: ar ? 'مدفوع' : 'Paid' };
  if (ps === 'failed') return { cls: 'sv-badge--danger', dot: 'failed', label: ar ? 'فشل' : 'Failed' };
  if (ps === 'awaiting_admin_approval') return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'بانتظار التأكيد' : 'Awaiting confirmation' };
  if (order.status === 'cancelled') return { cls: 'sv-badge--mute', dot: 'neutral', label: ar ? 'ملغى' : 'Cancelled' };
  return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'قيد الانتظار' : 'Pending' };
}

function typeLabel(order, ar) {
  if (order.paymentMethod === 'crypto') return ar ? 'شراء بعملة رقمية' : 'Crypto purchase';
  if (order.paymentMethod === 'card') return ar ? 'شراء بالبطاقة' : 'Card purchase';
  return ar ? 'شراء بتحويل بنكي' : 'Bank purchase';
}

export default function Transactions() {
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
          <h1>{t('account.transactions')}</h1>
          <p className="sv-muted">{ar ? 'سجل جميع حركات حسابك.' : 'A record of all account activity.'}</p>
        </div>
        <Link to="/account/orders" className="sv-btn sv-btn--outline sv-btn--sm">
          {t('account.orders')} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      {loading ? (
        <div className="sv-card sv-skeleton" style={{ height: 260 }} />
      ) : orders && orders.length ? (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>{t('common.date')}</th>
                <th>{t('common.order')}</th>
                <th>{ar ? 'النوع' : 'Type'}</th>
                <th className="num">{t('common.amount')}</th>
                <th>{t('common.status')}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const s = statusInfo(o, ar);
                return (
                  <tr key={o.id}>
                    <td className="sv-num">{dateShort(o.createdAt)}</td>
                    <td><Link to={`/account/orders/${o.id}`}>{o.id}</Link></td>
                    <td>{typeLabel(o, ar)}</td>
                    <td className="num sv-num">{usd(o.total)}</td>
                    <td>
                      <span className={`sv-badge ${s.cls}`}>
                        <span className={`status-dot status-dot--${s.dot}`} /> {s.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="account-empty">
          <div className="sv-empty-illustration"><Activity size={30} /></div>
          <p>{t('common.empty')}</p>
          <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">{ar ? 'تصفّح المتجر' : 'Browse shop'}</Link>
        </div>
      )}
    </>
  );
}
