import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { adminPatchProduct, getAdminProducts } from '../../lib/api.js';
import { grams, num, pctRaw, usd } from '../../lib/format.js';
import { Bar, Minus, Plus, Refresh } from '../../components/ui/Icon.jsx';

export default function AdminProducts() {
  const { token } = useOutletContext();
  const { lang } = useI18n();
  const { push } = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState({});
  const [stockEdits, setStockEdits] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [stockBusy, setStockBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminProducts(token);
      setProducts(res.products || []);
      setEdits({});
      setStockEdits({});
    } catch (err) {
      push({ title: 'Could not load products', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const setUnits = useCallback(
    async (product, value) => {
      const next = Math.max(0, Math.floor(Number(value)));
      if (Number.isNaN(next) || next === product.units) {
        setStockEdits((s) => {
          const copy = { ...s };
          delete copy[product.id];
          return copy;
        });
        return;
      }
      setStockBusy(product.id);
      try {
        const res = await adminPatchProduct(token, product.id, { units: next });
        setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, ...res.product } : p)));
        setStockEdits((s) => {
          const copy = { ...s };
          delete copy[product.id];
          return copy;
        });
      } catch (err) {
        push({ title: 'Stock update failed', body: err?.message || 'Request failed.', tone: 'danger' });
      } finally {
        setStockBusy(null);
      }
    },
    [token, push]
  );

  const save = useCallback(
    async (product) => {
      const raw = edits[product.id];
      const value = Number(raw);
      if (raw == null || raw === '' || Number.isNaN(value)) {
        push({ title: 'Invalid premium', body: 'Enter a number, e.g. 0.14 for 14%.', tone: 'warn' });
        return;
      }
      setBusyId(product.id);
      try {
        const res = await adminPatchProduct(token, product.id, { premiumPct: value });
        setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, ...res.product } : p)));
        setEdits((e) => {
          const next = { ...e };
          delete next[product.id];
          return next;
        });
        push({ title: 'Product updated', body: `${product.name?.en} · premium ${pctRaw(value)}`, tone: 'gold' });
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
          <span className="sv-eyebrow">Catalog</span>
          <h2 style={{ margin: '4px 0 0' }}>Products</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      {loading && products.length === 0 ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 200 }} />
        </div>
      ) : products.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <Bar size={32} />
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
                <th className="num">Purity</th>
                <th className="num">Weight</th>
                <th className="num">Premium</th>
                <th className="num">Unit price</th>
                <th>Stock</th>
                <th>Edit premium</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const units = p.units ?? 0;
                const shown = stockEdits[p.id] ?? String(units);
                const low = units < 500;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="sv-row" style={{ gap: 10 }}>
                        {p.image ? (
                          <img
                            src={p.image}
                            alt=""
                            width="40"
                            height="40"
                            style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--gi-border)' }}
                          />
                        ) : null}
                        <div>
                          <strong>{lang === 'ar-SA' ? p.name?.ar : p.name?.en}</strong>
                          <div className="sv-muted sv-num" style={{ fontSize: '0.76rem' }}>
                            {p.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{p.metal}</td>
                    <td className="num sv-num">{p.purity}</td>
                    <td className="num sv-num">{grams(p.weightG)}</td>
                    <td className="num sv-num">{pctRaw(p.premiumPct)}</td>
                    <td className="num sv-price">{usd(p.price)}</td>
                    <td>
                      <div className="sv-row" style={{ gap: 6, alignItems: 'center' }}>
                        <button
                          type="button"
                          className="sv-icon-btn sv-icon-btn--sm"
                          aria-label="Decrease stock"
                          disabled={stockBusy === p.id || units <= 0}
                          onClick={() => setUnits(p, units - 1)}
                        >
                          <Minus size={14} />
                        </button>
                        <input
                          className="sv-input sv-num"
                          style={{ width: 68, padding: '6px 8px', textAlign: 'center' }}
                          type="number"
                          min="0"
                          step="1"
                          value={shown}
                          disabled={stockBusy === p.id}
                          onChange={(e) => setStockEdits((s) => ({ ...s, [p.id]: e.target.value }))}
                          onBlur={(e) => setUnits(p, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                        />
                        <button
                          type="button"
                          className="sv-icon-btn sv-icon-btn--sm"
                          aria-label="Increase stock"
                          disabled={stockBusy === p.id}
                          onClick={() => setUnits(p, units + 1)}
                        >
                          <Plus size={14} />
                        </button>
                        <span className={`sv-badge sv-badge--${low ? 'warn' : 'ok'}`}>{low ? 'Low' : 'In stock'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="sv-row" style={{ gap: 8 }}>
                        <input
                          className="sv-input sv-num"
                          style={{ width: 96, padding: '6px 8px' }}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={String(p.premiumPct)}
                          value={edits[p.id] ?? ''}
                          onChange={(e) => setEdits((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="sv-btn sv-btn--primary sv-btn--sm"
                          disabled={busyId === p.id || edits[p.id] == null || edits[p.id] === ''}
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

      <p className="sv-muted" style={{ fontSize: '0.8rem', margin: 0 }}>
        Stock starts at {num(2500)} units per SKU. Use − / + or type a figure to raise or lower availability; orders
        below the chosen level are rejected at checkout. Premium is a decimal fraction (0.14 = {pctRaw(0.14)}); unit
        price = spot per gram × weight + premium.
      </p>
    </div>
  );
}
