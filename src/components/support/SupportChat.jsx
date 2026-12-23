import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders, getSupportThread, sendSupportMessage } from '../../lib/api.js';
import { playChime } from '../../lib/sound.js';
import { Chat, Close, Lock, Plus, Send } from '../ui/Icon.jsx';

// How often the open panel re-checks for an admin reply.
const POLL_MS = 6000;
// Slower background poll while the panel is closed, to surface unread replies.
const IDLE_POLL_MS = 20000;

// Words that hint the customer is writing about an order/transaction, so we can
// offer their account's order IDs to quote.
const TXN_RE = /order|transaction|payment|refund|invoice|charge|transfer|receipt|deduct|طلب|معاملة|دفع|فاتورة|استرداد|تحويل|خصم/i;

// Per-ticket "last read" watermark, kept in localStorage so the unread badge
// survives a page reload.
const SEEN_PREFIX = 'svx-chat-seen:';
function readSeen(ticketId) {
  try {
    const v = localStorage.getItem(SEEN_PREFIX + ticketId);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}
function writeSeen(ticketId, ms) {
  try {
    localStorage.setItem(SEEN_PREFIX + ticketId, String(ms));
  } catch {
    /* storage unavailable — badge just falls back to in-memory */
  }
}
function messageMs(m) {
  const t = Date.parse(m?.at);
  return Number.isFinite(t) ? t : 0;
}
function newestMs(ticket) {
  const msgs = ticket.messages || [];
  return msgs.length ? messageMs(msgs[msgs.length - 1]) : 0;
}
// Unread staff replies on a ticket: admin messages newer than the customer's
// read watermark (a never-seen ticket counts all of its staff replies).
function unreadCount(ticket) {
  const seen = readSeen(ticket.id);
  const fromAdmin = (ticket.messages || []).filter((m) => m.from === 'admin');
  if (seen == null) return fromAdmin.length;
  return fromAdmin.filter((m) => messageMs(m) > seen).length;
}

// Floating chat bubble pinned to the bottom of the storefront. Signed-in
// customers can open up to two conversations at a time and chat with the admin
// from anywhere.
export default function SupportChat() {
  const { user, loading } = useAuth();
  const { lang } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const ar = lang === 'ar-SA';
  const [open, setOpen] = useState(false);
  const [tickets, setTickets] = useState(null);
  const [canOpenNew, setCanOpenNew] = useState(true);
  const [selectedId, setSelectedId] = useState(undefined);
  const [orders, setOrders] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [unread, setUnread] = useState(0);
  const endRef = useRef(null);
  const fieldRef = useRef(null);
  const rootRef = useRef(null);
  // Newest staff reply timestamp we have already alerted on, so the chime fires
  // once per new reply rather than on every poll.
  const lastReplyRef = useRef(null);

  const signedIn = !!user && !loading;
  const wantsChat = new URLSearchParams(location.search).get('chat') === '1';
  // Where to send the visitor after they sign in: back here, with the chat open.
  // Never point back at an auth page, or a freshly signed-in customer would be
  // bounced onto the login form — send them to the dashboard instead.
  const onAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const redirectTo = onAuthPage
    ? '/account?chat=1'
    : `${location.pathname}${location.search}${location.search ? '&' : '?'}chat=1`;

  const activeTickets = useMemo(
    () =>
      (tickets || [])
        .filter((t) => t.status !== 'resolved')
        .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)),
    [tickets]
  );
  const isNew = signedIn && selectedId === null;
  const selected = selectedId ? (tickets || []).find((t) => t.id === selectedId) || null : null;
  const messages = selected?.messages || [];
  const hasResolved = (tickets || []).some((t) => t.status === 'resolved');
  // Show the switcher once there is something to switch between.
  const showSwitcher = signedIn && (activeTickets.length >= 2 || (activeTickets.length >= 1 && isNew));

  const orderIds = useMemo(
    () =>
      (orders || [])
        .slice()
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 5),
    [orders]
  );
  const showOrderSuggest = signedIn && TXN_RE.test(draft) && orderIds.length > 0;

  const issues = ar
    ? ['طلب أو توصيل', 'الدفع أو الاسترداد', 'الحساب أو التحقق', 'شيء آخر']
    : ['Order or delivery', 'Payment or refund', 'Account or verification', 'Something else'];

  // Drop the previous customer's conversation when the signed-in account changes.
  useEffect(() => {
    setTickets(null);
    setSelectedId(undefined);
    setOrders([]);
    setDraft('');
    setUnread(0);
    lastReplyRef.current = null;
  }, [user?.id]);

  // Coming back from the sign-in hand-off: open the panel and tidy the URL.
  useEffect(() => {
    if (!signedIn || !wantsChat) return;
    setOpen(true);
    const params = new URLSearchParams(location.search);
    params.delete('chat');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [signedIn, wantsChat, location.pathname, location.search, navigate]);

  const load = useCallback(async () => {
    try {
      const res = await getSupportThread();
      setTickets(Array.isArray(res.tickets) ? res.tickets : []);
      setCanOpenNew(res.canOpenNew !== false);
    } catch {
      // Signed out or session expired — stay quiet, the bubble hides itself.
    }
  }, []);

  // Poll while signed in — quickly when the panel is open, slowly when closed so
  // a new admin reply can still raise the unread badge.
  useEffect(() => {
    if (!signedIn) return;
    load();
    const id = setInterval(load, open ? POLL_MS : IDLE_POLL_MS);
    return () => clearInterval(id);
  }, [open, signedIn, load]);

  // Load the customer's orders so we can suggest their IDs in transaction chats.
  useEffect(() => {
    if (!signedIn) return undefined;
    let alive = true;
    getAccountOrders()
      .then((res) => {
        if (alive) setOrders(res.orders || []);
      })
      .catch(() => {
        if (alive) setOrders([]);
      });
    return () => {
      alive = false;
    };
  }, [signedIn, user?.id]);

  // Keep the selection valid: default to the newest open ticket, drop a ticket
  // that has since been resolved (reset), and leave a deliberate "new" choice be.
  useEffect(() => {
    if (!signedIn || tickets === null) return;
    setSelectedId((cur) => {
      if (cur === undefined) return activeTickets[0]?.id ?? null;
      if (cur === null) return null;
      if (activeTickets.some((t) => t.id === cur)) return cur;
      return activeTickets[0]?.id ?? null;
    });
  }, [signedIn, tickets, activeTickets]);

  // Aggregate unread across open tickets. Viewing a ticket while the panel is
  // open marks it read.
  useEffect(() => {
    if (!signedIn) {
      setUnread(0);
      return;
    }
    const list = tickets || [];
    if (open && selectedId) {
      const sel = list.find((t) => t.id === selectedId);
      const newest = sel ? newestMs(sel) : 0;
      if (sel && newest) writeSeen(sel.id, newest);
    }
    let total = 0;
    for (const t of list) {
      if (t.status === 'resolved') continue;
      total += unreadCount(t);
    }
    setUnread(total);
  }, [tickets, open, selectedId, signedIn]);

  // Play a chime the moment a new staff reply arrives, so the customer is
  // alerted even when the panel is closed. The first load only records the
  // baseline — we never beep for replies that were already there.
  const latestReplyMs = useMemo(() => {
    let max = 0;
    for (const t of tickets || []) {
      for (const m of t.messages || []) {
        if (m.from === 'admin') max = Math.max(max, messageMs(m));
      }
    }
    return max;
  }, [tickets]);

  useEffect(() => {
    if (!signedIn) {
      lastReplyRef.current = null;
      return;
    }
    if (lastReplyRef.current === null) {
      lastReplyRef.current = latestReplyMs;
      return;
    }
    if (latestReplyMs > lastReplyRef.current) playChime();
    lastReplyRef.current = latestReplyMs;
  }, [latestReplyMs, signedIn]);

  // Keep the newest message in view.
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'end' });
  }, [open, selectedId, messages.length]);

  useEffect(() => {
    if (open) fieldRef.current?.focus();
  }, [open]);

  // Close the panel when the visitor clicks outside the chat widget.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const startNew = useCallback(() => {
    if (!canOpenNew) return;
    setSelectedId(null);
    setError(null);
  }, [canOpenNew]);

  const prefill = useCallback(
    (label) => {
      setDraft(ar ? `أحتاج مساعدة بخصوص: ${label}.` : `I need help with: ${label}.`);
      fieldRef.current?.focus();
    },
    [ar]
  );

  const insertOrder = useCallback((id) => {
    setDraft((d) => {
      if (d.includes(id)) return d;
      const sep = d && !d.endsWith(' ') ? ' ' : '';
      return `${d}${sep}${id}`;
    });
    fieldRef.current?.focus();
  }, []);

  const send = useCallback(async () => {
    const text = draft.trim();
    if (!text) return;
    setSending(true);
    setError(null);
    try {
      // selectedId null/undefined → open a new ticket; otherwise reply to it.
      const res = await sendSupportMessage(text, undefined, selectedId || undefined);
      const t = res.ticket;
      if (t) {
        setTickets((list) => {
          const arr = list || [];
          return arr.some((x) => x.id === t.id) ? arr.map((x) => (x.id === t.id ? t : x)) : [...arr, t];
        });
        setSelectedId(t.id);
      }
      if (typeof res.canOpenNew === 'boolean') setCanOpenNew(res.canOpenNew);
      setDraft('');
    } catch (err) {
      if (err?.code === 'too_many_tickets') {
        setError(
          ar
            ? 'لديك بالفعل محادثتان مفتوحتان. أغلق إحداهما ثم ابدأ محادثة جديدة.'
            : 'You already have two open tickets. Resolve one before opening another.'
        );
        setSelectedId((cur) => cur ?? activeTickets[0]?.id ?? null);
      } else if (err?.code === 'ticket_resolved') {
        setError(ar ? 'تم إغلاق هذه المحادثة. ابدأ محادثة جديدة.' : 'That issue is resolved — start a new ticket.');
        setSelectedId(null);
      } else {
        setError(err?.message || (ar ? 'تعذّر إرسال الرسالة.' : 'Could not send your message.'));
      }
    } finally {
      setSending(false);
    }
  }, [draft, ar, selectedId, activeTickets]);

  const title = isNew ? (ar ? 'محادثة جديدة' : 'New conversation') : ar ? 'الدردشة مع الدعم' : 'Chat with support';

  return (
    <div ref={rootRef} className={`sv-chat${open ? ' is-open' : ''}`} dir={ar ? 'rtl' : 'ltr'}>
      {open ? (
        <section className="sv-chat__panel" role="dialog" aria-label={ar ? 'الدعم المباشر' : 'Live support'}>
          <header className="sv-chat__head">
            <div className="sv-chat__head-text">
              <strong>{title}</strong>
              <span>
                {signedIn
                  ? ar
                    ? 'عادةً نرد خلال دقائق'
                    : 'We usually reply within minutes'
                  : ar
                    ? 'سجّل الدخول للتحدث مع فريق الدعم'
                    : 'Sign in to chat with our support team'}
              </span>
            </div>
            <div className="sv-chat__head-actions">
              {signedIn && !isNew && canOpenNew ? (
                <button
                  type="button"
                  className="sv-chat__head-close"
                  aria-label={ar ? 'محادثة جديدة' : 'New conversation'}
                  title={ar ? 'محادثة جديدة' : 'New conversation'}
                  onClick={startNew}
                >
                  <Plus size={16} />
                </button>
              ) : null}
              <button
                type="button"
                className="sv-chat__head-close"
                aria-label={ar ? 'إغلاق' : 'Close'}
                onClick={() => setOpen(false)}
              >
                <Close size={16} />
              </button>
            </div>
          </header>

          {showSwitcher ? (
            <div className="sv-chat__tickets">
              {activeTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`sv-chat__ticket${t.id === selectedId ? ' is-active' : ''}`}
                  onClick={() => {
                    setSelectedId(t.id);
                    setError(null);
                  }}
                >
                  <span className="sv-chat__ticket-label">{t.subject}</span>
                  {unreadCount(t) > 0 ? <span className="sv-chat__dot" aria-hidden="true" /> : null}
                </button>
              ))}
              {canOpenNew ? (
                <button
                  type="button"
                  className={`sv-chat__ticket sv-chat__ticket--new${isNew ? ' is-active' : ''}`}
                  onClick={startNew}
                >
                  <Plus size={13} /> {ar ? 'جديدة' : 'New'}
                </button>
              ) : (
                <span className="sv-chat__ticket-cap">{ar ? '٢ مفتوحتان كحد أقصى' : '2 open max'}</span>
              )}
            </div>
          ) : null}

          <div className="sv-chat__body">
            {!signedIn ? (
              // Guests must sign in before they can reach the support team.
              <div className="sv-chat__hello">
                <span className="sv-chat__hello-icon">
                  <Lock size={22} />
                </span>
                <b>{ar ? 'سجّل الدخول للدردشة' : 'Sign in to chat'}</b>
                <p>
                  {ar
                    ? 'يجب تسجيل الدخول للتحدث مع فريق الدعم.'
                    : 'You need to be signed in to chat with our support team.'}
                </p>
                <Link
                  to={`/login?redirect=${encodeURIComponent(redirectTo)}`}
                  className="sv-btn sv-btn--primary sv-btn--sm"
                  onClick={() => setOpen(false)}
                >
                  {ar ? 'تسجيل الدخول' : 'Sign in'}
                </Link>
              </div>
            ) : isNew || messages.length === 0 ? (
              <div className="sv-chat__hello">
                <span className="sv-chat__hello-icon">
                  <Chat size={22} />
                </span>
                <b>{ar ? 'كيف يمكننا مساعدتك؟' : 'How can we help?'}</b>
                <p>
                  {hasResolved
                    ? ar
                      ? 'تم إغلاق محادثتك السابقة — أرسل رسالة لبدء محادثة جديدة.'
                      : 'Your previous conversation was resolved — send a message to start a new one.'
                    : ar
                      ? 'أخبرنا بأي مشكلة وسيتابع فريق الدعم طلبك مباشرة.'
                      : 'Tell us about any issue and our team will pick it up right away.'}
                </p>
                {isNew ? (
                  <div className="sv-chat__suggest">
                    {issues.map((label) => (
                      <button key={label} type="button" className="sv-chat__suggest-chip" onClick={() => prefill(label)}>
                        {label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              messages.map((m) =>
                m.from === 'system' ? (
                  <div key={m.id} className="sv-chat__system">
                    {m.body}
                  </div>
                ) : (
                  <div key={m.id} className={`sv-chat__msg sv-chat__msg--${m.from}`}>
                    <div className="sv-chat__bubble">{m.body}</div>
                  </div>
                )
              )
            )}
            <div ref={endRef} />
          </div>

          {error && signedIn ? <p className="sv-chat__error">{error}</p> : null}

          {signedIn ? (
            <>
              {showOrderSuggest ? (
                <div className="sv-chat__order-ids">
                  <span className="sv-chat__order-ids-label">{ar ? 'أرقام طلباتك:' : 'Your order IDs:'}</span>
                  {orderIds.map((o) => (
                    <button key={o.id} type="button" className="sv-chat__order-chip" onClick={() => insertOrder(o.id)}>
                      {o.id}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="sv-chat__composer">
                <textarea
                  ref={fieldRef}
                  className="sv-input"
                  rows={2}
                  placeholder={
                    isNew
                      ? ar
                        ? 'أخبرنا بما حدث…'
                        : 'Tell us what happened…'
                      : ar
                        ? 'اكتب رسالتك…'
                        : 'Type your message…'
                  }
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button
                  type="button"
                  className="sv-btn sv-btn--primary"
                  disabled={sending || !draft.trim()}
                  onClick={send}
                  aria-label={ar ? 'إرسال' : 'Send'}
                >
                  <Send size={16} data-flip="rtl" />
                </button>
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      <button
        type="button"
        className="sv-chat__fab"
        aria-label={
          open
            ? ar
              ? 'إغلاق الدردشة'
              : 'Close chat'
            : unread > 0
              ? ar
                ? `${unread} رسائل غير مقروءة من الدعم`
                : `${unread} unread support ${unread === 1 ? 'message' : 'messages'}`
              : ar
                ? 'الدردشة مع الدعم'
                : 'Chat with support'
        }
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <Close size={22} /> : <Chat size={22} />}
        {!open && unread > 0 ? (
          <span className="sv-chat__badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>
    </div>
  );
}
