import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountVault } from '../../lib/api.js';
import { usd, num, pct, dateShort } from '../../lib/format.js';
import { Vault as VaultIcon, Coin, Lock, Shield, ArrowRight, Trend } from '../../components/ui/Icon.jsx';

// A live countdown broken into days / hours / minutes / seconds until a target.
function useCountdown(targetIso) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const target = targetIso ? new Date(targetIso).getTime() : 0;
  const diff = Math.max(0, target - now);
  const total = Math.floor(diff / 1000);
  return {
    done: diff <= 0,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function Countdown({ iso, ar, doneLabel }) {
  const c = useCountdown(iso);
  if (c.done) return <span className="sv-badge sv-badge--ok">{doneLabel}</span>;
  return (
    <div className="vault-countdown" aria-label="countdown">
      <span className="vault-countdown__unit"><b>{c.days}</b><span>{ar ? 'يوم' : 'days'}</span></span>
      <span className="vault-countdown__sep">:</span>
      <span className="vault-countdown__unit"><b>{pad(c.hours)}</b><span>{ar ? 'ساعة' : 'hrs'}</span></span>
      <span className="vault-countdown__sep">:</span>
      <span className="vault-countdown__unit"><b>{pad(c.minutes)}</b><span>{ar ? 'دقيقة' : 'min'}</span></span>
      <span className="vault-countdown__sep">:</span>
      <span className="vault-countdown__unit"><b>{pad(c.seconds)}</b><span>{ar ? 'ثانية' : 'sec'}</span></span>
    </div>
  );
}

function HoldingCard({ h, ar, t }) {
  const up = h.roiAccrued >= 0;
  return (
    <div className="sv-card vault-card">
      <div className="vault-card__head">
        <div>
          <div className="sv-row" style={{ gap: 10, alignItems: 'center' }}>
            <VaultIcon size={20} />
            <b style={{ fontFamily: 'var(--serif)', fontSize: '1.1rem' }}>{h.orderId}</b>
          </div>
          <div className="sv-muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
            {t('vault.started')} {dateShort(h.startedAt)} · {h.months} {t('vault.months')}
          </div>
        </div>
        <span className={`sv-badge ${h.unlocked ? 'sv-badge--ok' : 'sv-badge--warn'}`}>
          <Lock size={13} /> {h.unlocked ? t('vault.unlocked') : t('vault.locked')}
        </span>
      </div>

      <div className="vault-card__stats">
        <div className="vault-stat">
          <span>{t('vault.totalValue')}</span>
          <b>{usd(h.totalValue)}</b>
        </div>
        <div className="vault-stat">
          <span>{t('vault.liveValue')}</span>
          <b>{usd(h.liveValue)}</b>
        </div>
        <div className="vault-stat">
          <span>{t('vault.principal')}</span>
          <b>{usd(h.principal)}</b>
        </div>
        <div className="vault-stat">
          <span>{t('vault.roi')}</span>
          <b className={up ? 'sv-up' : 'sv-down'}>
            {usd(h.roiAccrued)} <small>({pct(h.roiPct)})</small>
          </b>
        </div>
      </div>

      <div className="vault-meta">
        <div>
          <span className="sv-muted">{t('vault.lockPeriod')}</span>
          <b>{h.months} {t('vault.months')}</b>
        </div>
        <div>
          <span className="sv-muted">{t('vault.unlock')}</span>
          <b>{dateShort(h.unlockAt)}</b>
        </div>
        <div>
          <span className="sv-muted">{t('vault.countdown')}</span>
          <Countdown iso={h.unlockAt} ar={ar} doneLabel={t('vault.unlocked')} />
        </div>
      </div>

      <div className="vault-progress">
        <div className="sv-row" style={{ justifyContent: 'space-between', fontSize: '0.82rem' }}>
          <span className="sv-muted">{t('vault.progress')}</span>
          <span className="sv-muted">
            {h.daysElapsed} {t('vault.termOf')} {h.daysTerm} {ar ? 'يوم' : 'days'} · {num(h.elapsedPct)}%
          </span>
        </div>
        <div className="sv-meter" style={{ marginTop: 6 }}>
          <div className="sv-meter__fill" style={{ width: `${Math.min(100, h.elapsedPct)}%` }} />
        </div>
      </div>

      <div className="vault-metals">
        {['gold', 'silver'].map((m) => {
          const mv = h.metals[m];
          if (!mv || !mv.weightG) return null;
          const label = m === 'gold' ? t('vault.metalGold') : t('vault.metalSilver');
          return (
            <div className="vault-metal" key={m}>
              <span className="sv-row" style={{ gap: 8 }}>
                <Coin size={16} /> <b>{label}</b>
              </span>
              <span className="sv-muted">{num(mv.weightG)} {t('vault.grams')}</span>
              <span className="sv-num">{usd(mv.liveValue)}</span>
            </div>
          );
        })}
        <div className="vault-metal vault-metal--spot">
          <span className="sv-row" style={{ gap: 8 }}><Trend size={16} /> <span>{t('vault.spotNow')}</span></span>
          <span className="sv-muted">{ar ? 'ذهب' : 'Gold'} {usd(h.spot.gold)} / oz</span>
          <span className="sv-muted">{ar ? 'فضة' : 'Silver'} {usd(h.spot.silver)} / oz</span>
        </div>
      </div>
    </div>
  );
}

export default function Vault() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Poll so live spot value and accruing ROI keep moving while the page is open.
  useEffect(() => {
    let active = true;
    const load = () =>
      getAccountVault()
        .then((d) => active && setData(d))
        .catch(() => active && setData({ summary: { active: 0 }, holdings: [], pending: [] }))
        .finally(() => active && setLoading(false));
    load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const summary = data?.summary || {};
  const holdings = data?.holdings || [];
  const pending = data?.pending || [];

  if (loading) {
    return (
      <>
        <header className="account-content__head">
          <div><h1>{t('vault.title')}</h1></div>
        </header>
        <div className="account-hero">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="sv-skeleton" style={{ height: 92 }} />
          ))}
        </div>
        <div className="sv-card sv-skeleton" style={{ height: 240 }} />
      </>
    );
  }

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('vault.title')}</h1>
          <p className="sv-muted">{t('vault.subtitle')}</p>
        </div>
        <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">
          {ar ? 'تصفّح المتجر' : 'Browse shop'} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      <div className="account-hero">
        <div className="account-stat"><b>{num(summary.active || 0)}</b><span>{t('vault.active')}</span></div>
        <div className="account-stat"><b>{usd(summary.totalValue || 0)}</b><span>{t('vault.totalValue')}</span></div>
        <div className="account-stat"><b>{usd(summary.principal || 0)}</b><span>{t('vault.principal')}</span></div>
        <div className="account-stat"><b>{usd(summary.roiAccrued || 0)}</b><span>{t('vault.roi')}</span></div>
      </div>

      {holdings.length === 0 && pending.length === 0 && (
        <div className="sv-card">
          <div className="account-empty">
            <div className="sv-empty-illustration"><VaultIcon size={30} /></div>
            <h3>{t('vault.empty')}</h3>
            <p>{t('vault.emptyHint')}</p>
            <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">{ar ? 'تصفّح المتجر' : 'Browse shop'}</Link>
          </div>
        </div>
      )}

      {holdings.map((h) => (
        <HoldingCard key={h.orderId} h={h} ar={ar} t={t} />
      ))}

      {pending.length > 0 && (
        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{t('vault.pendingApproval')}</h3>
              <p className="sv-muted">{t('vault.pendingHint')}</p>
            </div>
            <span className="sv-badge sv-badge--warn"><Shield size={13} /> {pending.length}</span>
          </div>
          <div className="account-list">
            {pending.map((o) => (
              <div className="account-list__item" key={o.id}>
                <div>
                  <b>{o.id}</b>
                  <div className="sv-muted" style={{ fontSize: '0.82rem' }}>
                    {dateShort(o.createdAt)} · {o.vaultPlan?.months || '—'} {t('vault.months')}
                  </div>
                </div>
                <span className="sv-num sv-price">{usd(o.total)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="sv-muted" style={{ fontSize: '0.8rem' }}>{t('vault.liveNote')}</p>
    </>
  );
}
