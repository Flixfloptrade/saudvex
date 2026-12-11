import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { getAccountTax, getAccountTaxYear, taxStatementPdfUrl } from '../../lib/api.js';
import { usd, grams, dateShort } from '../../lib/format.js';
import { Doc, ArrowRight, Info, Shield, Scale, Lock, Coin, Bar } from '../../components/ui/Icon.jsx';

function Stat({ label, value, sub, tone }) {
  return (
    <div className="account-stat">
      <b className={tone || ''}>{value}</b>
      <span>{label}</span>
      {sub ? <small className="sv-muted">{sub}</small> : null}
    </div>
  );
}

export default function TaxStatements() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  const [overview, setOverview] = useState(null);
  const [year, setYear] = useState(null);
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingYear, setLoadingYear] = useState(false);

  useEffect(() => {
    let active = true;
    getAccountTax()
      .then((d) => {
        if (!active) return;
        setOverview(d);
        setYear(d.years?.[0] ?? null);
      })
      .catch(() => active && setOverview({ years: [], summaries: [], documents: [] }))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (year == null) return;
    let active = true;
    setLoadingYear(true);
    getAccountTaxYear(year)
      .then((d) => active && setStatement(d.statement))
      .catch(() => active && setStatement(null))
      .finally(() => active && setLoadingYear(false));
    return () => {
      active = false;
    };
  }, [year]);

  const years = overview?.years || [];

  if (loading) {
    return (
      <>
        <header className="account-content__head"><div><h1>{t('tax.title')}</h1></div></header>
        <div className="account-hero">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="sv-skeleton" style={{ height: 92 }} />)}
        </div>
        <div className="sv-card sv-skeleton" style={{ height: 240 }} />
      </>
    );
  }

  const p = statement?.purchases;
  const s = statement?.sales;
  const r = statement?.realized;
  const f = statement?.fees;
  const net = r?.net ?? 0;

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('tax.title')}</h1>
          <p className="sv-muted">{t('tax.subtitle')}</p>
        </div>
        {years.length > 0 && (
          <label className="tax-year-select">
            <span>{t('tax.year')}</span>
            <select value={year ?? ''} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        )}
      </header>

      {years.length === 0 ? (
        <div className="sv-card">
          <div className="account-empty">
            <div className="sv-empty-illustration"><Doc size={30} /></div>
            <h3>{t('tax.empty')}</h3>
            <p>{t('tax.emptyHint')}</p>
            <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">
              {ar ? 'تصفّح المتجر' : 'Browse shop'} <ArrowRight size={16} data-flip="rtl" />
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="account-hero">
            <Stat label={t('tax.purchases')} value={usd(p?.total || 0)} sub={`${t('tax.gold')} ${usd(p?.gold.amount || 0)} · ${t('tax.silver')} ${usd(p?.silver.amount || 0)}`} />
            <Stat label={t('tax.proceeds')} value={usd(s?.total.proceeds || 0)} />
            <Stat label={t('tax.realized')} value={usd(net)} tone={net >= 0 ? 'sv-up' : 'sv-down'} sub={`${t('tax.shortTerm')} ${usd(r?.shortTerm || 0)} · ${t('tax.longTerm')} ${usd(r?.longTerm || 0)}`} />
            <Stat label={t('tax.fees')} value={usd(f?.total || 0)} />
          </div>

          <div className="sv-row sv-row--wrap" style={{ gap: 12, alignItems: 'center' }}>
            <span className="sv-badge sv-badge--mute"><Scale size={13} /> {t('tax.method')}: {statement?.method || overview?.method || 'FIFO'}</span>
            <a className="sv-btn sv-btn--primary sv-btn--sm" href={taxStatementPdfUrl(year)}>
              <Doc size={15} /> {t('tax.download')}
            </a>
          </div>

          {loadingYear || !statement ? (
            <div className="sv-card sv-skeleton" style={{ height: 200 }} />
          ) : (
            <>
              <div className="sv-grid sv-grid--2">
                {/* Purchases */}
                <div className="sv-card tax-card">
                  <div className="settings-card__head">
                    <h3><Coin size={17} /> {t('tax.purchases')}</h3>
                  </div>
                  <div className="tax-rows">
                    <div className="tax-row">
                      <span>{t('tax.gold')}</span>
                      <span className="sv-muted">{grams(p.gold.weightG)}</span>
                      <b className="sv-num">{usd(p.gold.amount)}</b>
                    </div>
                    <div className="tax-row">
                      <span>{t('tax.silver')}</span>
                      <span className="sv-muted">{grams(p.silver.weightG)}</span>
                      <b className="sv-num">{usd(p.silver.amount)}</b>
                    </div>
                    <div className="tax-row tax-row--total">
                      <span>{t('tax.total')}</span>
                      <span />
                      <b className="sv-num">{usd(p.total)}</b>
                    </div>
                  </div>
                </div>

                {/* Realized gains */}
                <div className="sv-card tax-card">
                  <div className="settings-card__head">
                    <h3><Bar size={17} /> {t('tax.realized')}</h3>
                  </div>
                  <div className="tax-rows">
                    <div className="tax-row"><span>{t('tax.proceeds')}</span><span /><b className="sv-num">{usd(s.total.proceeds)}</b></div>
                    <div className="tax-row"><span>{t('tax.costBasis')}</span><span /><b className="sv-num">{usd(s.total.costBasis)}</b></div>
                    <div className="tax-row"><span>{t('tax.shortTerm')}</span><span /><b className="sv-num">{usd(r.shortTerm)}</b></div>
                    <div className="tax-row"><span>{t('tax.longTerm')}</span><span /><b className="sv-num">{usd(r.longTerm)}</b></div>
                    <div className="tax-row tax-row--total">
                      <span>{t('tax.realized')}</span><span />
                      <b className={`sv-num ${net >= 0 ? 'sv-up' : 'sv-down'}`}>{usd(net)}</b>
                    </div>
                  </div>
                  {(s.gold.pending || s.silver.pending) ? (
                    <p className="sv-muted tax-note" style={{ fontSize: '0.78rem' }}>{t('tax.pendingSales')}</p>
                  ) : null}
                </div>

                {/* Fees */}
                <div className="sv-card tax-card">
                  <div className="settings-card__head">
                    <h3><Lock size={17} /> {t('tax.fees')}</h3>
                  </div>
                  <div className="tax-rows">
                    <div className="tax-row"><span>{t('tax.storageFees')}</span><span /><b className="sv-num">{usd(f.storage)}</b></div>
                    <div className="tax-row"><span>{t('tax.deliveryFees')}</span><span /><b className="sv-num">{usd(f.delivery)}</b></div>
                    <div className="tax-row"><span>{t('tax.salesTax')}</span><span /><b className="sv-num">{usd(f.salesTax)}</b></div>
                    <div className="tax-row tax-row--total"><span>{t('tax.total')}</span><span /><b className="sv-num">{usd(f.total)}</b></div>
                  </div>
                </div>

                {/* IRS documents */}
                <div className="sv-card tax-card">
                  <div className="settings-card__head">
                    <h3><Shield size={17} /> {t('tax.irsDocs')}</h3>
                  </div>
                  {statement.documents.length ? (
                    <div className="tax-rows">
                      {statement.documents.map((d) => (
                        <div className="tax-row" key={d.id}>
                          <span><b>{d.formType}</b> · {d.title}</span>
                          <span />
                          <span className="sv-badge sv-badge--ok">{dateShort(d.publishedAt)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="sv-notice tax-note">
                      <Info size={16} />
                      <div>
                        <div>{t('tax.irsNone')}</div>
                        <div className="sv-muted" style={{ fontSize: '0.78rem' }}>{t('tax.irsCondition')}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Statement history */}
              <div className="sv-card">
                <div className="settings-card__head">
                  <h3>{t('tax.history')}</h3>
                </div>
                <div className="account-list">
                  {years.map((y) => (
                    <div className="account-list__item" key={y}>
                      <div className="sv-row" style={{ gap: 14 }}>
                        <span className="sv-avatar"><Doc size={18} /></span>
                        <div>
                          <b>{t('tax.year')} {y}</b>
                          <div className="sv-muted" style={{ fontSize: '0.82rem' }}>{t('tax.method')}: {overview?.method || 'FIFO'}</div>
                        </div>
                      </div>
                      <div className="sv-row sv-row--wrap" style={{ gap: 10 }}>
                        <button type="button" className="sv-btn sv-btn--ghost sv-btn--sm" onClick={() => setYear(y)}>{ar ? 'عرض' : 'View'}</button>
                        <a className="sv-btn sv-btn--outline sv-btn--sm" href={taxStatementPdfUrl(y)}><Doc size={15} /> PDF</a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transaction detail */}
              <div className="sv-card">
                <div className="settings-card__head">
                  <h3>{t('tax.transactions')}</h3>
                  <span className="sv-muted" style={{ fontSize: '0.82rem' }}>{statement.transactions.length}</span>
                </div>
                {statement.transactions.length ? (
                  <div className="sv-table-wrap">
                    <table className="sv-table">
                      <thead>
                        <tr>
                          <th>{t('tax.date')}</th>
                          <th>{t('tax.type')}</th>
                          <th>{t('tax.ref')}</th>
                          <th>{t('tax.metal')}</th>
                          <th className="num">{t('tax.amount')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {statement.transactions.map((txn, i) => (
                          <tr key={`${txn.ref}-${i}`}>
                            <td className="sv-muted">{dateShort(txn.date)}</td>
                            <td>
                              <span className={`sv-badge ${txn.type === 'purchase' ? 'sv-badge--mute' : 'sv-badge--ok'}`}>
                                {txn.type === 'purchase' ? t('tax.purchase') : t('tax.sale')}
                              </span>
                            </td>
                            <td className="sv-num">{txn.ref}</td>
                            <td className="sv-muted">{txn.metal === 'gold' ? t('tax.gold') : t('tax.silver')}</td>
                            <td className="num sv-price">{usd(txn.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="sv-muted" style={{ margin: 0 }}>{t('tax.emptyHint')}</p>
                )}
              </div>
            </>
          )}

          <p className="sv-muted tax-disclaimer" style={{ fontSize: '0.8rem' }}>
            <Info size={14} /> {statement?.disclaimer || t('tax.disclaimer')}
          </p>
        </>
      )}
    </>
  );
}
