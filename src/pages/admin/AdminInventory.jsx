import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getAdminSummary } from '../../lib/api.js';
import { num } from '../../lib/format.js';
import { Coin, Refresh } from '../../components/ui/Icon.jsx';

const MAX_UNITS = 2500;
const LOW_THRESHOLD = 500;

export default function AdminInventory() {
  const { token } = useOutletContext();
  const { lang } = useI18n();
  const { push } = useToast();
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminSummary(token);
      setInventory(res.inventory || []);
    } catch (err) {
      push({ title: 'Could not load inventory', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const lowCount = inventory.filter((row) => (row.units || 0) < LOW_THRESHOLD).length;

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Stock</span>
          <h2 style={{ margin: '4px 0 0' }}>Inventory</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="admin-kpis">
        <div className="admin-kpi">
          <div className="admin-kpi__label">SKUs tracked</div>
          <div className="admin-kpi__value">{num(inventory.length)}</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Low stock</div>
          <div className="admin-kpi__value">{num(lowCount)}</div>
          <div className="admin-kpi__delta sv-muted">Below {num(LOW_THRESHOLD)} units</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Total units</div>
          <div className="admin-kpi__value">{num(inventory.reduce((s, r) => s + (r.units || 0), 0))}</div>
        </div>
      </div>

      {loading && inventory.length === 0 ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 180 }} />
        </div>
      ) : inventory.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <Coin size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px' }}>No inventory</h3>
          <p className="sv-muted" style={{ margin: 0 }}>
            Inventory levels will appear once products are seeded.
          </p>
        </div>
      ) : (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Metal</th>
                <th className="num">Units</th>
                <th style={{ minWidth: 200 }}>Stock level</th>
                <th>Flag</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((row) => {
                const units = row.units || 0;
                const low = units < LOW_THRESHOLD;
                const fill = Math.min(100, (units / MAX_UNITS) * 100);
                return (
                  <tr key={row.id}>
                    <td>
                      <strong>{lang === 'ar-SA' ? row.name?.ar : row.name?.en}</strong>
                      <div className="sv-muted sv-num" style={{ fontSize: '0.76rem' }}>
                        {row.slug || row.id}
                      </div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{row.metal}</td>
                    <td className="num sv-num">{num(units)}</td>
                    <td>
                      <div className="sv-meter">
                        <div className="sv-meter__fill" style={{ width: `${fill}%` }} />
                      </div>
                    </td>
                    <td>
                      {low ? (
                        <span className="sv-badge sv-badge--warn">Low stock</span>
                      ) : (
                        <span className="sv-badge sv-badge--ok">In stock</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
