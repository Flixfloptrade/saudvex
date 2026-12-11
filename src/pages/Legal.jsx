import { Link, useParams, Navigate } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { usd } from '../lib/format.js';
import { BUSINESS } from '../../data/catalog.js';
import { Info, Doc } from '../components/ui/Icon.jsx';

const NAV = [
  { slug: 'terms', en: 'Terms of Service', ar: 'شروط الخدمة' },
  { slug: 'privacy', en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
  { slug: 'cookies', en: 'Cookie Policy', ar: 'سياسة ملفات تعريف الارتباط' },
  { slug: 'pricing', en: 'Pricing & Fees', ar: 'التسعير والرسوم' },
  { slug: 'shipping', en: 'Shipping & Delivery', ar: 'الشحن والتوصيل' },
  { slug: 'refunds', en: 'Refunds & Returns', ar: 'الاسترداد والإرجاع' },
  { slug: 'risks', en: 'Risk Disclosure', ar: 'الإفصاح عن المخاطر' },
  { slug: 'tax', en: 'Tax Statement', ar: 'الإفصاح الضريبي' },
];

const UPDATED = '2026-11-01';

const DOCS = {
  terms: {
    title: { en: 'Terms of Service', ar: 'شروط الخدمة' },
    intro: {
      en: 'These terms govern your use of the Saudvex marketplace. By accessing the service you agree to use it only for lawful purposes.',
      ar: 'تنظّم هذه الشروط استخدامك لسوق سوفكس. بدخولك إلى الخدمة فإنك توافق على استخدامها للأغراض المشروعة فقط.',
    },
    sections: [
      { h: { en: 'Eligibility', ar: 'الأهلية' }, p: [
        { en: 'You must be of legal age and legally able to enter into contracts in your jurisdiction to use the service.', ar: 'يجب أن تكون بالسنّ القانونية وقادراً قانوناً على إبرام العقود في نطاق اختصاصك لاستخدام الخدمة.' },
      ] },
      { h: { en: 'Accounts', ar: 'الحسابات' }, p: [
        { en: 'You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account.', ar: 'أنت مسؤول عن الحفاظ على سرّية بيانات حسابك وعن كل نشاط يجري عبره.' },
      ] },
      { h: { en: 'Acceptable use', ar: 'الاستخدام المقبول' }, p: [
        { en: 'You agree not to misuse the service, attempt to circumvent our security measures, or interfere with its normal operation.', ar: 'توافق على عدم إساءة استخدام الخدمة أو محاولة تجاوز وسائل الحماية أو تعطيل عملها الطبيعي.' },
      ] },
      { h: { en: 'Limitation of liability', ar: 'حدود المسؤولية' }, p: [
        { en: 'The service is provided on an as-is basis without warranties. Prices are indicative and not executable offers.', ar: 'تُقدَّم الخدمة كما هي دون أي ضمانات. الأسعار إرشادية وليست عروضاً قابلة للتنفيذ.' },
      ] },
    ],
  },
  privacy: {
    title: { en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
    intro: {
      en: 'This policy explains what data Saudvex collects and how it is handled. We collect only what is required to operate your account and the checkout flow.',
      ar: 'توضّح هذه السياسة البيانات التي تجمعها سوفكس وكيفية التعامل معها. نجمع فقط ما يلزم لتشغيل حسابك ومسار الدفع.',
    },
    sections: [
      { h: { en: 'Data we collect', ar: 'البيانات التي نجمعها' }, p: [
        { en: 'Account email, display name, locale and custody preference; and order details you submit during checkout.', ar: 'البريد الإلكتروني للحساب، واسم العرض، واللغة، وتفضيل الحفظ؛ وتفاصيل الطلب التي ترسلها أثناء الدفع.' },
      ] },
      { h: { en: 'Data we never collect', ar: 'بيانات لا نجمعها إطلاقاً' }, p: [
        { en: 'No card numbers, bank credentials, crypto keys or biometric data are ever collected in-app.', ar: 'لا تُجمع أبداً أرقام البطاقات أو بيانات البنك أو مفاتيح العملات الرقمية أو البيانات الحيوية داخل التطبيق.' },
      ] },
      { h: { en: 'How we use data', ar: 'كيف نستخدم البيانات' }, p: [
        { en: 'Data is used solely to operate your account, including your quotes and order records.', ar: 'تُستخدم البيانات فقط لتشغيل حسابك، بما يشمل عروض الأسعار وسجلات الطلبات.' },
      ] },
      { h: { en: 'Your rights', ar: 'حقوقك' }, p: [
        { en: 'You may request access to, correction of, or deletion of your account data at any time.', ar: 'يمكنك طلب الوصول إلى بيانات حسابك أو تصحيحها أو حذفها في أي وقت.' },
      ] },
    ],
  },
  cookies: {
    title: { en: 'Cookie Policy', ar: 'سياسة ملفات تعريف الارتباط' },
    intro: {
      en: 'We use a minimal set of cookies strictly necessary to operate the service and remember your preferences.',
      ar: 'نستخدم مجموعة محدودة من ملفات تعريف الارتباط الضرورية لتشغيل الخدمة وتذكّر تفضيلاتك.',
    },
    sections: [
      { h: { en: 'Essential cookies', ar: 'الملفات الأساسية' }, p: [
        { en: 'A session cookie is HTTP-only and same-site, used only to keep you signed in.', ar: 'ملف الجلسة هو HTTP-only ومقيّد بنفس الموقع، ويُستخدم فقط لإبقائك مسجّلاً للدخول.' },
      ] },
      { h: { en: 'Preference storage', ar: 'تخزين التفضيلات' }, p: [
        { en: 'Your language, theme and cart are stored locally in your browser, not shared with third parties.', ar: 'تُخزَّن اللغة والمظهر والسلة محلياً في متصفحك ولا تُشارك مع أطراف ثالثة.' },
      ] },
      { h: { en: 'Managing cookies', ar: 'إدارة الملفات' }, p: [
        { en: 'You can clear cookies and local storage from your browser settings at any time.', ar: 'يمكنك مسح ملفات تعريف الارتباط والتخزين المحلي من إعدادات متصفحك في أي وقت.' },
      ] },
    ],
  },
  pricing: {
    title: { en: 'Pricing & Fees', ar: 'التسعير والرسوم' },
    intro: {
      en: 'All prices are shown in US dollars. Pricing is derived from an indicative global spot reference plus an illustrative per-product premium.',
      ar: 'تُعرض جميع الأسعار بالدولار الأمريكي. يُشتق التسعير من سعر فوري إرشادي عالمي مع علاوة توضيحية لكل منتج.',
    },
    sections: [
      { h: { en: 'Spot reference', ar: 'السعر المرجعي' }, p: [
        { en: 'Gold (XAU) and silver (XAG) are quoted per troy ounce. Per-gram values divide that price by 31.1034768.', ar: 'يُسعَّر الذهب (XAU) والفضة (XAG) لكل أونصة ترويسية. تُقسم القيمة للجرام على 31.1034768.' },
      ] },
      { h: { en: 'Fees', ar: 'الرسوم' }, p: [
        { en: `Vault custody costs ${usd(BUSINESS.vaultFeeUsd)} per order and armoured delivery costs ${usd(BUSINESS.deliveryFeeUsd)} per order.`, ar: `تبلغ رسوم الحفظ في الخزانة ${usd(BUSINESS.vaultFeeUsd)} لكل طلب، ورسوم التوصيل المدرّع ${usd(BUSINESS.deliveryFeeUsd)} لكل طلب.` },
      ] },
      { h: { en: 'Minimums', ar: 'الحدود الدنيا' }, p: [
        { en: `The order minimum is ${usd(BUSINESS.minOrderUsd)} and the sell minimum is ${usd(BUSINESS.sellMinimumUsd)}.`, ar: `الحد الأدنى للطلب ${usd(BUSINESS.minOrderUsd)} والحد الأدنى للبيع ${usd(BUSINESS.sellMinimumUsd)}.` },
      ] },
      { h: { en: 'Indicative nature', ar: 'الطبيعة الإرشادية' }, p: [
        { en: 'Displayed prices are not executable dealer quotes and may change before confirmation.', ar: 'الأسعار المعروضة ليست عروضاً قابلة للتنفيذ وقد تتغيّر قبل التأكيد.' },
      ] },
    ],
  },
  shipping: {
    title: { en: 'Shipping & Delivery', ar: 'الشحن والتوصيل' },
    intro: {
      en: 'Bullion can be held in insured vault custody or shipped by armoured, insured delivery within approved coverage areas.',
      ar: 'يمكن حفظ السبائك في خزانة مؤمّنة أو شحنها عبر توصيل مدرّع ومؤمّن داخل مناطق التغطية المعتمدة.',
    },
    sections: [
      { h: { en: 'Coverage', ar: 'التغطية' }, p: [
        { en: 'Delivery is available only within approved coverage areas; elsewhere, vault custody is the default option.', ar: 'يتاح التوصيل فقط داخل مناطق التغطية المعتمدة؛ وخارجها يكون الحفظ في الخزانة الخيار الافتراضي.' },
      ] },
      { h: { en: 'Insurance', ar: 'التأمين' }, p: [
        { en: 'Every shipment and vault holding is insured at market value until handover or storage confirmation.', ar: 'كل شحنة وكل حيازة في الخزانة مؤمّنة بالقيمة السوقية حتى التسليم أو تأكيد الحفظ.' },
      ] },
      { h: { en: 'Timelines', ar: 'المدد الزمنية' }, p: [
        { en: 'Reservation follows payment confirmation; armoured dispatch is prepared within 1–2 business days.', ar: 'يتبع الحجز تأكيد الدفع؛ ويُحضَّر الإرسال المدرّع خلال ١–٢ يوم عمل.' },
      ] },
    ],
  },
  refunds: {
    title: { en: 'Refunds & Returns', ar: 'الاسترداد والإرجاع' },
    intro: {
      en: 'Returns are accepted within 14 days of delivery where the product remains in its original, unopened security packaging.',
      ar: 'يُقبل الإرجاع خلال ١٤ يوماً من التسليم إذا بقي المنتج في تغليفه الأمني الأصلي غير المفتوح.',
    },
    sections: [
      { h: { en: 'Eligibility', ar: 'الأهلية' }, p: [
        { en: 'Only paid and confirmed orders are eligible. Opened or resized bullion is not returnable.', ar: 'لا تكون مؤهّلة إلا الطلبات المدفوعة والمؤكّدة. لا تُقبل السبائك المفتوحة أو المعاد تشكيلها.' },
      ] },
      { h: { en: 'Process', ar: 'الإجراء' }, p: [
        { en: 'Submit a request, and support will verify eligibility and arrange insured collection or vault redirection.', ar: 'أرسل طلباً، وسيتحقق الدعم من الأهلية ويرتّب استلاماً مؤمّناً أو إعادة توجيه الحيازة.' },
      ] },
      { h: { en: 'Timeframes', ar: 'المدد' }, p: [
        { en: 'Eligibility review takes 1–2 business days and refunds are processed within 3–7 business days.', ar: 'تستغرق مراجعة الأهلية ١–٢ يوم عمل وتُعالج الاستردادات خلال ٣–٧ أيام عمل.' },
      ] },
    ],
  },
  risks: {
    title: { en: 'Risk Disclosure', ar: 'الإفصاح عن المخاطر' },
    intro: {
      en: 'Precious-metals prices fluctuate and past performance does not indicate future results. Nothing here is investment advice.',
      ar: 'تتقلّب أسعار المعادن الثمينة، والأداء السابق لا يدلّ على النتائج المستقبلية. لا شيء هنا يُعدّ نصيحة استثمارية.',
    },
    sections: [
      { h: { en: 'Market risk', ar: 'مخاطر السوق' }, p: [
        { en: 'Spot prices may move sharply between quote and settlement, affecting value and totals.', ar: 'قد تتحرّك الأسعار الفورية بحدة بين العرض والتسوية، مما يؤثّر على القيمة والإجماليات.' },
      ] },
      { h: { en: 'Liquidity risk', ar: 'مخاطر السيولة' }, p: [
        { en: 'Buyback is not guaranteed, and any buyback is subject to an adjustment and a minimum.', ar: 'لا إعادة الشراء مضمونة، وأي إعادة شراء تخضع لخصم وحد أدنى.' },
      ] },
    ],
  },
  tax: {
    title: { en: 'Tax Statement', ar: 'الإفصاح الضريبي' },
    intro: {
      en: `A tax estimate of ${(BUSINESS.taxRate * 100).toFixed(0)}% is applied to the subtotal for transparency during checkout.`,
      ar: `يُطبَّق تقدير ضريبي بنسبة ${(BUSINESS.taxRate * 100).toFixed(0)}٪ على المجموع الفرعي لأغراض الشفافية أثناء الدفع.`,
    },
    sections: [
      { h: { en: 'Estimate only', ar: 'تقدير فقط' }, p: [
        { en: 'The tax figure is an illustrative estimate and may differ from the final amount at actual settlement.', ar: 'الرقم الضريبي تقدير توضيحي وقد يختلف عن المبلغ النهائي عند التسوية الفعلية.' },
      ] },
      { h: { en: 'Your responsibility', ar: 'مسؤوليتك' }, p: [
        { en: 'You remain responsible for any taxes, duties and reporting obligations in your jurisdiction.', ar: 'تبقى مسؤولاً عن أي ضرائب أو رسوم جمركية أو التزامات إبلاغ في نطاق اختصاصك.' },
      ] },
      { h: { en: 'No advice', ar: 'لا نصيحة' }, p: [
        { en: 'Nothing here constitutes tax advice; consult a qualified professional for your circumstances.', ar: 'لا شيء هنا يُعدّ نصيحة ضريبية؛ استشر مختصاً مؤهّلاً لحالتك.' },
      ] },
    ],
  },
};

export default function Legal() {
  const { t, lang } = useI18n();
  const { doc } = useParams();
  const pick = (o) => (lang === 'ar-SA' ? o.ar : o.en);

  const active = DOCS[doc];
  if (doc && !active) return <Navigate to="/legal/terms" replace />;
  const current = DOCS[doc] ? doc : 'terms';

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('footer.legal')}
        title={pick(DOCS[current].title)}
        lead={lang === 'ar-SA'
          ? 'الوثائق القانونية التي تنظّم استخدامك لمنصة سوفكس.'
          : 'The legal documents that govern your use of Saudvex.'}
        crumbs={[{ label: t('footer.legal'), to: '/legal/terms' }, { label: pick(DOCS[current].title) }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="sv-notice sv-notice--gold" style={{ marginBottom: 28 }}>
            <Info size={18} />
            <span>
              {lang === 'ar-SA'
                ? 'تنظّم هذه الوثائق استخدامك لمنصة سوفكس. للحصول على مشورة تخصّ حالتك، استشر مختصاً مؤهّلاً.'
                : 'These documents govern your use of Saudvex. For advice on your specific circumstances, consult a qualified professional.'}
            </span>
          </div>

          <div className="legal-layout">
            <nav className="legal-nav" aria-label={t('footer.legal')}>
              <span className="sv-eyebrow" style={{ padding: '0 12px 8px' }}>{t('footer.legal')}</span>
              {NAV.map((n) => (
                <Link key={n.slug} to={`/legal/${n.slug}`} className={n.slug === current ? 'is-active' : ''}>
                  {pick({ en: n.en, ar: n.ar })}
                </Link>
              ))}
            </nav>

            <article className="prose">
              <h1 style={{ marginTop: 0 }}>{pick(DOCS[current].title)}</h1>
              <p className="legal-updated">
                {lang === 'ar-SA' ? 'آخر تحديث' : 'Last updated'} · {UPDATED}
              </p>
              <p className="sv-lead">{pick(DOCS[current].intro)}</p>
              {DOCS[current].sections.map((s, i) => (
                <div key={i}>
                  <h2>{pick(s.h)}</h2>
                  {s.p.map((para, j) => <p key={j}>{pick(para)}</p>)}
                </div>
              ))}
              <hr className="sv-divider" />
              <p className="sv-muted" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                <Doc size={15} /> {t('footer.disclaimer')}
              </p>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
