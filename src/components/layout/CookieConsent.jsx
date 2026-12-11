import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { Shield } from '../ui/Icon.jsx';

// Remembers that a visitor has accepted the cookie notice so the banner only
// appears on their first visit.
const STORAGE_KEY = 'svx-cookie-consent';

export default function CookieConsent() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';
  // Start hidden so the banner never flashes before we read storage.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let accepted = false;
    try {
      accepted = localStorage.getItem(STORAGE_KEY) === 'accepted';
    } catch {
      /* storage unavailable — fall through and show the notice */
    }
    if (!accepted) setVisible(true);
  }, []);

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, 'accepted');
    } catch {
      /* storage unavailable — dismiss for this session only */
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="sv-cookie" dir={ar ? 'rtl' : 'ltr'} role="region" aria-label={t('cookies.title')}>
      <div className="sv-cookie__inner">
        <span className="sv-cookie__icon" aria-hidden="true">
          <Shield size={22} />
        </span>
        <div className="sv-cookie__text">
          <b>{t('cookies.title')}</b>
          <p>{t('cookies.body')}</p>
        </div>
        <div className="sv-cookie__actions">
          <Link to="/legal/cookies" className="sv-cookie__learn">
            {t('cookies.learn')}
          </Link>
          <button type="button" className="sv-btn sv-btn--primary sv-btn--sm" onClick={accept} autoFocus>
            {t('cookies.accept')}
          </button>
        </div>
      </div>
    </div>
  );
}
