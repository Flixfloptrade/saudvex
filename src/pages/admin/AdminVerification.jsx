import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, Close, Doc, Info, Refresh } from '../../components/ui/Icon.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { dateTime } from '../../lib/format.js';
import { useAdminSubmissions, reviewSubmission, KYC_STATUS, KYC_STEP_LABEL } from '../../lib/kyc.js';

// Staff review of customer KYC submissions. Reads the shared server-side
// records behind the admin token, so uploads from any device appear here and
// approvals are visible to the customer immediately.

// Labels for the details a customer types before uploading (see the address step).
const DETAIL_LABELS = {
  fullName: 'Full name',
  line1: 'Address',
  city: 'City',
  postalCode: 'Postal code',
  country: 'Country',
};

export default function AdminVerification() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const { rows, loading, reload } = useAdminSubmissions(token); // polls every 5s
  const [zoom, setZoom] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const pending = rows.filter((r) => r.status === 'pending').length;

  async function review(row, status) {
    setBusyId(row.id);
    try {
      await reviewSubmission(token, row.id, status);
      await reload();
      push({
        tone: status === 'approved' ? 'ok' : 'warn',
        title: status === 'approved' ? 'Verification approved' : 'Verification rejected',
        body: `${row.name || row.email || row.userId} · ${KYC_STEP_LABEL[row.step] || row.step}`,
      });
    } catch (err) {
      push({ tone: 'danger', title: 'Could not update', body: err?.message || 'Please try again.' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="admin-toolbar">
        <div>
          <h2 style={{ margin: 0 }}>Verification review</h2>
          <p className="sv-muted" style={{ margin: '4px 0 0' }}>
            Review uploaded identity documents and approve or reject each step.
          </p>
        </div>
        <div className="sv-row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={`sv-badge ${pending ? 'sv-badge--warn' : 'sv-badge--mute'}`}>
            <Info size={13} /> {pending} pending
          </span>
          <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={reload}>
            <Refresh size={15} /> Refresh
          </button>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <div className="sv-card admin-empty">
          <Refresh size={26} />
          <b>Loading submissions…</b>
        </div>
      ) : rows.length === 0 ? (
        <div className="sv-card admin-empty">
          <Doc size={30} />
          <b>No submissions yet</b>
          <span className="sv-muted">Customer verification uploads will appear here for review.</span>
        </div>
      ) : (
        <div className="kyc-review-grid">
          {rows.map((row) => {
            const meta = KYC_STATUS[row.status] || KYC_STATUS.pending;
            const photos = Object.entries(row.files || {});
            const busy = busyId === row.id;
            return (
              <article key={row.id} className={`sv-card kyc-review ${row.status === 'pending' ? 'is-pending' : ''}`}>
                <div className="kyc-review__head">
                  <div>
                    <b>{row.name || row.email || row.userId}</b>
                    <span className="sv-muted" style={{ display: 'block', fontSize: '0.82rem' }}>
                      {KYC_STEP_LABEL[row.step] || row.step} · {dateTime(row.submittedAt)}
                    </span>
                    {row.email && row.name ? (
                      <span className="sv-muted" style={{ display: 'block', fontSize: '0.78rem' }}>{row.email}</span>
                    ) : null}
                  </div>
                  <span className={`sv-badge ${meta.tone}`}>{meta.label}</span>
                </div>

                {row.details && Object.keys(row.details).length > 0 && (
                  <div className="kyc-review__details">
                    <b>Details provided</b>
                    <dl>
                      {Object.entries(row.details).map(([key, value]) => (
                        <div key={key}>
                          <dt>{DETAIL_LABELS[key] || key}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="sv-muted">
                      Check these against the document image
                      {row.email ? ` and the account record (${row.email})` : ''}.
                    </p>
                  </div>
                )}

                <div className="kyc-thumbs">
                  {photos.map(([key, url]) => (
                    <figure key={key} className="kyc-thumb">
                      <button type="button" className="kyc-thumb__btn" onClick={() => setZoom(url)} title="View full size">
                        <img src={url} alt={`${row.step} ${key}`} />
                      </button>
                      <figcaption>{key}</figcaption>
                    </figure>
                  ))}
                </div>

                {row.note ? <p className="sv-muted" style={{ marginTop: 10 }}>{row.note}</p> : null}

                <div className="kyc-review__actions">
                  <button
                    type="button"
                    className="sv-btn sv-btn--primary sv-btn--sm"
                    disabled={busy || row.status === 'approved'}
                    onClick={() => review(row, 'approved')}
                  >
                    <Check size={15} /> Approve
                  </button>
                  <button
                    type="button"
                    className="sv-btn sv-btn--outline sv-btn--sm"
                    disabled={busy || row.status === 'rejected'}
                    onClick={() => review(row, 'rejected')}
                  >
                    <Close size={15} /> Reject
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {zoom && (
        <div className="kyc-lightbox" role="dialog" aria-modal="true" onClick={() => setZoom(null)}>
          <button type="button" className="kyc-lightbox__close" aria-label="Close" onClick={() => setZoom(null)}>
            <Close size={20} />
          </button>
          <img src={zoom} alt="Document preview" className="kyc-lightbox__img" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}
