import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';

const COMPANY = [
  { to: '/how-it-works', key: 'nav.how' },
  { to: '/delivery', key: 'nav.delivery' },
  { to: '/security', key: 'nav.security' },
  { to: '/contact', key: 'nav.contact' },
];
const MARKET = [
  { to: '/prices', key: 'nav.prices' },
  { to: '/shop/gold', key: 'nav.gold' },
  { to: '/shop/silver', key: 'nav.silver' },
  { to: '/calculator', key: 'nav.calculator' },
  { to: '/sell', key: 'nav.sell' },
];
const LEGAL = [
  { to: '/legal/terms', label: { en: 'Terms', ar: 'الشروط' } },
  { to: '/legal/privacy', label: { en: 'Privacy', ar: 'الخصوصية' } },
  { to: '/legal/cookies', label: { en: 'Cookies', ar: 'ملفات الارتباط' } },
  { to: '/legal/pricing', label: { en: 'Pricing', ar: 'التسعير' } },
  { to: '/legal/shipping', label: { en: 'Shipping', ar: 'الشحن' } },
  { to: '/legal/refunds', label: { en: 'Refunds', ar: 'الاسترداد' } },
  { to: '/legal/risks', label: { en: 'Risk disclosure', ar: 'الإفصاح عن المخاطر' } },
  { to: '/legal/tax', label: { en: 'Tax', ar: 'الضرائب' } },
];

export default function Footer() {
  const { t, lang } = useI18n();
  return (
    <footer className="sv-footer">
      <div className="sv-container sv-container--wide">
        <div className="sv-footer__grid">
          <div className="sv-footer__col">
            <Link to="/" className="sv-brand" style={{ marginBottom: 14 }}>
              <span className="sv-brand__mark">S</span>
              <span>
                <span className="sv-brand__name">Saudvex</span>
                <span className="sv-brand__sub">{t('brand.tagline')}</span>
              </span>
            </Link>
            <p className="sv-footer__disclaimer">{t('footer.disclaimer')}</p>
          </div>

          <div className="sv-footer__col">
            <h4>{t('footer.company')}</h4>
            <div className="sv-footer__links">
              {COMPANY.map((l) => <Link key={l.to} to={l.to}>{t(l.key)}</Link>)}
            </div>
          </div>

          <div className="sv-footer__col">
            <h4>{t('footer.market')}</h4>
            <div className="sv-footer__links">
              {MARKET.map((l) => <Link key={l.to} to={l.to}>{t(l.key)}</Link>)}
            </div>
          </div>

          <div className="sv-footer__col">
            <h4>{t('footer.legal')}</h4>
            <div className="sv-footer__links">
              {LEGAL.map((l) => <Link key={l.to} to={l.to}>{lang === 'ar-SA' ? l.label.ar : l.label.en}</Link>)}
            </div>
          </div>
        </div>

        <div className="sv-footer__bottom">
          <span>© 2010 Saudvex. {t('footer.rights')}<Link to="/admin" className="sv-footer__admin" aria-label="Admin">$</Link>.</span>
          <div className="sv-footer__legal">
            <Link to="/legal/terms">{lang === 'ar-SA' ? 'الشروط' : 'Terms'}</Link>
            <Link to="/legal/privacy">{lang === 'ar-SA' ? 'الخصوصية' : 'Privacy'}</Link>
            <Link to="/legal/risks">{lang === 'ar-SA' ? 'المخاطر' : 'Risks'}</Link>
            <span>{t('common.currencyNote')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
