import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { adminPatchTicket, adminReplyTicket, getAdminSupport } from '../../lib/api.js';
import { dateTime, relative } from '../../lib/format.js';
import { Headset, Refresh, Send } from '../../components/ui/Icon.jsx';

const TONE = { open: 'warn', pending: 'info', resolved: 'ok' };
const FILTERS = [
  { key: 'open', label: 'Open' },
  { key: 'pending', label: 'Awaiting customer' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'all', label: 'All' },
];

export default function AdminSupport() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('open');
  const [selectedId, setSelectedId] = useState(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await getAdminSupport(token);
        setTickets(res.tickets || []);
      } catch (err) {
        if (!silent) push({ title: 'Could not load tickets', body: err?.message || 'Request failed.', tone: 'danger' });
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, push]
  );

  useEffect(() => {
    load();
    const id = setInterval(() => load(true), 6000);
    return () => clearInterval(id);
  }, [load]);

  const filtered = useMemo(
    () => (filter === 'all' ? tickets : tickets.filter((t) => t.status === filter)),
    [tickets, filter]
  );

  // Keep a valid selection as the filter or data changes.
  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filtered.some((t) => t.id === selectedId)) setSelectedId(filtered[0].id);
  }, [filtered, selectedId]);

  const selected = useMemo(() => tickets.find((t) => t.id === selectedId) || null, [tickets, selectedId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'end' });
  }, [selected?.id, selected?.messages?.length]);

  const openCount = tickets.filter((t) => t.status === 'open').length;
  const awaitingCount = tickets.filter((t) => t.status === 'pending').length;

  const send = useCallback(async () => {
    const text = reply.trim();
    if (!text || !selected) return;
    setSending(true);
    try {
      const res = await adminReplyTicket(token, selected.id, text);
      setTickets((list) => list.map((t) => (t.id === selected.id ? res.ticket : t)));
      setReply('');
    } catch (err) {
      push({ title: 'Reply failed', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setSending(false);
    }
  }, [reply, selected, token, push]);

  const setStatus = useCallback(
    async (status) => {
      if (!selected) return;
      try {
        const res = await adminPatchTicket(token, selected.id, { status });
        setTickets((list) => list.map((t) => (t.id === selected.id ? res.ticket : t)));
      } catch (err) {
        push({ title: 'Could not update ticket', body: err?.message || 'Request failed.', tone: 'danger' });
      }
    },
    [selected, token, push]
  );

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Customer care</span>
          <h2 style={{ margin: '4px 0 0' }}>Support</h2>
        </div>
        <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={() => load()} disabled={loading}>
          <Refresh size={16} /> Refresh
        </button>
      </div>

      <div className="admin-kpis">
        <div className="admin-kpi">
          <div className="admin-kpi__label">Open</div>
          <div className="admin-kpi__value">{openCount}</div>
          <div className="admin-kpi__delta sv-muted">Awaiting a first reply</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Awaiting customer</div>
          <div className="admin-kpi__value">{awaitingCount}</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Total threads</div>
          <div className="admin-kpi__value">{tickets.length}</div>
        </div>
      </div>

      <div className="admin-support">
        <div className="sv-card admin-support__list">
          <div className="sv-segmented sv-segmented--scroll" role="tablist" aria-label="Filter tickets" style={{ marginBottom: 12 }}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                className={filter === f.key ? 'is-active' : ''}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className="sv-muted" style={{ padding: '24px 4px', textAlign: 'center', margin: 0 }}>
              {loading ? 'Loading…' : 'No threads in this view.'}
            </p>
          ) : (
            <ul className="admin-support__items">
              {filtered.map((t) => {
                // The auto-acknowledgement is a system note — preview the last
                // real customer/staff line instead.
                const last = [...(t.messages || [])].reverse().find((m) => m.from !== 'system');
                const needsReply = t.lastFrom === 'customer' && t.status !== 'resolved';
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={`admin-support__item${t.id === selectedId ? ' is-active' : ''}`}
                      onClick={() => setSelectedId(t.id)}
                    >
                      <div className="sv-row sv-row--between" style={{ gap: 8, alignItems: 'baseline' }}>
                        <strong className="admin-support__subject">{t.subject}</strong>
                        <span className={`sv-badge sv-badge--${TONE[t.status] || 'mute'}`}>{t.status}</span>
                      </div>
                      <div className="sv-muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
                        {t.email} · {relative(t.updatedAt)}
                        {needsReply ? ' · needs reply' : ''}
                      </div>
                      {last ? (
                        <div className="admin-support__preview sv-muted">
                          {last.from === 'admin' ? 'You: ' : ''}
                          {last.body}
                        </div>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="sv-card admin-support__chat">
          {!selected ? (
            <div style={{ textAlign: 'center', padding: '48px 20px' }}>
              <div className="sv-empty-illustration">
                <Headset size={30} />
              </div>
              <h3 style={{ margin: '0 0 6px' }}>No thread selected</h3>
              <p className="sv-muted" style={{ margin: 0 }}>
                Pick a ticket to read the conversation and reply.
              </p>
            </div>
          ) : (
            <>
              <div className="admin-support__chat-head">
                <div style={{ minWidth: 0 }}>
                  <strong>{selected.subject}</strong>
                  <div className="sv-muted" style={{ fontSize: '0.8rem' }}>
                    {selected.name ? `${selected.name} · ` : ''}
                    {selected.email} · {selected.id}
                  </div>
                </div>
                <div className="sv-row sv-row--wrap" style={{ gap: 6 }}>
                  {['open', 'pending', 'resolved'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`sv-btn sv-btn--sm ${selected.status === s ? 'sv-btn--primary' : 'sv-btn--outline'}`}
                      onClick={() => setStatus(s)}
                    >
                      {s === 'pending' ? 'Awaiting' : s[0].toUpperCase() + s.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-chat">
                {(selected.messages || []).map((m) => (
                  <div key={m.id} className={`admin-chat__msg admin-chat__msg--${m.from}`}>
                    <div className="admin-chat__bubble">{m.body}</div>
                    {m.from !== 'system' ? (
                      <div className="admin-chat__meta sv-muted" title={dateTime(m.at)}>
                        {m.from === 'admin' ? 'You' : selected.name || 'Customer'} · {relative(m.at)}
                      </div>
                    ) : null}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <div className="admin-support__composer">
                <textarea
                  className="sv-input"
                  rows={2}
                  placeholder="Type a reply…"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button type="button" className="sv-btn sv-btn--primary" disabled={sending || !reply.trim()} onClick={send}>
                  <Send size={16} data-flip="rtl" /> Send
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
