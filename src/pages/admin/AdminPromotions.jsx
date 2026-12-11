import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { Minus, Plus, Trend } from '../../components/ui/Icon.jsx';

let seq = 0;
const nextId = () => `promo-${++seq}`;

export default function AdminPromotions() {
  useOutletContext();
  const { push } = useToast();
  const [codes, setCodes] = useState([
    { id: nextId(), code: 'WELCOME5', type: 'percent', value: 5, active: true },
    { id: nextId(), code: 'VAULTFREE', type: 'fixed', value: 10, active: false },
  ]);

  function addRow() {
    setCodes((list) => [...list, { id: nextId(), code: '', type: 'percent', value: 0, active: false }]);
  }

  function removeRow(id) {
    setCodes((list) => list.filter((c) => c.id !== id));
  }

  function update(id, key, value) {
    setCodes((list) => list.map((c) => (c.id === id ? { ...c, [key]: value } : c)));
  }

  function save() {
    push({ title: 'Saved', body: `${codes.length} promotion codes saved.`, tone: 'gold' });
  }

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Marketing</span>
          <h2 style={{ margin: '4px 0 0' }}>Promotions</h2>
        </div>
        <div className="sv-row" style={{ gap: 8 }}>
          <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={addRow}>
            <Plus size={16} /> Add code
          </button>
          <button type="button" className="sv-btn sv-btn--primary sv-btn--sm" onClick={save}>
            Save
          </button>
        </div>
      </div>

      {codes.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <Trend size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px' }}>No promotion codes</h3>
          <p className="sv-muted" style={{ margin: 0 }}>
            Add a code to draft a campaign.
          </p>
        </div>
      ) : (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Type</th>
                <th className="num">Value</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <input
                      className="sv-input"
                      style={{ width: 160, padding: '6px 8px', textTransform: 'uppercase' }}
                      type="text"
                      placeholder="CODE"
                      value={c.code}
                      onChange={(e) => update(c.id, 'code', e.target.value)}
                    />
                  </td>
                  <td>
                    <select
                      className="sv-select"
                      style={{ width: 'auto', padding: '6px 8px', fontSize: '0.82rem' }}
                      value={c.type}
                      onChange={(e) => update(c.id, 'type', e.target.value)}
                    >
                      <option value="percent">Percent</option>
                      <option value="fixed">Fixed USD</option>
                    </select>
                  </td>
                  <td className="num">
                    <input
                      className="sv-input sv-num"
                      style={{ width: 96, padding: '6px 8px' }}
                      type="number"
                      min="0"
                      step="0.01"
                      value={c.value}
                      onChange={(e) => update(c.id, 'value', Number(e.target.value))}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`sv-chip${c.active ? ' is-active' : ''}`}
                      onClick={() => update(c.id, 'active', !c.active)}
                    >
                      {c.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="sv-btn sv-btn--ghost sv-btn--sm"
                      onClick={() => removeRow(c.id)}
                      aria-label="Remove code"
                    >
                      <Minus size={15} /> Remove
                    </button>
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
