import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';

// Layered CSS cascade (later file wins), matching the design contract.
import './styles/styles.css';
import './styles/react.css';
import './styles/account.css';
import './styles/account-settings.css';
import './styles/saudi.css';
import './styles/responsive.css';
import './styles/upgrade-theme.css';
import './styles/theme-system.css';
import './styles/brand-optimization.css';
import './styles/professional-polish.css';

import { ThemeProvider } from './context/ThemeContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <AuthProvider>
              <CartProvider>
                <App />
              </CartProvider>
            </AuthProvider>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// Fade out the boot preloader (defined in index.html) once the app has painted.
// A short minimum keeps the animation from flashing on fast loads.
(function dismissPreloader() {
  const MIN_VISIBLE_MS = 650;
  const startedAt = performance.now();

  function hide() {
    const el = document.getElementById('sv-preloader');
    if (!el) return;
    const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt));
    window.setTimeout(() => {
      el.classList.add('is-hidden');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
      window.setTimeout(() => el.remove(), 900); // safety net
    }, wait);
  }

  requestAnimationFrame(() => requestAnimationFrame(hide));
})();
