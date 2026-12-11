// Indicative spot feed for XAU/XAG, polled every SPOT_POLL_MS with a reference fallback.

const POLL_MS = Number(process.env.SPOT_POLL_MS || 5000);

// Reference baseline (USD per troy ounce) used when no external spot feed is configured.
const REFERENCE = {
  XAU: { price: 2653.4, prev: 2648.9 },
  XAG: { price: 30.82, prev: 30.61 },
};

let state = {
  source: 'reference',
  label: 'Indicative spot reference',
  updatedAt: new Date().toISOString(),
  metals: {
    XAU: { code: 'XAU', name: 'Gold', unit: 'oz', price: REFERENCE.XAU.price, previousClose: REFERENCE.XAU.prev, changePct: 0.17 },
    XAG: { code: 'XAG', name: 'Silver', unit: 'oz', price: REFERENCE.XAG.price, previousClose: REFERENCE.XAG.prev, changePct: 0.69 },
  },
};

function jitter(base, pct) {
  const delta = base * pct * (Math.random() - 0.5);
  return Math.round((base + delta) * 100) / 100;
}

function applyReferenceTick() {
  const nx = jitter(state.metals.XAU.price, 0.004);
  const ns = jitter(state.metals.XAG.price, 0.006);
  state = {
    source: 'reference',
    label: 'Indicative spot reference',
    updatedAt: new Date().toISOString(),
    metals: {
      XAU: {
        code: 'XAU',
        name: 'Gold',
        unit: 'oz',
        price: nx,
        previousClose: state.metals.XAU.price,
        changePct: round2(((nx - state.metals.XAU.price) / state.metals.XAU.price) * 100),
      },
      XAG: {
        code: 'XAG',
        name: 'Silver',
        unit: 'oz',
        price: ns,
        previousClose: state.metals.XAG.price,
        changePct: round2(((ns - state.metals.XAG.price) / state.metals.XAG.price) * 100),
      },
    },
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

async function fetchSpot() {
  if (!process.env.GOLD_API_URL && !process.env.SILVER_API_URL) {
    applyReferenceTick();
    return;
  }
  try {
    const headers = {};
    if (process.env.GOLD_API_KEY) headers['x-access-token'] = process.env.GOLD_API_KEY;
    const [g, s] = await Promise.all([
      fetch(process.env.GOLD_API_URL || 'https://api.gold-api.com/price/XAU', { headers }).then((r) => r.json()),
      fetch(process.env.SILVER_API_URL || 'https://api.gold-api.com/price/XAG', { headers }).then((r) => r.json()),
    ]);
    const gold = Number(g.price ?? g.rate ?? g.rates?.XAU);
    const silver = Number(s.price ?? s.rate ?? s.rates?.XAG);
    if (!Number.isFinite(gold) || !Number.isFinite(silver)) throw new Error('bad_feed');
    state = {
      source: 'live',
      label: 'Indicative spot — public feed',
      updatedAt: new Date().toISOString(),
      metals: {
        XAU: {
          code: 'XAU',
          name: 'Gold',
          unit: 'oz',
          price: round2(gold),
          previousClose: state.metals.XAU.price,
          changePct: round2(((gold - state.metals.XAU.price) / state.metals.XAU.price) * 100),
        },
        XAG: {
          code: 'XAG',
          name: 'Silver',
          unit: 'oz',
          price: round2(silver),
          previousClose: state.metals.XAG.price,
          changePct: round2(((silver - state.metals.XAG.price) / state.metals.XAG.price) * 100),
        },
      },
    };
  } catch {
    applyReferenceTick();
  }
}

export function startSpotFeed() {
  fetchSpot();
  const timer = setInterval(fetchSpot, POLL_MS);
  timer.unref?.();
  return timer;
}

export function getSpot() {
  return state;
}
