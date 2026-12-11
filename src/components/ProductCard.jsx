import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { usd, pctRaw, grams } from '../lib/format.js';
import { Cart, ArrowRight } from './ui/Icon.jsx';

export default function ProductCard({ product }) {
  const { t, lang } = useI18n();
  const { add } = useCart();
  const { push } = useToast();

  const name = product.name?.[lang === 'ar-SA' ? 'ar' : 'en'] || product.name?.en;
  const metalLabel = product.metal === 'gold'
    ? (lang === 'ar-SA' ? 'ذهب' : 'Gold')
    : (lang === 'ar-SA' ? 'فضة' : 'Silver');

  const onAdd = () => {
    add(product, product.minQty || 1);
    push({ title: t('product.added'), body: `${name} · ${usd(product.price)}`, tone: 'ok' });
  };

  return (
    <article className="sv-card sv-card--hover sv-product">
      <div className="sv-product__media">
        <Link to={`/products/${product.slug}`} aria-label={name}>
          <img src={product.image} alt={name} loading="lazy" />
        </Link>
        <span className={`sv-badge sv-product__tag`} style={product.metal === 'silver' ? { color: 'var(--silver-500)' } : undefined}>
          {metalLabel}
        </span>
      </div>
      <div className="sv-product__body">
        <Link to={`/products/${product.slug}`}>
          <div className="sv-product__name">{name}</div>
        </Link>
        <div className="sv-product__meta">
          {product.purity} · {grams(product.weightG)} · {t('product.premium')} {pctRaw(product.premiumPct || 0)}
        </div>
        <div className="sv-product__price">
          <span className="sv-price">{usd(product.price)}</span>
          <span className="sv-muted" style={{ fontSize: '0.78rem' }}>{t('product.unitPrice')}</span>
        </div>
        <div className="sv-product__actions">
          <button type="button" className="sv-btn sv-btn--primary" style={{ flex: 1 }} onClick={onAdd}>
            <Cart size={17} /> {t('common.addToCart')}
          </button>
          <Link to={`/products/${product.slug}`} className="sv-btn sv-btn--outline sv-btn--icon" aria-label={t('common.viewDetails')} title={t('common.viewDetails')}>
            <ArrowRight size={18} data-flip="rtl" />
          </Link>
        </div>
      </div>
    </article>
  );
}
