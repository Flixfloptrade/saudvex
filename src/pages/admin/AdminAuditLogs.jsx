import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { getAdminAudit } from '../../lib/api.js';
import { relative } from '../../lib/format.js';
import { Bell, Refresh } from '../../components/ui/Icon.jsx';

const TONE = {
  delete: 'failed',
  failed: 'failed',
  update: 'info',
  create: 'paid',
  login: 'paid',
};

function eventTone(type = '') {
  const key = Object.keys(TONE).find((k) => type.includes(k));
  return key ? TONE[key] : 'neutral';
}

export default function AdminAuditLogs() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminAudit(token);
      setEvents(res.events || []);
    } catch (err) {
      push({ title: 'Could not load audit logs', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Security</span>
          <h2 style={{ margin: '4px 0 0' }}>Audit logs</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={load} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      {loading && events.length === 0 ? (
        <div className="sv-card">
          <div className="sv-skeleton" style={{ height: 200 }} />
        </div>
      ) : events.length === 0 ? (
        <div className="sv-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="sv-empty-illustration">
            <Bell size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px' }}>No audit events</h3>
          <p className="sv-muted" style={{ margin: 0 }}>
            Admin and customer actions will be recorded here.
          </p>
        </div>
      ) : (
        <div className="sv-card">
          <div className="audit-feed">
            {events.map((ev) => (
              <div className="audit-row" key={ev.id}>
                <span className={`status-dot status-dot--${eventTone(ev.type)}`} />
                <span>
                  <span className="audit-row__type">{ev.type}</span>
                  {ev.actor ? <span className="sv-muted"> · {ev.actor}</span> : null}
                  {ev.orderId ? <span className="sv-muted"> · {ev.orderId}</span> : null}
                  {ev.customerId ? <span className="sv-muted"> · {ev.customerId}</span> : null}
                  {ev.productId ? <span className="sv-muted"> · {ev.productId}</span> : null}
                </span>
                <span className="audit-row__time">{relative(ev.at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
