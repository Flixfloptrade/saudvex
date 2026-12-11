import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { usd, grams, pctRaw } from '../lib/format.js';
import PageHead from '../components/PageHead.jsx';
import { Cart as CartIcon, Minus, Plus, Close, ArrowRight, Scale } from '../components/ui/Icon.jsx';

export default function Cart() {
  const { t, lang } = useI18n();
  const { items, setQty, remove, subtotal, eligibleSubtotal, meetsMinimum, shortfall, minimum, weightG } = useCart();
  const navigate = useNavigate();

  const progress = Math.min(100, Math.round((eligibleSubtotal / minimum) * 100));

  if (!items.length) {
    return (
      <div className="route-page">
        <PageHead title={t('cart.title')} crumbs={[{ label: t('nav.cart') }]} />
        <section className="route-section">
          <div className="sv-container">
            <div className="account-empty">
              <span className="sv-empty-illustration"><CartIcon size={34} /></span>
              <h3>{t('cart.empty')}</h3>
              <p>{t('shop.lead')}</p>
              <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--lg" style={{ marginTop: 8 }}>{t('cart.emptyCta')}</Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="route-page">
      <PageHead title={t('cart.title')} lead={`${items.length} ${t('shop.count')} · ${grams(weightG)}`} crumbs={[{ label: t('nav.cart') }]} />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            <div>
              <div className="sv-card">
                {items.map((it) => {
                  const name = lang === 'ar-SA' ? it.name?.ar : it.name?.en;
                  return (
                    <div className="cart-line" key={it.id}>
                      <img className="cart-line__thumb" src={it.image} alt={name} />
                      <div>
                        <Link to={`/products/${it.slug}`} style={{ fontWeight: 700 }}>{name}</Link>
                        <div className="sv-muted" style={{ fontSize: '0.8rem' }}>
                          {it.purity} · {grams(it.weightG)} · {pctRaw(it.premiumPct || 0)} {t('product.premium')}
                        </div>
                        <div className="sv-row" style={{ gap: 12, marginTop: 10 }}>
                          <div className="qty">
                            <button type="button" onClick={() => setQty(it.id, it.qty - 1)} aria-label="-"><Minus size={16} /></button>
                            <input type="number" value={it.qty} onChange={(e) => setQty(it.id, e.target.value)} />
                            <button type="button" onClick={() => setQty(it.id, it.qty + 1)} aria-label="+"><Plus size={16} /></button>
                          </div>
                          <button type="button" className="sv-btn sv-btn--ghost sv-btn--sm" onClick={() => remove(it.id)}>
                            <Close size={15} /> {t('common.remove')}
                          </button>
                        </div>
                      </div>
                      <div className="cart-line__total sv-price" style={{ textAlign: 'end' }}>{usd(it.unitPrice * it.qty)}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <aside className="route-sticky">
              <div className="sv-card">
                <h3 style={{ fontSize: '1.1rem' }}>{t('cart.title')}</h3>
                <div className="checkout-summary" style={{ marginTop: 8 }}>
                  <div className="checkout-summary__line"><span>{t('common.subtotal')}</span><b>{usd(subtotal)}</b></div>
                  <div className="checkout-summary__line"><span>{t('common.weight') || 'Weight'}</span><b>{grams(weightG)}</b></div>
                  <div className="checkout-summary__line checkout-summary__line--total"><span>{t('common.total')}</span><b>{usd(subtotal)}</b></div>
                </div>

                <div className="min-gate" style={{ marginTop: 18 }}>
                  <div className="sv-row sv-row--between">
                    <span className="sv-muted" style={{ fontSize: '0.82rem' }}>{t('gate.min')} {usd(minimum)}</span>
                    <span className="sv-muted sv-num" style={{ fontSize: '0.82rem' }}>{progress}%</span>
                  </div>
                  <div className="sv-meter"><div className="sv-meter__fill" style={{ width: `${progress}%` }} /></div>
                  <span className={meetsMinimum ? 'sv-up' : 'sv-muted'} style={{ fontSize: '0.82rem' }}>
                    {meetsMinimum ? t('cart.meetsMin') : `${t('gate.shortfall')}: ${usd(shortfall)}`}
                  </span>
                </div>

                <button
                  type="button"
                  className="sv-btn sv-btn--primary sv-btn--block sv-btn--lg"
                  style={{ marginTop: 16 }}
                  disabled={!meetsMinimum}
                  onClick={() => navigate('/checkout')}
                >
                  {t('common.checkout')} <ArrowRight size={18} data-flip="rtl" />
                </button>

                {!meetsMinimum && <p className="sv-hint" style={{ marginTop: 10, textAlign: 'center' }}>{t('cart.minimumNote')}</p>}

                <Link to="/shop" className="sv-btn sv-btn--ghost sv-btn--block" style={{ marginTop: 10 }}>
                  <Scale size={16} /> {t('cart.emptyCta')}
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
