import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders } from '../../lib/api.js';
import { usd, dateShort } from '../../lib/format.js';
import { Activity, Bar } from '../../components/ui/Icon.jsx';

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

// Transaction history and Orders now live on one page behind a two-way
// selection; the chosen view is kept in the URL (?tab=orders) so it is
// linkable and the legacy /account/orders route can deep-link into it.
export default function Transactions() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'orders' ? 'orders' : 'history';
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

  const selectTab = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'orders') params.set('tab', 'orders');
    else params.delete('tab');
    setSearchParams(params, { replace: true });
  };

  const tabs = [
    { id: 'history', label: ar ? 'سجل الحركات' : 'Transaction history' },
    { id: 'orders', label: t('account.orders') },
  ];

  const emptyIcon = tab === 'orders' ? <Bar size={30} /> : <Activity size={30} />;

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.transactions')}</h1>
          <p className="sv-muted">
            {tab === 'orders'
              ? (ar ? 'تتبّع طلباتك وتفاصيلها.' : 'Track your orders and their details.')
              : (ar ? 'سجل جميع حركات حسابك.' : 'A record of all account activity.')}
          </p>
        </div>
      </header>

      <div className="sv-segmented" role="tablist" aria-label={t('account.transactions')} style={{ marginBottom: 18 }}>
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            role="tab"
            aria-selected={tab === tb.id}
            className={tab === tb.id ? 'is-active' : ''}
            onClick={() => selectTab(tb.id)}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="sv-card sv-skeleton" style={{ height: 260 }} />
      ) : orders && orders.length ? (
        tab === 'orders' ? (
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
        )
      ) : (
        <div className="account-empty">
          <div className="sv-empty-illustration">{emptyIcon}</div>
          {tab === 'orders' && <h3>{t('common.empty')}</h3>}
          <p>{tab === 'orders' ? (ar ? 'لم تقم بأي طلب بعد.' : 'You have not placed any orders yet.') : t('common.empty')}</p>
          <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">{ar ? 'تصفّح المتجر' : 'Browse shop'}</Link>
        </div>
      )}
    </>
  );
}
