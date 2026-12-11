import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { adminPatchProduct, getAdminProducts, getAdminSummary } from '../../lib/api.js';
import { dateTime, pctRaw, usd } from '../../lib/format.js';
import { Info, Refresh, Scale } from '../../components/ui/Icon.jsx';

export default function AdminPricing() {
  const { token } = useOutletContext();
  const { lang } = useI18n();
  const { push } = useToast();
  const [market, setMarket] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [summary, list] = await Promise.all([getAdminSummary(token), getAdminProducts(token)]);
      setMarket(summary.market || null);
      setProducts(list.products || []);
      setEdits({});
    } catch (err) {
      push({ title: 'Could not load pricing', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  function setEdit(id, key, value) {
    setEdits((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [key]: value } }));
  }

  const save = useCallback(
    async (product) => {
      const row = edits[product.id] || {};
      const patch = {};
      if (row.premiumPct != null && row.premiumPct !== '') {
        const value = Number(row.premiumPct);
        if (Number.isNaN(value)) {
          push({ title: 'Invalid premium', body: 'Enter a number, e.g. 0.14.', tone: 'warn' });
          return;
        }
        patch.premiumPct = value;
      }
      if (row.minQty != null && row.minQty !== '') {
        const value = Number(row.minQty);
        if (Number.isNaN(value)) {
          push({ title: 'Invalid minimum quantity', body: 'Enter a valid number.', tone: 'warn' });
          return;
        }
        patch.minQty = value;
      }
      if (!Object.keys(patch).length) return;

      setBusyId(product.id);
      try {
        const res = await adminPatchProduct(token, product.id, patch);
        setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, ...res.product } : p)));
        setEdits((prev) => {
          const next = { ...prev };
          delete next[product.id];
          return next;
        });
        push({ title: 'Pricing updated', body: product.name?.en, tone: 'gold' });
      } catch (err) {
        push({ title: 'Update failed', body: err?.message || 'Request failed.', tone: 'danger' });
      } finally {
        setBusyId(null);
      }
    },
    [edits, token, push]
  );

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Commerce</span>
          <h2 style={{ margin: '4px 0 0' }}>Pricing</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="admin-grid admin-grid--split">
        <div className="sv-card">
          <h3 style={{ margin: '0 0 4px' }}>
            <Scale size={18} style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />
            Spot reference
          </h3>
          <dl className="sv-keyvalue" style={{ marginTop: 14 }}>
            <dt>Gold (XAU)</dt>
            <dd className="sv-price">{market?.gold ? usd(market.gold.price) : '—'}</dd>
            <dt>Silver (XAG)</dt>
            <dd className="sv-price">{market?.silver ? usd(market.silver.price) : '—'}</dd>
            <dt>Source</dt>
            <dd>{market?.source || '—'}</dd>
            <dt>Updated</dt>
            <dd>{dateTime(market?.updatedAt)}</dd>
          </dl>
        </div>

        <div className="sv-notice sv-notice--gold" style={{ alignSelf: 'start' }}>
          <Info size={18} />
          <span>
            Price = indicative spot reference + illustrative premium. Premium and minimum quantity edits are stored
            server-side as product overrides.
          </span>
        </div>
      </div>

      {loading && products.length === 0 ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 200 }} />
        </div>
      ) : products.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <Scale size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px' }}>No products</h3>
          <p className="sv-muted" style={{ margin: 0 }}>
            The catalog is empty.
          </p>
        </div>
      ) : (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Metal</th>
                <th className="num">Spot ref</th>
                <th className="num">Premium</th>
                <th className="num">Unit price</th>
                <th className="num">Min qty</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const row = edits[p.id] || {};
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{lang === 'ar-SA' ? p.name?.ar : p.name?.en}</strong>
                      <div className="sv-muted sv-num" style={{ fontSize: '0.76rem' }}>
                        {p.id}
                      </div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{p.metal}</td>
                    <td className="num sv-num sv-muted">{p.spot != null ? usd(p.spot) : '—'}</td>
                    <td className="num sv-num">{pctRaw(p.premiumPct)}</td>
                    <td className="num sv-price">{usd(p.price)}</td>
                    <td className="num sv-num">{p.minQty}</td>
                    <td>
                      <div className="sv-row" style={{ gap: 8 }}>
                        <input
                          className="sv-input sv-num"
                          style={{ width: 88, padding: '6px 8px' }}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Premium"
                          value={row.premiumPct ?? ''}
                          onChange={(e) => setEdit(p.id, 'premiumPct', e.target.value)}
                        />
                        <input
                          className="sv-input sv-num"
                          style={{ width: 72, padding: '6px 8px' }}
                          type="number"
                          step="1"
                          min="1"
                          placeholder="Min"
                          value={row.minQty ?? ''}
                          onChange={(e) => setEdit(p.id, 'minQty', e.target.value)}
                        />
                        <button
                          type="button"
                          className="sv-btn sv-btn--primary sv-btn--sm"
                          disabled={busyId === p.id || !edits[p.id]}
                          onClick={() => save(p)}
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
    </div>
  );
}
