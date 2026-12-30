import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { getAdminSummary, getHealth } from '../../lib/api.js';
import { usd, num, dateTime, relative } from '../../lib/format.js';
import { Activity, Coin, Doc, Globe, Refresh } from '../../components/ui/Icon.jsx';

const TONE = {
  paid: 'ok',
  fulfilled: 'ok',
  confirmed: 'ok',
  processing: 'mute',
  awaiting_admin_approval: 'warn',
  pending: 'warn',
  awaiting_payment: 'warn',
  cancelled: 'danger',
  rejected: 'danger',
};

function statusTone(value) {
  return TONE[value] || 'mute';
}

function Kpi({ label, value, delta }) {
  return (
    <div className="admin-kpi">
      <div className="admin-kpi__label">{label}</div>
      <div className="admin-kpi__value">{value}</div>
      {delta != null && <div className="admin-kpi__delta sv-muted">{delta}</div>}
    </div>
  );
}

export default function AdminDashboard() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, healthRes] = await Promise.all([
        getAdminSummary(token),
        getHealth().catch(() => null),
      ]);
      setData(res);
      setHealth(healthRes);
    } catch (err) {
      push({ title: 'Could not load summary', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = data?.stats || {};
  const market = data?.market || {};
  const recentOrders = data?.recentOrders || [];
  const recentAudit = data?.recentAudit || [];
  const busy = loading && !data;

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Overview</span>
          <h2 style={{ margin: '4px 0 0' }}>Operations summary</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      {health && health.writable === false && (
        <div className="sv-card" style={{ borderColor: 'var(--negative)' }}>
          <strong style={{ color: 'var(--negative)' }}>
            Database not persistent — new accounts will not be saved
          </strong>
          <p className="sv-muted" style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
            The API is running on the throwaway file store, so signup and login are
            refused until the database is reachable.
            {health.persistence?.reason ? ` Reason: ${health.persistence.reason}` : ''}
          </p>
        </div>
      )}

      {busy ? (
        <div className="admin-kpis">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="admin-kpi">
              <div className="sv-skeleton" style={{ height: 12, width: '60%' }} />
              <div className="sv-skeleton" style={{ height: 28, marginTop: 12 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="admin-kpis">
          <Kpi label="Revenue (paid)" value={usd(stats.revenueUsd)} delta={`${num(stats.paidOrders)} paid orders`} />
          <Kpi label="Orders" value={num(stats.orders)} delta="All time" />
          <Kpi label="Awaiting payment" value={num(stats.awaitingPayment)} delta="Needs attention" />
          <Kpi label="Customers" value={num(stats.customers)} delta="Registered" />
          <Kpi label="Verified customers" value={num(stats.verifiedCustomers)} delta="Provider-verified" />
          <Kpi label="Low stock SKUs" value={num(stats.lowStock)} delta={`${num(stats.products)} products`} />
        </div>
      )}

      <div className="admin-grid admin-grid--split">
        <div className="sv-card">
          <div className="sv-row sv-row--between">
            <h3 style={{ margin: 0 }}>
              <Coin size={18} style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />
              Market
            </h3>
            <span className="sv-badge sv-badge--mute">{market.source || '—'}</span>
          </div>
          <dl className="sv-keyvalue" style={{ marginTop: 16 }}>
            <dt>Gold (XAU)</dt>
            <dd className="sv-price">{market.gold ? usd(market.gold.price) : '—'}</dd>
            <dt>Silver (XAG)</dt>
            <dd className="sv-price">{market.silver ? usd(market.silver.price) : '—'}</dd>
            <dt>Source</dt>
            <dd>{market.source || '—'}</dd>
            <dt>Updated</dt>
            <dd>{dateTime(market.updatedAt)}</dd>
          </dl>
          <p className="sv-muted" style={{ fontSize: '0.78rem', marginTop: 12, marginBottom: 0 }}>
            <Globe size={14} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
            Indicative spot reference — not an executable dealer quote.
          </p>
        </div>

        <div className="sv-card">
          <h3 style={{ margin: '0 0 4px' }}>
            <Activity size={18} style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />
            Recent activity
          </h3>
          {recentAudit.length === 0 ? (
            <p className="sv-muted" style={{ margin: 0 }}>
              No activity recorded yet.
            </p>
          ) : (
            <div className="audit-feed">
              {recentAudit.map((ev) => (
                <div className="audit-row" key={ev.id}>
                  <span className="status-dot status-dot--neutral" />
                  <span>
                    <span className="audit-row__type">{ev.type}</span>
                    {ev.actor ? <span className="sv-muted"> · {ev.actor}</span> : null}
                  </span>
                  <span className="audit-row__time">{relative(ev.at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="sv-card">
        <div className="sv-row sv-row--between">
          <h3 style={{ margin: 0 }}>
            <Doc size={18} style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />
            Recent orders
          </h3>
          <Link className="sv-btn sv-btn--ghost sv-btn--sm" to="/admin/orders">
            View all
          </Link>
        </div>

        {busy ? (
          <div className="sv-skeleton" style={{ height: 160, marginTop: 16 }} />
        ) : recentOrders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px' }}>
            <div className="sv-empty-illustration">
              <Doc size={32} />
            </div>
            <h4 style={{ margin: '0 0 4px' }}>No orders yet</h4>
            <p className="sv-muted" style={{ margin: 0 }}>
              Orders placed on the storefront will appear here.
            </p>
          </div>
        ) : (
          <div className="sv-table-wrap" style={{ marginTop: 12 }}>
            <table className="sv-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th className="num">Items</th>
                  <th>Custody</th>
                  <th className="num">Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="sv-num">{o.id}</td>
                    <td className="sv-muted">{dateTime(o.createdAt)}</td>
                    <td className="num sv-num">{(o.items || []).reduce((s, i) => s + (i.qty || 0), 0)}</td>
                    <td style={{ textTransform: 'capitalize' }}>{o.custody || o.method || '—'}</td>
                    <td className="num sv-price">{usd(o.total)}</td>
                    <td>
                      <span className={`sv-badge sv-badge--${statusTone(o.paymentStatus)}`}>{o.paymentStatus || '—'}</span>
                    </td>
                    <td>
                      <span className={`sv-badge sv-badge--${statusTone(o.status)}`}>{o.status || '—'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
