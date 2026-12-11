import { usePrices } from '../../hooks/usePrices.js';
import { useI18n } from '../../context/LanguageContext.jsx';
import { usd, pct } from '../../lib/format.js';

export default function PriceTicker() {
  const { prices } = usePrices(5000);
  const { t, lang } = useI18n();
  const metals = prices?.metals;

  const items = [
    metals?.XAU && { key: 'XAU', ...metals.XAU },
    metals?.XAG && { key: 'XAG', ...metals.XAG },
  ].filter(Boolean);

  const live = prices?.source === 'live';

  return (
    <div className="sv-ticker">
      <div className="sv-container sv-container--wide">
        <div className="sv-ticker__inner">
          <span className="sv-ticker__item">
            <span className={`sv-ticker__dot ${live ? 'is-live' : ''}`} />
            <span className="sv-badge">{t('common.indicative')}</span>
          </span>
          {items.map((m) => (
            <span key={m.key} className="sv-ticker__item">
              <b>{lang === 'ar-SA' ? (m.key === 'XAU' ? 'الذهب' : 'الفضة') : m.name}</b>
              <span>({m.key})</span>
              <span className="sv-num">{usd(m.price)}</span>
              <span className={m.changePct >= 0 ? 'sv-up' : 'sv-down'}>{pct(m.changePct)}</span>
            </span>
          ))}
          <span className="sv-ticker__item sv-muted sv-topbar__hide-sm">
            {t('prices.perOz')} · {t('common.currencyNote')}
          </span>
        </div>
      </div>
    </div>
  );
}
