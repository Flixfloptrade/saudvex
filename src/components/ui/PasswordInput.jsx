import { useState } from 'react';
import { Eye, EyeOff } from './Icon.jsx';

// Password input with a show/hide toggle. Wraps the plain input so callers keep
// their own label and field markup; the toggle is a real button (type="button",
// so it never submits the form) and is exposed to assistive tech via aria.
export default function PasswordInput({ ar = false, className = 'sv-input', ...rest }) {
  const [show, setShow] = useState(false);
  const label = show
    ? (ar ? 'إخفاء كلمة المرور' : 'Hide password')
    : (ar ? 'إظهار كلمة المرور' : 'Show password');
  return (
    <span className="sv-password">
      <input className={className} type={show ? 'text' : 'password'} {...rest} />
      <button
        type="button"
        className="sv-password__toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={label}
        aria-pressed={show}
        title={label}
        tabIndex={0}
      >
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </span>
  );
}
