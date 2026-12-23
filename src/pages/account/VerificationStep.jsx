import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Close,
  Globe,
  Image as ImageIcon,
  Info,
  Lock,
  Refresh,
  Upload,
  User,
} from '../../components/ui/Icon.jsx';
import { useMyVerification, saveSubmission, KYC_STATUS } from '../../lib/kyc.js';
import LivenessCapture from '../../components/kyc/LivenessCapture.jsx';

// Upload step for KYC verification. Supports the identity (front + back),
// proof-of-address and liveness steps. Submission moves to "pending review"
// and is queued for staff approval in the admin console.
const CONFIG = {
  identity: {
    icon: User,
    title: { en: 'Identity', ar: 'الهوية' },
    desc: {
      en: 'Upload a valid government photo ID (passport or national ID).',
      ar: 'ارفع وثيقة هوية حكومية سارية (جواز سفر أو هوية وطنية).',
    },
    slots: [
      { key: 'front', label: { en: 'Front of ID', ar: 'الوجه الأمامي للهوية' } },
      { key: 'back', label: { en: 'Back of ID', ar: 'الوجه الخلفي للهوية' } },
    ],
  },
  address: {
    icon: Globe,
    title: { en: 'Proof of address', ar: 'إثبات العنوان' },
    desc: {
      en: 'Upload a recent utility bill or bank statement showing your name and address.',
      ar: 'ارفع فاتورة خدمات أو كشف بنكي حديث يوضّح اسمك وعنوانك.',
    },
    slots: [{ key: 'document', label: { en: 'Address document', ar: 'وثيقة العنوان' } }],
  },
  liveness: {
    icon: Lock,
    optional: true,
    // Handled by the live camera capture, not a file upload.
    camera: true,
    title: { en: 'Liveness check', ar: 'التحقق الحيوي' },
    desc: {
      en: 'Take a live photo from your camera to confirm you are the real person.',
      ar: 'التقط صورة حية من كاميرتك للتأكد من أنك الشخص الحقيقي.',
    },
    slots: [{ key: 'selfie', label: { en: 'Live photo', ar: 'صورة حية' } }],
  },
};

// Steps that ask the customer to type their details before uploading, so staff
// can check the document against them.
const DETAIL_FIELDS = {
  address: [
    { key: 'fullName', autoComplete: 'name', label: { en: 'Full name (as on the document)', ar: 'الاسم الكامل (كما في الوثيقة)' } },
    { key: 'line1', autoComplete: 'street-address', label: { en: 'Address', ar: 'العنوان' } },
    { key: 'city', autoComplete: 'address-level2', label: { en: 'City', ar: 'المدينة' } },
    { key: 'postalCode', autoComplete: 'postal-code', label: { en: 'Postal code', ar: 'الرمز البريدي' } },
    { key: 'country', autoComplete: 'country-name', label: { en: 'Country', ar: 'الدولة' } },
  ],
};

const MAX_BYTES = 5 * 1024 * 1024;

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function VerificationStep() {
  const { step } = useParams();
  const { lang } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  // No polling here — load the current submission once.
  const { submissions, loading } = useMyVerification(0);

  const ar = lang === 'ar-SA';
  // An unknown step in the URL is not a page — send the customer back to the
  // verification overview, where they can pick a step again.
  const invalidStep = !CONFIG[step];
  const cfg = CONFIG[step] || CONFIG.identity;
  const Ico = cfg.icon;

  const existing = submissions[step] || null;
  // Staff approved this step: the documents are locked and cannot be replaced.
  const approved = existing?.status === 'approved';
  // Liveness uses a live camera capture instead of a file upload.
  const isLiveness = step === 'liveness';
  const fields = DETAIL_FIELDS[step] || [];
  const [files, setFiles] = useState({});
  const [details, setDetails] = useState({});
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(true);
  const [error, setError] = useState('');
  const initialized = useRef(false);

  useEffect(() => {
    if (invalidStep) navigate('/account/verification', { replace: true });
  }, [invalidStep, navigate]);

  // Decide edit vs. summary view once the server snapshot has loaded.
  useEffect(() => {
    if (initialized.current || loading) return;
    initialized.current = true;
    setEditing(!existing);
    // Restore what was typed last time so a re-upload doesn't start blank.
    if (existing?.details) setDetails(existing.details);
  }, [loading, existing]);

  const statusMeta = existing ? KYC_STATUS[existing.status] : null;
  const allFilled = useMemo(() => cfg.slots.every((s) => files[s.key]?.url), [cfg, files]);
  const detailsFilled = useMemo(() => fields.every((f) => (details[f.key] || '').trim()), [fields, details]);

  async function onPick(slotKey, file) {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(ar ? 'يُسمح بملفات الصور فقط.' : 'Only image files are allowed.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(ar ? 'حجم الملف يتجاوز 5 ميجابايت.' : 'File exceeds 5 MB.');
      return;
    }
    const url = await readFile(file);
    setFiles((f) => ({ ...f, [slotKey]: { url, name: file.name } }));
  }

  function remove(slotKey) {
    setFiles((f) => {
      const next = { ...f };
      delete next[slotKey];
      return next;
    });
  }

  async function submit(e) {
    e.preventDefault();
    if (fields.length && !detailsFilled) {
      setError(ar ? 'يرجى إدخال اسمك وعنوانك قبل الرفع.' : 'Please enter your name and address before uploading.');
      return;
    }
    if (!allFilled) {
      setError(ar ? 'يرجى رفع جميع الصور المطلوبة.' : 'Please upload all required images.');
      return;
    }
    setBusy(true);
    setError('');
    const payload = {};
    cfg.slots.forEach((s) => {
      payload[s.key] = files[s.key].url;
    });
    try {
      await saveSubmission(step, {
        files: payload,
        name: details.fullName || user?.email || user?.fullName || '',
        details: fields.length ? details : null,
      });
      push({
        tone: 'ok',
        title: ar ? 'تم الإرسال للمراجعة' : 'Submitted for review',
        body: ar ? 'سيقوم الفريق بمراجعة وثائقك قريبًا.' : 'Staff will review your documents shortly.',
      });
      navigate('/account/verification');
    } catch (err) {
      // Staff approved this step while the form was open. The documents are
      // locked now, so send the customer back to the overview to start again.
      if (err?.code === 'already_approved') {
        push({
          tone: 'warn',
          title: ar ? 'الخطوة معتمدة بالفعل' : 'Step already approved',
          body: ar ? 'لا يمكن استبدال وثائق تم اعتمادها.' : 'Approved documents can no longer be replaced.',
        });
        navigate('/account/verification');
        return;
      }
      setError(err?.message || (ar ? 'تعذّر إرسال الوثائق.' : 'Could not submit your documents.'));
      setBusy(false);
    }
  }

  if (invalidStep) return null;

  return (
    <>
      <nav className="kyc-back">
        <Link to="/account/verification" className="sv-btn sv-btn--ghost sv-btn--sm">
          <ChevronRight size={16} data-flip="rtl" />
          <span>{ar ? 'التحقق' : 'Verification'}</span>
        </Link>
      </nav>

      <header className="account-content__head">
        <div>
          <h1>
            <span className="kyc-head__icon"><Ico size={18} /></span>
            {ar ? cfg.title.ar : cfg.title.en}
          </h1>
          <p className="sv-muted">{ar ? cfg.desc.ar : cfg.desc.en}</p>
        </div>
        {existing && statusMeta ? (
          <span className={`sv-badge ${statusMeta.tone}`}>
            {existing.status === 'approved' ? <Check size={13} /> : <Info size={13} />}
            {ar ? statusMeta.labelAr : statusMeta.label}
          </span>
        ) : (
          <span className="sv-badge sv-badge--mute">
            {cfg.optional ? (ar ? 'اختياري' : 'Optional') : (ar ? 'مطلوب' : 'Required')}
          </span>
        )}
      </header>

      {existing && !editing && (
        <div className="sv-card">
          <div className="sv-notice" style={{ marginBottom: 16 }}>
            {approved ? <Lock size={18} /> : <Info size={18} />}
            <span>
              {approved
                ? (ar
                    ? 'تم اعتماد هذه الخطوة. الوثائق مقفلة ولا يمكن استبدالها. تواصل مع الدعم إن احتجت إلى تغييرها.'
                    : 'This step is approved. The documents are locked and cannot be replaced — contact support if they need to change.')
                : existing.status === 'pending'
                  ? (ar ? 'وثائقك قيد المراجعة من قبل الفريق.' : 'Your documents are awaiting staff review.')
                  : (ar ? 'تم رفض وثائقك. يمكنك إعادة الرفع.' : 'Your documents were rejected. You can start again.')}
            </span>
          </div>

          <div className="kyc-thumbs">
            {Object.entries(existing.files || {}).map(([key, url]) => {
              const slot = cfg.slots.find((s) => s.key === key);
              return (
                <figure key={key} className="kyc-thumb">
                  <a href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt={slot ? (ar ? slot.label.ar : slot.label.en) : key} />
                  </a>
                  <figcaption>{slot ? (ar ? slot.label.ar : slot.label.en) : key}</figcaption>
                </figure>
              );
            })}
          </div>

          {existing.details && (
            <div className="kyc-review__details" style={{ marginTop: 16, marginBottom: 0 }}>
              <b>{ar ? 'البيانات المقدَّمة' : 'Details provided'}</b>
              <dl>
                {Object.entries(existing.details).map(([key, value]) => (
                  <div key={key}>
                    <dt>{DETAIL_FIELDS[step]?.find((f) => f.key === key)?.label[ar ? 'ar' : 'en'] || key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="sv-row" style={{ marginTop: 16, justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
            {!approved && (
              <button type="button" className="sv-btn sv-btn--outline" onClick={() => setEditing(true)}>
                {existing.status === 'rejected'
                  ? <><Refresh size={16} /> {ar ? 'إعادة المحاولة' : 'Start again'}</>
                  : <><Upload size={16} /> {ar ? 'إعادة الرفع' : 'Upload again'}</>}
              </button>
            )}
            <Link to="/account/verification" className="sv-btn sv-btn--primary">
              {ar ? 'تم' : 'Done'} <ArrowRight size={16} data-flip="rtl" />
            </Link>
          </div>
        </div>
      )}

      {(editing || !existing) && !approved && (
        <form className="sv-card" onSubmit={submit}>
          <div className="settings-card__head">
            <div>
              <h3>
                {isLiveness
                  ? (ar ? 'التحقق الحيوي المباشر' : 'Live liveness check')
                  : (ar ? 'رفع الوثائق' : 'Upload documents')}
              </h3>
              <p className="sv-muted">
                {isLiveness
                  ? (ar
                      ? 'استخدم كاميرتك لالتقاط صورة حية — لا يُقبل رفع ملف.'
                      : 'Use your camera to take a live photo — uploading a file is not accepted.')
                  : (ar
                      ? 'التنسيقات المقبولة: PNG أو JPG — بحد أقصى 5 ميجابايت لكل صورة.'
                      : 'Accepted formats: PNG or JPG — up to 5 MB each.')}
              </p>
            </div>
          </div>

          {fields.length > 0 && (
            <div className="kyc-details">
              <p className="sv-muted" style={{ marginTop: 0 }}>
                {ar
                  ? 'أدخل بياناتك كما تظهر على الوثيقة، ثم ارفع الوثيقة ليتمكن الفريق من مطابقتها.'
                  : 'Enter your details exactly as they appear on the document, then upload it so staff can check they match.'}
              </p>
              {fields.map((f) => (
                <div key={f.key} className="sv-field">
                  <label className="sv-label">{ar ? f.label.ar : f.label.en}</label>
                  <input
                    className="sv-input"
                    autoComplete={f.autoComplete}
                    value={details[f.key] || ''}
                    onChange={(e) => setDetails({ ...details, [f.key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          )}

          {isLiveness ? (
            <LivenessCapture
              ar={ar}
              value={files.selfie?.url || null}
              onCapture={(f) =>
                setFiles((s) => {
                  const next = { ...s };
                  if (f) next.selfie = f;
                  else delete next.selfie;
                  return next;
                })
              }
            />
          ) : (
            <div className="kyc-grid">
              {cfg.slots.map((slot) => (
                <div key={slot.key} className="kyc-slot">
                  <span className="kyc-slot__label">{ar ? slot.label.ar : slot.label.en}</span>
                  {files[slot.key] ? (
                    <div className="kyc-slot__preview">
                      <img src={files[slot.key].url} alt={ar ? slot.label.ar : slot.label.en} />
                      <button
                        type="button"
                        className="kyc-slot__remove"
                        onClick={() => remove(slot.key)}
                        aria-label={ar ? 'إزالة' : 'Remove'}
                      >
                        <Close size={15} />
                      </button>
                    </div>
                  ) : (
                    <label className="kyc-slot__drop">
                      <ImageIcon size={24} />
                      <b>{ar ? 'اضغط للرفع' : 'Click to upload'}</b>
                      <span className="sv-muted">{ar ? 'PNG أو JPG' : 'PNG or JPG'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          onPick(slot.key, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          )}

          {error && <p className="kyc-error">{error}</p>}

          {existing && editing && (
            <p className="sv-muted" style={{ marginTop: 12, fontSize: '0.84rem' }}>
              {ar
                ? 'سيؤدي الإرسال إلى استبدال الوثائق الحالية.'
                : 'Submitting will replace the current documents.'}
            </p>
          )}

          <div className="sv-row" style={{ marginTop: 16, justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
            {existing && (
              <button type="button" className="sv-btn sv-btn--ghost" onClick={() => { setFiles({}); setEditing(false); }}>
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
            )}
            <button type="submit" className="sv-btn sv-btn--primary" disabled={!allFilled || !detailsFilled || busy}>
              <Upload size={16} /> {busy ? (ar ? 'جارٍ الإرسال…' : 'Submitting…') : (ar ? 'إرسال للمراجعة' : 'Submit for review')}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
