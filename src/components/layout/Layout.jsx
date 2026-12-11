import { Outlet } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import PriceTicker from './PriceTicker.jsx';
import Toasts from './Toasts.jsx';
import ScrollToTop from './ScrollToTop.jsx';
import CookieConsent from './CookieConsent.jsx';
import SupportChat from '../support/SupportChat.jsx';

export default function Layout() {
  return (
    <div className="sv-app">
      <ScrollToTop />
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
