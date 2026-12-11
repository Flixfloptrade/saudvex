import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { usd } from '../lib/format.js';
import { BUSINESS } from '../../data/catalog.js';
import { ArrowRight, Scale, Vault, Truck, Shield, Check, Bolt, User, Wallet, Bar, Trend } from '../components/ui/Icon.jsx';

export default function HowItWorks() {
  const { t, lang } = useI18n();

  const buySteps = [1, 2, 3, 4].map((n) => ({
    title: t(`home.steps.${n}.t`),
    body: t(`home.steps.${n}.b`),
  }));

  const checkoutStages = [
    {
      icon: Vault,
      title: t('checkout.step.custody'),
      body: lang === 'ar-SA'
        ? 'اختر الحفظ في الخزانة أو التوصيل المدرّع. نجلب السعر الإرشادي ونعيد الرسوم وتقدير الضريبة.'
        : 'Choose vault custody or armoured delivery. We fetch indicative spot pricing and return fees and a tax estimate.',
    },
    {
      icon: User,
      title: t('checkout.step.identity'),
      body: lang === 'ar-SA'
        ? 'أكمل الهوية وإثبات العنوان — أو تجاوز هذه الخطوة إن كنت موثّقاً من المزوّد.'
        : 'Complete identity and proof of address — or skip this step if you are provider-verified.',
    },
    {
      icon: Wallet,
      title: t('checkout.step.payment'),
      body: lang === 'ar-SA'
        ? 'اختر الدفع بالعملات الرقمية أو التحويل البنكي. لا تُحجز السبائك إلا بعد تأكيد دفعتك.'
        : 'Pay by crypto or bank transfer. Bullion is reserved only after your payment is confirmed.',
    },
  ];

  const fees = [
    { icon: Vault, label: t('common.vault'), value: usd(BUSINESS.vaultFeeUsd) },
    { icon: Truck, label: t('common.delivery'), value: usd(BUSINESS.deliveryFeeUsd) },
    { icon: Scale, label: t('common.tax'), value: `${(BUSINESS.taxRate * 100).toFixed(0)}%` },
    { icon: Bar, label: t('home.stat.minimum'), value: usd(BUSINESS.minOrderUsd) },
  ];

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('nav.how')}
        title={t('home.steps.title')}
        lead={lang === 'ar-SA'
          ? 'من تصفّح السبائك إلى تنفيذ الطلب — مسار شراء آمن، بتسعير شفّاف بالدولار الأمريكي.'
          : 'From browsing bullion to fulfillment — a verified buy path with transparent USD pricing.'}
        crumbs={[{ label: t('nav.how') }]}
      />

      {/* Buy flow */}
      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="sv-center" style={{ marginBottom: 32 }}>
            <span className="sv-eyebrow">{lang === 'ar-SA' ? 'مسار الشراء' : 'The buy flow'}</span>
            <h2>{lang === 'ar-SA' ? 'أربع خطوات واضحة' : 'Four clear steps'}</h2>
          </div>
          <div className="sv-grid sv-grid--4">
            {buySteps.map((s, i) => (
              <div key={i} className="sv-card sv-card--hover" style={{ position: 'relative' }}>
                <span className="sv-badge sv-badge--warn">{String(i + 1).padStart(2, '0')}</span>
                <h3 style={{ marginTop: 12 }}>{s.title}</h3>
                <p style={{ margin: 0, fontSize: '0.92rem' }}>{s.body}</p>
              </div>
            ))}
          </div>

          <div className="sv-notice sv-notice--gold" style={{ marginTop: 20 }}>
            <Bolt size={18} />
            <span>{t('home.feature.verify.body')}</span>
          </div>
        </div>
      </section>

      {/* Checkout stages + returning customer */}
      <section className="route-section" style={{ background: 'var(--gi-panel-2)', borderBlock: '1px solid var(--gi-border)' }}>
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            <div className="sv-stack" style={{ gap: 18 }}>
              <div>
                <span className="sv-eyebrow">{t('common.checkout')}</span>
                <h2 style={{ marginTop: 4 }}>{lang === 'ar-SA' ? 'ثلاث مراحل للدفع' : 'Three checkout stages'}</h2>
              </div>
              <div className="sv-grid sv-grid--3">
                {checkoutStages.map((s, i) => {
                  const Ico = s.icon;
                  return (
                    <div key={i} className="sv-card">
                      <div className="sv-feature__icon" style={{ marginBottom: 12 }}><Ico size={22} /></div>
                      <h3 style={{ marginTop: 0 }}>{s.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.9rem' }}>{s.body}</p>
                    </div>
                  );
                })}
              </div>
              <Link to="/checkout" className="sv-btn sv-btn--outline" style={{ alignSelf: 'flex-start' }}>
                {t('checkout.title')} <ArrowRight size={17} data-flip="rtl" />
              </Link>
            </div>

            <aside className="route-sticky">
              <div className="sv-card sv-card--gold">
                <span className="sv-eyebrow">{t('home.feature.identity.title')}</span>
                <h3>{lang === 'ar-SA' ? 'العملاء الموثّقون يعودون أسرع' : 'Verified customers move faster'}</h3>
                <p className="sv-muted" style={{ marginTop: 0 }}>
                  {lang === 'ar-SA'
                    ? 'إذا كنت موثّقاً عبر المزوّد فسيتم تجاوز خطوة الهوية والعنوان بالكامل.'
                    : 'If you are verified by our identity provider, the identity and address stage is skipped entirely.'}
                </p>
                <ul className="prose" style={{ paddingInlineStart: '1.1em', margin: '0 0 14px' }}>
                  <li>{lang === 'ar-SA' ? 'الهوية والعنوان محفوظان مسبقاً' : 'Identity and address are already on file'}</li>
                  <li>{lang === 'ar-SA' ? 'انتقال مباشر من الحفظ إلى الدفع' : 'Straight from custody to payment'}</li>
                  <li>{lang === 'ar-SA' ? 'عرض سعر متجدّد قبل التأكيد' : 'A refreshed quote before confirmation'}</li>
                </ul>
                <div className="sv-notice sv-notice--gold">
                  <Shield size={18} />
                  <span>{t('checkout.identity.skip')}</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Sell flow */}
      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="sell-hero">
            <div>
              <span className="sv-eyebrow">{t('nav.sell')}</span>
              <h2>{lang === 'ar-SA' ? 'بِع سبائكك بتقدير واضح' : 'Sell your bullion with a clear estimate'}</h2>
              <p className="sv-lead">
                {lang === 'ar-SA'
                  ? 'احصل على تقدير توضيحي لإعادة الشراء بعد خصم شفّاف بنسبة ٥٪ على السعر الإرشادي.'
                  : 'Get an illustrative buyback estimate after a transparent 5% adjustment to indicative spot.'}
              </p>
              <div className="sv-row" style={{ gap: 12, flexWrap: 'wrap' }}>
                <Link to="/sell" className="sv-btn sv-btn--primary">
                  {t('nav.sell')} <ArrowRight size={17} data-flip="rtl" />
                </Link>
                <Link to="/prices" className="sv-btn sv-btn--outline">{t('nav.prices')}</Link>
              </div>
            </div>
            <div className="sv-card">
              <div className="sv-feature__icon" style={{ marginBottom: 12 }}><Trend size={22} /></div>
              <h3 style={{ marginTop: 0 }}>{lang === 'ar-SA' ? 'قبل الشراء' : 'Before you sell'}</h3>
              <p className="sv-muted" style={{ marginTop: 0 }}>
                {lang === 'ar-SA'
                  ? 'يشمل التقدير خصم إعادة شراء بنسبة ٥٪ وحدّاً أدنى للبيع قدره ١٠٬٠٠٠ دولار.'
                  : 'The estimate includes a 5% buyback adjustment and a $10,000 sell minimum.'}
              </p>
              <div className="sv-notice sv-notice--warn" style={{ marginTop: 12 }}>
                <Shield size={18} />
                <span>
                  {lang === 'ar-SA'
                    ? 'إنشاء طلبات البيع معطّل افتراضياً (SELL_WORKFLOW_ENABLED و IDENTITY_PROVIDER_ENABLED).'
                    : 'Sell-order creation is disabled by default (SELL_WORKFLOW_ENABLED and IDENTITY_PROVIDER_ENABLED).'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fees & minimums */}
      <section className="route-section" style={{ background: 'var(--gi-panel-2)', borderBlock: '1px solid var(--gi-border)' }}>
        <div className="sv-container sv-container--wide">
          <div className="sv-center" style={{ marginBottom: 28 }}>
            <span className="sv-eyebrow">{t('common.fees')}</span>
            <h2>{lang === 'ar-SA' ? 'الحد الأدنى والرسوم' : 'Minimums and fees'}</h2>
          </div>
          <div className="sv-grid sv-grid--4">
            {fees.map((f, i) => {
              const Ico = f.icon;
              return (
                <div key={i} className="sv-card sv-center">
                  <div className="sv-feature__icon" style={{ marginInline: 'auto', marginBottom: 12 }}><Ico size={22} /></div>
                  <div className="sv-price" style={{ fontSize: '1.5rem' }}>{f.value}</div>
                  <span className="sv-muted">{f.label}</span>
                </div>
              );
            })}
          </div>
          <div className="sv-notice" style={{ marginTop: 20 }}>
            <Check size={18} />
            <span>{t('common.currencyNote')} · {t('prices.disclaimer')}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
