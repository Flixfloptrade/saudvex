import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { ChevronRight, Headset, Doc, Info, ArrowRight } from '../components/ui/Icon.jsx';

export default function Help() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(0);

  const faqs = lang === 'ar-SA'
    ? [
        { q: 'ما الحد الأدنى للطلب؟', a: 'الحد الأدنى لكل طلب هو ١٠٬٠٠٠ دولار أمريكي من قيمة المعادن المؤهلة، ويُفرض قبل إنشاء أي طلب.' },
        { q: 'كيف يتم تحديد السعر؟', a: 'يُبنى السعر من سعر فوري إرشادي عالمي (XAU و XAG) بالإضافة إلى علاوة توضيحية لكل منتج. تُحتسب الأسعار والرسوم قبل التأكيد.' },
        { q: 'هل يمكنني الحفظ في الخزانة بدلاً من التوصيل؟', a: 'نعم. اختر الحفظ المؤمّن في الخزانة برسم ثابت قدره ١٠ دولارات، أو التوصيل المدرّع برسم قدره ٢٥ دولاراً لكل طلب.' },
        { q: 'كيف تُحسب الضريبة؟', a: 'يُضاف تقدير ضريبي بنسبة ٨٪ على المجموع الفرعي (قيمة المعدن + العلاوة). التقدير توضيحي وقد يختلف عند التنفيذ الفعلي.' },
        { q: 'ما طرق الدفع المتاحة؟', a: 'ندعم الدفع بالعملات الرقمية أو التحويل البنكي المحلي. مدفوعات البطاقات غير متاحة، ولا تُجمع أي بيانات دفع داخل التطبيق.' },
        { q: 'متى تُحجز السبائك؟', a: 'لا يُحجز المخزون إلا بعد تأكيد دفعتك. جميع الطلبات تبدأ بحالة "بانتظار الدفع".' },
        { q: 'كيف أبيع سبائكي؟', a: 'صفحة البيع تقدّم تقديراً توضيحياً بعد خصم ٥٪، مع حد أدنى للبيع قدره ١٠٬٠٠٠ دولار. يخضع إنشاء طلب البيع للمراجعة قبل التنفيذ.' },
      ]
    : [
        { q: 'What is the order minimum?', a: 'The minimum is $10,000 USD of eligible metal value per order, enforced before any order is created.' },
        { q: 'How is pricing determined?', a: 'Pricing is built from an indicative global spot reference (XAU and XAG) plus an illustrative per-product premium. Prices and fees are verified before checkout.' },
        { q: 'Can I use vault custody instead of delivery?', a: 'Yes. Choose insured vault custody for a flat $10 fee, or armoured delivery for a $25 fee per order.' },
        { q: 'How is tax calculated?', a: 'An 8% tax estimate is added to the subtotal (metal value plus premium). The estimate is indicative and may differ at actual settlement.' },
        { q: 'Which payment methods are available?', a: 'Crypto and local bank transfer are supported. Card payments are unavailable, and no payment credentials are ever collected in-app.' },
        { q: 'When is bullion reserved?', a: 'Inventory is reserved only after your payment is confirmed. Every order begins as awaiting payment.' },
        { q: 'How do I sell my bullion?', a: 'The Sell page provides an illustrative estimate after a 5% adjustment, with a $10,000 sell minimum. Sell-order creation is subject to review before execution.' },
      ];

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('nav.help')}
        title={lang === 'ar-SA' ? 'كيف يمكننا مساعدتك؟' : 'How can we help?'}
        lead={lang === 'ar-SA'
          ? 'إجابات سريعة على الأسئلة الشائعة حول الشراء والدفع والحفظ والبيع.'
          : 'Quick answers to common questions about buying, payment, custody and selling.'}
        crumbs={[{ label: t('nav.help') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            <div className="sv-stack" style={{ gap: 12 }}>
              {faqs.map((f, i) => {
                const isOpen = open === i;
                return (
                  <div key={i} className="sv-card sv-card--flush">
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? -1 : i)}
                      aria-expanded={isOpen}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '16px 18px',
                        background: 'transparent',
                        border: 0,
                        cursor: 'pointer',
                        textAlign: 'start',
                        color: 'inherit',
                        font: 'inherit',
                      }}
                    >
                      <span style={{ fontWeight: 700 }}>{f.q}</span>
                      <ChevronRight
                        size={18}
                        style={{ transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0, color: 'var(--gi-gold)' }}
                      />
                    </button>
                    {isOpen && (
                      <div style={{ padding: '0 18px 18px' }}>
                        <p className="sv-muted" style={{ margin: 0, lineHeight: 1.7 }}>{f.a}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <div className="sv-feature__icon" style={{ marginBottom: 12 }}><Headset size={22} /></div>
                <h3 style={{ marginTop: 0 }}>{lang === 'ar-SA' ? 'لم تجد إجابتك؟' : 'Still need help?'}</h3>
                <p className="sv-muted" style={{ marginTop: 0 }}>
                  {lang === 'ar-SA' ? 'تواصل مع فريق الدعم أو راجع سياساتنا.' : 'Reach our support team or review our policies.'}
                </p>
                <div className="sv-stack" style={{ gap: 8 }}>
                  <Link to="/contact" className="sv-btn sv-btn--primary sv-btn--block sv-btn--sm">
                    <Headset size={16} /> {t('nav.contact')}
                  </Link>
                  <Link to="/returns" className="sv-btn sv-btn--outline sv-btn--block sv-btn--sm">
                    <ArrowRight size={16} data-flip="rtl" /> {t('nav.returns')}
                  </Link>
                  <Link to="/legal/terms" className="sv-btn sv-btn--ghost sv-btn--block sv-btn--sm">
                    <Doc size={16} /> {t('footer.legal')}
                  </Link>
                </div>
              </div>

              <div className="sv-notice" style={{ marginTop: 14 }}>
                <Info size={18} />
                <span>{t('footer.disclaimer')}</span>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
