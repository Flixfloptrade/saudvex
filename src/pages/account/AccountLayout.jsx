import { Fragment, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  User,
  Logout,
  Grid,
  Coin,
  Activity,
  Bar,
  Scale,
  Shield,
  Lock,
  Bell,
  Doc,
  Globe,
  Trend,
  Headset,
  Wallet,
  ArrowRight,
  Menu,
  Close,
  Vault,
} from '../../components/ui/Icon.jsx';

// Account shell: sticky sidebar navigation + routed content area.
export default function AccountLayout() {
  const { t, lang } = useI18n();
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const ar = lang === 'ar-SA';
  const [menuOpen, setMenuOpen] = useState(false);

  // Collapse the mobile account menu whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  if (!user && !loading) {
    return (
      <div className="route-page">
        <section className="route-section">
          <div className="sv-container">
            <div className="account-empty">
              <div className="sv-empty-illustration"><User size={34} /></div>
              <h2>{t('account.signinRequired')}</h2>
              <p>{t('account.signinPrompt')}</p>
              <Link to="/login" className="sv-btn sv-btn--primary" style={{ marginTop: 8 }}>
                {t('nav.signin')} <ArrowRight size={18} data-flip="rtl" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  const groups = [
    {
      items: [
        { to: '/account', end: true, icon: Grid, label: t('account.overview') },
        { to: '/account/vault', icon: Vault, label: t('account.vault') },
        { to: '/account/metals', icon: Coin, label: t('account.metals') },
        { to: '/account/transactions', icon: Activity, label: t('account.transactions') },
        { to: '/account/orders', icon: Bar, label: t('account.orders') },
        { to: '/account/addresses', icon: Globe, label: t('account.addresses') },
      ],
    },
    {
      title: ar ? 'الحساب' : 'Account',
      items: [
        { to: '/account/settings', icon: Shield, label: t('account.settings') },
        { to: '/account/settings/password', icon: Lock, label: t('account.security') },
        { to: '/account/notifications', icon: Bell, label: t('account.notifications') },
        { to: '/account/documents', icon: Doc, label: t('account.documents') },
        { to: '/account/tax', icon: Doc, label: t('account.tax') },
      ],
    },
    {
      title: ar ? 'المزيد' : 'More',
      items: [
        { to: '/account/funds', icon: Wallet, label: t('account.funds') },
        { to: '/account/trade', icon: Scale, label: t('account.trade') },
        { to: '/account/explore', icon: Trend, label: t('account.explore') },
        { to: '/account/customer-care', icon: Headset, label: t('account.care') },
      ],
    },
  ];

  const initials = (user?.fullName || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="sv-container sv-container--wide">
      <div className="sv-account">
        <button
          type="button"
          className={`account-mobile-toggle ${menuOpen ? 'is-open' : ''}`}
          aria-expanded={menuOpen}
          aria-controls="account-menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="sv-avatar">{initials}</span>
          <span className="account-mobile-toggle__label">
            <b>{user?.fullName || (ar ? 'ضيف' : 'Guest')}</b>
            <span>{user?.email || ''}</span>
          </span>
          <span className="account-mobile-toggle__icon">
            {menuOpen ? <Close size={18} /> : <Menu size={18} />}
          </span>
        </button>

        <aside id="account-menu" className={`account-sidebar ${menuOpen ? 'is-open' : ''}`}>
          <div className="account-sidebar__head">
            <div className="sv-row" style={{ gap: 12 }}>
              <span className="sv-avatar">{initials}</span>
              <div style={{ minWidth: 0 }}>
                <div className="account-sidebar__name">{user?.fullName || (ar ? 'ضيف' : 'Guest')}</div>
                <div className="account-sidebar__email">{user?.email || ''}</div>
              </div>
            </div>
          </div>

          <nav className="account-nav">
            {groups.map((g, gi) => (
              <Fragment key={gi}>
                {g.title && <div className="account-nav__group">{g.title}</div>}
                {g.items.map((it) => {
                  const Ico = it.icon;
                  return (
                    <NavLink
                      key={it.to}
                      to={it.to}
                      end={it.end}
                      className={({ isActive }) => `account-nav__link ${isActive ? 'is-active' : ''}`}
                    >
                      <Ico size={18} /> {it.label}
                    </NavLink>
                  );
                })}
              </Fragment>
            ))}
          </nav>

          <button
            type="button"
            className="account-nav__link"
            onClick={onLogout}
            style={{ width: '100%', textAlign: 'start', background: 'transparent', border: 'none', cursor: 'pointer', marginTop: 6 }}
          >
            <Logout size={18} /> {t('account.logout')}
          </button>
        </aside>

        <div className="account-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
