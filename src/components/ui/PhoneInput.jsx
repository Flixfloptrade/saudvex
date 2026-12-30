import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, codeForDial, countryName, dialFor, flagEmoji } from '../../lib/countries.js';

// Split a stored phone value into a country code + national number. The longest
// matching dial code wins (so "+971 …" beats "+9"); an unknown or national-only
// value falls back to the caller's default country.
function splitPhone(value, defaultCode) {
  const raw = String(value || '').trim();
  const fallback = dialFor(defaultCode) ? defaultCode : 'SA';
  if (raw.startsWith('+')) {
    const digits = raw.slice(1).replace(/\D/g, '');
    // Try the longest dial codes first.
    const dials = [...new Set(COUNTRIES.map((c) => c.dial))].sort((a, b) => b.length - a.length);
    for (const d of dials) {
      if (digits.startsWith(d)) {
        return { code: codeForDial(d) || fallback, local: digits.slice(d.length) };
      }
    }
    return { code: fallback, local: digits };
  }
  return { code: fallback, local: raw.replace(/\D/g, '') };
}

// A phone field with a country dial-code selector (all countries) plus the
// national number. The parent stores/edits a single string, e.g. "+966 51234567".
export default function PhoneInput({ value, onChange, country = 'SA', label, placeholder, lang = 'en-US', id }) {
  const init = splitPhone(value, country);
  const [code, setCode] = useState(init.code);
  const [local, setLocal] = useState(init.local);
  const emitted = useRef(value);

  // Re-sync when the parent supplies a genuinely different value (e.g. the
  // profile finishes loading). Values we just emitted are ignored so typing is
  // never clobbered.
  useEffect(() => {
    if (value === emitted.current) return;
    const next = splitPhone(value, country);
    setCode(next.code);
    setLocal(next.local);
    emitted.current = value;
  }, [value, country]);

  const emit = (nextCode, nextLocal) => {
    const out = nextLocal ? `+${dialFor(nextCode)} ${nextLocal}` : `+${dialFor(nextCode)}`;
    emitted.current = out;
    onChange(out);
  };

  const onCode = (e) => {
    const next = e.target.value;
    setCode(next);
    emit(next, local);
  };

  const onLocal = (e) => {
    const next = e.target.value.replace(/[^\d\s]/g, '');
    setLocal(next);
    emit(code, next.replace(/\s+/g, ''));
  };

  return (
    <div className="sv-field phone-input">
      {label && <label className="sv-label" htmlFor={id}>{label}</label>}
      <div className="phone-input__row">
        <select
          className="sv-select phone-input__dial"
          value={code}
          onChange={onCode}
          aria-label={countryName(code, lang) || 'Country code'}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {flagEmoji(c.code)} {c.code} +{c.dial}
            </option>
          ))}
        </select>
        <input
          id={id}
          className="sv-input"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={local}
          placeholder={placeholder || '5X XXX XXXX'}
          onChange={onLocal}
        />
      </div>
    </div>
  );
}
