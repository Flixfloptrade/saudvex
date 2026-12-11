import { useMemo, useState } from 'react';
import { useI18n } from '../context/LanguageContext.jsx';
import { useProducts } from '../hooks/useProducts.js';
import PageHead from '../components/PageHead.jsx';
import ProductCard from '../components/ProductCard.jsx';

export default function Shop({ metal }) {
  const { t, lang } = useI18n();
  const { products, loading } = useProducts(metal);
  const [form, setForm] = useState('all');
  const [sort, setSort] = useState('popular');

  const filtered = useMemo(() => {
    let list = products.slice();
    if (form === 'bars') list = list.filter((p) => p.form === 'bar');
    if (form === 'coins') list = list.filter((p) => p.form === 'coin');
    if (sort === 'low') list.sort((a, b) => a.price - b.price);
    if (sort === 'high') list.sort((a, b) => b.price - a.price);
    return list;
  }, [products, form, sort]);

  const title = metal === 'gold' ? t('nav.gold') : metal === 'silver' ? t('nav.silver') : t('shop.title');

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('common.currencyNote')}
        title={title}
        lead={t('shop.lead')}
        crumbs={
          metal
            ? [{ label: t('nav.shop'), to: '/shop' }, { label: metal === 'gold' ? t('nav.gold') : t('nav.silver') }]
            : [{ label: t('nav.shop') }]
        }
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-title-row" style={{ alignItems: 'center' }}>
            <div className="sv-chips" role="tablist" aria-label="Filter by form">
              <button type="button" className={`sv-chip ${form === 'all' ? 'is-active' : ''}`} onClick={() => setForm('all')}>{t('shop.filter.all')}</button>
              <button type="button" className={`sv-chip ${form === 'bars' ? 'is-active' : ''}`} onClick={() => setForm('bars')}>{t('shop.filter.bars')}</button>
              <button type="button" className={`sv-chip ${form === 'coins' ? 'is-active' : ''}`} onClick={() => setForm('coins')}>{t('shop.filter.coins')}</button>
            </div>

            <div className="sv-row" style={{ gap: 10 }}>
              <span className="sv-muted" style={{ fontSize: '0.86rem' }}>{filtered.length} {t('shop.count')}</span>
              <label className="sv-sr" htmlFor="shop-sort">{t('shop.sort')}</label>
              <select id="shop-sort" className="sv-select" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="popular">{t('shop.sort.popular')}</option>
                <option value="low">{t('shop.sort.low')}</option>
                <option value="high">{t('shop.sort.high')}</option>
              </select>
            </div>
          </div>

          {loading && !filtered.length ? (
            <div className="sv-grid sv-grid--4">
              {Array.from({ length: 8 }).map((_, i) => <div key={i} className="sv-card sv-skeleton" style={{ height: 360 }} />)}
            </div>
          ) : (
            <div className="sv-grid sv-grid--4">
              {filtered.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          {!loading && !filtered.length && (
            <div className="account-empty">
              <h3>{t('common.empty')}</h3>
              <p>{t('shop.lead')}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
