import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { Check, Scale, Shield, Refresh, ArrowRight, Vault } from '../components/ui/Icon.jsx';

export default function Returns() {
  const { t, lang } = useI18n();

  const eligible = lang === 'ar-SA'
    ? [
        'المنتجات في حالتها الأصلية وبكامل تغليفها الأمني وبيان النقاء غير مفتوح.',
        'الطلبات المدفوعة والمؤكّدة من الخادم فقط — لا تُقبل الطلبات المعلّقة أو الملغاة.',
        'الإبلاغ عن أي عيب أو خطأ في الشحنة خلال ٤٨ ساعة من التسليم.',
      ]
    : [
        'Products in original condition with intact security packaging and an unopened assay certificate.',
        'Only orders that are paid and confirmed — pending or cancelled orders are not eligible.',
        'Any defect or shipping error reported within 48 hours of handover.',
      ];

  const notEligible = lang === 'ar-SA'
    ? [
        'المنتجات المفتوحة أو التي أُزيل تغليفها الأمني.',
        'السبائك المخصّصة أو المُخصَّصة باسم العميل.',
        'الطلبات التي مضى عليها أكثر من ١٤ يوماً دون سبب معتمد.',
      ]
    : [
        'Products that have been opened or had their security packaging removed.',
        'Custom-minted or customer-serialised bullion.',
        'Requests more than 14 days after delivery without an approved reason.',
      ];

  const steps = lang === 'ar-SA'
    ? [
        'أرسل طلب الإرجاع من لوحتك أو عبر صفحة الاتصال خلال المدة المسموحة.',
        'يراجع فريق الدعم الطلب ويتحقق من الأهلية وبيانات التسليم.',
        'نرتّب استلاماً مؤمّناً أو إعادة توجيه الحيازة في الخزانة.',
        'تُعالج الاستردادات عبر نفس قناة الدفع بعد فحص المنتج.',
      ]
    : [
        'Submit a return request from your dashboard or via the Contact page within the allowed window.',
        'Support reviews the request and verifies eligibility and delivery details.',
        'We arrange insured collection or redirect your vault holding.',
        'Refunds are processed via the same payment channel after inspection.',
      ];

  const timeframes = lang === 'ar-SA'
    ? [
        { label: 'نافذة الإبلاغ', value: 'حتى ١٤ يوماً من التسليم' },
        { label: 'مراجعة الأهلية', value: '١–٢ يوم عمل' },
        { label: 'ترتيب الاستلام المؤمّن', value: '٢–٥ أيام عمل' },
        { label: 'معالجة الاسترداد', value: '٣–٧ أيام عمل' },
      ]
    : [
        { label: 'Reporting window', value: 'Up to 14 days from delivery' },
        { label: 'Eligibility review', value: '1–2 business days' },
        { label: 'Insured collection', value: '2–5 business days' },
        { label: 'Refund processing', value: '3–7 business days' },
      ];

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('footer.legal')}
        title={t('nav.returns')}
        lead={lang === 'ar-SA'
          ? 'سياسة الإرجاع والاسترداد لحماية مشترياتك مع وضوح كامل في الأهلية والمدد.'
          : 'Our returns and refund policy protects your purchase with clear eligibility and timeframes.'}
        crumbs={[{ label: t('nav.returns') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            <article className="prose">
              <h2 style={{ marginTop: 0 }}>{lang === 'ar-SA' ? 'نظرة عامة' : 'Overview'}</h2>
              <p>
                {lang === 'ar-SA'
                  ? 'نظراً لأن السبائك مصنّفة كمنتجات استثمارية، فإن قبول الإرجاع يخضع لشروط صارمة تتعلّق بحالة المنتج وتغليفه الأمني. تؤكّد هذه السياسة أن كل إرجاع مقبول يُعالج بسرعة وبشفافية، وأن أي عيب من جانبنا يُعالج على حسابنا.'
                  : 'Because bullion is an investment-grade product, returns are accepted under strict conditions related to the product state and its security packaging. This policy confirms that every accepted return is handled quickly and transparently, and that any fault on our side is resolved at our cost.'}
              </p>

              <h2>{lang === 'ar-SA' ? 'الأهلية' : 'Eligibility'}</h2>
              <h3 style={{ marginTop: '1em' }}>{lang === 'ar-SA' ? 'مؤهَّل للإرجاع' : 'Eligible'}</h3>
              <ul>{eligible.map((e, i) => <li key={i}>{e}</li>)}</ul>
              <h3>{lang === 'ar-SA' ? 'غير مؤهَّل للإرجاع' : 'Not eligible'}</h3>
              <ul>{notEligible.map((e, i) => <li key={i}>{e}</li>)}</ul>

              <h2>{lang === 'ar-SA' ? 'خطوات الإرجاع' : 'Return process'}</h2>
              <ol>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>

              <h2>{lang === 'ar-SA' ? 'المدد الزمنية' : 'Timeframes'}</h2>
              <div className="sv-table-wrap">
                <table className="sv-table">
                  <thead>
                    <tr>
                      <th>{lang === 'ar-SA' ? 'المرحلة' : 'Stage'}</th>
                      <th className="num">{lang === 'ar-SA' ? 'المدة' : 'Timeframe'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeframes.map((r, i) => (
                      <tr key={i}><td><strong>{r.label}</strong></td><td className="num sv-num">{r.value}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h2>{lang === 'ar-SA' ? 'مرجعية الرسوم' : 'Fee reference'}</h2>
              <p>
                {lang === 'ar-SA'
                  ? 'ترتبط رسوم الحفظ والتوصيل بالطلب الأصلي ولا تُسترد عند الإلغاء بسبب تغيّر رأي المشتري. أما في حالات العيب أو الخطأ من جانبنا فتُعالج الرسوم بالكامل.'
                  : 'Vault and delivery fees relate to the original order and are non-refundable for buyer’s-remorse cancellations. In cases of defect or error on our side, fees are handled in full.'}
              </p>
            </article>

            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <div className="sv-feature__icon" style={{ marginBottom: 12 }}><Refresh size={22} /></div>
                <h3 style={{ marginTop: 0 }}>{lang === 'ar-SA' ? 'ملخّص سريع' : 'Quick summary'}</h3>
                <dl className="sv-keyvalue" style={{ marginTop: 8 }}>
                  <dt>{lang === 'ar-SA' ? 'نافذة الإرجاع' : 'Return window'}</dt><dd>{lang === 'ar-SA' ? '١٤ يوماً' : '14 days'}</dd>
                  <dt>{lang === 'ar-SA' ? 'الشرط الأساسي' : 'Key condition'}</dt><dd>{lang === 'ar-SA' ? 'تغليف غير مفتوح' : 'Unopened packaging'}</dd>
                  <dt>{lang === 'ar-SA' ? 'معالجة الاسترداد' : 'Refund processing'}</dt><dd>{lang === 'ar-SA' ? '٣–٧ أيام' : '3–7 days'}</dd>
                </dl>
                <div className="sv-row" style={{ gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                  <span className="sv-pill"><Scale size={15} /> {lang === 'ar-SA' ? 'شفافية كاملة' : 'Fully transparent'}</span>
                  <span className="sv-pill"><Vault size={15} /> {t('common.vault')}</span>
                </div>
                <Link to="/contact" className="sv-btn sv-btn--primary sv-btn--block sv-btn--sm" style={{ marginTop: 14 }}>
                  <ArrowRight size={16} data-flip="rtl" /> {lang === 'ar-SA' ? 'ابدأ طلب إرجاع' : 'Start a return'}
                </Link>
              </div>

              <div className="sv-notice sv-notice--warn" style={{ marginTop: 14 }}>
                <Shield size={18} />
                <span>
                  {lang === 'ar-SA'
                    ? 'يخضع كل طلب إرجاع لفحص الأهلية والتحقق الموصوفين أعلاه.'
                    : 'Every return is subject to the eligibility and verification checks described above.'}
                </span>
              </div>
            </aside>
          </div>

          <div className="sv-notice" style={{ marginTop: 24 }}>
            <Check size={18} />
            <span>{t('common.currencyNote')} · {t('footer.disclaimer')}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
