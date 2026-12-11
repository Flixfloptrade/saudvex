import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { adminDeleteCustomer, adminPatchCustomer, getAdminCustomers } from '../../lib/api.js';
import { dateShort, num } from '../../lib/format.js';
import { Refresh, Shield, User } from '../../components/ui/Icon.jsx';

export default function AdminCustomers() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [target, setTarget] = useState(null); // customer pending deletion
  const [confirmEmail, setConfirmEmail] = useState('');
  const [confirmWord, setConfirmWord] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminCustomers(token);
      setCustomers(res.customers || []);
    } catch (err) {
      push({ title: 'Could not load customers', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleVerification = useCallback(
    async (customer) => {
      const verified = customer.verificationStatus === 'verified';
      setBusyId(customer.id);
      try {
        const res = await adminPatchCustomer(token, customer.id, {
          verificationStatus: verified ? 'unverified' : 'verified',
          identityProviderVerified: !verified,
        });
        setCustomers((list) =>
          list.map((c) => (c.id === customer.id ? { ...c, ...res.customer, orders: c.orders } : c))
        );
        push({
          title: verified ? 'Verification removed' : 'Customer verified',
          body: customer.fullName || customer.email,
          tone: 'gold',
        });
      } catch (err) {
        push({ title: 'Update failed', body: err?.message || 'Request failed.', tone: 'danger' });
      } finally {
        setBusyId(null);
      }
    },
    [token, push]
  );

  function openDelete(customer) {
    setTarget(customer);
    setConfirmEmail('');
    setConfirmWord('');
  }

  function closeDelete() {
    setTarget(null);
    setConfirmEmail('');
    setConfirmWord('');
  }

  async function confirmDelete() {
    if (!target) return;
    setDeleting(true);
    try {
      await adminDeleteCustomer(token, target.id, { email: confirmEmail.trim(), confirm: confirmWord.trim() });
      push({ title: 'Customer deleted', body: target.email, tone: 'danger' });
      closeDelete();
      await load();
    } catch (err) {
      push({ title: 'Delete failed', body: err?.message || 'Confirm the email and type DELETE.', tone: 'danger' });
    } finally {
      setDeleting(false);
    }
  }

  const deleteReady = target && confirmEmail.trim().toLowerCase() === (target.email || '').toLowerCase() && confirmWord.trim() === 'DELETE';

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">People</span>
          <h2 style={{ margin: '4px 0 0' }}>Customers</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      {loading && customers.length === 0 ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 200 }} />
        </div>
      ) : customers.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <User size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px' }}>No customers</h3>
          <p className="sv-muted" style={{ margin: 0 }}>
            Registered customers will appear here.
          </p>
        </div>
      ) : (
        <div className="sv-table-wrap">
          <table className="sv-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Country</th>
                <th className="num">Joined</th>
                <th className="num">Orders</th>
                <th>Verification</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => {
                const verified = c.verificationStatus === 'verified';
                return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.fullName || '—'}</strong>
                      <div className="sv-muted" style={{ fontSize: '0.76rem' }}>
                        {c.locale || '—'}
                      </div>
                    </td>
                    <td className="sv-muted">{c.email}</td>
                    <td>{c.country || '—'}</td>
                    <td className="num sv-muted">{dateShort(c.createdAt)}</td>
                    <td className="num sv-num">{num(c.orders)}</td>
                    <td>
                      <span className={`sv-badge sv-badge--${verified ? 'ok' : 'mute'}`}>
                        {verified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td>
                      <div className="sv-row sv-row--wrap" style={{ gap: 8 }}>
                        <button
                          type="button"
                          className="sv-btn sv-btn--outline sv-btn--sm"
                          disabled={busyId === c.id}
                          onClick={() => toggleVerification(c)}
                        >
                          <Shield size={15} /> {verified ? 'Unverify' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          className="sv-btn sv-btn--sm"
                          style={{ borderColor: 'var(--negative)', color: 'var(--negative)' }}
                          onClick={() => openDelete(c)}
                        >
                          Delete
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

      {target && (
        <div className="sv-card danger-zone">
          <div className="sv-row sv-row--between">
            <h3 style={{ margin: 0 }}>Delete customer</h3>
            <button type="button" className="sv-btn sv-btn--ghost sv-btn--sm" onClick={closeDelete}>
              Cancel
            </button>
          </div>
          <p className="sv-notice sv-notice--warn" style={{ marginTop: 12 }}>
            <Shield size={18} />
            <span>This action is irreversible. The account for <strong>{target.email}</strong> and its access will be removed.</span>
          </p>

          <div className="sv-grid sv-grid--2" style={{ marginTop: 16 }}>
            <div className="sv-field">
              <label className="sv-label">Type the account email</label>
              <input
                className="sv-input"
                type="email"
                placeholder={target.email}
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
              />
            </div>
            <div className="sv-field">
              <label className="sv-label">Type DELETE to confirm</label>
              <input
                className="sv-input"
                type="text"
                placeholder="DELETE"
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
              />
            </div>
          </div>

          <button
            type="button"
            className="sv-btn sv-btn--primary"
            disabled={!deleteReady || deleting}
            onClick={confirmDelete}
          >
            {deleting ? 'Deleting…' : 'Permanently delete customer'}
          </button>
        </div>
      )}
    </div>
  );
}
