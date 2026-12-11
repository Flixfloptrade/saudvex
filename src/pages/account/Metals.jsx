import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useProducts } from '../../hooks/useProducts.js';
import { getAccountOrders } from '../../lib/api.js';
import ProductCard from '../../components/ProductCard.jsx';
import { grams } from '../../lib/format.js';
import { Coin, ArrowRight } from '../../components/ui/Icon.jsx';

export default function Metals() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('all');
  const { products, loading } = useProducts(filter === 'all' ? undefined : filter);

  useEffect(() => {
    let active = true;
    getAccountOrders()
      .then((d) => active && setOrders(d.orders || []))
      .catch(() => active && setOrders([]));
    return () => {
      active = false;
    };
  }, []);

  const holdings = useMemo(() => {
    const acc = { gold: 0, silver: 0 };
    (orders || [])
      .filter((o) => o.status === 'paid')
      .forEach((o) => {
        (o.items || []).forEach((it) => {
          if (it.metal === 'gold' || it.metal === 'silver') {
            acc[it.metal] += (Number(it.weightG) || 0) * (Number(it.qty) || 0);
          }
        });
      });
    return acc;
  }, [orders]);

  const chips = [
    { id: 'all', label: t('shop.filter.all') },
    { id: 'gold', label: t('nav.gold') },
    { id: 'silver', label: t('nav.silver') },
  ];

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.metals')}</h1>
          <p className="sv-muted">
            {ar ? 'حيازاتك من المعادن وسوق السبائك.' : 'Your metal holdings and the bullion market.'}
          </p>
        </div>
        <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--sm">
          {ar ? 'تصفّح المتجر' : 'Browse shop'} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      <div className="account-hero">
        <div className="account-stat"><b>{grams(holdings.gold)}</b><span>{ar ? 'الذهب' : 'Gold'}</span></div>
        <div className="account-stat"><b>{grams(holdings.silver)}</b><span>{ar ? 'الفضة' : 'Silver'}</span></div>
        <div className="account-stat"><b>{grams(holdings.gold + holdings.silver)}</b><span>{t('account.holdings')}</span></div>
      </div>

      <div className="route-title-row" style={{ alignItems: 'center', marginBottom: 0 }}>
        <h3 style={{ margin: 0 }}>{ar ? 'تصفّح السبائك' : 'Browse bullion'}</h3>
        <div className="sv-chips" role="tablist" aria-label={t('shop.filter.all')}>
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`sv-chip ${filter === c.id ? 'is-active' : ''}`}
              onClick={() => setFilter(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="sv-grid sv-grid--4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="sv-card sv-skeleton" style={{ height: 360 }} />
          ))}
        </div>
      ) : products.length ? (
        <div className="sv-grid sv-grid--4">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      ) : (
        <div className="account-empty">
          <div className="sv-empty-illustration"><Coin size={30} /></div>
          <p>{t('common.empty')}</p>
        </div>
      )}
    </>
  );
}
