import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { Grid, Bar, Scale, Truck, ArrowRight, Trend } from '../../components/ui/Icon.jsx';

export default function Explore() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';

  const cards = [
    {
      to: '/shop',
      icon: Grid,
      title: ar ? 'تصفّح السبائك' : 'Browse bullion',
      desc: ar ? 'اكتشف سبائك وعملات الذهب والفضة.' : 'Discover gold and silver bars and coins.',
    },
    {
      to: '/prices',
      icon: Bar,
      title: ar ? 'الأسعار المباشرة' : 'Live prices',
      desc: ar ? 'تابع السعر الإرشادي لعياري XAU و XAG.' : 'Follow indicative spot for XAU and XAG.',
    },
    {
      to: '/sell',
      icon: Scale,
      title: ar ? 'البيع' : 'Sell',
      desc: ar ? 'احصل على تقدير إرشادي لإعادة الشراء.' : 'Get an indicative buyback estimate.',
    },
    {
      to: '/how-it-works',
      icon: Truck,
      title: ar ? 'كيف يعمل' : 'How it works',
      desc: ar ? 'تعرّف على خطوات الشراء والحفظ والتوصيل.' : 'Learn the buying, custody and delivery steps.',
    },
  ];

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.explore')}</h1>
          <p className="sv-muted">{ar ? 'استكشف المنصة وتعلّم المزيد.' : 'Explore the platform and learn more.'}</p>
        </div>
        <span className="sv-badge"><Trend size={13} /> {ar ? 'استكشف' : 'Explore'}</span>
      </header>

      <div className="sv-grid sv-grid--2">
        {cards.map((c) => {
          const Ico = c.icon;
          return (
            <Link key={c.to} to={c.to} className="sv-card sv-card--hover" style={{ display: 'block' }}>
              <div className="sv-row" style={{ gap: 14, marginBottom: 10 }}>
                <span className="sv-empty-illustration" style={{ width: 52, height: 52, margin: 0 }}><Ico size={22} /></span>
                <h3 style={{ margin: 0 }}>{c.title}</h3>
              </div>
              <p className="sv-muted" style={{ marginBottom: 12 }}>{c.desc}</p>
              <span className="sv-eyebrow">{ar ? 'اذهب' : 'Go'} <ArrowRight size={15} data-flip="rtl" /></span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
