import { useToast } from '../../context/ToastContext.jsx';
import { Check, Info, Close } from '../ui/Icon.jsx';

const toneIcon = { gold: Check, ok: Check, warn: Info, danger: Info, info: Info };

export default function Toasts() {
  const { toasts, dismiss } = useToast();
  if (!toasts.length) return null;
  return (
    <div className="sv-toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Ico = toneIcon[t.tone] || Info;
        return (
          <div key={t.id} className="sv-toast">
            <span className={`sv-empty-illustration`} style={{ width: 34, height: 34, margin: 0, flexShrink: 0 }}>
              <Ico size={18} />
            </span>
            <div className="sv-toast__body">
              <b>{t.title}</b>
              {t.body ? <span>{t.body}</span> : null}
            </div>
            <button type="button" className="sv-icon-btn" style={{ width: 30, height: 30, marginInlineStart: 'auto' }} onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <Close size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
