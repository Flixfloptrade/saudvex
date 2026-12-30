import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import PriceTicker from './PriceTicker.jsx';
import Toasts from './Toasts.jsx';
import ScrollToTop from './ScrollToTop.jsx';
import ScrollProgress from './ScrollProgress.jsx';
import CookieConsent from './CookieConsent.jsx';
import SupportChat from '../support/SupportChat.jsx';
import { recordVisit } from '../../lib/api.js';

export default function Layout() {
  const location = useLocation();
  const lastPath = useRef(null);

  // Record one website view per storefront route. Fire-and-forget: analytics
  // must never block or break navigation.
  useEffect(() => {
    const path = location.pathname + location.search;
    if (lastPath.current === path) return;
    lastPath.current = path;
    recordVisit(path).catch(() => {});
  }, [location]);

  return (
    <div className="sv-app">
      <ScrollToTop />
      <ScrollProgress />
      <Header />
      <PriceTicker />
      <main className="sv-main">
        <Outlet />
      </main>
      <Footer />
      <Toasts />
      <SupportChat />
      <CookieConsent />
    </div>
  );
}
