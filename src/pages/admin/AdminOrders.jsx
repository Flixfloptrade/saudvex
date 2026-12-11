import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { adminPatchOrder, getAdminOrders } from '../../lib/api.js';
import { dateTime, usd } from '../../lib/format.js';
import { Doc, Info, Refresh } from '../../components/ui/Icon.jsx';

const STATUSES = ['awaiting_payment', 'paid', 'processing', 'fulfilled', 'cancelled'];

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

export default function AdminOrders() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminOrders(token);
      setOrders(res.orders || []);
    } catch (err) {
      push({ title: 'Could not load orders', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = useCallback(
    async (id, body, note) => {
      setBusyId(id);
      try {
        await adminPatchOrder(token, id, body);
        push({ title: 'Order updated', body: note || id, tone: 'gold' });
        await load();
      } catch (err) {
        push({ title: 'Update failed', body: err?.message || 'Request failed.', tone: 'danger' });
      } finally {
        setBusyId(null);
      }
    },
    [token, push, load]
  );

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Commerce</span>
          <h2 style={{ margin: '4px 0 0' }}>Orders</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="sv-notice sv-notice--gold">
        <Info size={18} />
        <span>Marking an order as paid reserves inventory server-side. Status changes are recorded in the audit log.</span>
      </div>

      {loading && orders.length === 0 ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 180 }} />
        </div>
      ) : orders.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <Doc size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px' }}>No orders yet</h3>
          <p className="sv-muted" style={{ margin: 0 }}>
            Orders placed on the storefront will appear here.
          </p>
        </div>
      ) : (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th className="num">Items</th>
                <th>Custody</th>
                <th className="num">Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="sv-num">{o.id}</td>
                  <td className="sv-muted">{dateTime(o.createdAt)}</td>
                  <td className="sv-muted">{o.email || '—'}</td>
                  <td className="num sv-num">{(o.items || []).reduce((s, i) => s + (i.qty || 0), 0)}</td>
                  <td style={{ textTransform: 'capitalize' }}>{o.custody || o.method || '—'}</td>
                  <td className="num sv-price">{usd(o.total)}</td>
                  <td>
                    <span className={`sv-badge sv-badge--${statusTone(o.paymentStatus)}`}>{o.paymentStatus || '—'}</span>
                  </td>
                  <td>
                    <span className={`sv-badge sv-badge--${statusTone(o.status)}`}>{o.status || '—'}</span>
                  </td>
                  <td>
                    <div className="sv-row sv-row--wrap" style={{ gap: 8 }}>
                      <select
                        className="sv-select"
                        style={{ width: 'auto', padding: '6px 8px', fontSize: '0.82rem' }}
                        value={o.status}
                        disabled={busyId === o.id}
                        onChange={(e) => patch(o.id, { status: e.target.value }, `${o.id} → ${e.target.value}`)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      {o.status !== 'paid' && (
                        <button
                          type="button"
                          className="sv-btn sv-btn--primary sv-btn--sm"
                          disabled={busyId === o.id}
                          onClick={() => patch(o.id, { status: 'paid' }, `${o.id} marked paid`)}
                        >
                          Mark paid
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
