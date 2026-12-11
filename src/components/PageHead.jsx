import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext.jsx';

// Reusable page header with breadcrumbs and optional eyebrow.
export default function PageHead({ eyebrow, title, lead, crumbs = [], children }) {
  const { t } = useI18n();
  return (
    <section className="sv-pagehead">
      <div className="sv-container sv-container--wide">
        {crumbs.length > 0 && (
          <nav className="sv-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">{t('nav.home')}</Link>
            {crumbs.map((c, i) => (
              <span key={i} style={{ display: 'inline-flex', gap: 8 }}>
                <span aria-hidden="true">/</span>
                {c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && <span className="sv-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {lead && <p className="sv-lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}
