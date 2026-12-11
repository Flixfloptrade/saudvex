import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { adminPatchOrder, getAdminOrders, getAdminVault } from '../../lib/api.js';
import { dateTime, dateShort, usd, num, pct } from '../../lib/format.js';
import { Info, Refresh, Vault, Truck, Wallet, Coin, Lock, Trend, Check } from '../../components/ui/Icon.jsx';

const TONE = {
  paid: 'ok',
  confirmed: 'ok',
  pending: 'warn',
  awaiting_payment: 'warn',
  awaiting_admin_approval: 'warn',
  rejected: 'danger',
  cancelled: 'danger',
};

function statusTone(value) {
  return TONE[value] || 'mute';
}

// Delivery orders move through three fulfillment stages so customers can see
// whether their metal is being prepared, packed at the warehouse or on the way.
const DELIVERY_STAGES = [
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
];

// Vault and delivery payments are settled by two different approver roles.
const QUEUES = {
  vault: {
    key: 'vault',
    title: 'Vault custody',
    approverRole: 'custody_approver',
    approver: 'Custody approver',
    icon: Vault,
    note: 'Approving credits the vault plan, its storage fee and reserves inventory.',
  },
  delivery: {
    key: 'delivery',
    title: 'Delivery',
    approverRole: 'logistics_approver',
    approver: 'Logistics approver',
    icon: Truck,
    note: 'Approving credits the delivery fee and reserves inventory for dispatch.',
  },
};

// Live countdown to an unlock date (ticks every second).
function Countdown({ iso }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, (iso ? new Date(iso).getTime() : 0) - now);
  if (diff <= 0) return <span className="sv-badge sv-badge--ok">Unlocked</span>;
  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (
    <span className="sv-num">
      {d}d {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
    </span>
  );
}

export default function AdminPayments() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [orders, setOrders] = useState([]);
  const [vaultData, setVaultData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [tracking, setTracking] = useState({});

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [ordersRes, vaultRes] = await Promise.all([getAdminOrders(token), getAdminVault(token)]);
      setOrders(ordersRes.orders || []);
      setVaultData(vaultRes);
    } catch (err) {
      push({ title: 'Could not load payments', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  // Poll so live spot value and accruing ROI stay current for staff too.
  // Silent refresh keeps the loading state (and any in-progress input) intact.
  useEffect(() => {
    load();
    const id = setInterval(() => load(true), 5000);
    return () => clearInterval(id);
  }, [load]);

  const queueOf = (o) => ((o.custody || o.method) === 'delivery' ? 'delivery' : 'vault');
  const outstanding = orders.filter((o) => o.paymentStatus !== 'confirmed');
  const paid = orders.filter((o) => o.paymentStatus === 'confirmed');
  const vaultQueue = outstanding.filter((o) => queueOf(o) === 'vault');
  const deliveryQueue = outstanding.filter((o) => queueOf(o) === 'delivery');
  const deliveryToShip = paid.filter((o) => queueOf(o) === 'delivery' && o.status === 'paid');

  const summary = vaultData?.summary || {};
  const holdings = vaultData?.holdings || [];

  const patch = useCallback(
    async (id, body, note, title = 'Payment updated') => {
      setBusyId(id);
      try {
        await adminPatchOrder(token, id, body);
        push({ title, body: note || id, tone: 'gold' });
        await load();
      } catch (err) {
        push({ title: 'Update failed', body: err?.message || 'Request failed.', tone: 'danger' });
      } finally {
        setBusyId(null);
      }
    },
    [token, push, load]
  );

  const approve = (o, cfg) =>
    patch(
      o.id,
      { status: 'paid', paymentStatus: 'confirmed', approverRole: cfg.approverRole, approver: cfg.approver },
      `${o.id} approved by ${cfg.approver}`
    );

  const reject = (o, cfg) =>
    patch(
      o.id,
      { paymentStatus: 'rejected', approverRole: cfg.approverRole, approver: cfg.approver },
      `${o.id} rejected by ${cfg.approver}`
    );

  // Shared payment approval queue table for one custody queue.
  const renderQueue = (cfg, rows) => {
    const Icon = cfg.icon;
    return (
      <section className="sv-card" key={cfg.key}>
        <div className="sv-row sv-row--between sv-row--wrap" style={{ alignItems: 'center' }}>
          <div className="sv-row" style={{ alignItems: 'center', gap: 10 }}>
            <span className="pay-option__icon" style={{ margin: 0 }}><Icon size={18} /></span>
            <div>
              <h3 style={{ margin: 0 }}>{cfg.title} approvals</h3>
              <span className="sv-muted" style={{ fontSize: '0.8rem' }}>Approver · {cfg.approver}</span>
            </div>
          </div>
          <span className={`sv-badge sv-badge--${rows.length ? 'warn' : 'ok'}`}>{rows.length} pending</span>
        </div>

        <p className="sv-muted" style={{ margin: '8px 0 12px', fontSize: '0.84rem' }}>{cfg.note}</p>

        {rows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '18px 8px' }}>
            <p className="sv-muted" style={{ margin: 0 }}>No outstanding {cfg.title.toLowerCase()} payments.</p>
          </div>
        ) : (
          <div className="sv-table-wrap">
            <table className="sv-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Method</th>
                  {cfg.key === 'vault' && <th>Vault plan</th>}
                  <th className="num">Total</th>
                  <th>Payment status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const method = o.paymentMethod || o.method || '—';
                  const isCrypto = method === 'crypto';
                  const isBank = method === 'bank_transfer';
                  const crypto = o.crypto || {};
                  const plan = o.vaultPlan;
                  return (
                    <tr key={o.id}>
                      <td className="sv-num">{o.id}</td>
                      <td className="sv-muted">{dateTime(o.createdAt)}</td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {method}
                        {isCrypto && (
                          <div className="sv-muted" style={{ fontSize: '0.76rem' }}>
                            {crypto.asset || 'USDT'} · {crypto.network || 'TRC20'} · approval {crypto.approval || 'pending'}
                            {crypto.txHash && (
                              <div style={{ marginTop: 2, fontFamily: 'ui-monospace, Menlo, monospace', wordBreak: 'break-all' }}>
                                tx: {crypto.explorer ? (
                                  <a href={`${crypto.explorer}${crypto.txHash}`} target="_blank" rel="noreferrer">{crypto.txHash}</a>
                                ) : crypto.txHash}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      {cfg.key === 'vault' && (
                        <td className="sv-muted">
                          {plan ? (
                            <>
                              <div>{plan.months} months</div>
                              <div style={{ fontSize: '0.76rem' }}>storage {usd(plan.storageFee)}</div>
                            </>
                          ) : '—'}
                        </td>
                      )}
                      <td className="num sv-price">{usd(o.total)}</td>
                      <td>
                        <span className={`sv-badge sv-badge--${statusTone(o.paymentStatus)}`}>{o.paymentStatus || '—'}</span>
                      </td>
                      <td>
                        <div className="sv-row sv-row--wrap" style={{ gap: 8 }}>
                          {(isCrypto || isBank) && (
                            <button
                              type="button"
                              className="sv-btn sv-btn--primary sv-btn--sm"
                              disabled={busyId === o.id}
                              onClick={() => approve(o, cfg)}
                            >
                              {isBank ? 'Confirm receipt' : 'Approve'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="sv-btn sv-btn--outline sv-btn--sm"
                            disabled={busyId === o.id}
                            onClick={() => reject(o, cfg)}
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Settlement</span>
          <h2 style={{ margin: '4px 0 0' }}>Payments</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={() => load()} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="sv-notice sv-notice--warn">
        <Info size={18} />
        <span>Vault and delivery are two settlement sections with distinct approvers. Approving sets the order to paid and reserves inventory; delivery orders are then progressed through fulfillment stages below.</span>
      </div>

      {loading && orders.length === 0 && !vaultData ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 180 }} />
        </div>
      ) : (
        <>
          {/* ---- Section 1: Vault custody ---- */}
          <div className="sv-row" style={{ alignItems: 'center', gap: 10 }}>
            <span className="pay-option__icon" style={{ margin: 0 }}><Vault size={18} /></span>
            <h3 style={{ margin: 0 }}>Vault</h3>
          </div>

          <div className="account-hero">
            <div className="account-stat"><b>{num(summary.active || 0)}</b><span>Active holdings</span></div>
            <div className="account-stat"><b>{usd(summary.totalValue || 0)}</b><span>Total value</span></div>
            <div className="account-stat"><b>{usd(summary.totalPrincipal || 0)}</b><span>Principal</span></div>
            <div className="account-stat"><b>{usd(summary.roiAccrued || 0)}</b><span>ROI accrued</span></div>
            <div className="account-stat"><b>{num(summary.pending || 0)}</b><span>Awaiting approval</span></div>
          </div>

          {renderQueue(QUEUES.vault, vaultQueue)}

          <section className="sv-card">
            <div className="sv-row" style={{ alignItems: 'center', gap: 10 }}>
              <span className="pay-option__icon" style={{ margin: 0 }}><Lock size={18} /></span>
              <h3 style={{ margin: 0 }}>Active vault holdings</h3>
            </div>

            {holdings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '18px 8px' }}>
                <p className="sv-muted" style={{ margin: 0 }}>No active vault holdings yet.</p>
              </div>
            ) : (
              <div className="sv-table-wrap">
                <table className="sv-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Order</th>
                      <th>Lock period</th>
                      <th>Unlock</th>
                      <th>Countdown</th>
                      <th className="num">Principal</th>
                      <th className="num">Live value</th>
                      <th className="num">ROI</th>
                      <th className="num">Total value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {holdings.map((h) => (
                      <tr key={h.orderId}>
                        <td>
                          <div>{h.customerName}</div>
                          <div className="sv-muted" style={{ fontSize: '0.76rem' }}>{h.email || '—'}</div>
                        </td>
                        <td className="sv-num">{h.orderId}</td>
                        <td>
                          <span className="sv-badge sv-badge--mute">{h.months} mo</span>
                          <div className="sv-muted" style={{ fontSize: '0.76rem' }}>{num(h.elapsedPct)}% elapsed</div>
                        </td>
                        <td className="sv-muted">{dateShort(h.unlockAt)}</td>
                        <td><Countdown iso={h.unlockAt} /></td>
                        <td className="num">{usd(h.principal)}</td>
                        <td className="num">{usd(h.liveValue)}</td>
                        <td className="num sv-up">{usd(h.roiAccrued)} <span className="sv-muted">({pct(h.roiPct)})</span></td>
                        <td className="num sv-price">{usd(h.totalValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="sv-row sv-row--wrap" style={{ gap: 16, marginTop: 12 }}>
              <span className="sv-badge sv-badge--mute" style={{ display: 'inline-flex', gap: 8, padding: '6px 12px' }}>
                <Coin size={14} /> Gold {holdings[0] ? usd(holdings[0].spot.gold) : '—'} / oz
              </span>
              <span className="sv-badge sv-badge--mute" style={{ display: 'inline-flex', gap: 8, padding: '6px 12px' }}>
                <Coin size={14} /> Silver {holdings[0] ? usd(holdings[0].spot.silver) : '—'} / oz
              </span>
              <span className="sv-badge sv-badge--mute" style={{ display: 'inline-flex', gap: 8, padding: '6px 12px' }}>
                <Trend size={14} /> Updates live every 5s
              </span>
            </div>
          </section>

          {/* ---- Section 2: Delivery ---- */}
          <div className="sv-row" style={{ alignItems: 'center', gap: 10, marginTop: 8 }}>
            <span className="pay-option__icon" style={{ margin: 0 }}><Truck size={18} /></span>
            <h3 style={{ margin: 0 }}>Delivery</h3>
          </div>

          {renderQueue(QUEUES.delivery, deliveryQueue)}

          <section className="sv-card">
            <div className="sv-row sv-row--between sv-row--wrap" style={{ alignItems: 'center' }}>
              <div className="sv-row" style={{ alignItems: 'center', gap: 10 }}>
                <span className="pay-option__icon" style={{ margin: 0 }}><Truck size={18} /></span>
                <div>
                  <h3 style={{ margin: 0 }}>Fulfillment stages</h3>
                  <span className="sv-muted" style={{ fontSize: '0.8rem' }}>Processing → Packed → Shipped</span>
                </div>
              </div>
              <span className={`sv-badge sv-badge--${deliveryToShip.length ? 'warn' : 'ok'}`}>{deliveryToShip.length} in progress</span>
            </div>

            <p className="sv-muted" style={{ margin: '8px 0 12px', fontSize: '0.84rem' }}>
              Only paid delivery orders appear here. Progress each order so the customer knows if it is getting ready, packed or on the way.
            </p>

            {deliveryToShip.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '18px 8px' }}>
                <p className="sv-muted" style={{ margin: 0 }}>No paid delivery orders to fulfill.</p>
              </div>
            ) : (
              <div className="sv-table-wrap">
                <table className="sv-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Date</th>
                      <th>Customer</th>
                      <th className="num">Total</th>
                      <th>Stage</th>
                      <th>Tracking</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryToShip.map((o) => {
                      const stage = o.fulfillment?.stage || 'processing';
                      const existing = o.fulfillment?.tracking || '';
                      return (
                        <tr key={o.id}>
                          <td className="sv-num">{o.id}</td>
                          <td className="sv-muted">{dateTime(o.createdAt)}</td>
                          <td className="sv-muted">{o.email || '—'}</td>
                          <td className="num sv-price">{usd(o.total)}</td>
                          <td>
                            <div className="sv-row sv-row--wrap" style={{ gap: 6 }}>
                              {DELIVERY_STAGES.map((s) => (
                                <button
                                  key={s.key}
                                  type="button"
                                  className={`sv-btn sv-btn--sm ${stage === s.key ? 'sv-btn--primary' : 'sv-btn--outline'}`}
                                  disabled={busyId === o.id || stage === s.key}
                                  onClick={() => patch(o.id, { fulfillment: { stage: s.key } }, `${o.id} → ${s.label}`, 'Fulfillment updated')}
                                >
                                  {stage === s.key && <Check size={14} />} {s.label}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td>
                            <div className="sv-row" style={{ gap: 8 }}>
                              <input
                                className="sv-input"
                                style={{ width: 150, padding: '6px 8px' }}
                                type="text"
                                placeholder={existing || 'Tracking ref'}
                                value={tracking[o.id] ?? ''}
                                onChange={(e) => setTracking((prev) => ({ ...prev, [o.id]: e.target.value }))}
                              />
                              <button
                                type="button"
                                className="sv-btn sv-btn--primary sv-btn--sm"
                                disabled={busyId === o.id || !tracking[o.id]}
                                onClick={async () => {
                                  await patch(o.id, { fulfillment: { tracking: tracking[o.id].trim() } }, `${o.id} tracking`, 'Fulfillment updated');
                                  setTracking((prev) => ({ ...prev, [o.id]: '' }));
                                }}
                              >
                                Save
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {outstanding.length === 0 && deliveryToShip.length === 0 && (
            <div className="sv-card" style={{ textAlign: 'center', padding: '28px 20px' }}>
              <div className="sv-empty-illustration">
                <Wallet size={30} />
              </div>
              <h3 style={{ margin: '0 0 6px' }}>All settled</h3>
              <p className="sv-muted" style={{ margin: 0 }}>Every order has a confirmed payment and nothing is awaiting fulfillment.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
