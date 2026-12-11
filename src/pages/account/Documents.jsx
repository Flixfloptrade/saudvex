import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { Doc } from '../../components/ui/Icon.jsx';

export default function Documents() {
  const { t, lang } = useI18n();
  const { isVerified } = useAuth();
  const ar = lang === 'ar-SA';

  const docs = [
    {
      id: 'custody',
      title: ar ? 'كشف الحفظ' : 'Custody statement',
      desc: ar ? 'ملخّص حيازاتك المحفوظة.' : 'A summary of your held holdings.',
      badge: 'sv-badge--ok',
      status: ar ? 'متاح' : 'Available',
    },
    {
      id: 'confirmations',
      title: ar ? 'تأكيدات الطلبات' : 'Order confirmations',
      desc: ar ? 'تأكيد لكل طلب يتم إنشاؤه.' : 'A confirmation for each order created.',
      badge: 'sv-badge--mute',
      status: ar ? 'عند الطلب' : 'On order',
    },
    {
      id: 'kyc',
      title: ar ? 'إيصال التحقق' : 'KYC receipt',
      desc: ar ? 'إيصال التحقق من الهوية.' : 'Your identity verification receipt.',
      badge: isVerified ? 'sv-badge--ok' : 'sv-badge--warn',
      status: isVerified ? (ar ? 'متاح' : 'Available') : (ar ? 'بانتظار التحقق' : 'Pending'),
    },
  ];

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.documents')}</h1>
          <p className="sv-muted">{ar ? 'مستندات وكشوف حسابك.' : 'Your account documents and statements.'}</p>
        </div>
      </header>

      <div className="sv-card">
        <div className="account-list">
          {docs.map((d) => (
            <div className="account-list__item" key={d.id}>
              <div className="sv-row" style={{ gap: 14 }}>
                <span className="sv-avatar" aria-hidden="true"><Doc size={18} /></span>
                <div>
                  <b>{d.title}</b>
                  <div className="sv-muted" style={{ fontSize: '0.82rem' }}>{d.desc}</div>
                </div>
              </div>
              <div className="sv-row sv-row--wrap" style={{ gap: 12 }}>
                <span className={`sv-badge ${d.badge}`}>{d.status}</span>
                <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" disabled title={ar ? 'غير متاح' : 'Unavailable'}>
                  <Doc size={15} /> {ar ? 'تنزيل' : 'Download'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
