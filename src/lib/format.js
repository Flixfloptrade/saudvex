// Saudvex — formatting helpers. Currency is always USD.

const usdFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const usdFmt0 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const numFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function usd(n) {
  return usdFmt.format(Number(n) || 0);
}
export function usdWhole(n) {
  return usdFmt0.format(Number(n) || 0);
}
export function num(n) {
  return numFmt.format(Number(n) || 0);
}
export function grams(n) {
  const v = Number(n) || 0;
  return v >= 1000 ? `${num(v / 1000)} kg` : `${num(v)} g`;
}
export function pct(n) {
  const v = Number(n) || 0;
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}
export function pctRaw(n) {
  return `${((Number(n) || 0) * 100).toFixed(1)}%`;
}
export function dateShort(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}
export function dateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}
export function mmss(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
export function relative(iso, ar) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return ar ? 'الآن' : 'just now';
  if (mins < 60) return ar ? `قبل ${mins} د` : `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return ar ? `قبل ${hrs} س` : `${hrs}h ago`;
  return dateShort(iso);
}

// Customer-facing labels for internal status codes — never expose raw codes.
export function paymentStatusLabel(status, ar) {
  const map = {
    confirmed: ar ? 'تم تأكيد الدفع' : 'Payment confirmed',
    failed: ar ? 'فشل الدفع' : 'Payment failed',
    rejected: ar ? 'مرفوض' : 'Rejected',
    refunded: ar ? 'مسترجع' : 'Refunded',
    awaiting_admin_approval: ar ? 'بانتظار التأكيد' : 'Awaiting confirmation',
    awaiting_payment: ar ? 'بانتظار الدفع' : 'Awaiting payment',
    pending: ar ? 'بانتظار التأكيد' : 'Awaiting confirmation',
  };
  return map[status] || (ar ? 'قيد المعالجة' : 'Processing');
}

export function orderStatusLabel(status, ar) {
  const map = {
    paid: ar ? 'مدفوع' : 'Paid',
    processing: ar ? 'قيد المعالجة' : 'Processing',
    shipped: ar ? 'تم الشحن' : 'Shipped',
    fulfilled: ar ? 'مكتمل' : 'Fulfilled',
    cancelled: ar ? 'ملغى' : 'Cancelled',
    awaiting_payment: ar ? 'بانتظار الدفع' : 'Awaiting payment',
  };
  return map[status] || (ar ? 'قيد المعالجة' : 'Processing');
}
