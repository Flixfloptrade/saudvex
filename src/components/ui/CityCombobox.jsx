import { useEffect, useMemo, useRef, useState } from 'react';

// A searchable city field. The country's full city list is filtered as the
// customer types, with the matches shown in a dropdown that can be driven by
// mouse or keyboard. An "Other — type your city" option is always pinned to the
// bottom of the list: picking it switches the field into free-text entry so a
// town that is missing from the dataset can still be entered, and a "choose from
// list" link switches back — so no customer is ever blocked. Only the visible
// matches are rendered, keeping countries with tens of thousands of cities fast.
const MAX_VISIBLE = 50;

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

export default function CityCombobox({
  id,
  value,
  onChange,
  cities = [],
  loading = false,
  placeholder,
  lang = 'en-US',
  autoComplete = 'address-level2',
}) {
  const ar = lang === 'ar-SA';
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false); // free-text "Other" mode
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const activeRef = useRef(null);

  const q = normalize(query);
  const matches = useMemo(() => {
    if (!cities.length) return [];
    const out = [];
    for (const city of cities) {
      if (!q || normalize(city).includes(q)) out.push(city);
      if (out.length >= MAX_VISIBLE) break;
    }
    return out;
  }, [cities, q]);

  // Close the dropdown on any click outside the field.
  useEffect(() => {
    const onDocMouseDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  // Keep the highlighted option in view while arrowing through the list.
  useEffect(() => {
    if (active >= 0 && activeRef.current) activeRef.current.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const commit = (city) => {
    onChange(city);
    setQuery('');
    setOpen(false);
    setActive(-1);
  };

  const enterCustom = () => {
    setCustom(true);
    setOpen(false);
    setQuery('');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const backToList = () => {
    setCustom(false);
    setQuery('');
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onKeyDown = (e) => {
    if (custom) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && matches[active]) {
        e.preventDefault();
        commit(matches[active]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const labels = {
    others: ar ? 'أخرى — اكتب مدينتك' : 'Other — type your city',
    back: ar ? 'اختر من القائمة' : 'Choose from list',
    empty: ar ? 'لا توجد مدينة مطابقة' : 'No matching city',
  };
  const hint = loading ? (ar ? 'جارٍ تحميل المدن…' : 'Loading cities…') : placeholder;

  return (
    <div className="sv-combo" ref={wrapRef}>
      <input
        id={id}
        ref={inputRef}
        className="sv-input"
        type="text"
        role={custom ? 'textbox' : 'combobox'}
        aria-expanded={custom ? undefined : open}
        aria-controls={custom ? undefined : `${id}-listbox`}
        aria-autocomplete={custom ? undefined : 'list'}
        aria-busy={loading}
        autoComplete={autoComplete}
        value={value}
        placeholder={custom ? (ar ? 'اكتب مدينتك' : 'Type your city') : hint}
        onChange={(e) => {
          onChange(e.target.value);
          if (custom) return;
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => { if (!custom) setOpen(true); }}
        onKeyDown={onKeyDown}
      />

      {custom && (
        <button type="button" className="sv-combo__back" onClick={backToList}>
          {labels.back}
        </button>
      )}

      {open && !custom && (
        <div className="sv-combo__menu">
          {matches.length > 0 ? (
            <ul className="sv-combo__list" id={`${id}-listbox`} role="listbox">
              {matches.map((city, i) => (
                <li
                  key={city}
                  ref={i === active ? activeRef : null}
                  role="option"
                  aria-selected={i === active}
                  className={`sv-combo__option${i === active ? ' is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commit(city);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  {city}
                </li>
              ))}
            </ul>
          ) : (
            <p className="sv-combo__empty">{labels.empty}</p>
          )}
          <button type="button" className="sv-combo__more" onClick={enterCustom}>
            {labels.others}
          </button>
        </div>
      )}
    </div>
  );
}
