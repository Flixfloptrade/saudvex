import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountOrders, getAccountVault, liquidateVaultHolding } from '../../lib/api.js';
import { usd, num, dateShort } from '../../lib/format.js';
import {
  Wallet,
  Bolt,
  Info,
  Plus,
  ArrowRight,
  Vault as VaultIcon,
  Lock,
  Coin,
  Check,
  Close,
} from '../../components/ui/Icon.jsx';

export default function Funds() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';

  const [orders, setOrders] = useState([]);
  const [vault, setVault] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null); // { holding, metal, mode }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(null);

  const load = useCallback(async () => {
    try {
      const [o, v] = await Promise.all([getAccountOrders(), getAccountVault()]);
      setOrders(o.orders || []);
      setVault(v);
    } catch {
      setOrders([]);
      setVault({ balance: 0, holdings: [], summary: {} });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const balance = vault?.balance || 0;
  const holdings = vault?.holdings || [];
  const buybackPct = Math.round((vault?.buybackAdjustment ?? 0.05) * 100);

  const pendingCrypto = orders
    .filter((o) => o.paymentMethod === 'crypto' && o.paymentStatus === 'awaiting_admin_approval')
    .reduce((s, o) => s + (o.total || 0), 0);
  const settledTotal = orders.filter((o) => o.status === 'paid').reduce((s, o) => s + (o.total || 0), 0);

  const metalLabel = (m) => (m === 'gold' ? (ar ? 'الذهب' : 'Gold') : ar ? 'الفضة' : 'Silver');
  const modeTitle = (mode, metal) =>
    mode === 'sell'
      ? ar
        ? `بيع ${metalLabel(metal)}`
        : `Sell ${metalLabel(metal)}`
      : ar
        ? `تحويل ${metalLabel(metal)} إلى الرصيد`
        : `Convert ${metalLabel(metal)} to balance`;

  const rows = [
    { key: 'usd', label: ar ? 'رصيد الدولار' : 'USD balance', value: usd(balance) },
    { key: 'crypto', label: ar ? 'إيداعات عملات رقمية معلّقة' : 'Pending crypto deposits', value: usd(pendingCrypto) },
    { key: 'settled', label: ar ? 'إجمالي المسدّد' : 'Total settled', value: usd(settledTotal) },
  ];

  const openConfirm = (holding, metal, mode) => {
    setError('');
    setConfirm({ holding, metal, mode });
  };

  const submit = async () => {
    if (!confirm) return;
    setBusy(true);
    setError('');
    try {
      const res = await liquidateVaultHolding(confirm.holding.orderId, confirm.metal, confirm.mode);
      setFlash({ metal: confirm.metal, mode: confirm.mode, usd: res.usd, balance: res.balance });
      setConfirm(null);
      await load();
    } catch (e) {
      setError(e.message || (ar ? 'تعذّر إتمام العملية.' : 'Could not complete the request.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmPayout = confirm
    ? confirm.mode === 'sell'
      ? confirm.holding.metals[confirm.metal].sellValue
      : confirm.holding.metals[confirm.metal].convertValue
    : 0;

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.funds')}</h1>
          <p className="sv-muted">{ar ? 'محفظتك وأرصدتك.' : 'Your wallet and balances.'}</p>
        </div>
      </header>

      {flash && (
        <div className="sv-notice sv-notice--success funds-flash" role="status">
          <Check size={18} />
          <span>
            {flash.mode === 'sell'
              ? ar
                ? `تم بيع ${metalLabel(flash.metal)} مقابل ${usd(flash.usd)}.`
                : `Your ${metalLabel(flash.metal)} was sold for ${usd(flash.usd)}.`
              : ar
                ? `تم تحويل ${metalLabel(flash.metal)} بقيمة ${usd(flash.usd)} إلى رصيدك.`
                : `Your ${metalLabel(flash.metal)} was converted — ${usd(flash.usd)} added to your balance.`}{' '}
            {ar ? 'الرصيد المتاح الآن' : 'Available balance is now'} {usd(flash.balance)}.
          </span>
          <button type="button" className="sv-icon-btn sv-icon-btn--sm" aria-label="Dismiss" onClick={() => setFlash(null)}>
            <Close size={16} />
          </button>
        </div>
      )}

      <div className="account-hero">
        <div className="account-stat"><b>{usd(balance)}</b><span>{ar ? 'متاح بالدولار' : 'USD available'}</span></div>
        <div className="account-stat"><b>{usd(pendingCrypto)}</b><span>{ar ? 'عملات رقمية معلّقة' : 'Pending crypto'}</span></div>
        <div className="account-stat"><b>{usd(settledTotal)}</b><span>{ar ? 'إجمالي المسدّد' : 'Total settled'}</span></div>
      </div>

      <div className="sv-card">
        <div className="settings-card__head">
          <div>
            <h3>{ar ? 'المحفظة' : 'Wallet'}</h3>
            <p className="sv-muted">{ar ? 'أرصدتك في المنصة.' : 'Your balances on the platform.'}</p>
          </div>
          <span className="sv-badge"><Wallet size={13} /> USD</span>
        </div>

        {loading ? (
          <div className="sv-skeleton" style={{ height: 160 }} />
        ) : (
          rows.map((r) => (
            <div className="wallet-row" key={r.key}>
              <span className="sv-row" style={{ gap: 10 }}>
                {r.key === 'crypto' ? <Bolt size={18} /> : <Wallet size={18} />}
                <b>{r.label}</b>
              </span>
              <span className="sv-num sv-price">{r.value}</span>
            </div>
          ))
        )}

        <div className="sv-row sv-row--wrap" style={{ gap: 12, marginTop: 16 }}>
          <button type="button" className="sv-btn sv-btn--primary sv-btn--sm" disabled>
            <Plus size={16} /> {ar ? 'إضافة أموال' : 'Add funds'}
          </button>
          <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" disabled>
            {ar ? 'سحب' : 'Withdraw'} <ArrowRight size={16} data-flip="rtl" />
          </button>
        </div>
      </div>

      {/* ---- Vault settlement: sell or convert unlocked metals into balance ---- */}
      <section className="funds-vault">
        <div className="settings-card__head">
          <div>
            <h3>
              <span className="sv-row" style={{ gap: 9, alignItems: 'center' }}>
                <VaultIcon size={18} /> {ar ? 'حيازات الخزنة' : 'Vault holdings'}
              </span>
            </h3>
            <p className="sv-muted">
              {ar
                ? 'بِع أو حوّل المعادن المفتوحة إلى رصيدك المتاح. تُسوّى طلبات التوصيل بشكل منفصل.'
                : 'Sell or convert unlocked metals into your available balance. Delivery orders settle separately.'}
            </p>
          </div>
          <Link to="/account/vault" className="sv-btn sv-btn--outline sv-btn--sm">
            {ar ? 'عرض الخزنة' : 'View vault'} <ArrowRight size={15} data-flip="rtl" />
          </Link>
        </div>

        {loading ? (
          <div className="sv-skeleton" style={{ height: 180 }} />
        ) : holdings.length === 0 ? (
          <div className="account-empty">
            <div className="sv-empty-illustration"><VaultIcon size={28} /></div>
            <h3>{ar ? 'لا توجد حيازات قابلة للتسوية' : 'No vault holdings to settle'}</h3>
            <p>
              {ar
                ? 'تظهر هنا حيازات الخزنة بمجرد اعتمادها ودفعها. لا يمكن تسوية معادن الخزنة إلا بعد فتحها.'
                : 'Vault holdings appear here once approved and paid. Vault metals can only be settled after they unlock.'}
            </p>
          </div>
        ) : (
          holdings.map((h) => (
            <div className="sv-card funds-hold" key={h.orderId}>
              <div className="funds-hold__head">
                <div>
                  <div className="sv-row" style={{ gap: 10, alignItems: 'center' }}>
                    <b style={{ fontFamily: 'var(--serif)', fontSize: '1.05rem' }}>{h.orderId}</b>
                  </div>
                  <div className="sv-muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                    {t('vault.started')} {dateShort(h.startedAt)} · {h.months} {t('vault.months')}
                  </div>
                </div>
                <span className={`sv-badge ${h.unlocked ? 'sv-badge--ok' : 'sv-badge--warn'}`}>
                  <Lock size={13} /> {h.unlocked ? t('vault.unlocked') : t('vault.locked')}
                </span>
              </div>

              {['gold', 'silver'].map((m) => {
                const mv = h.metals[m];
                if (!mv || !mv.weightG) return null;
                return (
                  <div className="funds-metal" key={m}>
                    <div className="funds-metal__id">
                      <span className="funds-metal__icon"><Coin size={16} /></span>
                      <div>
                        <b>{metalLabel(m)}</b>
                        <span className="sv-muted">{num(mv.weightG)} {ar ? 'جرام' : 'g'}</span>
                      </div>
                    </div>

                    <div className="funds-metal__value">
                      <span className="sv-muted">{ar ? 'القيمة الحية' : 'Live value'}</span>
                      <b className="sv-num sv-price">{usd(mv.liveValue)}</b>
                    </div>

                    <div className="funds-metal__actions">
                      <button
                        type="button"
                        className="sv-btn sv-btn--outline sv-btn--sm"
                        disabled={!h.unlocked}
                        title={h.unlocked ? '' : ar ? 'متاح بعد الفتح' : 'Available after unlock'}
                        onClick={() => openConfirm(h, m, 'sell')}
                      >
                        {ar ? 'بيع' : 'Sell'} · {usd(mv.sellValue)}
                      </button>
                      <button
                        type="button"
                        className="sv-btn sv-btn--primary sv-btn--sm"
                        disabled={!h.unlocked}
                        title={h.unlocked ? '' : ar ? 'متاح بعد الفتح' : 'Available after unlock'}
                        onClick={() => openConfirm(h, m, 'convert')}
                      >
                        {ar ? 'تحويل' : 'Convert'} · {usd(mv.convertValue)}
                      </button>
                    </div>
                  </div>
                );
              })}

              {!h.unlocked && (
                <p className="funds-hold__locked sv-muted">
                  <Lock size={13} />{' '}
                  {ar ? `يمكن التسوية بعد الفتح — ${dateShort(h.unlockAt)}` : `Settlement opens when this unlocks — ${dateShort(h.unlockAt)}`}
                </p>
              )}
            </div>
          ))
        )}

        <div className="sv-notice sv-notice--gold" style={{ marginTop: 4 }}>
          <Info size={18} />
          <span>
            {ar
              ? `البيع يمنحك قيمة إعادة الشراء (القيمة الحية بعد خصم ${buybackPct}٪). التحويل يمنحك القيمة الحية كاملةً مع العوائد المتراكمة. تُتاح التسوية للمعادن المفتوحة فقط.`
              : `Sell returns the buyback value (live value after a ${buybackPct}% adjustment). Convert credits the full live value plus returns accrued. Only unlocked vault metals can be settled.`}
          </span>
        </div>
      </section>

      <div className="sv-notice sv-notice--gold">
        <Info size={18} />
        <span>
          {ar
            ? 'تُعالج طلبات إضافة الأموال والسحب بعد المراجعة.'
            : 'Add-funds and withdrawal requests are processed after review.'}
        </span>
      </div>

      {confirm && (
        <div className="sv-modal-backdrop" onClick={() => !busy && setConfirm(null)}>
          <div className="sv-modal sv-modal--confirm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sv-modal__head">
              <h3>{modeTitle(confirm.mode, confirm.metal)}</h3>
              <button type="button" className="sv-icon-btn" aria-label="Close" disabled={busy} onClick={() => setConfirm(null)}>
                <Close size={18} />
              </button>
            </div>

            <dl className="sv-keyvalue" style={{ marginTop: 14 }}>
              <dt>{ar ? 'الحيازة' : 'Holding'}</dt>
              <dd>{confirm.holding.orderId}</dd>
              <dt>{ar ? 'المعدن' : 'Metal'}</dt>
              <dd>{metalLabel(confirm.metal)}</dd>
              <dt>{ar ? 'الوزن' : 'Weight'}</dt>
              <dd className="sv-num">{num(confirm.holding.metals[confirm.metal].weightG)} {ar ? 'جرام' : 'g'}</dd>
              <dt>{ar ? 'القيمة الحية' : 'Live value'}</dt>
              <dd className="sv-num">{usd(confirm.holding.metals[confirm.metal].liveValue)}</dd>
            </dl>

            <div className="funds-payout">
              <span>{confirm.mode === 'sell' ? (ar ? 'قيمة إعادة الشراء' : 'Buyback value') : (ar ? 'المبلغ المضاف إلى الرصيد' : 'Amount added to balance')}</span>
              <b>{usd(confirmPayout)}</b>
            </div>

            <p className="sv-muted funds-payout__note">
              {confirm.mode === 'sell'
                ? ar
                  ? `يشمل خصم إعادة شراء بنسبة ${buybackPct}٪.`
                  : `Includes the ${buybackPct}% buyback adjustment.`
                : ar
                  ? 'يشمل القيمة الحية والعوائد المتراكمة حتى الآن.'
                  : 'Includes live metal value plus returns accrued so far.'}
            </p>

            {error && <p className="sv-error funds-payout__note">{error}</p>}

            <div className="sv-row funds-payout__actions">
              <button type="button" className="sv-btn sv-btn--outline" disabled={busy} onClick={() => setConfirm(null)}>
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="button" className="sv-btn sv-btn--primary" disabled={busy} onClick={submit}>
                {busy ? (ar ? 'جارٍ المعالجة…' : 'Processing…') : confirm.mode === 'sell' ? (ar ? 'تأكيد البيع' : 'Confirm sell') : (ar ? 'تأكيد التحويل' : 'Confirm convert')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
