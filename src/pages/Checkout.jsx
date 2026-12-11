import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { postQuote, createOrder, getCheckoutProfile, getCryptoOptions } from '../lib/api.js';
import { usd, grams, mmss } from '../lib/format.js';
import { VAULT_PLANS } from '../../data/catalog.js';
import { Vault, Truck, Check, Shield, Lock, Bolt, Wallet, Copy, Info, ArrowRight, Scale, Close } from '../components/ui/Icon.jsx';

// Brand colours for the coin picker chips.
const COIN_COLOR = { BTC: '#f7931a', USDT: '#26a17b', USDC: '#2775ca', TRX: '#ef0027' };

function Step({ n, label, active, done }) {
  return (
    <div className={`checkout-step ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
      <span className="checkout-step__num">{done ? <Check size={15} /> : n}</span>
      <span className="checkout-step__label">{label}</span>
    </div>
  );
}

export default function Checkout({ initialStage = 1 }) {
  const { t, lang } = useI18n();
  const { items, meetsMinimum, shortfall, minimum } = useCart();
  const { user } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [stageKey, setStageKey] = useState(() => (initialStage >= 3 ? 'payment' : 'custody'));
  const [method, setMethod] = useState('vault');
  const [vaultMonths, setVaultMonths] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  // Crypto deposit sub-flow: idle → select coin → reveal address.
  const [cryptoCoins, setCryptoCoins] = useState([]);
  const [cryptoModal, setCryptoModal] = useState(false);
  const [cryptoStep, setCryptoStep] = useState('select');
  const [selectedCoin, setSelectedCoin] = useState(null);
  const [cryptoTxHash, setCryptoTxHash] = useState('');
  const [bankUnavailable, setBankUnavailable] = useState(false);
  const [cryptoWindow, setCryptoWindow] = useState(5 * 60 * 1000);
  const [cryptoExpired, setCryptoExpired] = useState(false);
  const [quote, setQuote] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [accepted, setAccepted] = useState(true);
  const [trusted, setTrusted] = useState(false);
  const [address, setAddress] = useState({ line1: '', city: '', postal: '', country: 'SA' });
  const [submitting, setSubmitting] = useState(false);
  const [cryptoLeft, setCryptoLeft] = useState(5 * 60 * 1000);
  const baselineTotal = useRef(null);

  const selectedCoinInfo = cryptoCoins.find((c) => c.id === selectedCoin) || null;

  // Load saved profile / trusted-provider state.
  useEffect(() => {
    if (!user) return;
    getCheckoutProfile()
      .then((d) => {
        setTrusted(!!d.skipIdentity);
        if (d.savedAddress) setAddress((a) => ({ ...a, ...d.savedAddress }));
        if (d.preference) setMethod(d.preference);
      })
      .catch(() => {});
  }, [user]);

  // Load the deposit coins and their receiving addresses from the server.
  useEffect(() => {
    let alive = true;
    getCryptoOptions()
      .then((d) => {
        if (!alive) return;
        setCryptoCoins(Array.isArray(d.coins) ? d.coins : []);
        if (d.windowMs) setCryptoWindow(d.windowMs);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Fetch a server-authoritative quote whenever the cart, custody or vault plan changes.
  const loadQuote = useCallback(async () => {
    if (!items.length) return;
    setLoadingQuote(true);
    try {
      const payload = items.map((i) => ({ id: i.id, qty: i.qty }));
      const plan = method === 'vault' ? vaultMonths : null;
      const q = await postQuote(payload, method, plan);
      setQuote((prev) => {
        if (prev && prev.total !== q.total && method === prev.method && plan === (prev.vaultStorage?.months ?? null)) {
          setAccepted(false); // spot price moved — require re-acceptance
        }
        if (!baselineTotal.current) baselineTotal.current = q.total;
        return q;
      });
    } catch (e) {
      push({ title: t('common.notAvailable'), body: e.message, tone: 'danger' });
    } finally {
      setLoadingQuote(false);
    }
  }, [items, method, vaultMonths, push, t]);

  useEffect(() => {
    loadQuote();
    const id = window.setInterval(loadQuote, 5000);
    return () => window.clearInterval(id);
  }, [loadQuote]);

  // Selecting a plan or switching custody re-baselines the total (no re-accept prompt).
  useEffect(() => {
    baselineTotal.current = null;
    setAccepted(true);
  }, [vaultMonths, method]);

  // 5-minute deposit window, started when the address is revealed and reset when
  // the coin changes.
  useEffect(() => {
    if (cryptoStep !== 'address') return undefined;
    setCryptoLeft(cryptoWindow);
    const started = Date.now();
    const id = window.setInterval(() => {
      setCryptoLeft(Math.max(0, cryptoWindow - (Date.now() - started)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cryptoStep, selectedCoin, cryptoWindow]);

  // Close and reset the crypto picker whenever the customer leaves the payment
  // stage or picks a different payment method.
  useEffect(() => {
    if (stageKey !== 'payment' || paymentMethod !== 'crypto') {
      setCryptoModal(false);
      setCryptoStep('select');
    }
  }, [stageKey, paymentMethod]);

  // When the deposit window expires, cancel the deposit automatically and send
  // the customer back to the payment-method stage to try again.
  useEffect(() => {
    if (cryptoLeft > 0 || cryptoStep !== 'address') return;
    setCryptoModal(false);
    setCryptoStep('select');
    setSelectedCoin(null);
    setCryptoTxHash('');
    setCryptoExpired(true);
    push({ title: t('crypto.expired'), body: t('crypto.expiredRetry'), tone: 'danger' });
  }, [cryptoLeft, cryptoStep, push, t]);

  // A customer is verified once staff approve identity + proof of address.
  const kyc = user?.kyc || {};
  const isVerified = trusted || (!!kyc.identityComplete && !!kyc.addressComplete);

  const steps = useMemo(
    () => [
      { key: 'custody', label: t('checkout.step.custody') },
      ...(method === 'vault' ? [{ key: 'plan', label: t('checkout.step.plan') }] : []),
      { key: 'identity', label: t('checkout.step.identity') },
      { key: 'payment', label: t('checkout.step.payment') },
    ],
    [method, t]
  );
  const currentIndex = Math.max(0, steps.findIndex((s) => s.key === stageKey));

  // Live metal value split, used to project the plan forward.
  const goldValue = items.filter((i) => i.metal === 'gold').reduce((s, i) => s + (Number(i.unitPrice) || 0) * i.qty, 0);
  const silverValue = items.filter((i) => i.metal === 'silver').reduce((s, i) => s + (Number(i.unitPrice) || 0) * i.qty, 0);
  const eligibleValue = goldValue + silverValue;

  const nextFromCustody = () => setStageKey(method === 'vault' ? 'plan' : 'identity');

  const copyAddr = () => {
    const addr = selectedCoinInfo?.address;
    if (!addr) return;
    navigator.clipboard?.writeText(addr);
    push({ title: lang === 'ar-SA' ? 'تم النسخ' : 'Copied', body: addr, tone: 'ok' });
  };

  // Crypto deposit sub-flow controls.
  const openCryptoPicker = () => {
    setCryptoStep('select');
    setCryptoExpired(false);
    setCryptoModal(true);
  };
  const closeCryptoPicker = () => {
    setCryptoModal(false);
    setCryptoStep('select');
  };

  const placeOrder = async () => {
    setSubmitting(true);
    try {
      const res = await createOrder({
        items: items.map((i) => ({ id: i.id, qty: i.qty })),
        method,
        vaultPlan: method === 'vault' ? vaultMonths : null,
        paymentMethod,
        email: user?.email,
        address,
        identity: null,
        cryptoAsset: paymentMethod === 'crypto' ? selectedCoin : null,
        cryptoNetwork: paymentMethod === 'crypto' ? selectedCoinInfo?.network : null,
        cryptoTxHash: paymentMethod === 'crypto' ? cryptoTxHash.trim() : undefined,
      });
      navigate(`/checkout/success?order=${res.order.id}`);
    } catch (e) {
      push({ title: t('common.notAvailable'), body: e.message, tone: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  const displayTotal = quote?.total ?? 0;

  if (!items.length) {
    return (
      <div className="route-section">
        <div className="sv-container">
          <div className="account-empty">
            <h2>{t('cart.empty')}</h2>
            <Link to="/shop" className="sv-btn sv-btn--primary" style={{ marginTop: 8 }}>{t('cart.emptyCta')}</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="route-page">
      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <h1 style={{ marginBottom: 20 }}>{t('checkout.title')}</h1>

          <div className="checkout-steps" aria-label="Checkout progress">
            {steps.map((s, i) => (
              <Fragment key={s.key}>
                {i > 0 && <span className="checkout-step__line" />}
                <Step n={i + 1} label={s.label} active={stageKey === s.key} done={i < currentIndex} />
              </Fragment>
            ))}
          </div>

          <div className="checkout-layout">
            <div className="sv-stack" style={{ gap: 20 }}>
              {/* Stage 1 — custody & quote */}
              {stageKey === 'custody' && (
                <div className="sv-card">
                  <h3>{t('checkout.custody.title')}</h3>
                  <div className="pay-grid" style={{ marginTop: 8 }}>
                    <button type="button" className={`pay-option ${method === 'vault' ? 'is-active' : ''}`} onClick={() => setMethod('vault')}>
                      <span className="pay-option__icon"><Vault size={20} /></span>
                      <span className="pay-option__body"><b>{t('common.vault')}</b><span>{t('checkout.custody.vault.desc')}</span></span>
                    </button>
                    <button type="button" className={`pay-option ${method === 'delivery' ? 'is-active' : ''}`} onClick={() => setMethod('delivery')}>
                      <span className="pay-option__icon"><Truck size={20} /></span>
                      <span className="pay-option__body"><b>{t('common.delivery')} · {usd(25)}</b><span>{t('checkout.custody.delivery.desc')}</span></span>
                    </button>
                  </div>
                  <div className="sv-notice sv-notice--gold" style={{ marginTop: 16 }}>
                    <Bolt size={18} />
                    <span>{t(method === 'vault' ? 'checkout.custody.vault.how' : 'checkout.custody.delivery.how')}</span>
                  </div>
                  <div className="sv-row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
                    <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" disabled={!meetsMinimum} onClick={nextFromCustody}>
                      {t('common.continue')} <ArrowRight size={18} data-flip="rtl" />
                    </button>
                  </div>
                  {!meetsMinimum && <p className="sv-error" style={{ textAlign: 'end' }}>{t('cart.belowMin')} · {t('gate.shortfall')} {usd(shortfall)}</p>}
                </div>
              )}

              {/* Stage 2 — vault plan (lock term). Only shown for vault custody. */}
              {stageKey === 'plan' && (
                <div className="sv-card">
                  <h3>{t('checkout.plan.title')}</h3>
                  <p className="sv-muted" style={{ marginTop: 4 }}>{t('checkout.plan.note')}</p>
                  <div className="pay-grid" style={{ marginTop: 12 }}>
                    {VAULT_PLANS.map((p) => {
                      const projected = goldValue * (1 + p.growth.gold) + silverValue * (1 + p.growth.silver);
                      const fee = eligibleValue * p.monthlyStoragePct * p.months;
                      const bonus = eligibleValue > 0
                        ? (goldValue * p.growth.gold + silverValue * p.growth.silver) / eligibleValue
                        : Math.max(p.growth.gold, p.growth.silver);
                      return (
                        <button
                          key={p.months}
                          type="button"
                          className={`pay-option ${vaultMonths === p.months ? 'is-active' : ''}`}
                          onClick={() => setVaultMonths(p.months)}
                        >
                          <span className="pay-option__icon"><Vault size={20} /></span>
                          <span className="pay-option__body">
                            <b>{p.months} {t('checkout.plan.months')}</b>
                            <span>{t('checkout.plan.bonus')} +{(bonus * 100).toFixed(1)}%</span>
                            <span>{t('checkout.plan.projected')} · {usd(projected)}</span>
                            <span>
                              {t('checkout.plan.fee')} · {usd(fee)} ({usd(eligibleValue * p.monthlyStoragePct)} {t('checkout.plan.perMonth')})
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="sv-row sv-row--between" style={{ marginTop: 18 }}>
                    <button type="button" className="sv-btn sv-btn--ghost" onClick={() => setStageKey('custody')}>{t('common.back')}</button>
                    <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" disabled={!vaultMonths} onClick={() => setStageKey('identity')}>
                      {t('common.continue')} <ArrowRight size={18} data-flip="rtl" />
                    </button>
                  </div>
                  {!vaultMonths && <p className="sv-muted" style={{ textAlign: 'end', marginTop: 8 }}>{t('checkout.plan.selectNote')}</p>}
                </div>
              )}

              {/* Stage 3 — verification gate (customers must be verified to pay).
                  Verified customers never see the verification-required block. */}
              {stageKey === 'identity' && (
                isVerified ? (
                  <div className="sv-card">
                    <div className="sv-notice sv-notice--gold">
                      <Check size={18} />
                      <span>{t('checkout.identity.skip')}</span>
                    </div>
                    <div className="sv-row sv-row--between" style={{ marginTop: 18 }}>
                      <button type="button" className="sv-btn sv-btn--ghost" onClick={() => setStageKey(method === 'vault' ? 'plan' : 'custody')}>{t('common.back')}</button>
                      <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" onClick={() => setStageKey('payment')}>
                        {t('common.continue')} <ArrowRight size={18} data-flip="rtl" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="sv-card">
                    <div className="settings-card__head">
                      <div>
                        <h3>{t('checkout.identity.title')}</h3>
                        <p>{t('checkout.identity.note')}</p>
                      </div>
                    </div>

                    <div className="sv-notice sv-notice--warn">
                      <Shield size={18} />
                      <div>
                        <b>{lang === 'ar-SA' ? 'التحقق مطلوب' : 'Verification required'}</b>
                        <p style={{ margin: '6px 0 10px' }}>
                          {lang === 'ar-SA'
                            ? 'يجب التحقق من هويتك وإثبات عنوانك من قبل فريقنا قبل إتمام الدفع.'
                            : 'Your identity and proof of address must be approved by our team before you can complete payment.'}
                        </p>
                        <Link to="/account/verification" className="sv-btn sv-btn--primary sv-btn--sm">
                          {t('account.verification')} <ArrowRight size={16} data-flip="rtl" />
                        </Link>
                        <Link to="/account/settings" className="sv-btn sv-btn--ghost sv-btn--sm" style={{ marginInlineStart: 8 }}>
                          {t('account.settings')}
                        </Link>
                      </div>
                    </div>

                    <div className="sv-row sv-row--between" style={{ marginTop: 18 }}>
                      <button type="button" className="sv-btn sv-btn--ghost" onClick={() => setStageKey(method === 'vault' ? 'plan' : 'custody')}>{t('common.back')}</button>
                      <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" disabled>
                        {t('common.continue')} <ArrowRight size={18} data-flip="rtl" />
                      </button>
                    </div>
                  </div>
                )
              )}

              {/* Stage 4 — payment */}
              {stageKey === 'payment' && (
                <div className="sv-card">
                  <h3>{t('checkout.payment.title')}</h3>
                  <div className="pay-grid" style={{ marginTop: 8 }}>
                    <button type="button" className="pay-option is-disabled" disabled>
                      <span className="pay-option__icon"><Lock size={20} /></span>
                      <span className="pay-option__body"><b>{t('checkout.payment.card')}</b><span>{t('checkout.payment.card.desc')}</span></span>
                    </button>
                    <button type="button" className={`pay-option ${paymentMethod === 'crypto' ? 'is-active' : ''}`} onClick={() => { setPaymentMethod('crypto'); setBankUnavailable(false); }}>
                      <span className="pay-option__icon"><Bolt size={20} /></span>
                      <span className="pay-option__body"><b>{t('checkout.payment.crypto')}</b><span>{t('checkout.payment.crypto.desc')}</span></span>
                    </button>
                    <button type="button" className={`pay-option ${bankUnavailable ? 'is-disabled' : ''}`} onClick={() => { setPaymentMethod(''); setBankUnavailable(true); }}>
                      <span className="pay-option__icon"><Wallet size={20} /></span>
                      <span className="pay-option__body"><b>{t('checkout.payment.bank')}</b><span>{t('checkout.payment.bank.desc')}</span></span>
                    </button>
                  </div>

                  {paymentMethod === 'crypto' && (
                    <div className="crypto-panel" style={{ marginTop: 18 }}>
                      <div className="sv-notice">
                        <Bolt size={18} />
                        <span>{lang === 'ar-SA' ? 'اختر "تأكيد الطلب" لاختيار عملتك الرقمية ثم عرض عنوان المحفظة وإدخال معرّف المعاملة.' : 'Tap "Place order" to choose your crypto, reveal the wallet address and enter your transaction ID.'}</span>
                      </div>
                      <div className="sv-notice sv-notice--warn">
                        <Info size={18} />
                        <span>{t('crypto.noRefresh')}</span>
                      </div>
                      {cryptoExpired && (
                        <div className="sv-notice sv-notice--warn">
                          <Info size={18} />
                          <span>{t('crypto.expiredRetry')}</span>
                        </div>
                      )}
                      <div className="sv-row" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" onClick={openCryptoPicker}>
                          {t('checkout.payment.crypto.cta')} <ArrowRight size={18} data-flip="rtl" />
                        </button>
                      </div>
                    </div>
                  )}

                  {bankUnavailable && (
                    <div className="sv-notice sv-notice--warn" style={{ marginTop: 18 }}>
                      <Wallet size={18} />
                      <span>{t('checkout.payment.bank.unavailable')}</span>
                    </div>
                  )}

                  <div className="sv-row sv-row--between" style={{ marginTop: 18 }}>
                    <button type="button" className="sv-btn sv-btn--ghost" onClick={() => setStageKey('identity')}>{t('common.back')}</button>
                  </div>
                </div>
              )}

              <div className="sv-notice">
                <Shield size={18} />
                <span>{t('checkout.noCreds')} {t('prices.disclaimer')}</span>
              </div>
            </div>

            {/* Summary */}
            <aside className="route-sticky">
              <div className="sv-card">
                <h3 style={{ fontSize: '1.1rem' }}>{t('checkout.review.title')}</h3>
                <div style={{ marginTop: 8 }}>
                  {items.map((it) => (
                    <div className="checkout-item" key={it.id}>
                      <img className="checkout-item__thumb" src={it.image} alt="" />
                      <div className="checkout-item__body">
                        <b>{lang === 'ar-SA' ? it.name?.ar : it.name?.en}</b>
                        <span>{it.qty} × {usd(it.unitPrice)}</span>
                      </div>
                      <span className="sv-num">{usd(it.unitPrice * it.qty)}</span>
                    </div>
                  ))}
                </div>

                <div className="checkout-summary" style={{ marginTop: 12 }}>
                  <div className="checkout-summary__line"><span>{t('common.subtotal')}</span><b>{usd(quote?.subtotal ?? 0)}</b></div>
                  <div className="checkout-summary__line">
                    <span>
                      {t('common.fees')} ({method === 'vault' ? t('common.vault') : t('common.delivery')}
                      {quote?.vaultStorage ? ` · ${quote.vaultStorage.months} ${t('checkout.plan.months')}` : ''})
                    </span>
                    <b>{usd(quote?.fees ?? 0)}</b>
                  </div>
                  <div className="checkout-summary__line"><span>{t('common.tax')}</span><b>{usd(quote?.taxEstimate ?? 0)}</b></div>
                  <div className="checkout-summary__line"><span>{t('common.weight') || 'Weight'}</span><b>{grams(quote ? quote.lines.reduce((s, l) => s + l.weightG * l.qty, 0) : 0)}</b></div>
                  {quote?.vaultStorage && (
                    <div className="checkout-summary__line">
                      <span>{t('checkout.plan.projected')}</span>
                      <b className="sv-up">{usd(quote.vaultStorage.projected.total)}</b>
                    </div>
                  )}
                  <div className="checkout-summary__line checkout-summary__line--total"><span>{t('common.total')}</span><b>{usd(displayTotal)}</b></div>
                </div>

                {!accepted && (
                  <div className="sv-notice sv-notice--warn" style={{ marginTop: 12 }}>
                    <Info size={18} />
                    <div>
                      <b>{t('checkout.acceptNew')}</b>
                      <button type="button" className="sv-btn sv-btn--primary sv-btn--sm" style={{ marginTop: 8 }} onClick={() => { baselineTotal.current = quote?.total; setAccepted(true); }}>
                        <Check size={15} /> {t('checkout.accept')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="min-gate" style={{ marginTop: 14 }}>
                  <div className="sv-row sv-row--between">
                    <span className="sv-muted" style={{ fontSize: '0.82rem' }}>{t('gate.min')}</span>
                    <span className="sv-num" style={{ fontSize: '0.82rem', color: meetsMinimum ? 'var(--positive)' : 'var(--warn)' }}>{usd(minimum)}</span>
                  </div>
                  <div className="sv-meter"><div className="sv-meter__fill" style={{ width: `${Math.min(100, (100 * (quote?.eligibleSubtotal ?? 0)) / minimum)}%` }} /></div>
                  <span className={meetsMinimum ? 'sv-up' : 'sv-muted'} style={{ fontSize: '0.82rem' }}>
                    {meetsMinimum ? t('cart.meetsMin') : `${t('gate.shortfall')}: ${usd(shortfall)}`}
                  </span>
                </div>

                <p className="sv-hint" style={{ marginTop: 12 }}><Scale size={13} style={{ verticalAlign: '-2px' }} /> {t('prices.disclaimer')}</p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Crypto deposit flow: pick coin → continue → address + timer + tx id */}
      {cryptoModal && (
        <div className="sv-modal-backdrop" onClick={closeCryptoPicker}>
          <div className="sv-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sv-modal__head">
              <h3>{cryptoStep === 'select' ? t('crypto.select.title') : t('crypto.address.title')}</h3>
              <button type="button" className="sv-icon-btn" aria-label="Close" onClick={closeCryptoPicker}><Close size={18} /></button>
            </div>

            {cryptoStep === 'select' ? (
              <>
                <p className="sv-muted" style={{ marginTop: 4 }}>{t('crypto.select.note')}</p>
                <div className="crypto-coin-grid">
                  {cryptoCoins.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`crypto-coin ${selectedCoin === c.id ? 'is-active' : ''}`}
                      onClick={() => setSelectedCoin(c.id)}
                    >
                      <span className="crypto-coin__dot" style={{ background: COIN_COLOR[c.id] || 'var(--gi-gold)' }} />
                      <span className="crypto-coin__body"><b>{c.symbol}</b><span>{c.network}</span></span>
                    </button>
                  ))}
                </div>
                {selectedCoin ? (
                  <div className="sv-row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
                    <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" onClick={() => setCryptoStep('address')}>
                      {t('common.continue')} <ArrowRight size={18} data-flip="rtl" />
                    </button>
                  </div>
                ) : (
                  <p className="sv-muted" style={{ textAlign: 'end', marginTop: 14 }}>{t('crypto.select.note')}</p>
                )}
              </>
            ) : (
              <>
                <p className="sv-muted" style={{ marginTop: 4 }}>{t('crypto.address.note')}</p>
                <div className="sv-notice sv-notice--warn" style={{ marginTop: 10 }}>
                  <Info size={18} />
                  <span>{t('crypto.noRefresh')}</span>
                </div>
                <div className="sv-row sv-row--between" style={{ marginTop: 8 }}>
                  <span className="sv-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className="crypto-coin__dot" style={{ background: COIN_COLOR[selectedCoin] || 'var(--gi-gold)' }} />
                    <b>{selectedCoinInfo?.symbol}</b> · {selectedCoinInfo?.network}
                  </span>
                  <span className={`crypto-timer ${cryptoLeft < 60000 ? 'is-low' : ''}`}><Bolt size={14} /> {mmss(cryptoLeft)}</span>
                </div>
                <div className="crypto-address" style={{ marginTop: 12 }}>
                  <span style={{ flex: 1 }}>{selectedCoinInfo?.address}</span>
                  <button type="button" className="sv-btn sv-btn--sm sv-btn--outline" onClick={copyAddr}><Copy size={15} /> {lang === 'ar-SA' ? 'نسخ' : 'Copy'}</button>
                </div>
                <label className="sv-field" style={{ marginTop: 16 }}>
                  <span className="sv-label">{t('crypto.txhash.label')}</span>
                  <input
                    className="sv-input"
                    type="text"
                    value={cryptoTxHash}
                    onChange={(e) => setCryptoTxHash(e.target.value)}
                    placeholder={t('crypto.txhash.ph')}
                    autoComplete="off"
                    spellCheck="false"
                  />
                </label>
                {cryptoLeft <= 0 && (
                  <div className="sv-notice sv-notice--warn" style={{ marginTop: 12 }}><Info size={18} /><span>{t('crypto.expired')}</span></div>
                )}
                <div className="sv-row sv-row--between" style={{ marginTop: 18 }}>
                  <button type="button" className="sv-btn sv-btn--ghost" onClick={() => setCryptoStep('select')}>{t('common.back')}</button>
                  <button
                    type="button"
                    className="sv-btn sv-btn--primary sv-btn--lg"
                    onClick={placeOrder}
                    disabled={!cryptoTxHash.trim() || cryptoLeft <= 0 || submitting}
                  >
                    {submitting ? t('common.loading') : t('crypto.confirm')} <Lock size={17} />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
