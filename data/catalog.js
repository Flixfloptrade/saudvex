// Saudvex catalog + shared business constants.
// Served by the API server; mirrored on the client for resilient rendering.

export const BUSINESS = {
  currency: 'USD',
  minOrderUsd: 10000,
  deliveryFeeUsd: 25,
  vaultFeeUsd: 10,
  taxRate: 0.08,
  buybackAdjustment: 0.05,
  sellMinimumUsd: 10000,
};

export const METALS = {
  gold: { code: 'XAU', en: 'Gold', ar: 'الذهب', symbol: 'Au', accent: 'gold' },
  silver: { code: 'XAG', en: 'Silver', ar: 'الفضة', symbol: 'Ag', accent: 'silver' },
};

// Vault custody plans — customers lock their metal for a fixed term. Value is
// projected from live gold/silver spot plus an illustrative monthly storage
// bonus; a monthly storage fee (× term months) is added to the payable total.
export const VAULT_PLANS = [
  { months: 6, monthlyStoragePct: 0.0025, growth: { gold: 0.125, silver: 0.093 } },
  { months: 12, monthlyStoragePct: 0.0022, growth: { gold: 0.186, silver: 0.148 } },
  { months: 24, monthlyStoragePct: 0.0018, growth: { gold: 0.284, silver: 0.236 } },
  { months: 36, monthlyStoragePct: 0.0015, growth: { gold: 0.382, silver: 0.315 } },
];

export function vaultPlan(months) {
  const m = Number(months);
  return VAULT_PLANS.find((p) => p.months === m) || null;
}

// Product imagery — generated editorial product shots (served by the imaging endpoint).
const img = (prompt, size = 'square') =>
  `https://core-normal.trae.ai/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    prompt
  )}&image_size=${size}`;

const IMAGES = {
  'gold-bar':
    img('luxury fine gold bullion bar on dark velvet, soft studio rim light, macro product photography, ultra detailed, premium marketplace'),
  'gold-bar-stack':
    img('stack of fine gold bullion bars arranged on black slate, dramatic warm lighting, luxury investment product photo'),
  'gold-coin':
    img('single gold bullion coin standing on dark reflective surface, sharp macro detail, warm highlights, premium numismatic product shot'),
  'gold-coin-set':
    img('set of gold bullion coins laid in a row on charcoal fabric, elegant side lighting, luxury investment photography'),
  'silver-bar':
    img('polished fine silver bullion bar on dark textured background, cool crisp studio lighting, macro product photography, premium'),
  'silver-bar-stack':
    img('stack of fine silver bullion bars on dark slate, cool metallic reflections, luxury investment product photo'),
  'silver-coin':
    img('single silver bullion coin on dark reflective surface, crisp macro detail, cool highlights, premium numismatic product shot'),
  'silver-coin-set':
    img('silver bullion coins arranged on dark fabric, elegant cool lighting, luxury investment photography'),
  vault: img('secure private bullion vault interior with safety deposit rows, warm ambient lighting, cinematic, trusted custody'),
  delivery:
    img('armored secure delivery of gold bullion, discrete insured transport, cinematic, trust and security'),
  hero: img('elegant flat lay of fine gold and silver bullion bars and coins on a dark textured surface with warm golden light, luxury marketplace hero, cinematic', 'landscape_16_9'),
};

export const PRODUCTS = [
  {
    id: 'GX-1G',
    slug: 'gold-bar-1g',
    metal: 'gold',
    form: 'bar',
    name: { en: 'Gold Bar 1 g', ar: 'سبيكة ذهب ١ جرام' },
    purity: '999.9',
    weightG: 1,
    premiumPct: 0.14,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-bar'],
    blurb: {
      en: 'Certified 999.9 fine gold micro-bar — a low-threshold entry into physical bullion.',
      ar: 'سبيكة ذهب نقية ٩٩٩.٩ — مدخل منخفض التكلفة إلى المعادن الثمينة.',
    },
  },
  {
    id: 'GX-10G',
    slug: 'gold-bar-10g',
    metal: 'gold',
    form: 'bar',
    name: { en: 'Gold Bar 10 g', ar: 'سبيكة ذهب ١٠ جرام' },
    purity: '999.9',
    weightG: 10,
    premiumPct: 0.08,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-bar'],
    blurb: {
      en: 'A compact 10 g minted bar with tamper-evident assay packaging.',
      ar: 'سبيكة مصبوبة بوزن ١٠ جرام مع تغليف أمني وبيان نقاء.',
    },
  },
  {
    id: 'GX-1OZ',
    slug: 'gold-bar-1oz',
    metal: 'gold',
    form: 'bar',
    name: { en: 'Gold Bar 1 oz', ar: 'سبيكة ذهب ١ أونصة' },
    purity: '999.9',
    weightG: 31.1035,
    premiumPct: 0.06,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-bar-stack'],
    blurb: {
      en: 'The globally traded 1 oz minted bar — liquidity and recognisability.',
      ar: 'سبيكة الأونصة الأكثر تداولاً عالمياً — سيولة وثقة.',
    },
  },
  {
    id: 'GX-100G',
    slug: 'gold-bar-100g',
    metal: 'gold',
    form: 'bar',
    name: { en: 'Gold Bar 100 g', ar: 'سبيكة ذهب ١٠٠ جرام' },
    purity: '999.9',
    weightG: 100,
    premiumPct: 0.045,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-bar-stack'],
    blurb: {
      en: 'Cast 100 g bar with serialised assay certificate and lower premium.',
      ar: 'سبيكة مصبوبة ١٠٠ جرام مع شهادة نقاء مرقّمة وعلاوة أقل.',
    },
  },
  {
    id: 'GX-1KG',
    slug: 'gold-bar-1kg',
    metal: 'gold',
    form: 'bar',
    name: { en: 'Gold Bar 1 kg', ar: 'سبيكة ذهب ١ كيلوجرام' },
    purity: '999.9',
    weightG: 1000,
    premiumPct: 0.03,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-bar-stack'],
    blurb: {
      en: 'Investment-grade 1 kg cast bar — the lowest premium per gram.',
      ar: 'سبيكة استثمارية ١ كجم — أقل علاوة لكل جرام.',
    },
  },
  {
    id: 'GX-KRG',
    slug: 'gold-krugerrand-1oz',
    metal: 'gold',
    form: 'coin',
    name: { en: 'Gold Krugerrand 1 oz', ar: 'عملة كروجراند ذهب ١ أونصة' },
    purity: '916.7',
    weightG: 33.9305,
    premiumPct: 0.075,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-coin'],
    blurb: {
      en: 'The world’s most widely held bullion coin, in 22 ct crown gold.',
      ar: 'أكثر عملات السبائك انتشاراً في العالم، بعيار ٢٢ قيراط.',
    },
  },
  {
    id: 'GX-MPL',
    slug: 'gold-maple-leaf-1oz',
    metal: 'gold',
    form: 'coin',
    name: { en: 'Gold Maple Leaf 1 oz', ar: 'عملة ورقة القيقب ١ أونصة' },
    purity: '999.9',
    weightG: 31.1035,
    premiumPct: 0.085,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-coin-set'],
    blurb: {
      en: 'Royal Canadian Mint 999.9 fine gold with radial-line security.',
      ar: 'عملة ذهب نقية ٩٩٩.٩ من دار السك الكندية بخطوط أمان.',
    },
  },
  {
    id: 'GX-SOV',
    slug: 'gold-sovereign',
    metal: 'gold',
    form: 'coin',
    name: { en: 'Gold Sovereign', ar: 'عملة سيادية ذهب' },
    purity: '916.7',
    weightG: 7.9881,
    premiumPct: 0.1,
    minQty: 1,
    step: 1,
    image: IMAGES['gold-coin'],
    blurb: {
      en: 'Historic 22 ct British sovereign — globally recognisable and divisible.',
      ar: 'عملة سيادية بريطانية تاريخية بعيار ٢٢ قيراط — معروفة وقابلة للتجزئة.',
    },
  },
  {
    id: 'SX-100G',
    slug: 'silver-bar-100g',
    metal: 'silver',
    form: 'bar',
    name: { en: 'Silver Bar 100 g', ar: 'سبيكة فضة ١٠٠ جرام' },
    purity: '999.0',
    weightG: 100,
    premiumPct: 0.22,
    minQty: 1,
    step: 1,
    image: IMAGES['silver-bar'],
    blurb: {
      en: 'Fine 999 silver minted bar — an accessible silver entry point.',
      ar: 'سبيكة فضة نقية ٩٩٩ — نقطة دخول ميسورة إلى الفضة.',
    },
  },
  {
    id: 'SX-1KG',
    slug: 'silver-bar-1kg',
    metal: 'silver',
    form: 'bar',
    name: { en: 'Silver Bar 1 kg', ar: 'سبيكة فضة ١ كيلوجرام' },
    purity: '999.0',
    weightG: 1000,
    premiumPct: 0.16,
    minQty: 1,
    step: 1,
    image: IMAGES['silver-bar-stack'],
    blurb: {
      en: 'Cast kilo bar with serialised stamp — strong value per gram.',
      ar: 'سبيكة مصبوبة بوزن كيلوجرام مع ختم مرقّم — قيمة عالية للجرام.',
    },
  },
  {
    id: 'SX-100OZ',
    slug: 'silver-bar-100oz',
    metal: 'silver',
    form: 'bar',
    name: { en: 'Silver Bar 100 oz', ar: 'سبيكة فضة ١٠٠ أونصة' },
    purity: '999.0',
    weightG: 3110.35,
    premiumPct: 0.12,
    minQty: 1,
    step: 1,
    image: IMAGES['silver-bar-stack'],
    blurb: {
      en: 'Large-format 100 oz poured bar for serious position sizing.',
      ar: 'سبيكة كبيرة بحجم ١٠٠ أونصة لبناء مراكز استثمارية جدية.',
    },
  },
  {
    id: 'SX-BRT',
    slug: 'silver-britannia-1oz',
    metal: 'silver',
    form: 'coin',
    name: { en: 'Silver Britannia 1 oz', ar: 'عملة بريتانيا فضة ١ أونصة' },
    purity: '999.0',
    weightG: 31.1035,
    premiumPct: 0.28,
    minQty: 1,
    step: 1,
    image: IMAGES['silver-coin'],
    blurb: {
      en: 'The Royal Mint’s flagship 999 silver coin with security features.',
      ar: 'عملة الفضة الرائدة من دار السك الملكية مع علامات أمان.',
    },
  },
  {
    id: 'SX-EAG',
    slug: 'silver-eagle-1oz',
    metal: 'silver',
    form: 'coin',
    name: { en: 'Silver Eagle 1 oz', ar: 'عملة النسر الفضي ١ أونصة' },
    purity: '999.0',
    weightG: 31.1035,
    premiumPct: 0.3,
    minQty: 1,
    step: 1,
    image: IMAGES['silver-coin-set'],
    blurb: {
      en: 'America’s best-selling 1 oz silver bullion coin.',
      ar: 'عملة السبائك الفضية الأكثر مبيعاً في أمريكا بوزن ١ أونصة.',
    },
  },
];

export const IMAGE_LIBRARY = IMAGES;

export function productBySlug(slug) {
  return PRODUCTS.find((p) => p.slug === slug) || null;
}

export function productById(id) {
  return PRODUCTS.find((p) => p.id === id) || null;
}
