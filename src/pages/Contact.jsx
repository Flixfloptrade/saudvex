import { useEffect, useState } from 'react';
import { useI18n } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHead from '../components/PageHead.jsx';
import { sendContactMessage } from '../lib/api.js';
import { Headset, Globe, Bell, Check, Info, ArrowRight } from '../components/ui/Icon.jsx';

const INITIAL_FORM = { name: '', email: '', topic: 'general', message: '' };

export default function Contact() {
  const { t, lang } = useI18n();
  const { push } = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  // Return the panel to its original state a few seconds after a successful
  // send, so the customer can fill the form in again.
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setSent(false), 6000);
    return () => clearTimeout(id);
  }, [sent]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const topics = lang === 'ar-SA'
    ? [
        { value: 'general', label: 'استفسار عام' },
        { value: 'orders', label: 'الطلبات والدفع' },
        { value: 'custody', label: 'الحفظ والتوصيل' },
        { value: 'sell', label: 'البيع وإعادة الشراء' },
        { value: 'verification', label: 'التحقق والهوية' },
      ]
    : [
        { value: 'general', label: 'General enquiry' },
        { value: 'orders', label: 'Orders & payment' },
        { value: 'custody', label: 'Custody & delivery' },
        { value: 'sell', label: 'Selling & buyback' },
        { value: 'verification', label: 'Verification & identity' },
      ];

  const channels = [
    { icon: Globe, title: lang === 'ar-SA' ? 'البريد الإلكتروني' : 'Email', value: 'support@saudvex.example', body: lang === 'ar-SA' ? 'ردّ خلال يوم عمل واحد' : 'Response within one business day' },
    { icon: Headset, title: lang === 'ar-SA' ? 'الهاتف' : 'Phone', value: '+966 11 000 0000', body: lang === 'ar-SA' ? 'من الأحد إلى الخميس' : 'Sunday to Thursday' },
    { icon: Bell, title: lang === 'ar-SA' ? 'ساعات العمل' : 'Hours', value: lang === 'ar-SA' ? '٩ ص–٦ م (توقيت السعودية)' : '9am–6pm (Saudi time)', body: lang === 'ar-SA' ? 'دعم بالعربية والإنجليزية' : 'Support in Arabic and English' },
  ];

  const onSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      await sendContactMessage({
        name: form.name,
        email: form.email,
        topic: form.topic,
        message: form.message,
      });
      push({
        title: lang === 'ar-SA' ? 'تم استلام رسالتك' : 'Message received',
        body: lang === 'ar-SA'
          ? 'شكراً لتواصلك — سيعاود فريقنا الاتصال بك قريباً.'
          : 'Thanks for reaching out — our team will get back to you shortly.',
        tone: 'ok',
      });
      setSent(true);
      setForm(INITIAL_FORM);
    } catch (err) {
      push({
        title: lang === 'ar-SA' ? 'تعذّر إرسال الرسالة' : 'Could not send message',
        body: err?.message
          || (lang === 'ar-SA' ? 'يرجى المحاولة مرة أخرى.' : 'Please try again in a moment.'),
        tone: 'danger',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="route-page">
      <PageHead
        eyebrow={t('nav.contact')}
        title={t('nav.contact')}
        lead={lang === 'ar-SA'
          ? 'فريقنا جاهز لمساعدتك في الطلبات والحفظ والتحقق. اختر القناة الأنسب أو أرسل رسالة.'
          : 'Our team can help with orders, custody and verification. Pick a channel or send us a message.'}
        crumbs={[{ label: t('nav.contact') }]}
      />

      <section className="route-section">
        <div className="sv-container sv-container--wide">
          <div className="route-cols">
            {/* Form */}
            <div className="sv-card">
              <h2 style={{ marginTop: 0, fontSize: '1.3rem' }}>{lang === 'ar-SA' ? 'أرسل رسالة' : 'Send a message'}</h2>
              <form onSubmit={onSubmit}>
                <div className="sv-field">
                  <label className="sv-label" htmlFor="c-name">{t('common.fullName')}</label>
                  <input id="c-name" className="sv-input" type="text" required value={form.name} onChange={(e) => set({ name: e.target.value })} />
                </div>
                <div className="sv-field">
                  <label className="sv-label" htmlFor="c-email">{t('common.email')}</label>
                  <input id="c-email" className="sv-input" type="email" required value={form.email} onChange={(e) => set({ email: e.target.value })} />
                </div>
                <div className="sv-field">
                  <label className="sv-label" htmlFor="c-topic">{lang === 'ar-SA' ? 'الموضوع' : 'Topic'}</label>
                  <select id="c-topic" className="sv-select" value={form.topic} onChange={(e) => set({ topic: e.target.value })}>
                    {topics.map((tp) => <option key={tp.value} value={tp.value}>{tp.label}</option>)}
                  </select>
                </div>
                <div className="sv-field">
                  <label className="sv-label" htmlFor="c-message">{lang === 'ar-SA' ? 'الرسالة' : 'Message'}</label>
                  <textarea id="c-message" className="sv-textarea" required value={form.message} onChange={(e) => set({ message: e.target.value })} />
                </div>

                <button type="submit" className="sv-btn sv-btn--primary sv-btn--block" disabled={sending}>
                  {sending
                    ? (lang === 'ar-SA' ? 'جارٍ الإرسال…' : 'Sending…')
                    : (lang === 'ar-SA' ? 'إرسال الرسالة' : 'Send message')} <ArrowRight size={17} data-flip="rtl" />
                </button>
              </form>

              {sent && (
                <div className="sv-notice sv-notice--gold" style={{ marginTop: 16 }}>
                  <Check size={18} />
                  <span>{lang === 'ar-SA' ? 'شكراً لك — تم استلام رسالتك وسيتواصل معك فريقنا قريباً.' : 'Thank you — your message has been received and our team will be in touch shortly.'}</span>
                </div>
              )}

              <div className="sv-notice" style={{ marginTop: 16 }}>
                <Info size={18} />
                <span>{lang === 'ar-SA' ? 'نستخدم بياناتك فقط للردّ على استفسارك.' : 'We use your details only to respond to your enquiry.'}</span>
              </div>
            </div>

            {/* Channels */}
            <aside className="route-sticky">
              <div className="sv-stack" style={{ gap: 14 }}>
                {channels.map((c, i) => {
                  const Ico = c.icon;
                  return (
                    <div key={i} className="sv-card sv-card--hover">
                      <div className="sv-row" style={{ gap: 12, alignItems: 'flex-start' }}>
                        <div className="sv-feature__icon"><Ico size={20} /></div>
                        <div>
                          <span className="sv-muted" style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{c.title}</span>
                          <div style={{ fontWeight: 700, marginTop: 2 }}>{c.value}</div>
                          <span className="sv-muted" style={{ fontSize: '0.85rem' }}>{c.body}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
