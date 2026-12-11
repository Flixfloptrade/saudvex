import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { BUSINESS, getHealth } from '../../lib/api.js';
import { Refresh } from '../../components/ui/Icon.jsx';

const FLAG_ROWS = [
  { key: 'SELL_WORKFLOW_ENABLED', flag: 'sellWorkflow', label: 'Sell workflow' },
  { key: 'IDENTITY_PROVIDER_ENABLED', flag: 'identityProvider', label: 'Identity provider' },
  { key: 'CRYPTO_PAYMENTS_ENABLED', flag: 'cryptoPayments', label: 'Crypto payments' },
];

export default function AdminSettings() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [health, setHealth] = useState(null);
  const [unreachable, setUnreachable] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setUnreachable(false);
    try {
      const res = await getHealth();
      setHealth(res);
    } catch (err) {
      setUnreachable(true);
      setHealth(null);
      push({ title: 'Health check unavailable', body: err?.message || 'Showing static defaults.', tone: 'warn' });
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    load();
  }, [load]);

  const flags = health?.flags || {};

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Platform</span>
          <h2 style={{ margin: '4px 0 0' }}>Settings</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="sv-notice sv-notice--gold">
        <span>Environment variables and server configuration are managed in deployment. This panel is read-only.</span>
      </div>

      <div className="admin-grid admin-grid--split">
        <div className="sv-card">
          <h3 style={{ margin: '0 0 4px' }}>Feature flags</h3>
          {loading ? (
            <div className="sv-skeleton" style={{ height: 120, marginTop: 12 }} />
          ) : (
            <div className="sv-table-wrap" style={{ marginTop: 12 }}>
              <table className="sv-table">
                <thead>
                  <tr>
                    <th>Variable</th>
                    <th>Feature</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {FLAG_ROWS.map((row) => {
                    const on = !!flags[row.flag];
                    return (
                      <tr key={row.key}>
                        <td className="sv-num">{row.key}</td>
                        <td className="sv-muted">{row.label}</td>
                        <td>
                          <span className={`sv-badge sv-badge--${on ? 'ok' : 'mute'}`}>{on ? 'ON' : 'OFF'}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="sv-muted" style={{ fontSize: '0.78rem', marginTop: 12, marginBottom: 0 }}>
            {unreachable
              ? 'Health endpoint unreachable — showing defaults (OFF).'
              : health?.service
                ? `Service: ${health.service} · uptime ${health.uptime}s`
                : 'Defaults are OFF.'}
          </p>
        </div>

        <div className="sv-card">
          <h3 style={{ margin: '0 0 4px' }}>Business rules</h3>
          <dl className="sv-keyvalue" style={{ marginTop: 14 }}>
            <dt>Minimum order</dt>
            <dd>${BUSINESS.minOrderUsd.toLocaleString()}</dd>
            <dt>Delivery fee</dt>
            <dd>${BUSINESS.deliveryFeeUsd}</dd>
            <dt>Vault fee</dt>
            <dd>${BUSINESS.vaultFeeUsd}</dd>
            <dt>Tax estimate</dt>
            <dd>{(BUSINESS.taxRate * 100).toFixed(0)}%</dd>
            <dt>Buyback adjustment</dt>
            <dd>{(BUSINESS.buybackAdjustment * 100).toFixed(0)}%</dd>
            <dt>Currency</dt>
            <dd>{BUSINESS.currency}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}
