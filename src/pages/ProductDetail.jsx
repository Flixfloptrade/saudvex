import { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useProducts } from '../hooks/useProducts.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { usd, pctRaw, grams } from '../lib/format.js';
import ProductCard from '../components/ProductCard.jsx';
import { Cart, Check, Shield, Vault, Truck, Minus, Plus, ArrowRight, Scale } from '../components/ui/Icon.jsx';

export default function ProductDetail() {
  const { slug } = useParams();
  const { t, lang } = useI18n();
  const { products, loading } = useProducts();
  const { add } = useCart();
  const { push } = useToast();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);

  const product = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);
  const related = useMemo(
    () => products.filter((p) => p.metal === product?.metal && p.id !== product?.id).slice(0, 4),
    [products, product]
  );

  if (loading && !product) {
    return <div className="route-section"><div className="sv-container sv-container--wide"><div className="sv-card sv-skeleton" style={{ height: 420 }} /></div></div>;
  }

  if (!product) {
    return (
      <div className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="account-empty">
            <h2>{t('common.empty')}</h2>
            <p>{lang === 'ar-SA' ? 'لم يتم العثور على هذا المنتج.' : 'We could not find that product.'}</p>
            <Link to="/shop" className="sv-btn sv-btn--primary">{t('cart.emptyCta')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const name = lang === 'ar-SA' ? product.name.ar : product.name.en;
  const blurb = lang === 'ar-SA' ? product.blurb?.ar : product.blurb?.en;
  const minQty = product.minQty || 1;
  const lineTotal = product.price * qty;

  const onAdd = () => {
    add(product, qty);
    push({ title: t('product.added'), body: `${name} × ${qty}`, tone: 'ok' });
  };
  const onBuy = () => {
    add(product, qty);
    navigate('/cart');
  };

  return (
    <div className="route-page">
      <div className="sv-container sv-container--wide" style={{ paddingTop: 'clamp(24px,4vw,40px)' }}>
        <nav className="sv-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">{t('nav.home')}</Link>
          <span>/</span>
          <Link to="/shop">{t('nav.shop')}</Link>
          <span>/</span>
          <Link to={`/shop/${product.metal}`}>{product.metal === 'gold' ? t('nav.gold') : t('nav.silver')}</Link>
          <span>/</span>
          <span>{name}</span>
        </nav>

        <div className="route-cols" style={{ marginTop: 16 }}>
          <div className="sv-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 'clamp(20px,3vw,40px)' }}>
            <div className="sv-card sv-card--flush">
              <div className="sv-product__media" style={{ aspectRatio: '1/1' }}>
                <img src={product.image} alt={name} />
              </div>
            </div>
            <div>
              <span className="sv-badge" style={product.metal === 'silver' ? { color: 'var(--silver-500)' } : undefined}>
                {product.metal === 'gold' ? (lang === 'ar-SA' ? 'ذهب' : 'Gold') : (lang === 'ar-SA' ? 'فضة' : 'Silver')}
              </span>
              <h1 style={{ marginTop: 12 }}>{name}</h1>
              <p>{blurb}</p>

              <div className="sv-price" style={{ fontSize: '2.1rem', margin: '10px 0 4px' }}>{usd(product.price)}</div>
              <span className="sv-muted" style={{ fontSize: '0.84rem' }}>{t('product.unitPrice')} · {t('prices.spot')} {usd(product.spot)}</span>

              <hr className="sv-divider" />

              <dl className="sv-keyvalue" style={{ marginBottom: 18 }}>
                <dt>{t('product.purity')}</dt><dd>{product.purity}</dd>
                <dt>{t('product.weight')}</dt><dd>{grams(product.weightG)}</dd>
                <dt>{t('product.premium')}</dt><dd>{pctRaw(product.premiumPct)}</dd>
                <dt>{t('product.spotRef')}</dt><dd>{usd(product.spot)}</dd>
                <dt>{t('common.status')}</dt><dd><Check size={15} style={{ verticalAlign: '-3px' }} /> {t('product.inStock')}</dd>
              </dl>

              <div className="sv-row" style={{ gap: 12, marginBottom: 16 }}>
                <div className="qty">
                  <button type="button" onClick={() => setQty((q) => Math.max(minQty, q - 1))} aria-label="-"><Minus size={16} /></button>
                  <input type="number" value={qty} min={minQty} onChange={(e) => setQty(Math.max(minQty, Math.floor(Number(e.target.value) || minQty)))} aria-label={t('common.qty')} />
                  <button type="button" onClick={() => setQty((q) => q + 1)} aria-label="+"><Plus size={16} /></button>
                </div>
                <span className="sv-muted">{t('common.total')}: <b className="sv-price" style={{ color: 'var(--gi-text)' }}>{usd(lineTotal)}</b></span>
              </div>

              <div className="sv-row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="sv-btn sv-btn--primary sv-btn--lg" onClick={onAdd}><Cart size={18} /> {t('common.addToCart')}</button>
                <button type="button" className="sv-btn sv-btn--outline sv-btn--lg" onClick={onBuy}>{t('common.buyNow')} <ArrowRight size={17} data-flip="rtl" /></button>
              </div>

              <div className="sv-notice" style={{ marginTop: 20 }}>
                <Scale size={18} />
                <span>{t('cart.minimumNote')}</span>
              </div>
            </div>
          </div>

          <aside className="route-sticky">
            <div className="sv-card">
              <h3 style={{ fontSize: '1.05rem' }}>{lang === 'ar-SA' ? 'لماذا سوفكس' : 'Why Saudvex'}</h3>
              <div className="sv-stack" style={{ gap: 14 }}>
                <span className="sv-row" style={{ gap: 10 }}><Shield size={18} style={{ color: 'var(--gi-gold)' }} /> {t('home.feature.verify.title')}</span>
                <span className="sv-row" style={{ gap: 10 }}><Vault size={18} style={{ color: 'var(--gi-gold)' }} /> {t('common.vault')}</span>
                <span className="sv-row" style={{ gap: 10 }}><Truck size={18} style={{ color: 'var(--gi-gold)' }} /> {t('common.delivery')} {usd(25)}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {related.length > 0 && (
        <section className="route-section">
          <div className="sv-container sv-container--wide">
            <div className="route-title-row"><h2 style={{ margin: 0 }}>{t('product.related')}</h2></div>
            <div className="sv-grid sv-grid--4">
              {related.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
