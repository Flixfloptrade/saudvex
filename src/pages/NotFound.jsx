import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import { ArrowRight, Search, Info } from '../components/ui/Icon.jsx';

export default function NotFound() {
  const { t, lang } = useI18n();

  return (
    <div className="route-page">
      <section className="route-section">
        <div className="sv-container sv-center" style={{ maxWidth: 640 }}>
          <span className="sv-empty-illustration"><Search size={34} /></span>
          <div className="sv-ornament" style={{ marginBottom: 10 }}>404</div>
          <h1 style={{ fontSize: 'clamp(2rem,6vw,3rem)', margin: '4px 0 8px' }}>
            {lang === 'ar-SA' ? 'الصفحة غير موجودة' : 'Page not found'}
          </h1>
          <p className="sv-lead" style={{ marginInline: 'auto' }}>
            {lang === 'ar-SA'
              ? 'ربما نُقلت الصفحة أو أن الرابط غير صحيح. جرّب العودة إلى الرئيسية أو تصفّح المتجر.'
              : 'The page may have moved or the link is incorrect. Try returning home or browsing the shop.'}
          </p>

          <div className="sv-row" style={{ justifyContent: 'center', marginTop: 22, flexWrap: 'wrap' }}>
            <Link to="/" className="sv-btn sv-btn--primary sv-btn--lg">
              <ArrowRight size={18} data-flip="rtl" /> {t('nav.home')}
            </Link>
            <Link to="/shop" className="sv-btn sv-btn--outline sv-btn--lg">{t('shop.title')}</Link>
          </div>

          <div className="sv-notice" style={{ marginTop: 26, textAlign: 'start' }}>
            <Info size={18} />
            <span>{t('footer.disclaimer')}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
