import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { Headset, Globe, Info, ArrowRight } from '../../components/ui/Icon.jsx';

export default function CustomerCare() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar-SA';

  const channels = [
    { key: 'email', title: ar ? 'البريد الإلكتروني' : 'Email', value: 'support@saudvex.com', icon: Globe },
    { key: 'phone', title: ar ? 'الهاتف' : 'Phone', value: '+966 11 000 0000', icon: Headset },
    { key: 'hours', title: ar ? 'ساعات العمل' : 'Hours', value: ar ? 'الأحد – الخميس، ٩ ص – ٦ م' : 'Sun – Thu, 9am – 6pm', icon: Info },
  ];

  const faqs = [
    { q: ar ? 'ما الحد الأدنى للطلب؟' : 'What is the order minimum?', a: ar ? 'الحد الأدنى ١٠٬٠٠٠ دولار من المعادن المؤهلة قبل الدفع.' : 'The minimum is $10,000 of eligible metals before checkout.' },
    { q: ar ? 'ما طرق الحفظ المتاحة؟' : 'What custody options are available?', a: ar ? 'يمكنك اختيار الحفظ المؤمّن في الخزانة أو التوصيل المدرّع.' : 'You can choose insured vault custody or armoured delivery.' },
    { q: ar ? 'كيف يتم تأكيد الدفع؟' : 'How is payment confirmed?', a: ar ? 'نحدّث حالة الدفع، ولا تُحجز القطع إلا بعد تأكيد دفعتك.' : 'We update your payment status, and items are reserved only after your payment is confirmed.' },
    { q: ar ? 'هل التسعير نهائي؟' : 'Is the pricing final?', a: ar ? 'الأسعار المعروضة إرشادية وليست عرض سعر قابل للتنفيذ.' : 'Displayed prices are indicative and not an executable dealer quote.' },
  ];

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.care')}</h1>
          <p className="sv-muted">{ar ? 'نحن هنا لمساعدتك.' : 'We are here to help.'}</p>
        </div>
        <Link to="/contact" className="sv-btn sv-btn--primary sv-btn--sm">
          {t('nav.contact')} <ArrowRight size={16} data-flip="rtl" />
        </Link>
      </header>

      <div className="sv-grid sv-grid--3">
        {channels.map((c) => {
          const Ico = c.icon;
          return (
            <div className="sv-card" key={c.key}>
              <span className="sv-empty-illustration" style={{ width: 52, height: 52, margin: '0 0 12px' }}><Ico size={22} /></span>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.05rem' }}>{c.title}</h3>
              <p className="sv-muted" style={{ margin: 0 }}>{c.value}</p>
            </div>
          );
        })}
      </div>

      <div className="sv-card">
        <div className="settings-card__head">
          <div>
            <h3>{ar ? 'الأسئلة الشائعة' : 'Frequently asked questions'}</h3>
            <p className="sv-muted">{ar ? 'إجابات سريعة على أكثر الأسئلة شيوعاً.' : 'Quick answers to common questions.'}</p>
          </div>
        </div>
        <div className="account-list">
          {faqs.map((f, i) => (
            <div className="account-list__item" key={i} style={{ alignItems: 'flex-start' }}>
              <div>
                <b>{f.q}</b>
                <div className="sv-muted" style={{ fontSize: '0.86rem', marginTop: 4 }}>{f.a}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="sv-notice">
        <Headset size={18} />
        <span>
          {ar
            ? 'لم تجد ما تبحث عنه؟ تواصل مع فريق الدعم وسنرد عليك في أقرب وقت.'
            : 'Did not find what you were looking for? Reach our support team and we will get back to you shortly.'}
        </span>
      </div>
    </>
  );
}
