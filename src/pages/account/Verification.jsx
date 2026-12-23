import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Check, Shield, Info, Lock, User, Globe, ArrowRight, ChevronRight } from '../../components/ui/Icon.jsx';
import { useMyVerification, KYC_STATUS } from '../../lib/kyc.js';
import { submitFinalVerification } from '../../lib/api.js';

// Identity verification page. Each requirement is clickable and opens the
// matching upload step. Staff approve each step separately. Once the required
// steps (identity + proof of address) are approved the customer counts as
// verified, so the liveness step and the Submit card are no longer offered.
export default function Verification() {
  const { t, lang } = useI18n();
  const { user, isVerified } = useAuth();
  const { push } = useToast();
  const ar = lang === 'ar-SA';
  const [submitting, setSubmitting] = useState(false);
  const { submissions } = useMyVerification(); // server-backed, polls for staff decisions

  const providerVerified = !!user?.identityProviderVerified;

  const steps = [
    {
      key: 'identity',
      icon: User,
      title: ar ? 'الهوية' : 'Identity',
      desc: ar
        ? 'وثيقة هوية حكومية سارية (جواز سفر أو هوية وطنية).'
        : 'A valid government photo ID (passport or national ID).',
    },
    {
      key: 'address',
      icon: Globe,
      title: ar ? 'إثبات العنوان' : 'Proof of address',
      desc: ar
        ? 'فاتورة خدمات أو كشف بنكي حديث يوضّح اسمك وعنوانك.'
        : 'A recent utility bill or bank statement showing your name and address.',
    },
    {
      key: 'liveness',
      icon: Lock,
      optional: true,
      title: ar ? 'التحقق الحيوي' : 'Liveness check',
      desc: ar
        ? 'التقاط مباشر بالكاميرا للتأكد من أنك الشخص الحقيقي.'
        : 'A live camera check to confirm you are the real person.',
    },
  ].map((s) => {
    const sub = submissions[s.key];
    const status = sub?.status || 'required';
    return { ...s, status, complete: status === 'approved' };
  });

  const required = steps.filter((s) => !s.optional);
  const requiredApproved = required.filter((s) => s.complete).length;
  const canSubmit = requiredApproved === required.length && required.length > 0;
  // Both required documents approved by staff => the customer is verified.
  // Then the liveness step is disabled and the Submit card is hidden entirely.
  const verified = canSubmit;
  const livenessLocked = verified;
  // Both required documents uploaded (any status) — allows submitting for review.
  const docsUploaded = ['identity', 'address'].every((k) => submissions[k]);

  function badgeFor(status, optional) {
    if (status === 'required') {
      return { tone: 'sv-badge--mute', label: optional ? (ar ? 'اختياري' : 'Optional') : (ar ? 'مطلوب' : 'Required') };
    }
    const meta = KYC_STATUS[status];
    return { tone: meta.tone, label: ar ? meta.labelAr : meta.label };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!docsUploaded || submitting) return;
    setSubmitting(true);
    try {
      await submitFinalVerification();
      push({
        tone: 'ok',
        title: ar ? 'تم إرسال التحقق' : 'Verification submitted',
        body: ar ? 'سننهي التحقق من حسابك قريبًا.' : 'We will finalise your verification shortly.',
      });
    } catch (err) {
      push({ tone: 'danger', title: ar ? 'تعذّر الإرسال' : 'Could not submit', body: err?.message || '' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <header className="account-content__head">
        <div>
          <h1>{t('account.verification')}</h1>
          <p className="sv-muted">
            {ar
              ? 'أكمل التحقق من الهوية والعنوان لفتح الطلبات بسرعة.'
              : 'Complete identity and address verification to unlock faster checkout.'}
          </p>
        </div>
        {isVerified ? (
          <span className="sv-badge sv-badge--ok"><Check size={13} /> {t('account.verified')}</span>
        ) : (
          <span className="sv-badge sv-badge--warn"><Shield size={13} /> {t('account.unverified')}</span>
        )}
      </header>

      <div className="sv-card">
        <div className="sv-notice" style={{ marginBottom: 16 }}>
          <Info size={18} />
          <span>
            {ar
              ? 'تُدار عملية التحقق عبر مزوّد التحقق من الهوية المعتمد.'
              : 'Verification is handled by our identity-verification provider.'}
          </span>
        </div>

        <dl className="sv-keyvalue">
          <dt>{ar ? 'موثّق من المزوّد' : 'Provider verified'}</dt>
          <dd>{providerVerified ? (ar ? 'نعم' : 'Yes') : (ar ? 'لا' : 'No')}</dd>
          <dt>{ar ? 'حالة التحقق' : 'Verification status'}</dt>
          <dd>{user?.verificationStatus || 'unverified'}</dd>
          <dt>{ar ? 'الخطوات المكتملة' : 'Steps completed'}</dt>
          <dd>{requiredApproved} / {required.length}</dd>
        </dl>
      </div>

      <div className="sv-card">
        <div className="settings-card__head">
          <div>
            <h3>{ar ? 'متطلبات التحقق' : 'Verification requirements'}</h3>
            <p className="sv-muted">
              {ar
                ? 'خطوتان مطلوبتان (الهوية وإثبات العنوان) وخطوة اختيارية. اضغط على أي خطوة للبدء. الخطوات المعتمدة مقفلة ولا يمكن فتحها.'
                : 'Two required steps (identity and proof of address) plus one optional. Tap any step to begin. Approved steps are locked and cannot be reopened.'}
            </p>
          </div>
        </div>

        <div className="checklist">
          {steps.map((s) => {
            const Ico = s.icon;
            // A step staff approved is locked: it is no longer clickable and the
            // documents can no longer be replaced. A rejection re-opens the step.
            const approvedLock = s.complete;
            const livenessOff = s.key === 'liveness' && livenessLocked;
            const locked = approvedLock || livenessOff;
            const badge = livenessOff && !approvedLock
              ? { tone: 'sv-badge--mute', label: ar ? 'غير مطلوب' : 'Not required' }
              : badgeFor(s.status, s.optional);
            const body = (
              <>
                <span className="checklist__tick">{s.complete ? <Check size={13} /> : <Ico size={13} />}</span>
                <div className="checklist__body">
                  <b>{s.title}</b>
                  <span>
                    {approvedLock
                      ? (ar ? 'تم الاعتماد — مقفلة ولا يمكن تغييرها.' : 'Approved — locked and cannot be changed.')
                      : s.desc}
                  </span>
                </div>
                <span className={`sv-badge ${badge.tone}`} style={{ marginInlineStart: 'auto', alignSelf: 'center', flexShrink: 0 }}>
                  {badge.label}
                </span>
                {approvedLock
                  ? <Lock size={15} className="checklist__chev" />
                  : !locked && <ChevronRight size={18} className="checklist__chev" data-flip="rtl" />}
              </>
            );
            const className = `checklist__item ${s.complete ? 'is-done' : ''} ${locked ? 'is-locked' : 'checklist__item--link'}`;
            // Locked steps render as a plain row — no link, so they cannot be opened.
            return locked ? (
              <div key={s.key} className={className} aria-disabled="true">
                {body}
              </div>
            ) : (
              <Link key={s.key} to={`/account/verification/${s.key}`} className={className}>
                {body}
              </Link>
            );
          })}
        </div>

        {livenessLocked && (
          <div className="sv-notice" style={{ marginTop: 14 }}>
            <Info size={18} />
            <span>
              {ar
                ? 'تم اعتماد هويتك وإثبات العنوان. لم تعد هناك حاجة للتحقق الحيوي.'
                : 'Your identity and proof of address are approved. The liveness check is no longer needed.'}
            </span>
          </div>
        )}
      </div>

      {!verified ? (
        <div className="sv-card">
          <div className="settings-card__head">
            <div>
              <h3>{ar ? 'إرسال التحقق' : 'Submit verification'}</h3>
              <p className="sv-muted">
                {ar
                  ? 'ارفع الهوية وإثبات العنوان ثم أرسل تحققك للمراجعة النهائية. (التحقق الحيوي اختياري.)'
                  : 'Upload your identity and proof of address, then submit your verification for final review. (Liveness is optional.)'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="sv-row sv-row--wrap" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span className="sv-muted" style={{ fontSize: '0.84rem' }}>
                {ar
                  ? `تم اعتماد ${requiredApproved} من ${required.length} خطوات مطلوبة.`
                  : `${requiredApproved} of ${required.length} required steps approved.`}
              </span>
              <div className="sv-row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <Link to="/account/settings" className="sv-btn sv-btn--ghost">
                  {t('account.settings')}
                </Link>
                <button
                  type="submit"
                  className="sv-btn sv-btn--primary"
                  disabled={!docsUploaded || submitting}
                  title={
                    docsUploaded
                      ? undefined
                      : (ar ? 'ارفع الهوية وإثبات العنوان أولاً' : 'Upload your identity and proof of address first')
                  }
                >
                  {submitting ? (
                    <>{ar ? 'جارٍ الإرسال…' : 'Submitting…'}</>
                  ) : (
                    <>{ar ? 'إرسال التحقق' : 'Submit verification'} <ArrowRight size={16} data-flip="rtl" /></>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        <div className="sv-card">
          <div className="sv-notice">
            <Check size={18} />
            <span>
              {ar
                ? 'تم التحقق من هويتك وإثبات العنوان. لا يلزم اتخاذ أي إجراء.'
                : 'Your identity and proof of address are verified. No further action is needed.'}
            </span>
          </div>
        </div>
      )}
    </>
  );
}
