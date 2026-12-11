import { useI18n } from '../../context/LanguageContext.jsx';

export default function LanguageToggle() {
  const { lang, setLang } = useI18n();
  return (
    <div className="sv-lang" role="group" aria-label="Language / اللغة">
      <button
        type="button"
        className={lang === 'ar-SA' ? 'is-active' : ''}
        onClick={() => setLang('ar-SA')}
        aria-pressed={lang === 'ar-SA'}
      >
        ع
      </button>
      <button
        type="button"
        className={lang === 'en-US' ? 'is-active' : ''}
        onClick={() => setLang('en-US')}
        aria-pressed={lang === 'en-US'}
      >
        EN
      </button>
    </div>
  );
}
