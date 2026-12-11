import { useI18n } from '../context/LanguageContext.jsx';
import { usePrices } from '../hooks/usePrices.js';
import { useProducts } from '../hooks/useProducts.js';
import { usd, pct, pctRaw, grams, dateTime, num } from '../lib/format.js';
import PageHead from '../components/PageHead.jsx';
import { Trend, Refresh, Info } from '../components/ui/Icon.jsx';

function SpotCard({ metal, data, label }) {
  const { lang, t } = useI18n();
  if (!data) return <div className="sv-card sv-skeleton" style={{ height: 168 }} />;
  const up = data.changePct >= 0;
  return (
    <div className={`sv-card sv-card--hover ${metal === 'gold' ? 'sv-card--gold' : ''}`}>
      <div className="sv-row sv-row--between">
        <span className={`sv-metal-tile__sym`} style={{ fontSize: '1.5rem', color: metal === 'gold' ? 'var(--gi-gold-strong)' : 'var(--silver-500)' }}>
          {metal === 'gold' ? 'Au' : 'Ag'}
        </span>
        <span className="sv-badge">{data.code}</span>
      </div>
      <div style={{ marginTop: 14 }}>
        <span className="sv-muted" style={{ fontSize: '0.8rem' }}>{lang === 'ar-SA' ? label.ar : label.en} · {t('prices.perOz')}</span>
        <div className="sv-price" style={{ fontSize: '2rem', marginTop: 2 }}>{usd(data.price)}</div>
      </div>
      <div className="sv-row sv-row--between" style={{ marginTop: 12 }}>
        <span className={up ? 'sv-up' : 'sv-down'} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
          <Trend size={16} /> {pct(data.changePct)}
        </span>
        <span className="sv-muted sv-num" style={{ fontSize: '0.8rem' }}>{usd(data.previousClose)}</span>
      </div>
    </div>
  );
}

export default function Prices() {
  const { t, lang } = useI18n();
  const { prices, loading } = usePrices(5000);
  const { products } = useProducts();

  const metals = prices?.metals;

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('common.indicative')}
        title={t('prices.title')}
        lead={t('prices.lead')}
        crumbs={[{ label: t('nav.prices') }]}
      />

      <section className="sv-section sv-section--tight">
        <div className="sv-container sv-container--wide">
          <div className="route-title-row">
            <div className="sv-row sv-wrap" style={{ gap: 12 }}>
              <span className={`sv-ticker__dot ${prices?.source === 'live' ? 'is-live' : ''}`} />
              <span className="sv-muted" style={{ fontSize: '0.86rem' }}>
                {t('prices.source')}: <strong>{prices?.label || '—'}</strong>
              </span>
            </div>
            <span className="sv-muted" style={{ fontSize: '0.86rem', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <Refresh size={15} /> {t('prices.updated')}: {dateTime(prices?.updatedAt)}
            </span>
          </div>

          <div className="sv-grid sv-grid--2">
            <SpotCard metal="gold" data={metals?.XAU} label={{ en: 'Gold', ar: 'الذهب' }} />
            <SpotCard metal="silver" data={metals?.XAG} label={{ en: 'Silver', ar: 'الفضة' }} />
          </div>

          <div className="sv-notice sv-notice--gold" style={{ marginTop: 20 }}>
            <Info size={18} />
            <span>{t('prices.disclaimer')} {t('common.currencyNote')}</span>
          </div>
        </div>
      </section>

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-title-row">
            <div>
              <span className="sv-eyebrow">{t('nav.shop')}</span>
              <h2 style={{ margin: 0 }}>{t('prices.grid.title')}</h2>
            </div>
            <span className="sv-muted">{products.length} {t('shop.count')}</span>
          </div>

          <div className="sv-table-wrap">
            <table className="sv-table">
              <thead>
                <tr>
                  <th>{lang === 'ar-SA' ? 'المنتج' : 'Product'}</th>
                  <th>{t('product.purity')}</th>
                  <th className="num">{t('product.weight')}</th>
                  <th className="num">{t('product.premium')}</th>
                  <th className="num">{t('product.spotRef')}</th>
                  <th className="num">{t('product.unitPrice')}</th>
                </tr>
              </thead>
              <tbody>
                {loading && !products.length
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}><td colSpan={6}><div className="sv-skeleton" style={{ height: 22 }} /></td></tr>
                    ))
                  : products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{lang === 'ar-SA' ? p.name.ar : p.name.en}</strong>
                          <div className="sv-muted" style={{ fontSize: '0.76rem', textTransform: 'capitalize' }}>{p.metal}</div>
                        </td>
                        <td className="sv-num">{p.purity}</td>
                        <td className="num sv-num">{grams(p.weightG)}</td>
                        <td className="num sv-num">{pctRaw(p.premiumPct)}</td>
                        <td className="num sv-num sv-muted">{usd(p.spot)}</td>
                        <td className="num sv-price">{usd(p.price)}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          <p className="sv-muted" style={{ fontSize: '0.8rem', marginTop: 12 }}>
            {t('product.premium')} = {lang === 'ar-SA' ? 'سعر مرجعي إرشادي + علاوة توضيحية' : 'indicative spot reference + illustrative premium'} · {num(31.1035)} g / oz
          </p>
        </div>
      </section>
    </div>
  );
}
