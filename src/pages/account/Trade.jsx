import { useState } from 'react';
import { useI18n } from '../../context/LanguageContext.jsx';
import { usePrices } from '../../hooks/usePrices.js';
import { usd, grams } from '../../lib/format.js';
import { Scale, Info, ArrowRight } from '../../components/ui/Icon.jsx';

const OZ_IN_G = 31.1034768;

export default function Trade() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  const { prices } = usePrices(5000);

  const [metal, setMetal] = useState('gold');
  const [dir, setDir] = useState('usd-to-metal');
  const [amount, setAmount] = useState('1000');

  const code = metal === 'gold' ? 'XAU' : 'XAG';
  const spot = prices?.metals?.[code]?.price || 0;
  const perGram = spot ? spot / OZ_IN_G : 0;
  const value = Number(amount) || 0;
  const gramsOut = perGram ? value / perGram : 0;
  const usdOut = value * perGram;

  const metalLabel = metal === 'gold' ? (ar ? 'الذهب' : 'Gold') : (ar ? 'الفضة' : 'Silver');

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.trade')}</h1>
          <p className="sv-muted">{ar ? 'محوّل إرشادي بين الدولار والمعادن.' : 'An indicative USD ↔ metal converter.'}</p>
        </div>
      </header>

      <div className="route-cols route-cols--even">
        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'التحويل الإرشادي' : 'Indicative conversion'}</h3>
              <p className="sv-muted">{ar ? 'استخدم الأسعار الفورية الحية.' : 'Uses the live indicative spot price.'}</p>
            </div>
            <span className="sv-badge"><Scale size={13} /> {code}</span>
          </div>

          <div className="sv-chips" role="tablist" style={{ marginBottom: 14 }}>
            <button type="button" className={`sv-chip ${metal === 'gold' ? 'is-active' : ''}`} onClick={() => setMetal('gold')}>
              {ar ? 'ذهب' : 'Gold'}
            </button>
            <button type="button" className={`sv-chip ${metal === 'silver' ? 'is-active' : ''}`} onClick={() => setMetal('silver')}>
              {ar ? 'فضة' : 'Silver'}
            </button>
          </div>

          <div className="sv-field">
            <label className="sv-label">{ar ? 'الاتجاه' : 'Direction'}</label>
            <select className="sv-select" value={dir} onChange={(e) => setDir(e.target.value)}>
              <option value="usd-to-metal">{ar ? 'من الدولار إلى المعدن' : 'USD to metal'}</option>
              <option value="metal-to-usd">{ar ? 'من المعدن إلى الدولار' : 'Metal to USD'}</option>
            </select>
          </div>

          <div className="sv-field">
            <label className="sv-label">
              {dir === 'usd-to-metal' ? (ar ? 'المبلغ بالدولار' : 'Amount in USD') : (ar ? 'الوزن بالجرام' : 'Weight in grams')}
            </label>
            <input
              type="number"
              min="0"
              className="sv-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>

        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'النتيجة' : 'Result'}</h3>
              <p className="sv-muted">{metalLabel} · {ar ? 'السعر لكل جرام' : 'Price per gram'} {usd(perGram)}</p>
            </div>
          </div>

          <div className="account-stat" style={{ marginBottom: 14 }}>
            <b>
              {dir === 'usd-to-metal'
                ? grams(gramsOut)
                : usd(usdOut)}
            </b>
            <span>{dir === 'usd-to-metal' ? (ar ? 'الوزن المقدّر' : 'Estimated weight') : (ar ? 'القيمة المقدّرة' : 'Estimated value')}</span>
          </div>

          <dl className="sv-keyvalue">
            <dt>{ar ? 'سعر أونصة ترويسية' : 'Spot per troy ounce'}</dt>
            <dd className="sv-num">{usd(spot)}</dd>
            <dt>{ar ? 'السعر للجرام' : 'Price per gram'}</dt>
            <dd className="sv-num">{usd(perGram)}</dd>
            <dt>{ar ? 'المعادن' : 'Metal'}</dt>
            <dd>{metalLabel} ({code})</dd>
          </dl>

          <button type="button" className="sv-btn sv-btn--outline sv-btn--block" style={{ marginTop: 16 }} disabled>
            {ar ? 'تداول' : 'Trade'} <ArrowRight size={16} data-flip="rtl" />
          </button>
        </div>
      </div>

      <div className="sv-notice sv-notice--gold">
        <Info size={18} />
        <span>
          {ar
            ? 'هذا المحوّل إرشادي ولا ينفّذ أي تداول.'
            : 'This converter is indicative and does not execute any trade.'}
        </span>
      </div>
    </>
  );
}
