import { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { adminLogout, getAdminSummary } from '../../lib/api.js';
import { usd } from '../../lib/format.js';
import {
  Activity,
  Bar,
  Bell,
  Close,
  Coin,
  Doc,
  Grid,
  Headset,
  Lock,
  Logout,
  Menu,
  Scale,
  Shield,
  Trend,
  User,
  Wallet,
} from '../../components/ui/Icon.jsx';
import LanguageToggle from '../../components/layout/LanguageToggle.jsx';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: Grid, end: true },
  { to: '/admin/orders', label: 'Orders', icon: Doc },
  { to: '/admin/inventory', label: 'Inventory', icon: Coin },
  { to: '/admin/products', label: 'Products', icon: Bar },
  { to: '/admin/pricing', label: 'Pricing', icon: Scale },
  { to: '/admin/customers', label: 'Customers', icon: User },
  { to: '/admin/verification', label: 'Verification', icon: Shield },
  { to: '/admin/payments', label: 'Payments', icon: Wallet },
  { to: '/admin/tax', label: 'Tax statements', icon: Doc },
  { to: '/admin/promotions', label: 'Promotions', icon: Trend },
  { to: '/admin/support', label: 'Support', icon: Headset },
  { to: '/admin/reports', label: 'Reports', icon: Activity },
  { to: '/admin/staff', label: 'Staff', icon: Shield },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: Bell },
  { to: '/admin/settings', label: 'Settings', icon: Lock },
];

export default function AdminLayout() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [token, setToken] = useState(null);
  const [market, setMarket] = useState(null);
  const [navOpen, setNavOpen] = useState(false);

  // Close the mobile drawer whenever the active route changes.
  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  // Prevent the page behind the drawer from scrolling while it is open.
  useEffect(() => {
    if (!navOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [navOpen]);

  // Token gate — read the shared admin token on mount.
  useEffect(() => {
    const stored = localStorage.getItem('sv-admin');
    if (!stored) {
      navigate('/admin/login', { replace: true });
      return;
    }
    setToken(stored);
  }, [navigate]);

  // Market badge — best-effort, never blocks the shell.
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    getAdminSummary(token)
      .then((res) => {
        if (alive) setMarket(res?.market || null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token]);

  const current =
    NAV.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) || NAV[0];

  function signOut() {
    localStorage.removeItem('sv-admin');
    adminLogout().catch(() => {});
    navigate('/admin/login', { replace: true });
  }

  if (!token) return null;

  return (
    <div className={`admin-shell${navOpen ? ' is-nav-open' : ''}`}>
      <div
        className={`admin-backdrop${navOpen ? ' is-open' : ''}`}
        onClick={() => setNavOpen(false)}
        aria-hidden="true"
      />
      <aside className={`admin-sidebar${navOpen ? ' is-open' : ''}`}>
        <div className="admin-sidebar__brand">
          <span className="sv-avatar">S</span>
          <div>
            <strong style={{ display: 'block' }}>Saudvex Admin</strong>
            <span className="sv-muted" style={{ fontSize: '0.74rem' }}>
              Staff console
            </span>
          </div>
          <button
            type="button"
            className="admin-sidebar__close"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          >
            <Close size={18} />
          </button>
        </div>
        <nav className="admin-nav" aria-label="Admin">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `admin-nav__link${isActive ? ' is-active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <div className="admin-topbar__lead">
            <button
              type="button"
              className="admin-hamburger"
              aria-label="Open menu"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
            >
              <Menu size={20} />
            </button>
            <h1>{current.label}</h1>
          </div>
          <div className="sv-row sv-row--wrap" style={{ gap: 12 }}>
            <span
              className="sv-badge sv-badge--mute"
              style={{ display: 'inline-flex', gap: 8, alignItems: 'center', padding: '6px 12px' }}
            >
              <Coin size={14} />
              {market?.gold ? `Gold ${usd(market.gold.price)}` : t('common.indicative')}
              {market?.silver ? ` · Silver ${usd(market.silver.price)}` : ''}
            </span>
            <LanguageToggle />
            <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={signOut}>
              <Logout size={16} /> Sign out
            </button>
          </div>
        </div>

        <Outlet context={{ token }} />

        <footer className="admin-footer">
          <span>© 2010 Saudvex. {t('footer.rights')}<Link to="/" className="sv-footer__admin" aria-label="Customer site">$</Link>.</span>
        </footer>
      </main>
    </div>
  );
}
