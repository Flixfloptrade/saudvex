import { useMemo, useState } from 'react';
import { useI18n } from '../context/LanguageContext.jsx';
import { usePrices } from '../hooks/usePrices.js';
import PageHead from '../components/PageHead.jsx';
import { usd, grams, num, pctRaw } from '../lib/format.js';
import { BUSINESS } from '../../data/catalog.js';
import { Scale, Info, Vault, Truck, Refresh } from '../components/ui/Icon.jsx';

const OZ_IN_G = 31.1034768;
const PREMIUM = { gold: 0.06, silver: 0.2 };

export default function Calculator() {
  const { t, lang } = useI18n();
  const { prices, loading } = usePrices(5000);

  const [metal, setMetal] = useState('gold');
  const [mode, setMode] = useState('usd');
  const [custody, setCustody] = useState('vault');
  const [value, setValue] = useState('10000');

  const spot = prices?.metals?.[metal === 'gold' ? 'XAU' : 'XAG']?.price || 0;
  const perGram = spot / OZ_IN_G;
  const premiumPct = PREMIUM[metal];
  const fee = custody === 'vault' ? BUSINESS.vaultFeeUsd : BUSINESS.deliveryFeeUsd;

  const calc = useMemo(() => {
    const v = Math.max(0, Number(value) || 0);
    const spotValue = mode === 'grams' ? (perGram ? v * perGram : 0) : v;
    const g = mode === 'grams' ? v : perGram ? v / perGram : 0;
    const premium = spotValue * premiumPct;
    const subtotal = spotValue + premium;
    const tax = subtotal * BUSINESS.taxRate;
    const total = subtotal + fee + tax;
    return { spotValue, g, premium, subtotal, tax, total };
  }, [value, mode, perGram, premiumPct, fee]);

  const modeLabel = (m) => (m === 'grams'
    ? (lang === 'ar-SA' ? 'بالجرامات' : 'Grams')
    : (lang === 'ar-SA' ? 'بالدولار' : 'USD'));

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('common.indicative')}
        title={t('nav.calculator')}
        lead={lang === 'ar-SA'
          ? 'قدّر قيمة سبائكك باستخدام السعر الفوري المباشر، مع العلاوة والرسوم وتقدير الضريبة. الأرقام إرشادية فقط.'
          : 'Estimate your bullion using live indicative spot, plus premium, fees and a tax estimate. Figures are indicative only.'}
        crumbs={[{ label: t('nav.calculator') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            {/* Inputs */}
            <div className="sv-card">
              <div className="sv-field">
                <label className="sv-label">{lang === 'ar-SA' ? 'المعدن' : 'Metal'}</label>
                <div className="sv-segmented" role="tablist" aria-label="Metal">
                  <button type="button" className={metal === 'gold' ? 'is-active' : ''} onClick={() => setMetal('gold')}>
                    {lang === 'ar-SA' ? 'الذهب (XAU)' : 'Gold (XAU)'}
                  </button>
                  <button type="button" className={metal === 'silver' ? 'is-active' : ''} onClick={() => setMetal('silver')}>
                    {lang === 'ar-SA' ? 'الفضة (XAG)' : 'Silver (XAG)'}
                  </button>
                </div>
              </div>

              <div className="sv-field">
                <label className="sv-label">{lang === 'ar-SA' ? 'طريقة الإدخال' : 'Input by'}</label>
                <div className="sv-segmented" role="tablist" aria-label="Input mode">
                  <button type="button" className={mode === 'grams' ? 'is-active' : ''} onClick={() => setMode('grams')}>{modeLabel('grams')}</button>
                  <button type="button" className={mode === 'usd' ? 'is-active' : ''} onClick={() => setMode('usd')}>{modeLabel('usd')}</button>
                </div>
              </div>

              <div className="sv-field">
                <label className="sv-label" htmlFor="calc-value">
                  {mode === 'grams'
                    ? (lang === 'ar-SA' ? 'الوزن (جرام)' : 'Weight (grams)')
                    : (lang === 'ar-SA' ? 'قيمة المعدن (دولار)' : 'Metal value (USD)')}
                </label>
                <input
                  id="calc-value"
                  className="sv-input"
                  type="number"
                  min="0"
                  step={mode === 'grams' ? '0.1' : '100'}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  inputMode="decimal"
                />
                <span className="sv-hint">
                  {mode === 'grams'
                    ? (lang === 'ar-SA' ? 'أدخل الوزن بالجرامات.' : 'Enter the weight in grams.')
                    : (lang === 'ar-SA' ? 'تُضاف العلاوة والرسوم والضريبة فوق قيمة المعدن.' : 'Premium, fees and tax are added on top of the metal value.')}
                </span>
              </div>

              <div className="sv-field" style={{ marginBottom: 0 }}>
                <label className="sv-label">{t('checkout.custody.title')}</label>
                <div className="sv-segmented" role="tablist" aria-label="Custody">
                  <button type="button" className={custody === 'vault' ? 'is-active' : ''} onClick={() => setCustody('vault')}>
                    <Vault size={15} /> {t('common.vault')}
                  </button>
                  <button type="button" className={custody === 'delivery' ? 'is-active' : ''} onClick={() => setCustody('delivery')}>
                    <Truck size={15} /> {t('common.delivery')}
                  </button>
                </div>
              </div>

              <div className="sv-notice sv-notice--gold" style={{ marginTop: 18 }}>
                <Info size={18} />
                <span>{t('prices.disclaimer')}</span>
              </div>
            </div>

            {/* Results */}
            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <div className="sv-row sv-row--between" style={{ alignItems: 'baseline' }}>
                  <span className="sv-eyebrow">{lang === 'ar-SA' ? 'تقدير' : 'Estimate'}</span>
                  <span className="sv-muted" style={{ fontSize: '0.78rem', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                    <Refresh size={14} /> {loading ? t('common.loading') : usd(spot)} / {t('prices.perOz')}
                  </span>
                </div>

                <dl className="sv-keyvalue" style={{ marginTop: 12 }}>
                  <dt>{lang === 'ar-SA' ? 'السعر للجرام' : 'Price per gram'}</dt>
                  <dd className="sv-num">{perGram ? usd(perGram) : '—'}</dd>
                  <dt>{lang === 'ar-SA' ? 'الوزن التقريبي' : 'Approx. weight'}</dt>
                  <dd className="sv-num">{grams(calc.g)}</dd>
                </dl>

                <hr className="sv-divider" />

                <div className="checkout-summary">
                  <div className="checkout-summary__line">
                    <span>{lang === 'ar-SA' ? 'قيمة المعدن' : 'Metal value'}</span>
                    <b>{usd(calc.spotValue)}</b>
                  </div>
                  <div className="checkout-summary__line">
                    <span>{t('product.premium')} ({pctRaw(premiumPct)})</span>
                    <b>{usd(calc.premium)}</b>
                  </div>
                  <div className="checkout-summary__line">
                    <span>{t('common.fees')} ({custody === 'vault' ? t('common.vault') : t('common.delivery')})</span>
                    <b>{usd(fee)}</b>
                  </div>
                  <div className="checkout-summary__line">
                    <span>{t('common.tax')} ({(BUSINESS.taxRate * 100).toFixed(0)}%)</span>
                    <b>{usd(calc.tax)}</b>
                  </div>
                  <div className="checkout-summary__line checkout-summary__line--total">
                    <span>{t('common.total')}</span>
                    <b>{usd(calc.total)}</b>
                  </div>
                </div>

                <p className="sv-hint" style={{ marginTop: 12, display: 'inline-flex', gap: 6 }}>
                  <Scale size={13} style={{ verticalAlign: '-2px' }} />
                  {lang === 'ar-SA'
                    ? `مرجع إرشادي فقط — ليست عرض سعر قابل للتنفيذ. العلاوة توضيحية (${num(OZ_IN_G)} جرام للأونصة).`
                    : `Indicative reference only — not an executable quote. Premium is illustrative (${num(OZ_IN_G)} g per oz).`}
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
