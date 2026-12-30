import { useEffect, useMemo, useRef, useState } from 'react';

// A searchable city field. The country's full city list is filtered as the
// customer types, with the matches shown in a dropdown that can be driven by
// mouse or keyboard. A value that is not in the list can still be typed, so it
// degrades gracefully if a town is missing from the dataset. Only the visible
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
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);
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

  const onKeyDown = (e) => {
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

  const hint = loading ? (lang === 'ar-SA' ? 'جارٍ تحميل المدن…' : 'Loading cities…') : placeholder;

  return (
    <div className="sv-combo" ref={wrapRef}>
      <input
        id={id}
        className="sv-input"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-autocomplete="list"
        aria-busy={loading}
        autoComplete={autoComplete}
        value={value}
        placeholder={hint}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {open && matches.length > 0 && (
        <ul className="sv-combo__menu" id={`${id}-listbox`} role="listbox">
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
      )}
    </div>
  );
}
