import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { useProducts } from '../hooks/useProducts.js';
import { usePrices } from '../hooks/usePrices.js';
import { useScrollReveal } from '../hooks/useScrollReveal.js';
import { usd, pct } from '../lib/format.js';
import ProductCard from '../components/ProductCard.jsx';
import { IMAGE_LIBRARY } from '../../data/catalog.js';
import { Shield, Vault, Truck, Globe, Scale, Bolt, Check, ArrowRight, Trend } from '../components/ui/Icon.jsx';

function Feature({ icon: Ico, title, body, delay = 0 }) {
  return (
    <div className="sv-card sv-card--hover sv-feature" data-reveal style={{ '--reveal-delay': `${delay}ms` }}>
      <div className="sv-feature__icon"><Ico size={22} /></div>
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}

export default function Home() {
  const { t, lang } = useI18n();
  const { products } = useProducts();
  const { prices } = usePrices(5000);
  useScrollReveal();

  const featured = products.slice(0, 4);
  const goldPrice = prices?.metals?.XAU;
  const silverPrice = prices?.metals?.XAG;

  return (
    <div className="route-page">
      {/* Hero */}
      <section className="sv-hero">
        <div className="sv-container sv-container--wide">
          <div className="sv-hero__grid">
            <div data-reveal>
              <span className="sv-eyebrow">{t('home.hero.eyebrow')}</span>
              <h1 className="sv-hero__title">
                {t('home.hero.title.1')} <em>{t('home.hero.title.2')}</em> {t('home.hero.title.3')}
              </h1>
              <p className="sv-lead">{t('home.hero.lead')}</p>
              <div className="sv-hero__cta">
                <Link to="/shop" className="sv-btn sv-btn--primary sv-btn--lg">
                  {t('home.hero.cta.shop')} <ArrowRight size={18} data-flip="rtl" />
                </Link>
                <Link to="/prices" className="sv-btn sv-btn--outline sv-btn--lg">{t('home.hero.cta.prices')}</Link>
              </div>
              <div className="sv-hero__stats">
                <div className="sv-hero__stat"><b>$10,000</b><span>{t('home.stat.minimum')}</span></div>
                <div className="sv-hero__stat"><b>999.9</b><span>{t('home.stat.purity')}</span></div>
                <div className="sv-hero__stat"><b>AR · EN</b><span>{t('home.stat.support')}</span></div>
              </div>
            </div>
            <div className="sv-hero__media" data-reveal style={{ '--reveal-delay': '140ms' }}>
              <img src={IMAGE_LIBRARY.hero} alt="" />
              {goldPrice && (
                <div className="sv-hero__float">
                  <span className="sv-muted" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    {lang === 'ar-SA' ? 'الذهب (XAU)' : 'Gold (XAU)'} · {t('prices.perOz')}
                  </span>
                  <b className="sv-num">{usd(goldPrice.price)}</b>
                  <span className={goldPrice.changePct >= 0 ? 'sv-up' : 'sv-down'} style={{ fontSize: '0.82rem' }}>{pct(goldPrice.changePct)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <div className="sv-trust" data-reveal>
        <span className="sv-trust__item"><Shield size={17} /> {t('home.trust.insured')}</span>
        <span className="sv-trust__item"><Bolt size={17} /> {t('home.trust.server')}</span>
        <span className="sv-trust__item"><Globe size={17} /> {t('home.trust.bilingual')}</span>
        <span className="sv-trust__item"><Scale size={17} /> {t('home.trust.usd')}</span>
      </div>

      {/* Metals */}
      <section className="sv-section">
        <div className="sv-container sv-container--wide">
          <div className="sv-center" style={{ marginBottom: 32 }} data-reveal>
            <span className="sv-eyebrow">{t('nav.shop')}</span>
            <h2>{t('home.metals.title')}</h2>
            <p className="sv-lead" style={{ marginInline: 'auto' }}>{t('home.metals.lead')}</p>
          </div>
          <div className="sv-grid sv-grid--2" style={{ maxWidth: 900, marginInline: 'auto' }}>
            {[
              { metal: 'gold', sym: 'Au', price: goldPrice, name: { en: 'Gold', ar: 'الذهب' }, code: 'XAU' },
              { metal: 'silver', sym: 'Ag', price: silverPrice, name: { en: 'Silver', ar: 'الفضة' }, code: 'XAG' },
            ].map((m, i) => (
              <Link key={m.metal} to={`/shop/${m.metal}`} className={`sv-metal-tile sv-metal-tile--${m.metal}`} data-reveal style={{ '--reveal-delay': `${i * 90}ms` }}>
                <span className="sv-metal-tile__glow" />
                <span className="sv-metal-tile__sym">{m.sym}</span>
                <h3 style={{ margin: '6px 0 0' }}>{lang === 'ar-SA' ? m.name.ar : m.name.en}</h3>
                <span className="sv-muted">{m.code} · {t('common.indicative')}</span>
                {m.price && (
                  <div className="sv-row sv-row--between" style={{ marginTop: 10 }}>
                    <span className="sv-price">{usd(m.price.price)}</span>
                    <span className={m.price.changePct >= 0 ? 'sv-up' : 'sv-down'}>{pct(m.price.changePct)}</span>
                  </div>
                )}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="sv-section" style={{ background: 'var(--gi-panel-2)', borderBlock: '1px solid var(--gi-border)' }}>
        <div className="sv-container sv-container--wide">
          <div className="sv-center" style={{ marginBottom: 32 }} data-reveal>
            <span className="sv-eyebrow">{t('nav.how')}</span>
            <h2>{t('home.why.title')}</h2>
          </div>
          <div className="sv-grid sv-grid--3">
            <Feature icon={Bolt} title={t('home.feature.verify.title')} body={t('home.feature.verify.body')} delay={0} />
            <Feature icon={Vault} title={t('home.feature.custody.title')} body={t('home.feature.custody.body')} delay={70} />
            <Feature icon={Shield} title={t('home.feature.identity.title')} body={t('home.feature.identity.body')} delay={140} />
            <Feature icon={Scale} title={t('home.feature.usd.title')} body={t('home.feature.usd.body')} delay={0} />
            <Feature icon={Truck} title={t('home.feature.minimum.title')} body={t('home.feature.minimum.body')} delay={70} />
            <Feature icon={Trend} title={t('home.feature.sell.title')} body={t('home.feature.sell.body')} delay={140} />
          </div>
        </div>
      </section>

      {/* Featured products */}
      <section className="sv-section">
        <div className="sv-container sv-container--wide">
          <div className="route-title-row" data-reveal>
            <div>
              <span className="sv-eyebrow">{t('nav.shop')}</span>
              <h2 style={{ margin: 0 }}>{t('home.featured.title')}</h2>
              <p className="sv-lead">{t('home.featured.lead')}</p>
            </div>
            <Link to="/shop" className="sv-btn sv-btn--outline">{t('common.viewAll')} <ArrowRight size={17} data-flip="rtl" /></Link>
          </div>
          <div className="sv-grid sv-grid--4" data-reveal style={{ '--reveal-delay': '120ms' }}>
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="sv-section" style={{ background: 'var(--gi-panel-2)', borderBlock: '1px solid var(--gi-border)' }}>
        <div className="sv-container sv-container--wide">
          <div className="sv-center" style={{ marginBottom: 32 }} data-reveal>
            <span className="sv-eyebrow">{t('nav.how')}</span>
            <h2>{t('home.steps.title')}</h2>
          </div>
          <div className="sv-grid sv-grid--4">
            {[1, 2, 3, 4].map((n, i) => (
              <div key={n} className="sv-card" data-reveal style={{ '--reveal-delay': `${i * 80}ms` }}>
                <span className="sv-badge">{String(n).padStart(2, '0')}</span>
                <h3 style={{ marginTop: 12 }}>{t(`home.steps.${n}.t`)}</h3>
                <p style={{ margin: 0, fontSize: '0.92rem' }}>{t(`home.steps.${n}.b`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="sv-section">
        <div className="sv-container sv-container--wide">
          <div className="sv-cta-band" data-reveal>
            <h2>{t('home.cta.title')}</h2>
            <p>{t('home.cta.body')}</p>
            <div className="sv-row" style={{ justifyContent: 'center', marginTop: 22, flexWrap: 'wrap' }}>
              <Link to="/shop" className="sv-btn sv-btn--dark sv-btn--lg">{t('home.cta.button')}</Link>
              <Link to="/register" className="sv-btn sv-btn--lg" style={{ background: 'rgba(255,255,255,0.18)', borderColor: 'rgba(255,255,255,0.3)', color: '#1a1405' }}>
                <Check size={18} /> {t('auth.register')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
