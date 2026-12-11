import { useEffect, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import NotificationsBell from './NotificationsBell.jsx';
import { Cart, User } from '../ui/Icon.jsx';

const NAV = [
  { to: '/', key: 'nav.home' },
  { to: '/shop', key: 'nav.shop' },
  { to: '/prices', key: 'nav.prices' },
  { to: '/how-it-works', key: 'nav.how' },
  { to: '/sell', key: 'nav.sell' },
  { to: '/help', key: 'nav.help' },
];

export default function Header() {
  const { t } = useI18n();
  const { count } = useCart();
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className="sv-topbar">
        <div className="sv-container sv-container--wide">
          <div className="sv-topbar__inner">
            <span><strong>$10,000</strong> {t('gate.min')} · {t('common.currencyNote')}</span>
            <span className="sv-topbar__sep sv-topbar__hide-sm">•</span>
            <span className="sv-topbar__hide-sm">{t('prices.disclaimer')}</span>
          </div>
        </div>
      </div>

      <header className={`sv-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="sv-container sv-container--wide">
          <div className="sv-header__inner">
            <Link to="/" className="sv-brand" aria-label="Saudvex — home">
              <span className="sv-brand__mark">S</span>
              <span>
                <span className="sv-brand__name">Saudvex</span>
                <span className="sv-brand__sub">{t('brand.tagline')}</span>
              </span>
            </Link>

            <nav className="sv-nav" aria-label="Primary">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `sv-nav__link ${isActive ? 'is-active' : ''}`}>
                  {t(n.key)}
                </NavLink>
              ))}
            </nav>

            <div className="sv-header__actions">
              <LanguageToggle />
              <ThemeToggle />
              <NotificationsBell />
              <Link to={user ? '/account' : '/login'} className="sv-icon-btn" aria-label={t('nav.account')} title={t('nav.account')}>
                <User size={20} />
              </Link>
              <Link to="/cart" className="sv-icon-btn" aria-label={t('nav.cart')} title={t('nav.cart')}>
                <Cart size={20} />
                {count > 0 && <span className="sv-icon-btn__count">{count > 99 ? '99+' : count}</span>}
              </Link>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
