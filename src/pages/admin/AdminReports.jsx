import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { getAdminReports } from '../../lib/api.js';
import { num, usd, grams } from '../../lib/format.js';
import { countryName, flagEmoji } from '../../lib/countries.js';
import { Activity, Refresh } from '../../components/ui/Icon.jsx';
import { AreaChart, BarChart, DonutChart, LineChart } from '../../components/ui/Charts.jsx';

// Modeled cost constants for the profit/expense view. These are planning
// estimates, not billing data — see the assumptions note at the bottom.
const MODEL = {
  shipCostPerOrder: 18, // fulfillment cost per shipped delivery order (USD)
  custodyCostShare: 0.4, // share of the storage fee paid to the vault custodian
};

// Colour cycle for the "visitors by country" breakdown.
const COUNTRY_TONES = ['gold', 'positive', 'silver', 'warn', 'negative', 'neutral'];

const HOUR = 3600000;
const DAY = 86400000;

const RANGES = [
  { key: '24h', label: '24 hours', bucket: 'hour' },
  { key: '7d', label: '7 days', bucket: 'day', days: 7, ms: 7 * DAY },
  { key: '30d', label: '30 days', bucket: 'day', days: 30, ms: 30 * DAY },
  { key: '3m', label: '3 months', bucket: 'week', weeks: 13, ms: 91 * DAY },
  { key: '6m', label: '6 months', bucket: 'month', months: 6, ms: 182 * DAY },
  { key: '1y', label: '1 year', bucket: 'month', months: 12, ms: 365 * DAY },
  { key: 'all', label: 'All time', bucket: 'month', ms: Infinity },
];

/* ------------------------------ date helpers ----------------------------- */

function startOfHour(d) {
  const x = new Date(d);
  x.setMinutes(0, 0, 0);
  return x;
}
function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function startOfWeek(d) {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x;
}
function startOfMonth(d) {
  const x = startOfDay(d);
  x.setDate(1);
  return x;
}
function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function addMonths(d, n) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}
function monthLabel(d) {
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

// Build the ordered list of time buckets for the selected range. "All time"
// starts at the earliest recorded event, capped to the last 24 months.
function makeBuckets(range, earliestMs) {
  const now = new Date();
  const out = [];
  if (range.bucket === 'hour') {
    const end = startOfHour(now);
    for (let i = 23; i >= 0; i--) {
      const s = new Date(end.getTime() - i * HOUR);
      out.push({ start: s, end: new Date(s.getTime() + HOUR), label: `${String(s.getHours()).padStart(2, '0')}:00` });
    }
  } else if (range.bucket === 'day') {
    const end = startOfDay(now);
    for (let i = range.days - 1; i >= 0; i--) {
      const s = addDays(end, -i);
      out.push({ start: s, end: addDays(s, 1), label: `${s.getMonth() + 1}/${s.getDate()}` });
    }
  } else if (range.bucket === 'week') {
    const end = startOfWeek(now);
    for (let i = range.weeks - 1; i >= 0; i--) {
      const s = addDays(end, -i * 7);
      out.push({ start: s, end: addDays(s, 7), label: `${s.getMonth() + 1}/${s.getDate()}` });
    }
  } else {
    const end = startOfMonth(now);
    let n = range.months;
    if (!n) {
      const earliest = startOfMonth(new Date(Number.isFinite(earliestMs) ? earliestMs : Date.now()));
      n = (end.getFullYear() - earliest.getFullYear()) * 12 + (end.getMonth() - earliest.getMonth()) + 1;
      n = Math.min(Math.max(n, 1), 24);
    }
    for (let i = n - 1; i >= 0; i--) {
      const s = addMonths(end, -i);
      out.push({ start: s, end: addMonths(s, 1), label: monthLabel(s) });
    }
  }
  return out;
}

// Sum a value across the buckets for a set of events.
function sumByBucket(buckets, events, getTime, getValue) {
  const out = new Array(buckets.length).fill(0);
  for (const e of events) {
    const t = getTime(e);
    if (!Number.isFinite(t)) continue;
    for (let i = 0; i < buckets.length; i++) {
      if (t >= buckets[i].start.getTime() && t < buckets[i].end.getTime()) {
        out[i] += getValue(e);
        break;
      }
    }
  }
  return out;
}

function metalGrams(order, metal) {
  return (order.items || []).reduce(
    (s, it) => s + (it.metal === metal ? (Number(it.weightG) || 0) * (Number(it.qty) || 0) : 0),
    0
  );
}

function Kpi({ label, value }) {
  return (
    <div className="admin-kpi">
      <div className="admin-kpi__label">{label}</div>
      <div className="admin-kpi__value">{value}</div>
    </div>
  );
}

function ChartCard({ title, caption, badge, children }) {
  return (
    <div className="sv-card sv-report-card">
      <div className="sv-row sv-row--between sv-row--wrap" style={{ alignItems: 'baseline' }}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        {badge && <span className="sv-badge sv-badge--mute">{badge}</span>}
      </div>
      {caption && <p className="sv-muted sv-report-card__caption">{caption}</p>}
      <div className="sv-report-card__chart">{children}</div>
    </div>
  );
}

export default function AdminReports() {
  const { token } = useOutletContext();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rangeKey, setRangeKey] = useState('30d');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminReports(token);
      setData(res);
    } catch (err) {
      push({ title: 'Could not load reports', body: err?.message || 'Request failed.', tone: 'danger' });
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  useEffect(() => {
    load();
  }, [load]);

  const range = RANGES.find((r) => r.key === rangeKey) || RANGES[2];

  const model = useMemo(() => {
    if (!data) return null;
    const orders = data.orders || [];
    const customers = data.customers || [];
    const sellOrders = data.sellOrders || [];
    const paid = orders.filter((o) => o.status === 'paid');
    const paidDelivery = paid.filter((o) => (o.custody || o.method) === 'delivery');
    const paidVault = paid.filter((o) => (o.custody || o.method) === 'vault');

    const stamps = [
      ...orders.map((o) => Date.parse(o.createdAt)),
      ...customers.map((c) => Date.parse(c.createdAt)),
      ...sellOrders.map((s) => Date.parse(s.createdAt)),
    ].filter(Number.isFinite);
    const earliest = stamps.length ? Math.min(...stamps) : Date.now();

    const buckets = makeBuckets(range, earliest);
    const labels = buckets.map((b) => b.label);

    const now = Date.now();
    const fromMs = range.ms === Infinity ? -Infinity : now - range.ms;
    const inWin = (iso) => {
      const t = Date.parse(iso);
      return Number.isFinite(t) && t >= fromMs && t <= now + 1;
    };

    const byTime = (o) => Date.parse(o.createdAt);

    const revenue = sumByBucket(buckets, paid, byTime, (o) => Number(o.total) || 0);
    const gold = sumByBucket(buckets, paid, byTime, (o) => metalGrams(o, 'gold'));
    const silver = sumByBucket(buckets, paid, byTime, (o) => metalGrams(o, 'silver'));
    const transactions = sumByBucket(buckets, orders, byTime, () => 1);
    const registrations = sumByBucket(buckets, customers, (c) => Date.parse(c.createdAt), () => 1);

    const profit = sumByBucket(buckets, paid, byTime, (o) => Number(o.fees) || 0);
    const shipping = sumByBucket(buckets, paidDelivery, byTime, () => MODEL.shipCostPerOrder);
    const custody = sumByBucket(
      buckets,
      paidVault,
      byTime,
      (o) => (Number(o.vaultPlan?.storageFee) || Number(o.fees) || 0) * MODEL.custodyCostShare
    );
    const expenses = shipping.map((v, i) => v + custody[i]);

    const deposits = sumByBucket(buckets, paid, byTime, (o) => Number(o.total) || 0);
    // Payout amounts are not recorded yet, so buybacks show as outflows of 0.
    const withdrawals = sumByBucket(buckets, sellOrders, (s) => Date.parse(s.createdAt), () => 0);

    const ordersInWin = orders.filter((o) => inWin(o.createdAt));
    const activeIds = new Set(ordersInWin.map((o) => o.userId).filter(Boolean));
    const active = customers.filter((c) => activeIds.has(c.id)).length;
    const completed = ordersInWin.filter((o) => o.status === 'paid').length;

    const windowPaid = paid.filter((o) => inWin(o.createdAt));
    const feesTotal = windowPaid.reduce((s, o) => s + (Number(o.fees) || 0), 0);
    const expenseTotal = expenses.reduce((a, b) => a + b, 0);

    // Website views and the countries visitors came from.
    const visits = data.visits || [];
    const views = sumByBucket(buckets, visits, (v) => Date.parse(v.at), () => 1);
    const visitsInWin = visits.filter((v) => inWin(v.at));
    const countryCounts = new Map();
    for (const v of visitsInWin) {
      const key = v.country || 'XX';
      countryCounts.set(key, (countryCounts.get(key) || 0) + 1);
    }
    const topCountries = [...countryCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([code, value], i) => ({
        label: code === 'XX' ? 'Unknown' : `${flagEmoji(code)} ${countryName(code, 'en')}`,
        value,
        tone: COUNTRY_TONES[i % COUNTRY_TONES.length],
      }));
    const countriesSeen = [...countryCounts.keys()].filter((c) => c !== 'XX').length;

    return {
      labels,
      revenue,
      gold,
      silver,
      transactions,
      registrations,
      views,
      topCountries,
      profit,
      shipping,
      expenses,
      deposits,
      withdrawals,
      activeVsInactive: [
        { label: 'Active', value: active, tone: 'positive' },
        { label: 'Inactive', value: Math.max(0, customers.length - active), tone: 'neutral' },
      ],
      pendingVsCompleted: [
        { label: 'Completed', value: completed, tone: 'positive' },
        { label: 'Pending', value: ordersInWin.length - completed, tone: 'warn' },
      ],
      kpis: {
        revenueTotal: windowPaid.reduce((s, o) => s + (Number(o.total) || 0), 0),
        orders: ordersInWin.length,
        paidOrders: windowPaid.length,
        customers: customers.length,
        net: feesTotal - expenseTotal,
        views: visitsInWin.length,
        countries: countriesSeen,
      },
    };
  }, [data, range]);

  const loaded = !!model;

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div className="sv-row sv-row--between sv-row--wrap">
        <div>
          <span className="sv-eyebrow">Insights</span>
          <h2 style={{ margin: '4px 0 0' }}>Reports</h2>
        </div>
        <div className="sv-row sv-row--wrap" style={{ gap: 10 }}>
          <div className="sv-segmented sv-segmented--scroll" role="tablist" aria-label="Reporting range">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                role="tab"
                aria-selected={rangeKey === r.key}
                className={rangeKey === r.key ? 'is-active' : ''}
                onClick={() => setRangeKey(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={() => load()} disabled={loading}>
            <Refresh size={16} /> Refresh
          </button>
        </div>
      </div>

      {!loaded ? (
        <div className="admin-kpis">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="admin-kpi">
              <div className="sv-skeleton" style={{ height: 12, width: '60%' }} />
              <div className="sv-skeleton" style={{ height: 26, marginTop: 12 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="admin-kpis">
          <Kpi label={`Website views · ${range.label}`} value={num(model.kpis.views)} />
          <Kpi label="Countries" value={num(model.kpis.countries)} />
          <Kpi label={`Revenue · ${range.label}`} value={usd(model.kpis.revenueTotal)} />
          <Kpi label="Orders" value={num(model.kpis.orders)} />
          <Kpi label="Paid orders" value={num(model.kpis.paidOrders)} />
          <Kpi label="Customers" value={num(model.kpis.customers)} />
          <Kpi label="Net (fees − costs)" value={usd(model.kpis.net)} />
        </div>
      )}

      {loaded && (
        <div className="admin-grid">
          <ChartCard title="Website views" caption="Page views of the storefront, bucketed by visit time." badge={range.label}>
            <AreaChart labels={model.labels} series={[{ name: 'Views', values: model.views, tone: 'positive' }]} format={num} />
          </ChartCard>

          <ChartCard title="Visitors by country" caption="Where website visitors came from, top 8 in range." badge={range.label}>
            {model.topCountries.length ? (
              <DonutChart data={model.topCountries} format={num} />
            ) : (
              <p className="sv-muted sv-chart__empty">No visitor geography recorded in this range.</p>
            )}
          </ChartCard>

          <ChartCard title="Total sales revenue" caption="Paid order totals, bucketed by order date." badge={range.label}>
            <BarChart labels={model.labels} values={model.revenue} format={usd} tone="gold" />
          </ChartCard>

          <ChartCard title="Total gold sold" caption="Gold weight sold across paid orders." badge={range.label}>
            <AreaChart labels={model.labels} series={[{ name: 'Gold', values: model.gold, tone: 'gold' }]} format={grams} />
          </ChartCard>

          <ChartCard title="Total silver sold" caption="Silver weight sold across paid orders." badge={range.label}>
            <AreaChart labels={model.labels} series={[{ name: 'Silver', values: model.silver, tone: 'silver' }]} format={grams} />
          </ChartCard>

          <ChartCard title="Monthly transactions" caption="All orders placed, regardless of status." badge={range.label}>
            <BarChart labels={model.labels} values={model.transactions} format={num} tone="neutral" />
          </ChartCard>

          <ChartCard title="Customer registrations" caption="New customer sign-ups." badge={range.label}>
            <LineChart labels={model.labels} series={[{ name: 'Registrations', values: model.registrations, tone: 'positive' }]} format={num} />
          </ChartCard>

          <ChartCard title="Active vs inactive customers" caption="Customers with an order in range vs those without." badge={range.label}>
            <DonutChart data={model.activeVsInactive} format={num} />
          </ChartCard>

          <ChartCard title="Pending vs completed orders" caption="Orders by settlement state." badge={range.label}>
            <DonutChart data={model.pendingVsCompleted} format={num} />
          </ChartCard>

          <ChartCard title="Deposits and withdrawals" caption="Funds in (paid totals) vs buyback payouts out." badge={range.label}>
            <BarChart
              labels={model.labels}
              format={usd}
              series={[
                { name: 'Deposits', values: model.deposits, tone: 'positive' },
                { name: 'Withdrawals', values: model.withdrawals, tone: 'negative' },
              ]}
            />
          </ChartCard>

          <ChartCard title="Platform profit and expenses" caption="Fees earned vs modeled fulfillment & custody costs." badge={range.label}>
            <LineChart
              labels={model.labels}
              format={usd}
              series={[
                { name: 'Profit (fees)', values: model.profit, tone: 'gold' },
                { name: 'Expenses', values: model.expenses, tone: 'negative' },
              ]}
            />
          </ChartCard>

          <ChartCard title="Shipping and delivery costs" caption="Modeled fulfillment cost per shipped delivery order." badge={range.label}>
            <BarChart labels={model.labels} values={model.shipping} format={usd} tone="warn" />
          </ChartCard>
        </div>
      )}

      <div className="sv-notice">
        <Activity size={18} />
        <span>
          Revenue, orders, metals, registrations and website views are computed from live records. Visitor country is
          resolved from the edge location lookup (Cloudflare), so a small share may show as Unknown. Expenses and
          shipping costs are planning estimates (USD {MODEL.shipCostPerOrder}/shipment plus{' '}
          {Math.round(MODEL.custodyCostShare * 100)}% of vault storage fees), and buyback payouts are not yet recorded,
          so withdrawals show as zero.
        </span>
      </div>
    </div>
  );
}
