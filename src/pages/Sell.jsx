import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { getSellQuote } from '../lib/api.js';
import PageHead from '../components/PageHead.jsx';
import { usd, pctRaw, grams } from '../lib/format.js';
import { PRODUCTS, BUSINESS } from '../../data/catalog.js';
import { Trend, Scale, Shield, Info, Check, ArrowRight, Wallet } from '../components/ui/Icon.jsx';

export default function Sell() {
  const { t, lang } = useI18n();

  const [metal, setMetal] = useState('gold');
  const [productId, setProductId] = useState(() => PRODUCTS.find((p) => p.metal === 'gold')?.id || '');
  const [qty, setQty] = useState('1');
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const options = useMemo(() => PRODUCTS.filter((p) => p.metal === metal), [metal]);

  const onMetal = (m) => {
    setMetal(m);
    setProductId(PRODUCTS.find((p) => p.metal === m)?.id || '');
    setQuote(null);
    setError('');
  };

  const onQuote = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const n = Math.max(1, Math.floor(Number(qty) || 1));
      const res = await getSellQuote([{ id: productId, qty: n }]);
      setQuote(res);
    } catch (err) {
      setError(err?.message || (lang === 'ar-SA' ? 'تعذّر إنشاء التقدير. حاول مرة أخرى.' : 'Could not build the estimate. Please try again.'));
      setQuote(null);
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    lang === 'ar-SA' ? 'اختر المعدن والمنتج والكمية للحصول على تقدير.' : 'Pick the metal, product and quantity to get an estimate.',
    lang === 'ar-SA' ? 'يُحسب التقدير من السعر الإرشادي مع خصم إعادة شراء بنسبة ٥٪.' : 'The estimate is computed from indicative spot with a 5% buyback adjustment.',
    lang === 'ar-SA' ? 'تحقق من بلوغ الحد الأدنى للبيع البالغ ١٠٬٠٠٠ دولار.' : 'Confirm the $10,000 sell minimum is met.',
    lang === 'ar-SA' ? 'يخضع إنشاء طلب البيع للمراجعة قبل التنفيذ.' : 'Sell-order creation is subject to review before execution.',
  ];

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('common.indicative')}
        title={t('nav.sell')}
        lead={lang === 'ar-SA'
          ? 'احصل على تقدير توضيحي لإعادة شراء سبائكك بعد خصم شفّاف، مع حد أدنى واضح للبيع.'
          : 'Get an illustrative buyback estimate for your bullion after a transparent adjustment, with a clear sell minimum.'}
        crumbs={[{ label: t('nav.sell') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            {/* Form */}
            <div className="sv-card">
              <div className="route-title-row" style={{ marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{lang === 'ar-SA' ? 'تقدير إعادة الشراء' : 'Buyback estimate'}</h2>
                <span className="sv-badge"><Trend size={14} /> {lang === 'ar-SA' ? '٥٪ خصم' : '5% adjustment'}</span>
              </div>

              <form onSubmit={onQuote}>
                <div className="sv-field">
                  <label className="sv-label">{lang === 'ar-SA' ? 'المعدن' : 'Metal'}</label>
                  <div className="sv-segmented" role="tablist" aria-label="Metal">
                    <button type="button" className={metal === 'gold' ? 'is-active' : ''} onClick={() => onMetal('gold')}>{t('nav.gold')}</button>
                    <button type="button" className={metal === 'silver' ? 'is-active' : ''} onClick={() => onMetal('silver')}>{t('nav.silver')}</button>
                  </div>
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="sell-product">{lang === 'ar-SA' ? 'المنتج' : 'Product'}</label>
                  <select id="sell-product" className="sv-select" value={productId} onChange={(e) => { setProductId(e.target.value); setQuote(null); }}>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {lang === 'ar-SA' ? p.name.ar : p.name.en} · {grams(p.weightG)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sv-field">
                  <label className="sv-label" htmlFor="sell-qty">{t('common.qty')}</label>
                  <input
                    id="sell-qty"
                    className="sv-input"
                    type="number"
                    min="1"
                    step="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    inputMode="numeric"
                  />
                </div>

                {error && <p className="sv-error" role="alert">{error}</p>}

                <button type="submit" className="sv-btn sv-btn--primary sv-btn--block" disabled={loading || !productId}>
                  {loading ? t('common.loading') : (lang === 'ar-SA' ? 'احسب التقدير' : 'Get estimate')}
                </button>
              </form>

              <div className="sv-notice sv-notice--warn" style={{ marginTop: 18 }}>
                <Shield size={18} />
                <span>
                  {lang === 'ar-SA'
                    ? 'إنشاء طلبات البيع معطّل افتراضياً ولا يمكن تفعيله إلا عند ضبط SELL_WORKFLOW_ENABLED و IDENTITY_PROVIDER_ENABLED. التقدير إرشادي وغير قابل للتنفيذ.'
                    : 'Sell-order creation is disabled by default and available only when SELL_WORKFLOW_ENABLED and IDENTITY_PROVIDER_ENABLED are set. The estimate is not an executable offer.'}
                </span>
              </div>
            </div>

            {/* Result */}
            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <h3 style={{ marginTop: 0, fontSize: '1.1rem' }}>{lang === 'ar-SA' ? 'ملخّص التقدير' : 'Estimate summary'}</h3>

                {!quote ? (
                  <div className="sv-center" style={{ padding: '20px 0' }}>
                    <span className="sv-empty-illustration"><Scale size={28} /></span>
                    <p className="sv-muted" style={{ margin: 0 }}>
                      {lang === 'ar-SA' ? 'احسب التقدير لعرض النتائج هنا.' : 'Get an estimate to see results here.'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="sv-table-wrap" style={{ marginTop: 6 }}>
                      <table className="sv-table">
                        <thead>
                          <tr>
                            <th>{t('common.order')}</th>
                            <th className="num">{lang === 'ar-SA' ? 'إجمالي' : 'Gross'}</th>
                            <th className="num">{lang === 'ar-SA' ? 'صافي' : 'Net'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {quote.lines.map((l) => (
                            <tr key={l.id}>
                              <td>
                                <strong>{lang === 'ar-SA' ? l.name.ar : l.name.en}</strong>
                                <div className="sv-muted" style={{ fontSize: '0.76rem' }}>{l.qty} × {t('common.qty')}</div>
                              </td>
                              <td className="num sv-num sv-muted">{usd(l.grossValue)}</td>
                              <td className="num sv-num">{usd(l.netValue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="checkout-summary" style={{ marginTop: 12 }}>
                      <div className="checkout-summary__line">
                        <span>{lang === 'ar-SA' ? 'خصم إعادة الشراء' : 'Buyback adjustment'}</span>
                        <b>{pctRaw(quote.adjustmentPct)}</b>
                      </div>
                      <div className="checkout-summary__line checkout-summary__line--total">
                        <span>{t('common.total')}</span>
                        <b>{usd(quote.total)}</b>
                      </div>
                    </div>

                    <div className={`sv-notice ${quote.meetsMinimum ? 'sv-notice--gold' : 'sv-notice--warn'}`} style={{ marginTop: 12 }}>
                      {quote.meetsMinimum ? <Check size={18} /> : <Info size={18} />}
                      <span>
                        {quote.meetsMinimum
                          ? (lang === 'ar-SA' ? `تم بلوغ الحد الأدنى للبيع (${usd(quote.minimum)}).` : `Sell minimum met (${usd(quote.minimum)}).`)
                          : (lang === 'ar-SA' ? `الحد الأدنى للبيع ${usd(quote.minimum)} — التقدير أقل من ذلك.` : `Sell minimum is ${usd(quote.minimum)} — this estimate is below it.`)}
                      </span>
                    </div>

                    <button type="button" className="sv-btn sv-btn--outline sv-btn--block" disabled style={{ marginTop: 14, opacity: 0.6, cursor: 'not-allowed' }}>
                      <Wallet size={17} /> {lang === 'ar-SA' ? 'إنشاء طلب بيع (معطّل)' : 'Create sell order (disabled)'}
                    </button>
                  </>
                )}
              </div>
            </aside>
          </div>

          {/* Steps */}
          <div className="sell-steps" style={{ marginTop: 32 }}>
            {steps.map((s, i) => (
              <div key={i} className="sell-step">
                <p style={{ margin: 0, fontSize: '0.92rem' }}>{s}</p>
              </div>
            ))}
          </div>

          <div className="sv-notice" style={{ marginTop: 20 }}>
            <Info size={18} />
            <span>{t('common.currencyNote')} · {t('prices.disclaimer')} {lang === 'ar-SA' ? 'حد البيع الأدنى' : 'Sell minimum'} {usd(BUSINESS.sellMinimumUsd)}.</span>
          </div>

          <div className="sv-row" style={{ marginTop: 18 }}>
            <Link to="/prices" className="sv-btn sv-btn--ghost">{t('nav.prices')} <ArrowRight size={17} data-flip="rtl" /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
