// Saudvex — dependency-free SVG charts for the admin console.
// Each chart is theme-aware: series colours resolve from CSS custom properties
// so light/dark switching needs no re-render.

import React from 'react';

const TONES = {
  gold: 'var(--gi-gold)',
  silver: 'var(--silver-500)',
  positive: 'var(--positive)',
  negative: 'var(--negative)',
  warn: 'var(--warn)',
  neutral: 'var(--gi-text-mute)',
};

function toneColor(tone) {
  return TONES[tone] || TONES.gold;
}

// Trim the number of axis labels so dense ranges (e.g. 30 daily buckets) stay
// legible: keep every Nth tick plus the final one.
function tickStep(count, maxTicks = 7) {
  return Math.max(1, Math.ceil(count / maxTicks));
}

function isEmpty(labels) {
  return !labels || labels.length === 0;
}

/* ------------------------------- Bar chart ------------------------------- */

export function BarChart({ labels, values, series, format = (n) => n, tone = 'gold', height = 170 }) {
  if (isEmpty(labels)) return <p className="sv-muted sv-chart__empty">No data in this range.</p>;
  const groups = series && series.length ? series : [{ name: '', values, tone }];
  const max = Math.max(1, ...groups.flatMap((g) => g.values));
  const step = tickStep(labels.length);
  return (
    <div className="sv-chart" style={{ height }}>
      <div className="sv-chart__bars">
        {labels.map((l, i) => (
          <div
            className="sv-chart__col"
            key={i}
            title={`${l}: ${groups.map((g) => `${g.name ? `${g.name} ` : ''}${format(g.values[i])}`).join(' · ')}`}
          >
            <div className="sv-chart__group">
              {groups.map((g, gi) => (
                <div
                  key={gi}
                  className="sv-chart__bar"
                  style={{
                    height: `${Math.max(g.values[i] > 0 ? 3 : 0, (g.values[i] / max) * 100)}%`,
                    background: toneColor(g.tone),
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="sv-chart__xaxis">
        {labels.map((l, i) => (
          <span key={i}>{i % step === 0 || i === labels.length - 1 ? l : ''}</span>
        ))}
      </div>
      {groups.length > 1 && (
        <div className="sv-chart__legend">
          {groups.map((g, i) => (
            <span key={i} className="sv-chart__legend-item">
              <span className="sv-chart__swatch" style={{ background: toneColor(g.tone) }} />
              {g.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------- Line / area chart --------------------------- */

function Cartesian({ labels, series, format = (n) => n, height = 210, mode, area }) {
  const id = React.useId();
  if (isEmpty(labels)) return <p className="sv-muted sv-chart__empty">No data in this range.</p>;

  const W = 640;
  const H = 230;
  const PAD_L = 10;
  const PAD_R = 10;
  const PAD_T = 16;
  const PAD_B = 30;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const n = labels.length;

  const allValues = series.flatMap((s) => s.values);
  const max = Math.max(1, ...allValues);

  const x = (i) => PAD_L + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v) => PAD_T + innerH - (v / max) * innerH;

  const grids = [0, 0.25, 0.5, 0.75, 1];
  const step = tickStep(n);

  return (
    <div className="sv-chart sv-chart--svg" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" preserveAspectRatio="none" role="img">
        <defs>
          {series.map((s, si) => (
            <linearGradient key={si} id={`${id}-g${si}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: toneColor(s.tone), stopOpacity: 0.36 }} />
              <stop offset="100%" style={{ stopColor: toneColor(s.tone), stopOpacity: 0 }} />
            </linearGradient>
          ))}
        </defs>

        {grids.map((g) => (
          <line
            key={g}
            x1={PAD_L}
            x2={W - PAD_R}
            y1={PAD_T + innerH * g}
            y2={PAD_T + innerH * g}
            style={{ stroke: 'var(--gi-border)' }}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {series.map((s, si) => {
          const line = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
          const fill = `${line} L${x(n - 1).toFixed(1)},${(PAD_T + innerH).toFixed(1)} L${x(0).toFixed(1)},${(PAD_T + innerH).toFixed(1)} Z`;
          return (
            <g key={si}>
              {area && <path d={fill} fill={`url(#${id}-g${si})`} />}
              <path
                d={line}
                fill="none"
                style={{ stroke: toneColor(s.tone) }}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              {s.values.map((v, i) => (
                <circle key={i} cx={x(i)} cy={y(v)} r="3" style={{ fill: toneColor(s.tone) }}>
                  <title>{`${labels[i]}: ${format(v)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}

        {labels.map((l, i) =>
          i % step === 0 || i === n - 1 ? (
            <text
              key={i}
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              style={{ fill: 'var(--gi-text-mute)', fontSize: 12 }}
            >
              {l}
            </text>
          ) : null
        )}
      </svg>
      {mode === 'line' && series.length > 1 && (
        <div className="sv-chart__legend">
          {series.map((s, i) => (
            <span key={i} className="sv-chart__legend-item">
              <span className="sv-chart__swatch" style={{ background: toneColor(s.tone) }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function AreaChart(props) {
  return <Cartesian {...props} mode="area" area />;
}

export function LineChart({ labels, series, format, height }) {
  return <Cartesian labels={labels} series={series} format={format} height={height} mode="line" />;
}

/* ------------------------------ Donut chart ------------------------------ */

export function DonutChart({ data, format = (n) => n, size = 168, thickness = 20 }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="sv-donut">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--gi-panel-2)' }} strokeWidth={thickness} />
        {total > 0 &&
          data.map((d, i) => {
            const len = (d.value / total) * c;
            const dash = `${len} ${c - len}`;
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                style={{ stroke: toneColor(d.tone) }}
                strokeWidth={thickness}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                strokeLinecap="butt"
              >
                <title>{`${d.label}: ${format(d.value)}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        <text
          x="50%"
          y="47%"
          textAnchor="middle"
          style={{ fill: 'var(--gi-text)', fontSize: 22, fontWeight: 700, fontFamily: 'var(--serif)' }}
        >
          {format(total)}
        </text>
        <text x="50%" y="60%" textAnchor="middle" style={{ fill: 'var(--gi-text-mute)', fontSize: 11 }}>
          total
        </text>
      </svg>
      <ul className="sv-donut__legend">
        {data.map((d, i) => (
          <li key={i}>
            <span className="sv-chart__swatch" style={{ background: toneColor(d.tone) }} />
            <span className="sv-donut__label">{d.label}</span>
            <span className="sv-num sv-muted">
              {format(d.value)} · {total > 0 ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
