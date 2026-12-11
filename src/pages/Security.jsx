import { useI18n } from '../context/LanguageContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { Shield, Lock, Bolt, Check, Doc, Info, Vault, Activity, Globe } from '../components/ui/Icon.jsx';

export default function Security() {
  const { t, lang } = useI18n();

  const features = [
    {
      icon: Bolt,
      title: t('home.feature.verify.title'),
      body: lang === 'ar-SA'
        ? 'تُتحقق الأسعار والحد الأدنى والمخزون قبل إنشاء أي طلب، فلا يمكن التلاعب بالأسعار.'
        : 'Prices, minimums and inventory are verified before any order is created, so pricing cannot be tampered with.',
    },
    {
      icon: Lock,
      title: lang === 'ar-SA' ? 'جلسات محمية' : 'Protected sessions',
      body: lang === 'ar-SA'
        ? 'تُستخدم ملفات تعريف ارتباط HTTP-only ومقيّدة بنفس الموقع، فلا يمكن قراءتها عبر JavaScript.'
        : 'Sessions rely on HTTP-only, same-site cookies that JavaScript cannot read.',
    },
    {
      icon: Shield,
      title: lang === 'ar-SA' ? 'تجزئة كلمات المرور' : 'Password hashing',
      body: lang === 'ar-SA'
        ? 'تُخزَّن كلمات المرور كتجزئة scrypt مع ملح، ولا تُخزَّن أبداً كنص صريح.'
        : 'Passwords are stored as salted scrypt hashes and are never kept in plain text.',
    },
    {
      icon: Check,
      title: lang === 'ar-SA' ? 'التحقق عبر المزوّد فقط' : 'Provider-only verification',
      body: lang === 'ar-SA'
        ? 'تأتي حالة التوثيق حصراً من مزوّد التحقق من الهوية المعتمد.'
        : 'Verification status comes exclusively from our identity-verification provider.',
    },
    {
      icon: Vault,
      title: lang === 'ar-SA' ? 'سلامة الطلب' : 'Order integrity',
      body: lang === 'ar-SA'
        ? 'يُتحقق من كل طلب من البداية إلى النهاية قبل تأكيده لحماية مشترياتك.'
        : 'Every order is verified end-to-end before it is confirmed, protecting your purchase.',
    },
    {
      icon: Doc,
      title: lang === 'ar-SA' ? 'مخزن مشفّر' : 'Encrypted store',
      body: lang === 'ar-SA'
        ? 'تُحفظ بيانات الحساب والطلبات في مخزن مشفّر لحماية معلوماتك.'
        : 'Account and order data are kept in an encrypted store to protect your information.',
    },
  ];

  const limits = lang === 'ar-SA'
    ? [
        'لا تُجمع أي بيانات بطاقات أو حسابات بنكية أو مفاتيح عملات رقمية داخل التطبيق.',
        'الأسعار إرشادية وليست عروض أسعار قابلة للتنفيذ.',
      ]
    : [
        'No card, bank or crypto credentials are ever collected in-app.',
        'Prices are indicative and not executable dealer quotes.',
      ];

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('nav.security')}
        title={t('nav.security')}
        lead={lang === 'ar-SA'
          ? 'الأمان مبنيّ على التحقق: يُتحقق من كل سعر ورسوم وحد أدنى قبل التنفيذ.'
          : 'Security is built on verification: every price, fee and minimum is checked before execution.'}
        crumbs={[{ label: t('nav.security') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="sv-grid sv-grid--3">
            {features.map((f, i) => {
              const Ico = f.icon;
              return (
                <div key={i} className="sv-card sv-card--hover">
                  <div className="sv-feature__icon" style={{ marginBottom: 12 }}><Ico size={22} /></div>
                  <h3 style={{ marginTop: 0 }}>{f.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.9rem' }}>{f.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="route-section" style={{ background: 'var(--gi-panel-2)', borderBlock: '1px solid var(--gi-border)' }}>
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            <div>
              <span className="sv-eyebrow">{lang === 'ar-SA' ? 'الشفافية' : 'Transparency'}</span>
              <h2 style={{ marginTop: 4 }}>{lang === 'ar-SA' ? 'حدود الخدمة' : 'Service limitations'}</h2>
              <div className="sv-notice sv-notice--warn" style={{ marginTop: 12 }}>
                <Info size={18} />
                <span>{t('footer.disclaimer')}</span>
              </div>
              <ul className="prose" style={{ paddingInlineStart: '1.2em', marginTop: 16 }}>
                {limits.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>

            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <div className="sv-row sv-row--between" style={{ alignItems: 'center' }}>
                  <span className="sv-eyebrow">{lang === 'ar-SA' ? 'مبادئ' : 'Principles'}</span>
                  <Globe size={18} />
                </div>
                <h3>{lang === 'ar-SA' ? 'افتراضات آمنة' : 'Secure by default'}</h3>
                <dl className="sv-keyvalue" style={{ marginTop: 8 }}>
                  <dt>{lang === 'ar-SA' ? 'التحقق من الطلب' : 'Order verification'}</dt>
                  <dd><span className="sv-badge sv-badge--ok"><Check size={13} /> {lang === 'ar-SA' ? 'مفعّل' : 'On'}</span></dd>
                  <dt>{lang === 'ar-SA' ? 'جلسات آمنة' : 'Secure sessions'}</dt>
                  <dd><span className="sv-badge sv-badge--ok"><Check size={13} /> {lang === 'ar-SA' ? 'مفعّل' : 'On'}</span></dd>
                  <dt>{lang === 'ar-SA' ? 'تجزئة scrypt' : 'scrypt hashing'}</dt>
                  <dd><span className="sv-badge sv-badge--ok"><Check size={13} /> {lang === 'ar-SA' ? 'مفعّل' : 'On'}</span></dd>
                  <dt>{lang === 'ar-SA' ? 'الدفع في التطبيق' : 'In-app payments'}</dt>
                  <dd><span className="sv-badge sv-badge--mute"><Lock size={13} /> {lang === 'ar-SA' ? 'معطّل' : 'Off'}</span></dd>
                </dl>
                <div className="sv-notice" style={{ marginTop: 14 }}>
                  <Activity size={18} />
                  <span>{lang === 'ar-SA' ? 'يُراقَب نشاط حسابك للحفاظ على أمانه.' : 'Your account activity is monitored to keep it secure.'}</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
