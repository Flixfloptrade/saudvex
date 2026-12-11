// Shared server-authoritative business rules: pricing, quotes, order validation.

import { BUSINESS, PRODUCTS, productById, VAULT_PLANS, vaultPlan } from '../data/catalog.js';
import { getSpot } from './spot.js';

export { VAULT_PLANS, vaultPlan };

const OZ_IN_G = 31.1034768;

export function spotFor(metal) {
  const spot = getSpot();
  const code = metal === 'gold' ? 'XAU' : 'XAG';
  return spot.metals[code];
}

// Unit price = spot per gram × weight + illustrative premium.
export function unitPrice(product) {
  const spot = spotFor(product.metal);
  const perGram = spot.price / OZ_IN_G;
  const raw = perGram * product.weightG;
  return Math.round(raw * (1 + product.premiumPct) * 100) / 100;
}

export function productView(product) {
  const spot = spotFor(product.metal);
  const price = unitPrice(product);
  return {
    ...product,
    price,
    spot: spot.price,
    spotChangePct: spot.changePct,
    currency: BUSINESS.currency,
  };
}

export function listProducts({ metal } = {}) {
  return PRODUCTS.filter((p) => !metal || p.metal === metal).map(productView);
}

export function normalizeItems(items) {
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    const product = productById(it?.id) || PRODUCTS.find((p) => p.slug === it?.slug);
    if (!product) continue;
    const qty = Math.max(product.minQty, Math.floor(Number(it.qty) || product.minQty));
    out.push({ product, qty });
  }
  return out;
}

// Live value of the vaulted metal split by metal, projected forward over a plan
// term using the plan's illustrative storage bonus.
export function projectedValue(lines, plan) {
  const byMetal = { gold: 0, silver: 0 };
  for (const l of lines) {
    if (byMetal[l.metal] != null) byMetal[l.metal] += l.lineTotal;
  }
  const gold = round2(byMetal.gold * (1 + plan.growth.gold));
  const silver = round2(byMetal.silver * (1 + plan.growth.silver));
  return {
    gold,
    silver,
    current: round2(byMetal.gold + byMetal.silver),
    total: round2(gold + silver),
    gain: round2(byMetal.gold * plan.growth.gold + byMetal.silver * plan.growth.silver),
  };
}

// A customer's live vault holding, derived from an approved (paid) vault order.
// The metal value tracks the live spot price, and the plan's illustrative growth
// (ROI) accrues gradually as lock time elapses toward the unlock date. Returns
// null for orders that are not a settled vault custody order.
export function buildVaultHolding(order) {
  if (!order || (order.custody || order.method) !== 'vault' || order.status !== 'paid') return null;
  const plan = order.vaultPlan;
  if (!plan || !plan.months) return null;

  // Metals already sold or converted into balance no longer sit in the vault,
  // so they stop tracking spot and stop accruing returns. A holding whose
  // metals have all been settled is gone entirely.
  const liquidated = order.vaultLiquidations || {};
  const activeItems = (order.items || []).filter((l) => !(l.metal && liquidated[l.metal]));
  if (!activeItems.length) return null;

  const startedAt = order.approvedAt || order.updatedAt || order.createdAt;
  const startMs = new Date(startedAt).getTime();
  const unlockDate = new Date(startedAt);
  unlockDate.setMonth(unlockDate.getMonth() + plan.months);
  const unlockMs = unlockDate.getTime();

  const now = Date.now();
  const termMs = Math.max(1, unlockMs - startMs);
  const elapsed = Math.min(1, Math.max(0, (now - startMs) / termMs));

  const growth = plan.growth || {};
  const metals = {
    gold: { weightG: 0, principal: 0, liveValue: 0, roiFull: 0 },
    silver: { weightG: 0, principal: 0, liveValue: 0, roiFull: 0 },
  };
  for (const line of activeItems) {
    const bucket = metals[line.metal];
    if (!bucket) continue;
    const product = productById(line.id);
    const premium = product ? product.premiumPct : 0;
    const perGram = spotFor(line.metal).price / OZ_IN_G;
    const qty = line.qty || 1;
    bucket.weightG += (line.weightG || 0) * qty;
    bucket.principal += line.lineTotal || 0;
    // Current market value of the stored metal (live spot, same premium as at purchase).
    bucket.liveValue += perGram * (line.weightG || 0) * (1 + premium) * qty;
    bucket.roiFull += (line.lineTotal || 0) * (growth[line.metal] || 0);
  }

  const principal = round2(metals.gold.principal + metals.silver.principal);
  const liveValue = round2(metals.gold.liveValue + metals.silver.liveValue);
  const roiFull = metals.gold.roiFull + metals.silver.roiFull;
  const roiAccrued = round2(roiFull * elapsed);
  const roiPctFull = principal > 0 ? (roiFull / principal) * 100 : 0;
  const totalDays = Math.max(0, Math.round(termMs / 86400000));

  // Per-metal settlement figures, so a customer can sell or convert gold and
  // silver independently: sell returns live metal value less the buyback
  // adjustment; convert returns live value plus the returns accrued so far.
  const metalOut = (m) => {
    const b = metals[m];
    const accrued = b.roiFull * elapsed;
    return {
      weightG: round2(b.weightG),
      principal: round2(b.principal),
      liveValue: round2(b.liveValue),
      roiAccrued: round2(accrued),
      convertValue: round2(b.liveValue + accrued),
      sellValue: round2(b.liveValue * (1 - BUSINESS.buybackAdjustment)),
    };
  };

  return {
    orderId: order.id,
    userId: order.userId,
    email: order.email,
    currency: order.currency || BUSINESS.currency,
    months: plan.months,
    monthlyStoragePct: plan.monthlyStoragePct,
    storageFee: plan.storageFee || 0,
    startedAt,
    unlockAt: unlockDate.toISOString(),
    unlocked: now >= unlockMs,
    elapsedPct: round2(elapsed * 100),
    daysTerm: totalDays,
    daysElapsed: Math.max(0, Math.min(totalDays, Math.round((now - startMs) / 86400000))),
    daysRemaining: Math.max(0, Math.ceil((unlockMs - now) / 86400000)),
    principal,
    liveValue,
    roiAccrued,
    roiPct: round2(roiPctFull * elapsed),
    roiPctFull: round2(roiPctFull),
    gainFull: round2(roiFull),
    totalValue: round2(liveValue + roiAccrued),
    metals: {
      gold: metalOut('gold'),
      silver: metalOut('silver'),
    },
    spot: { gold: spotFor('gold').price, silver: spotFor('silver').price },
    items: activeItems,
  };
}

// Server-authoritative quote. Returns fees, tax estimate and the payable total.
export function buildQuote({ items, method = 'vault', vaultPlan: vaultMonths = null }) {
  const normalized = normalizeItems(items);
  if (!normalized.length) {
    return { ok: false, code: 'empty_cart', message: 'No valid items in cart.' };
  }
  const lines = normalized.map(({ product, qty }) => {
    const unit = unitPrice(product);
    return {
      id: product.id,
      slug: product.slug,
      metal: product.metal,
      name: product.name,
      unitPrice: unit,
      qty,
      lineTotal: Math.round(unit * qty * 100) / 100,
      weightG: product.weightG,
    };
  });

  const subtotal = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
  const eligibleLines = lines.filter((l) => l.metal === 'gold' || l.metal === 'silver');
  const eligibleSubtotal = round2(eligibleLines.reduce((s, l) => s + l.lineTotal, 0));

  const deliveryFee = method === 'delivery' ? BUSINESS.deliveryFeeUsd : 0;
  let vaultFee = 0;
  let vaultStorage = null;
  if (method === 'vault') {
    const plan = vaultPlan(vaultMonths);
    if (plan) {
      // Monthly storage fee (a % of vaulted value) × term months.
      vaultFee = round2(eligibleSubtotal * plan.monthlyStoragePct * plan.months);
      vaultStorage = {
        months: plan.months,
        monthlyStoragePct: plan.monthlyStoragePct,
        storageFee: vaultFee,
        growth: plan.growth,
        projected: projectedValue(eligibleLines, plan),
      };
    } else {
      vaultFee = BUSINESS.vaultFeeUsd;
    }
  }
  const fees = round2(deliveryFee + vaultFee);
  const taxEstimate = round2((subtotal + fees) * BUSINESS.taxRate);
  const total = round2(subtotal + fees + taxEstimate);

  const meetsMinimum = eligibleSubtotal >= BUSINESS.minOrderUsd;

  return {
    ok: true,
    quoteId: 'q-' + Math.random().toString(36).slice(2, 10),
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    currency: BUSINESS.currency,
    method,
    lines,
    subtotal,
    eligibleSubtotal,
    deliveryFee,
    vaultFee,
    vaultStorage,
    fees,
    taxRate: BUSINESS.taxRate,
    taxEstimate,
    total,
    minimum: BUSINESS.minOrderUsd,
    meetsMinimum,
    shortfall: meetsMinimum ? 0 : round2(BUSINESS.minOrderUsd - eligibleSubtotal),
  };
}

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export const FEES = {
  delivery: BUSINESS.deliveryFeeUsd,
  vault: BUSINESS.vaultFeeUsd,
  taxRate: BUSINESS.taxRate,
  minimum: BUSINESS.minOrderUsd,
  buybackAdjustment: BUSINESS.buybackAdjustment,
};
