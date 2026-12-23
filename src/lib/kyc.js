// Saudvex — verification (KYC) helpers.
// Submissions are persisted by the API server in the encrypted store; the
// account flow and the admin console share the same server-side records, so
// they stay in sync across pages, tabs and devices.
import { useCallback, useEffect, useState } from 'react';
import { getMyVerification, submitVerificationStep, getAdminVerifications, adminReviewVerification } from './api.js';

export const KYC_STEPS = ['identity', 'address', 'liveness'];
// Only these two gate the final submission (liveness is optional).
export const REQUIRED_STEPS = ['identity', 'address'];

export const KYC_STATUS = {
  pending: { label: 'Pending review', labelAr: 'قيد المراجعة', tone: 'sv-badge--warn' },
  approved: { label: 'Approved', labelAr: 'مقبول', tone: 'sv-badge--ok' },
  rejected: { label: 'Rejected', labelAr: 'مرفوض', tone: 'sv-badge--danger' },
};

export const KYC_STEP_LABEL = { identity: 'Identity', address: 'Proof of address', liveness: 'Liveness check' };

export function emptySubmissions() {
  return { identity: null, address: null, liveness: null };
}

// ---- server calls ----
export async function fetchMyVerification() {
  const res = await getMyVerification();
  return { ...emptySubmissions(), ...(res?.submissions || {}) };
}

export async function saveSubmission(step, { files, name = '', details = null }) {
  const res = await submitVerificationStep(step, { files, name, details });
  return res?.submission || null;
}

export async function fetchAdminSubmissions(token) {
  const res = await getAdminVerifications(token);
  return res?.verifications || [];
}

export async function reviewSubmission(token, id, status, note = '') {
  const res = await adminReviewVerification(token, id, { status, note });
  return res?.submission || null;
}

// ---- hooks ----
// Polls the server so account pages reflect staff decisions, and the admin
// console surfaces newly submitted documents, without a manual refresh.
export function useMyVerification(pollMs = 5000) {
  const [submissions, setSubmissions] = useState(emptySubmissions);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const next = await fetchMyVerification();
      setSubmissions(next);
    } catch {
      /* keep the previous snapshot if the request fails */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    reload();
    const id = pollMs > 0 ? setInterval(() => { if (alive) reload(); }, pollMs) : null;
    return () => { alive = false; if (id) clearInterval(id); };
  }, [reload, pollMs]);

  return { submissions, loading, reload };
}

export function useAdminSubmissions(token, pollMs = 5000) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!token) return;
    try {
      setRows(await fetchAdminSubmissions(token));
    } catch {
      /* keep the previous snapshot on transient errors */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    reload();
    const id = pollMs > 0 ? setInterval(() => { if (alive) reload(); }, pollMs) : null;
    return () => { alive = false; if (id) clearInterval(id); };
  }, [reload, token, pollMs]);

  return { rows, loading, reload };
}
