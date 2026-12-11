import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { usd } from '../lib/format.js';
import { BUSINESS } from '../../data/catalog.js';
import { Vault, Truck, Shield, Check, Info, Globe, Scale, ArrowRight, Doc } from '../components/ui/Icon.jsx';

export default function Delivery() {
  const { t, lang } = useI18n();

  const options = [
    {
      icon: Vault,
      key: 'vault',
      title: t('common.vault'),
      fee: usd(BUSINESS.vaultFeeUsd),
      points: lang === 'ar-SA'
        ? ['تخزين منفصل ومؤمّن في خزانة آمنة', 'رسوم حفظ ثابتة لكل طلب', 'تسوية فورية بعد تأكيد الدفع', 'مثالي للمراكز طويلة الأجل']
        : ['Segregated, insured storage in a secure vault', 'Flat custody fee per order', 'Settled instantly after payment confirmation', 'Ideal for long-term positions'],
    },
    {
      icon: Truck,
      key: 'delivery',
      title: t('common.delivery'),
      fee: usd(BUSINESS.deliveryFeeUsd),
      points: lang === 'ar-SA'
        ? ['توصيل مدرّع ومؤمّن إلى عنوانك', 'رسوم توصيل ثابتة لكل طلب', 'تتبّع كامل من الحجز حتى التسليم', 'متاح داخل مناطق التغطية المعتمدة']
        : ['Armoured, insured delivery to your address', 'Flat delivery fee per order', 'Full tracking from reservation to handover', 'Available within approved coverage areas'],
    },
  ];

  const coverage = [
    { icon: Shield, title: lang === 'ar-SA' ? 'تأمين شامل' : 'Full insurance', body: lang === 'ar-SA' ? 'كل شحنة وكل حيازة في الخزانة مؤمّنة بالكامل بالقيمة السوقية.' : 'Every shipment and every vault holding is fully insured at market value.' },
    { icon: Globe, title: lang === 'ar-SA' ? 'مناطق التغطية' : 'Coverage areas', body: lang === 'ar-SA' ? 'التوصيل المدرّع متاح داخل مناطق معتمدة فقط؛ خارجها يُتاح الحفظ في الخزانة.' : 'Armoured delivery is available only within approved areas; outside them, vault custody is offered.' },
    { icon: Scale, title: lang === 'ar-SA' ? 'رسوم ثابتة' : 'Flat fees', body: lang === 'ar-SA' ? `الحفظ ${usd(BUSINESS.vaultFeeUsd)} والتوصيل ${usd(BUSINESS.deliveryFeeUsd)} لكل طلب — بلا رسوم مخفية.` : `Vault ${usd(BUSINESS.vaultFeeUsd)} and delivery ${usd(BUSINESS.deliveryFeeUsd)} per order — no hidden charges.` },
    { icon: Doc, title: lang === 'ar-SA' ? 'توثيق كامل' : 'Full documentation', body: lang === 'ar-SA' ? 'شهادات النقاء وبيانات الشحن وسجلات الحيازة متاحة في لوحتك.' : 'Assay certificates, shipping records and holdings statements are available in your dashboard.' },
  ];

  const timelines = lang === 'ar-SA'
    ? [
        { label: 'تأكيد الدفع', value: 'فوري بعد التأكيد' },
        { label: 'حجز المخزون', value: 'خلال دقائق من التسوية' },
        { label: 'تحضير الشحنة المدرّعة', value: '١–٢ يوم عمل' },
        { label: 'التسليم', value: '٢–٥ أيام عمل داخل مناطق التغطية' },
      ]
    : [
        { label: 'Payment confirmation', value: 'Immediate after confirmation' },
        { label: 'Inventory reservation', value: 'Within minutes of settlement' },
        { label: 'Armoured dispatch prep', value: '1–2 business days' },
        { label: 'Handover', value: '2–5 business days within coverage areas' },
      ];

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('home.feature.custody.title')}
        title={t('nav.delivery')}
        lead={lang === 'ar-SA'
          ? 'احفظ سبائكك في خزانة مؤمّنة أو استلمها عبر توصيل مدرّع — برسوم ثابتة واضحة وتغطية كاملة.'
          : 'Store your bullion in an insured vault or receive it by armoured delivery — with clear flat fees and full coverage.'}
        crumbs={[{ label: t('nav.delivery') }]}
      />

      {/* Options */}
      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols route-cols--even">
            {options.map((o) => {
              const Ico = o.icon;
              return (
                <div key={o.key} className="sv-card">
                  <div className="sv-row sv-row--between" style={{ alignItems: 'center' }}>
                    <div className="sv-feature__icon"><Ico size={24} /></div>
                    <span className="sv-price" style={{ fontSize: '1.3rem' }}>{o.fee}</span>
                  </div>
                  <h2 style={{ marginTop: 14 }}>{o.title}</h2>
                  <ul className="prose" style={{ paddingInlineStart: '1.2em', margin: 0 }}>
                    {o.points.map((p, i) => (
                      <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', listStyle: 'none', marginInlineStart: '-1.2em' }}>
                        <Check size={16} style={{ color: 'var(--gi-gold)', marginTop: 3, flexShrink: 0 }} />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="sv-row" style={{ marginTop: 18 }}>
                    <Link to="/checkout" className="sv-btn sv-btn--outline sv-btn--sm">{t('checkout.title')} <ArrowRight size={15} data-flip="rtl" /></Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Coverage */}
      <section className="route-section" style={{ background: 'var(--gi-panel-2)', borderBlock: '1px solid var(--gi-border)' }}>
        <div className="sv-container sv-container--wide">
          <div className="sv-center" style={{ marginBottom: 28 }}>
            <span className="sv-eyebrow">{lang === 'ar-SA' ? 'الحماية' : 'Protection'}</span>
            <h2>{lang === 'ar-SA' ? 'التأمين والتغطية' : 'Insurance and coverage'}</h2>
          </div>
          <div className="sv-grid sv-grid--4">
            {coverage.map((c, i) => {
              const Ico = c.icon;
              return (
                <div key={i} className="sv-card sv-card--hover">
                  <div className="sv-feature__icon" style={{ marginBottom: 12 }}><Ico size={22} /></div>
                  <h3 style={{ marginTop: 0 }}>{c.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.9rem' }}>{c.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Timelines */}
      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-title-row">
            <div>
              <span className="sv-eyebrow">{lang === 'ar-SA' ? 'المدد الزمنية' : 'Timelines'}</span>
              <h2 style={{ margin: 0 }}>{lang === 'ar-SA' ? 'من الدفع إلى التسليم' : 'From payment to handover'}</h2>
            </div>
          </div>
          <div className="sv-table-wrap">
            <table className="sv-table">
              <thead>
                <tr>
                  <th>{lang === 'ar-SA' ? 'المرحلة' : 'Stage'}</th>
                  <th className="num">{lang === 'ar-SA' ? 'المدة' : 'Timeline'}</th>
                </tr>
              </thead>
              <tbody>
                {timelines.map((r, i) => (
                  <tr key={i}>
                    <td><strong>{r.label}</strong></td>
                    <td className="num sv-num">{r.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sv-notice" style={{ marginTop: 20 }}>
            <Info size={18} />
            <span>
              {lang === 'ar-SA'
                ? 'المدد الزمنية إرشادية وقد تتغيّر بحسب إجراءات التسوية وجدول الناقل.'
                : 'Timelines are indicative and may vary with clearing and carrier schedules.'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
