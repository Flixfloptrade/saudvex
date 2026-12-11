import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getDashboard } from '../../lib/api.js';
import { usd, grams, num, pct, dateShort } from '../../lib/format.js';
import { Check, Shield, ChevronRight, Coin, Bar, ArrowRight, Info, Refresh, Vault as VaultIcon, Lock } from '../../components/ui/Icon.jsx';

// Live day/hour/minute/second countdown to a target date (ticks every second).
function VaultCountdown({ iso, ar }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, (iso ? new Date(iso).getTime() : 0) - now);
  if (diff <= 0) return <b className="sv-up">{ar ? 'مفتوحة' : 'Unlocked'}</b>;
  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return (
    <b className="vault-countdown__inline">
      {d}{ar ? 'ي' : 'd'} {String(h).padStart(2, '0')}{ar ? 'س' : 'h'} {String(m).padStart(2, '0')}{ar ? 'د' : 'm'}
    </b>
  );
}

function statusBadge(order, ar) {
  const ps = order.paymentStatus;
  if (order.status === 'paid' || ps === 'confirmed') return { cls: 'sv-badge--ok', dot: 'paid', label: ar ? 'مدفوع' : 'Paid' };
  if (ps === 'failed') return { cls: 'sv-badge--danger', dot: 'failed', label: ar ? 'فشل' : 'Failed' };
  if (ps === 'awaiting_admin_approval') return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'بانتظار التأكيد' : 'Awaiting confirmation' };
  if (order.status === 'cancelled') return { cls: 'sv-badge--mute', dot: 'neutral', label: ar ? 'ملغى' : 'Cancelled' };
  return { cls: 'sv-badge--warn', dot: 'pending', label: ar ? 'قيد الانتظار' : 'Pending' };
}

export default function Dashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const ar = lang === 'ar-SA';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getDashboard()
      .then((d) => {
        if (active) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <>
        <header className="account-content__head">
          <div><h1>{t('account.dashboard')}</h1></div>
        </header>
        <div className="account-hero">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="sv-skeleton" style={{ height: 92 }} />
          ))}
        </div>
        <div className="sv-card sv-skeleton" style={{ height: 220 }} />
      </>
    );
  }

  if (error) {
    return (
      <>
        <header className="account-content__head">
          <div><h1>{t('account.dashboard')}</h1></div>
        </header>
        <div className="account-empty">
          <div className="sv-empty-illustration"><Info size={34} /></div>
          <h3>{ar ? 'تعذّر تحميل اللوحة' : 'Could not load your dashboard'}</h3>
          <p>{error.message}</p>
          <button type="button" className="sv-btn sv-btn--outline" onClick={() => window.location.reload()}>
            <Refresh size={17} /> {ar ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      </>
    );
  }

  const stats = data?.stats || {};
  const market = data?.market || {};
  const vault = data?.vault || {};
  const verification = data?.verification || {};
  const verified = !!(verification.identityProviderVerified && verification.verificationStatus === 'verified');
  const recent = data?.recentOrders || [];
  const name = data?.user?.fullName || user?.fullName || user?.email || '';

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{ar ? `أهلاً، ${name}` : `Welcome, ${name}`}</h1>
          <p className="sv-muted">{ar ? 'نظرة سريعة على حسابك وحفظك.' : 'A quick view of your account and holdings.'}</p>
        </div>
        <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">
          {ar ? 'تصفّح المتجر' : 'Browse shop'} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      <div className="account-hero">
        <div className="account-stat"><b>{grams(stats.holdingsGrams)}</b><span>{t('account.holdings')}</span></div>
        <div className="account-stat"><b>{num(stats.totalOrders)}</b><span>{t('account.totalOrders')}</span></div>
        <div className="account-stat"><b>{num(stats.openOrders)}</b><span>{t('account.openOrders')}</span></div>
        <div className="account-stat"><b>{usd(stats.totalSpendUsd)}</b><span>{t('account.totalSpend')}</span></div>
      </div>

      {/* Vault summary — lock period, live value and countdown to the next unlock. */}
      <div className="sv-card vault-overview">
        <div className="settings-card__head">
          <div>
            <h3><VaultIcon size={18} /> {t('vault.overviewTitle')}</h3>
            <p className="sv-muted">{t('vault.overviewHint')}</p>
          </div>
          <Link to="/account/vault" className="sv-btn sv-btn--ghost sv-btn--sm">
            {t('vault.viewVault')} <ChevronRight size={15} data-flip="rtl" />
          </Link>
        </div>
        {vault.active ? (
          <>
            <div className="vault-overview__stats">
              <div className="vault-stat"><span>{t('vault.totalValue')}</span><b>{usd(vault.totalValue)}</b></div>
              <div className="vault-stat">
                <span>{t('vault.roi')}</span>
                <b className="sv-up">{usd(vault.roiAccrued)} <small>({pct(vault.roiPct)})</small></b>
              </div>
              <div className="vault-stat"><span>{t('vault.lockPeriod')}</span><b>{vault.nearest?.months} {t('vault.months')}</b></div>
              <div className="vault-stat">
                <span>{t('vault.countdown')}</span>
                <VaultCountdown iso={vault.nearest?.unlockAt} ar={ar} />
              </div>
            </div>
            <div className="vault-progress">
              <div className="sv-row" style={{ justifyContent: 'space-between', fontSize: '0.82rem' }}>
                <span className="sv-muted">{t('vault.unlock')} · {dateShort(vault.nearest?.unlockAt)}</span>
                <span className="sv-muted">{num(vault.nearest?.elapsedPct)}%</span>
              </div>
              <div className="sv-meter" style={{ marginTop: 6 }}>
                <div className="sv-meter__fill" style={{ width: `${Math.min(100, vault.nearest?.elapsedPct || 0)}%` }} />
              </div>
            </div>
          </>
        ) : (
          <div className="vault-overview__empty">
            <Lock size={18} />
            <span className="sv-muted">{t('vault.emptyHint')}</span>
            <Link to="/shop" className="sv-btn sv-btn--outline sv-btn--sm">{ar ? 'تصفّح المتجر' : 'Browse shop'}</Link>
          </div>
        )}
      </div>

      <div className="sv-grid sv-grid--2">
        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'لمحة عن السوق' : 'Market snapshot'}</h3>
              <p className="sv-muted">{ar ? 'السعر الإرشادي العالمي' : 'Indicative global spot'}</p>
            </div>
            <span className="sv-badge">{market.updatedAt ? dateShort(market.updatedAt) : '—'}</span>
          </div>
          {[['gold', ar ? 'الذهب' : 'Gold'], ['silver', ar ? 'الفضة' : 'Silver']].map(([key, label]) => {
            const m = market[key];
            if (!m) return null;
            const up = (m.changePct || 0) >= 0;
            return (
              <div className="wallet-row" key={key}>
                <span className="sv-row" style={{ gap: 10 }}>
                  <Coin size={18} />
                  <span><b>{label}</b> <span className="sv-muted">· {m.code}</span></span>
                </span>
                <span className="sv-row" style={{ gap: 12 }}>
                  <span className="sv-num sv-price">{usd(m.price)}</span>
                  <span className={up ? 'sv-up' : 'sv-down'}>{pct(m.changePct)}</span>
                </span>
              </div>
            );
          })}
        </div>

        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{t('account.verification')}</h3>
              <p className="sv-muted">{ar ? 'حالة التحقق من الهوية' : 'Identity verification status'}</p>
            </div>
            {verified ? (
              <span className="sv-badge sv-badge--ok"><Check size={13} /> {t('account.verified')}</span>
            ) : (
              <span className="sv-badge sv-badge--warn"><Shield size={13} /> {t('account.unverified')}</span>
            )}
          </div>
          <p className="sv-muted">
            {verified
              ? (ar ? 'تم التحقق من هويتك عبر مزوّد الهوية، ويمكنك إتمام الطلبات بسرعة.' : 'Your identity is verified via the identity provider, so you can check out faster.')
              : (ar ? 'أكمل التحقق من الهوية لتفعيل مزايا إضافية.' : 'Complete identity verification to unlock additional features.')}
          </p>
          <Link to="/account/settings" className="sv-btn sv-btn--outline sv-btn--sm">
            {ar ? 'إدارة التحقق' : 'Manage verification'} <ChevronRight size={16} data-flip="rtl" />
          </Link>
        </div>
      </div>

      <div className="sv-card">
        <div className="settings-card__head">
          <div><h3>{t('account.recent')}</h3></div>
          <Link to="/account/orders" className="sv-btn sv-btn--ghost sv-btn--sm">
            {t('common.viewAll')} <ChevronRight size={15} data-flip="rtl" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="account-empty">
            <div className="sv-empty-illustration"><Bar size={30} /></div>
            <p>{t('common.empty')}</p>
            <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">{ar ? 'تصفّح المتجر' : 'Browse shop'}</Link>
          </div>
        ) : (
          <div className="account-list">
            {recent.map((o) => {
              const s = statusBadge(o, ar);
              return (
                <div className="account-list__item" key={o.id}>
                  <div>
                    <b>{o.id}</b>
                    <div className="sv-muted" style={{ fontSize: '0.82rem' }}>
                      {dateShort(o.createdAt)} · {o.items?.length || 0} {ar ? 'عنصر' : 'items'}
                    </div>
                  </div>
                  <div className="sv-row sv-row--wrap" style={{ gap: 14 }}>
                    <span className="sv-num sv-price">{usd(o.total)}</span>
                    <span className={`sv-badge ${s.cls}`}>
                      <span className={`status-dot status-dot--${s.dot}`} /> {s.label}
                    </span>
                    <Link to={`/account/orders/${o.id}`} className="sv-btn sv-btn--outline sv-btn--sm" aria-label={t('common.viewDetails')}>
                      <ChevronRight size={16} data-flip="rtl" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
