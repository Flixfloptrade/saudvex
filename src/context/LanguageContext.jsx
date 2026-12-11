import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { makeT, LOCALES } from '../lib/i18n.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('gi-lang');
      if (saved === 'ar-SA' || saved === 'en-US') return saved;
    } catch {}
    return LOCALES.ar; // Arabic-first by default
  });

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar-SA' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('gi-lang', lang);
    } catch {}
  }, [lang]);

  const setLang = useCallback((next) => setLangState(next === 'en-US' ? 'en-US' : 'ar-SA'), []);
  const toggle = useCallback(() => setLangState((l) => (l === 'ar-SA' ? 'en-US' : 'ar-SA')), []);
  const t = useMemo(() => makeT(lang), [lang]);

  const value = useMemo(
    () => ({ lang, isRTL: lang === 'ar-SA', setLang, toggle, t }),
    [lang, setLang, toggle, t]
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useI18n must be used within LanguageProvider');
  return ctx;
}
