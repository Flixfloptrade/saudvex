import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { adminCreateTaxDocument, adminUpdateTaxDocument, getAdminTax } from '../../lib/api.js';
import { usd, dateShort } from '../../lib/format.js';
import { Doc, Info, Plus, Refresh, Shield, Check, Upload } from '../../components/ui/Icon.jsx';

const FORM_TYPES = ['1099-B', '1099-INT', '1099-MISC', '1099-DA', 'Notice', 'Other'];
const THIS_YEAR = new Date().getFullYear();

export default function AdminTax() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ userId: '', year: THIS_YEAR, formType: '1099-B', title: '', note: '' });

  const load = useCallback(async () => {
    try {
      setData(await getAdminTax(token));
    } catch (err) {
      push({ title: 'Could not load tax data', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      push({ title: 'Title required', body: 'Give the document a clear title.', tone: 'danger' });
      return;
    }
    setBusy(true);
    try {
      await adminCreateTaxDocument(token, { ...draft, userId: draft.userId || null, year: Number(draft.year) });
      push({ title: 'Document created', body: 'Saved as a draft. Publish it to release to the customer.', tone: 'gold' });
      setDraft({ userId: '', year: draft.year, formType: draft.formType, title: '', note: '' });
      await load();
    } catch (err) {
      push({ title: 'Could not create', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (id, status) => {
    setBusy(true);
    try {
      await adminUpdateTaxDocument(token, id, { status });
      push({ title: status === 'published' ? 'Published' : 'Moved to draft', body: id, tone: status === 'published' ? 'gold' : 'mute' });
      await load();
    } catch (err) {
      push({ title: 'Update failed', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const statements = data?.statements || [];
  const documents = data?.documents || [];
  const customers = data?.customers || [];
  const published = documents.filter((d) => d.status === 'published').length;

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Compliance</span>
          <h2 style={{ margin: '4px 0 0' }}>Tax statements</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="sv-notice sv-notice--warn">
        <Info size={18} />
        <span>
          Statements are generated from recorded, verified transactions only. IRS forms (1099-B, 1099-INT) are
          <strong> never auto-generated</strong> — create and publish a document below only when it has been legally
          required and properly prepared.
        </span>
      </div>

      <div className="account-hero">
        <div className="account-stat"><b>{statements.length}</b><span>Statements</span></div>
        <div className="account-stat"><b>{customers.length}</b><span>Customers</span></div>
        <div className="account-stat"><b>{documents.length}</b><span>Documents</span></div>
        <div className="account-stat"><b>{published}</b><span>Published</span></div>
      </div>

      {/* Publish / manage IRS documents */}
      <section className="sv-card">
        <div className="sv-row" style={{ alignItems: 'center', gap: 10 }}>
          <span className="pay-option__icon" style={{ margin: 0 }}><Shield size={18} /></span>
          <h3 style={{ margin: 0 }}>Tax documents</h3>
        </div>

        <form className="tax-admin-form" onSubmit={create}>
          <label className="sv-field">
            <span>Customer</span>
            <select value={draft.userId} onChange={(e) => setDraft((d) => ({ ...d, userId: e.target.value }))}>
              <option value="">All customers (general notice)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.fullName} · {c.email}</option>
              ))}
            </select>
          </label>
          <label className="sv-field">
            <span>Tax year</span>
            <input
              type="number"
              min="2000"
              max="2200"
              value={draft.year}
              onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}
            />
          </label>
          <label className="sv-field">
            <span>Form type</span>
            <select value={draft.formType} onChange={(e) => setDraft((d) => ({ ...d, formType: e.target.value }))}>
              {FORM_TYPES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label className="sv-field" style={{ gridColumn: '1 / -1' }}>
            <span>Title</span>
            <input
              type="text"
              value={draft.title}
              placeholder="e.g. Form 1099-B — Proceeds from broker transactions"
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
          </label>
          <label className="sv-field" style={{ gridColumn: '1 / -1' }}>
            <span>Note (optional)</span>
            <input
              type="text"
              value={draft.note}
              placeholder="Internal or customer-facing note"
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            />
          </label>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="sv-btn sv-btn--primary sv-btn--sm" disabled={busy}>
              <Plus size={15} /> Create draft
            </button>
          </div>
        </form>

        {loading && !data ? (
          <div className="sv-skeleton" style={{ height: 120, marginTop: 12 }} />
        ) : documents.length === 0 ? (
          <p className="sv-muted" style={{ marginTop: 12 }}>No tax documents yet.</p>
        ) : (
          <div className="sv-table-wrap" style={{ marginTop: 12 }}>
            <table className="sv-table">
              <thead>
                <tr>
                  <th>Form</th>
                  <th>Customer</th>
                  <th>Year</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((d) => {
                  const cust = d.scope === 'all' ? 'All customers' : (customers.find((c) => c.id === d.userId)?.email || d.userId);
                  return (
                    <tr key={d.id}>
                      <td><span className="sv-badge sv-badge--mute">{d.formType}</span></td>
                      <td className="sv-muted">{cust}</td>
                      <td className="sv-num">{d.year}</td>
                      <td>
                        <div>{d.title}</div>
                        {d.note ? <div className="sv-muted" style={{ fontSize: '0.76rem' }}>{d.note}</div> : null}
                      </td>
                      <td>
                        <span className={`sv-badge ${d.status === 'published' ? 'sv-badge--ok' : 'sv-badge--warn'}`}>
                          {d.status}{d.publishedAt ? ` · ${dateShort(d.publishedAt)}` : ''}
                        </span>
                      </td>
                      <td>
                        <div className="sv-row sv-row--wrap" style={{ gap: 8 }}>
                          {d.status === 'published' ? (
                            <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" disabled={busy} onClick={() => setStatus(d.id, 'draft')}>
                              Unpublish
                            </button>
                          ) : (
                            <button type="button" className="sv-btn sv-btn--primary sv-btn--sm" disabled={busy} onClick={() => setStatus(d.id, 'published')}>
                              <Upload size={14} /> Publish
                            </button>
                          )}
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

      {/* Statement overview across customers */}
      <section className="sv-card">
        <div className="sv-row" style={{ alignItems: 'center', gap: 10 }}>
          <span className="pay-option__icon" style={{ margin: 0 }}><Doc size={18} /></span>
          <h3 style={{ margin: 0 }}>Annual statements</h3>
          <span className="sv-badge sv-badge--mute" style={{ marginInlineStart: 'auto' }}>
            <Check size={13} /> Method {data?.method || 'FIFO'}
          </span>
        </div>

        {statements.length === 0 ? (
          <p className="sv-muted" style={{ marginTop: 12 }}>No customer statements available yet.</p>
        ) : (
          <div className="sv-table-wrap" style={{ marginTop: 12 }}>
            <table className="sv-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Year</th>
                  <th className="num">Purchases</th>
                  <th className="num">Sales proceeds</th>
                  <th className="num">Realized</th>
                  <th className="num">Fees</th>
                </tr>
              </thead>
              <tbody>
                {statements.map((s) => (
                  <tr key={`${s.userId}-${s.year}`}>
                    <td>
                      <div>{s.name}</div>
                      <div className="sv-muted" style={{ fontSize: '0.76rem' }}>{s.email}</div>
                    </td>
                    <td className="sv-num">{s.year}</td>
                    <td className="num">{usd(s.summary.purchasesTotal)}</td>
                    <td className="num">{usd(s.summary.salesProceeds)}</td>
                    <td className={`num ${s.summary.realizedNet >= 0 ? 'sv-up' : 'sv-down'}`}>{usd(s.summary.realizedNet)}</td>
                    <td className="num">{usd(s.summary.feesTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
