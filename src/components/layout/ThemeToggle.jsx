import { useTheme } from '../../context/ThemeContext.jsx';
import { useI18n } from '../../context/LanguageContext.jsx';
import { Sun, Moon } from '../ui/Icon.jsx';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { lang } = useI18n();
  const label = theme === 'dark'
    ? (lang === 'ar-SA' ? 'التبديل إلى الوضع الفاتح' : 'Switch to light mode')
    : (lang === 'ar-SA' ? 'التبديل إلى الوضع الداكن' : 'Switch to dark mode');
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={label} title={label}>
      <span className="theme-toggle__sun"><Sun size={19} /></span>
      <span className="theme-toggle__moon"><Moon size={19} /></span>
    </button>
  );
}
