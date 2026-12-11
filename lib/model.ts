// Token Radar v2 — shrunk peer-multiple valuation with proxy multipliers.
//
// The sealed snapshot has exactly ten fields per protocol and no revenue,
// funding, points or user data, so nothing here pretends to observe those.
// Every adjustment is a named proxy derived only from TVL, 7-day change,
// listing age, chain list, category and the live peers' market caps, and the
// dashboard labels them as proxies.
//
// Valuation, in order:
//   1. Live peers (token already trades) give ratio = mcap / TVL. Ratios are
//      winsorised at the global 2nd/98th percentiles with a hard cap of 3.5x,
//      so one explosive comp cannot price a whole category.
//   2. Two-level shrinkage in log space: each family median is shrunk toward
//      the global median (k=6 pseudo-peers); each category median is shrunk
//      toward its family (k=4, or k=9 when the category has <3 live peers).
//      Thin categories also get a tighter clamp, so a 1-peer category can
//      never produce a Steakhouse-style runaway multiple.
//   3. Six bounded proxy multipliers: momentum (7d change, tanh-damped),
//      readiness (age without a token), breadth (chains), scale (log TVL),
//      validation (size+age+breadth evidence, missing-data penalties) and
//      dominance (share of its category's TVL). Their product is clamped.
//   4. An IQR interval from the peer ratios (category, else family, else
//      global quartiles, shrunk the same way) brackets the point estimate.
//   5. Ranks are strictly decreasing in implied value: ties are broken by
//      slug, then each row is capped at one dollar below the row above.
//
// No protocol name is special-cased; one function scores every row. The board
// ranks every rankable pre-token protocol (all 40 watchlist slugs plus the
// early ones below the floor); live-token protocols are comps, never ranked.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  winsor_low_pct: number;
  winsor_high_pct: number;
  multiple_floor: number;
  multiple_cap: number;
  thin_multiple_cap: number;
  family_shrink_k: number;
  category_shrink_k: number;
  thin_category_shrink_k: number;
  thin_peer_threshold: number;
  momentum_weight: number;
  momentum_scale_pct: number;
  missing_change_multiplier: number;
  readiness_floor: number;
  readiness_range: number;
  readiness_days: number;
  unknown_age_multiplier: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
  adjustment_floor: number;
  adjustment_cap: number;
}

export const MODEL: ModelConstants = {
  winsor_low_pct: 0.02,
  winsor_high_pct: 0.98,
  multiple_floor: 0.05,
  multiple_cap: 3.5,
  thin_multiple_cap: 1.25,
  family_shrink_k: 6,
  category_shrink_k: 4,
  thin_category_shrink_k: 9,
  thin_peer_threshold: 3,
  momentum_weight: 0.35,
  momentum_scale_pct: 25,
  missing_change_multiplier: 0.97,
  readiness_floor: 0.78,
  readiness_range: 0.27,
  readiness_days: 1095,
  unknown_age_multiplier: 0.88,
  breadth_per_chain: 0.025,
  breadth_max_chains: 6,
  adjustment_floor: 0.6,
  adjustment_cap: 1.35,
};

export const MODEL_VERSION = 'shrunk-peer-multiple-2';

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
  risk: string;
}

export interface MultiplierSet {
  momentum: number;
  readiness: number;
  breadth: number;
  scale: number;
  validation: number;
  dominance: number;
  product: number;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  family: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  token_status: 'pre-token';
  on_watchlist: boolean;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  category_tvl_share: number;
  confidence: 'high' | 'medium' | 'low';
  model: {
    peer_multiple: number;
    peer_low_multiple: number;
    peer_high_multiple: number;
    peer_category: string;
    peer_family: string;
    peer_count: number;
    raw_category_median: number | null;
    multipliers: MultiplierSet;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  family: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  on_watchlist: boolean;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  category_tvl_share: number;
  confidence: string;
  peer_multiple: number;
  peer_low_multiple: number;
  peer_high_multiple: number;
  peer_category: string;
  peer_count: number;
  multipliers: MultiplierSet;
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
}

export interface PeerEntry {
  category: string;
  family: string;
  peers: number;
  raw_median: number;
  multiple: number;
  low: number;
  high: number;
  thin: boolean;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  live_size: number;
  peer_multiples: PeerEntry[];
  family_multiples: { family: string; multiple: number; peers: number }[];
  global_multiple: number;
  global_low: number;
  global_high: number;
  winsor_low: number;
  winsor_high: number;
  total_implied_usd: number;
  median_implied_usd: number;
  watchlist_implied_usd: number;
  growing_count: number;
  category_totals: { category: string; rows: number; implied_usd: number }[];
  histogram: { label: string; rows: number }[];
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_NAME = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;
const EXCLUDED_CATEGORY = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking',
  'Restaked BTC', 'CEX',
]);

// Category -> family: the middle level of the shrinkage hierarchy. Families
// group businesses the market prices alike, so a thin category borrows
// strength from its cousins instead of from the whole market.
const FAMILY: Record<string, string> = {
  Dexs: 'Trading', Derivatives: 'Trading', Options: 'Trading',
  Synthetics: 'Trading', 'Prediction Market': 'Trading', Indexes: 'Trading',
  'Leveraged Farming': 'Trading',
  Lending: 'Credit', CDP: 'Credit', 'CDP Manager': 'Credit',
  'Collateral Markets': 'Credit', 'Algo-Stables': 'Credit',
  'Dual-Token Stablecoin': 'Credit',
  Yield: 'Yield & curation', 'Yield Aggregator': 'Yield & curation',
  'Risk Curators': 'Yield & curation',
  'Onchain Capital Allocator': 'Yield & curation',
  'Liquidity Manager': 'Yield & curation', Farm: 'Yield & curation',
  'Basis Trading': 'Yield & curation',
  'Staking Pool': 'Staking', Restaking: 'Staking',
  'Liquid Staking': 'Staking', 'Liquid Restaking': 'Staking',
  'Restaked BTC': 'Staking', 'Anchor BTC': 'Staking',
  'Decentralized BTC': 'Staking',
  RWA: 'Real-world & payments', Payments: 'Real-world & payments',
  'Crypto Card Issuer': 'Real-world & payments', CeDeFi: 'Real-world & payments',
  Bridge: 'Infrastructure', 'Canonical Bridge': 'Infrastructure',
  'Cross Chain Bridge': 'Infrastructure', Chain: 'Infrastructure',
  Launchpad: 'Infrastructure', Privacy: 'Infrastructure',
  'Token Locker': 'Infrastructure', 'Governance Incentives': 'Infrastructure',
  Insurance: 'Infrastructure', CEX: 'Infrastructure',
};

export function familyOf(category: string | null): string {
  if (category === null) return 'Uncategorised';
  return FAMILY[category] ?? 'Other';
}

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORY.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_NAME.test(p.name)) return false;
  return true;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** Linear-interpolation quantile of an ascending-sorted array. */
function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const pos = q * (sorted.length - 1);
  const lo = Math.floor(pos);
  const frac = pos - lo;
  return sorted[lo]! * (1 - frac) + sorted[Math.min(lo + 1, sorted.length - 1)]! * frac;
}

const medianOf = (sorted: number[]): number => quantile(sorted, 0.5);

/** Shrink a median toward a prior in log space with k pseudo-peers. */
function shrinkLog(value: number, n: number, prior: number, k: number): number {
  return Math.exp((n * Math.log(value) + k * Math.log(prior)) / (n + k));
}

interface PeerTable {
  byCategory: Map<string, PeerEntry>;
  families: { family: string; multiple: number; peers: number }[];
  global: number;
  globalLow: number;
  globalHigh: number;
  winsorLow: number;
  winsorHigh: number;
}

/**
 * The two-level shrunk peer-multiple table. CEX and Chain peers are excluded
 * from the comp set: an exchange's or a chain's mcap/TVL prices a different
 * business and would poison the global median.
 */
export function peerMultiples(
  protocols: SnapshotProtocol[],
  model: ModelConstants = MODEL,
): PeerTable {
  const rawByCategory = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of protocols) {
    if (isPreToken(p)) continue;
    if (p.category === 'CEX' || p.category === 'Chain') continue;
    if (p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    const ratio = p.mcap_usd / p.tvl_usd;
    if (!Number.isFinite(ratio) || ratio <= 0) continue;
    all.push(ratio);
    const key = p.category ?? 'Uncategorised';
    const list = rawByCategory.get(key) ?? [];
    list.push(ratio);
    rawByCategory.set(key, list);
  }
  const sortedAll = [...all].sort((a, b) => a - b);
  const winsorLow = Math.max(0.01, quantile(sortedAll, model.winsor_low_pct));
  const winsorHigh = Math.min(model.multiple_cap, quantile(sortedAll, model.winsor_high_pct));
  const winsorise = (r: number): number => clamp(r, winsorLow, winsorHigh);

  const clippedAll = sortedAll.map(winsorise);
  const global = clamp(medianOf(clippedAll), model.multiple_floor, model.multiple_cap);
  const globalLow = clamp(quantile(clippedAll, 0.25), 0.01, global);
  const globalHigh = clamp(quantile(clippedAll, 0.75), global, model.multiple_cap);

  // Family level: pool winsorised ratios, shrink median toward global (k=6).
  const rawByFamily = new Map<string, number[]>();
  for (const [category, ratios] of rawByCategory) {
    const fam = familyOf(category === 'Uncategorised' ? null : category);
    const list = rawByFamily.get(fam) ?? [];
    list.push(...ratios.map(winsorise));
    rawByFamily.set(fam, list);
  }
  const familyStats = new Map<string, { multiple: number; low: number; high: number; peers: number }>();
  for (const [fam, ratios] of rawByFamily) {
    const sorted = [...ratios].sort((a, b) => a - b);
    const n = sorted.length;
    const multiple = clamp(
      shrinkLog(medianOf(sorted), n, global, model.family_shrink_k),
      model.multiple_floor, model.multiple_cap,
    );
    familyStats.set(fam, {
      multiple,
      low: clamp(shrinkLog(quantile(sorted, 0.25), n, globalLow, model.family_shrink_k), 0.01, multiple),
      high: clamp(shrinkLog(quantile(sorted, 0.75), n, globalHigh, model.family_shrink_k), multiple, model.multiple_cap),
      peers: n,
    });
  }

  // Category level: shrink toward family (k=4; k=9 and a tighter cap if thin).
  const byCategory = new Map<string, PeerEntry>();
  for (const [category, ratios] of rawByCategory) {
    const fam = familyOf(category === 'Uncategorised' ? null : category);
    const famStat = familyStats.get(fam);
    const prior = famStat?.multiple ?? global;
    const sorted = ratios.map(winsorise).sort((a, b) => a - b);
    const n = sorted.length;
    const thin = n < model.thin_peer_threshold;
    const k = thin ? model.thin_category_shrink_k : model.category_shrink_k;
    const cap = thin ? model.thin_multiple_cap : model.multiple_cap;
    const multiple = clamp(shrinkLog(medianOf(sorted), n, prior, k), model.multiple_floor, cap);
    const lowPrior = famStat?.low ?? globalLow;
    const highPrior = famStat?.high ?? globalHigh;
    byCategory.set(category, {
      category,
      family: fam,
      peers: n,
      raw_median: round4(medianOf([...ratios].sort((a, b) => a - b))),
      multiple: round4(multiple),
      // Thin categories borrow the family IQR almost wholesale (3k shrinkage)
      // and the interval is ratio-capped, so one peer cannot draw a 10x band.
      low: round4(clamp(
        shrinkLog(quantile(sorted, 0.25), n, lowPrior, thin ? k * 3 : k),
        multiple / (thin ? 2.2 : 3.5), multiple * 0.98,
      )),
      high: round4(clamp(
        shrinkLog(quantile(sorted, 0.75), n, highPrior, thin ? k * 3 : k),
        multiple * 1.02, multiple * (thin ? 2.2 : 3.5),
      )),
      thin,
    });
  }
  const families = [...familyStats.entries()]
    .map(([family, s]) => ({ family, multiple: round4(s.multiple), peers: s.peers }))
    .sort((a, b) => b.multiple - a.multiple || (a.family < b.family ? -1 : 1));
  return {
    byCategory, families,
    global: round4(global), globalLow: round4(globalLow), globalHigh: round4(globalHigh),
    winsorLow: round4(winsorLow), winsorHigh: round4(winsorHigh),
  };
}

/** The six bounded proxy multipliers for one protocol. */
export function proxyMultipliers(
  p: SnapshotProtocol,
  age: number | null,
  categoryShare: number,
  floorUsd: number,
  model: ModelConstants = MODEL,
): MultiplierSet {
  const momentum = p.change_7d === null
    ? model.missing_change_multiplier
    : 1 + model.momentum_weight * Math.tanh(finite(p.change_7d, 0) / model.momentum_scale_pct);
  const readiness = age === null
    ? model.unknown_age_multiplier
    : model.readiness_floor + model.readiness_range *
      Math.min(1, Math.log1p(age) / Math.log1p(model.readiness_days));
  const breadth = 1 + model.breadth_per_chain *
    Math.min(Math.max(p.chains.length - 1, 0), model.breadth_max_chains);
  // Scale proxy: deeper TVL usually means deeper liquidity and a token that
  // can actually trade; log-scaled so size alone cannot run away.
  const scale = 0.95 + 0.1 * clamp((Math.log10(Math.max(p.tvl_usd, 1)) - 5) / 4.5, 0, 1);
  // Validation proxy: independent snapshot evidence the protocol is real and
  // used — size, age, breadth — minus penalties for missing fields.
  let validation = 1;
  if (p.tvl_usd >= floorUsd) validation += 0.03;
  if (age !== null && age >= 365) validation += 0.02;
  if (p.chains.length >= 4) validation += 0.02;
  if (p.change_7d === null) validation -= 0.04;
  if (age === null) validation -= 0.03;
  validation = clamp(validation, 0.92, 1.07);
  const dominance = 0.98 + 0.08 * Math.sqrt(clamp(categoryShare, 0, 1));
  const product = clamp(
    momentum * readiness * breadth * scale * validation * dominance,
    model.adjustment_floor, model.adjustment_cap,
  );
  return {
    momentum: round4(momentum), readiness: round4(readiness),
    breadth: round4(breadth), scale: round4(scale),
    validation: round4(validation), dominance: round4(dominance),
    product: round4(product),
  };
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Capital tier from the protocol's own TVL: bigger protocols, bigger ticket. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 500;
  if (p.tvl_usd >= 250_000_000) return 250;
  if (p.tvl_usd >= 50_000_000) return 100;
  if (p.tvl_usd >= 10_000_000) return 50;
  return 25;
}

/** Gas tier by chain: mainnet-priced chains vs cheap L2s. */
function gasFor(chain: string): string {
  if (chain === 'Ethereum' || chain === 'Bitcoin') return '$8–25 of gas at busy times';
  if (['Solana', 'Base', 'Arbitrum', 'Optimism', 'Polygon', 'BSC', 'Binance', 'Avalanche', 'Sui', 'Aptos', 'Tron', 'Hyperliquid L1', 'Monad'].includes(chain)) {
    return 'under $2 of gas';
  }
  return 'about $3 of gas';
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

interface Playbook { primary: string; second: string; weekly: string; risk: string }

/** Category playbook: the two qualifying actions and the risk that matters. */
function playbookFor(p: SnapshotProtocol, capital: number, chain: string): Playbook {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  const small = Math.max(10, Math.round(capital * 0.3));
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return {
      primary: `Supply $${capital} of USDC (or ETH) on ${name} (${chain}) and leave the supply position open; supplied balance over time is the usual eligibility proxy.`,
      second: `Borrow $${small} against the supply, keep health factor above 2.0, and repay half a week later so both sides of the market show activity.`,
      weekly: 'Top up or partially repay a small, varying amount; never let the health factor drift toward liquidation.',
      risk: 'liquidation if collateral falls, plus smart-contract and oracle risk',
    };
  }
  if (c.includes('dex') || c.includes('amm') || c.includes('liquidity manager') || c.includes('leveraged farm')) {
    return {
      primary: `Add $${capital} of liquidity to ${name}'s deepest stable or blue-chip pool on ${chain} and hold the LP position; LP size × days is the usual proxy.`,
      second: `Swap $${small} through ${name} on ${chain} on a different day, so trading volume joins the LP record.`,
      weekly: 'Make one small swap or LP top-up of a varying size; avoid wash-trading the same pair back and forth.',
      risk: 'impermanent loss if the pair diverges, plus contract risk',
    };
  }
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('options') || c.includes('synthetic') || c.includes('basis')) {
    return {
      primary: `Deposit $${capital} of USDC as margin on ${name} and open a small delta-hedged position (long spot elsewhere, short perp here); volume and open interest are the usual proxies.`,
      second: `Place a second, smaller trade of about $${small} notional a few days later and close it cleanly; realised volume beats one idle deposit.`,
      weekly: 'Trade a small varying notional and keep margin well above maintenance; funding payments are a real cost.',
      risk: 'liquidation and funding-rate bleed if the hedge slips',
    };
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) {
    return {
      primary: `Deposit $${capital} into a ${name} curated vault on ${chain} and keep the vault shares; vault balance × days is the usual proxy.`,
      second: `Add $${small} to a second ${name} vault (different curator or asset) so the record is not one static deposit.`,
      weekly: 'Check the vault allocation weekly and add a small varying top-up; exit if the curator loads illiquid collateral.',
      risk: 'curator allocation risk — your yield depends on what the vault lends into',
    };
  }
  if (c.includes('yield') || c.includes('aggregator') || c.includes('vault') || c.includes('farm')) {
    return {
      primary: `Deposit $${capital} of USDC into ${name}'s highest-TVL vault on ${chain}; vault balance over time is the usual eligibility proxy.`,
      second: `Deposit $${small} into a second ${name} strategy so activity spans more than one product line.`,
      weekly: 'Harvest or compound rewards weekly and add a small varying top-up instead of leaving a frozen balance.',
      risk: 'strategy and underlying-protocol risk stacked under the vault',
    };
  }
  if (c.includes('rwa')) {
    return {
      primary: `Mint or buy $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it; note some RWA products require KYC, which no farm trick replaces.`,
      second: `Hold a second tranche of about $${small} in a different ${name} product or maturity if one exists.`,
      weekly: 'Check redemption terms and NAV weekly; keep records for tax, since yield may be taxable income.',
      risk: 'issuer, custody and redemption-freeze risk; KYC may gate exit',
    };
  }
  if (c.includes('stable')) {
    return {
      primary: `Mint $${capital} of the stable asset issued through ${name} on ${chain} (or buy and hold it if minting is gated); minted supply held is the usual proxy.`,
      second: `Provide $${small} of liquidity for that stablecoin in its main pool, linking minting and market-making activity.`,
      weekly: 'Hold through the week and add a small varying amount; watch the peg and exit on a sustained depeg.',
      risk: 'depeg and collateral risk behind the stablecoin',
    };
  }
  if (c.includes('prediction')) {
    return {
      primary: `Fund the account with $${capital} and take a small position in a liquid ${name} market; traded volume and market count are the usual proxies.`,
      second: `Take a second position of about $${small} in a different market category a few days later.`,
      weekly: 'Trade one small market a week with varying size; treat every position as money that can go to zero.',
      risk: 'total loss on each market — this is betting, not yield',
    };
  }
  if (c.includes('insurance')) {
    return {
      primary: `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active for its full term.`,
      second: `Stake or provide about $${small} to ${name}'s underwriting pool if it offers one, so both sides show activity.`,
      weekly: 'Check policy status weekly; renew before expiry rather than letting cover lapse.',
      risk: 'cover may not pay out; underwriting capital can be slashed by claims',
    };
  }
  if (c.includes('launchpad')) {
    return {
      primary: `Stake or lock $${capital} in ${name}'s launchpad tier on ${chain} and join one sale allocation if eligible.`,
      second: `Use $${small} in a second ${name} sale or product so the record spans launches.`,
      weekly: 'Check upcoming sales weekly; never buy allocations from unofficial sellers.',
      risk: 'launched tokens can fall below sale price; lockups trap capital',
    };
  }
  if (c.includes('privacy')) {
    return {
      primary: `Deposit $${capital} into ${name} on ${chain} and make one private transfer to your own second address.`,
      second: `Repeat with $${small} a few days later at a different amount; identical round amounts are easy to cluster.`,
      weekly: 'Make one small varying transfer a week; keep your own records, privacy tools complicate tax proof.',
      risk: 'regulatory and compliance risk around privacy tooling',
    };
  }
  if (c.includes('payment') || c.includes('card')) {
    return {
      primary: `Load $${capital} into ${name} on ${chain} and make one real payment or card spend through it.`,
      second: `Make a second payment of about $${small} in a different week; repeated genuine use beats one load.`,
      weekly: 'Use it for one small genuine payment a week and keep receipts.',
      risk: 'custody risk while funds sit with the issuer; KYC may apply',
    };
  }
  if (c.includes('index')) {
    return {
      primary: `Buy $${capital} of ${name}'s index token on ${chain} and hold it; holder balance over time is the usual proxy.`,
      second: `Add $${small} after a week rather than buying once, so the holding history has depth.`,
      weekly: 'Check index composition weekly; rebalance fees are a slow drag.',
      risk: 'index constituents can fall together; fees and tracking error',
    };
  }
  if (c.includes('staking') || c.includes('restaking')) {
    return {
      primary: `Stake $${capital} of the base asset through ${name} on ${chain} and hold the receipt token.`,
      second: `Delegate or restake $${small} to a second operator or module if ${name} offers the choice.`,
      weekly: 'Claim or compound rewards weekly and watch operator performance.',
      risk: 'slashing and unbonding-period lockup',
    };
  }
  return {
    primary: `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open; balance × days is the usual eligibility proxy.`,
    second: `Make a second, smaller deposit of about $${small} a few days later so the record is not one static balance.`,
    weekly: 'Return weekly for one qualifying action — deposit, swap, borrow or vote — of a varying size.',
    risk: 'smart-contract risk; the snapshot cannot verify audits or revenue',
  };
}

/**
 * Farm plan: 7 steps, 9 for the top 25 (second chain + official community
 * surface). Every step carries Cost, Time and Risk. Amounts follow the TVL
 * tier, gas follows the chain tier, actions follow the category playbook.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, rank: number): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const play = playbookFor(p, capital, chain);
  const steps: FarmStep[] = [
    {
      text: `Open a fresh wallet for this farm only, fund it on ${chain}, and reach ${p.name} only through links its own site or docs publish.`,
      cost: gas, time: '10 minutes',
      risk: 'phishing clones and sybil clustering if you reuse a flagged wallet',
    },
    {
      text: play.primary,
      cost: `$${capital} of capital plus ${gas}`, time: '15 minutes to set up',
      risk: play.risk,
    },
    {
      text: play.second,
      cost: `${gas} plus any spread`, time: '10 minutes',
      risk: play.risk,
    },
    {
      text: `${play.weekly} Vary amounts and days — natural use, not scripted loops.`,
      cost: `${gas} a week`, time: '10 minutes a week',
      risk: 'sybil filters discount identical, mechanical activity',
    },
    {
      text: `Keep the position open at least ${hold} days so activity spans more than one likely snapshot window; set an exit rule now (depeg, exploit news, or yield collapse).`,
      cost: `the $${capital} stays deployed`, time: `${hold} days`,
      risk: 'opportunity cost and protocol failure while capital is locked in',
    },
  ];
  if (rank <= 25) {
    const secondChain = p.chains.find((c) => c !== chain);
    steps.push({
      text: secondChain
        ? `Repeat a smaller position (about $${Math.max(10, Math.round(capital * 0.3))}) on ${secondChain}, ${p.name}'s second chain, from the same wallet so breadth is visible in one record.`
        : `Split the position across two ${p.name} products or pools so the record shows breadth, not a single deposit.`,
      cost: `${gasFor(secondChain ?? chain)} plus bridge fees if any`, time: '20 minutes',
      risk: 'bridge and second-chain contract risk',
    });
    steps.push({
      text: `Use only official community surfaces for ${p.name} (governance forum, testnet, or points dashboard it publishes); skip paid tasks and anyone selling eligibility.`,
      cost: 'no fee; never pay for points', time: '15 minutes a week',
      risk: 'scams selling fake points or claim access',
    });
  }
  steps.push(
    {
      text: `Before withdrawing, check ${p.name}'s own points or rewards page and claim only through links it publishes; a token is never guaranteed.`,
      cost: 'no fee to check; never pay to claim', time: '10 minutes',
      risk: 'fake claim sites drain wallets — verify the domain twice',
    },
    {
      text: 'Log wallet, dates, amounts and transaction hashes; unwind in reverse order and keep the log for tax and for repeating what worked.',
      cost: gas, time: '10 minutes',
      risk: 'unrecorded gains create tax and accounting problems later',
    },
  );
  return steps;
}

export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}. Risk: ${step.risk}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The ranked board: strictly decreasing implied values, ranks 1..N. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const watchlist = new Set(snapshot.watchlist);
  const table = peerMultiples(snapshot.protocols, model);
  const categoryTvl = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const key = p.category ?? 'Uncategorised';
    categoryTvl.set(key, (categoryTvl.get(key) ?? 0) + p.tvl_usd);
  }
  const scored = snapshot.protocols.filter(isRankable).map((p) => {
    const key = p.category ?? 'Uncategorised';
    const peer = table.byCategory.get(key);
    const family = familyOf(p.category);
    const famStat = table.families.find((f) => f.family === family);
    const multiple = peer?.multiple ?? famStat?.multiple ?? table.global;
    const low = peer?.low ?? table.globalLow;
    const high = peer?.high ?? table.globalHigh;
    const share = p.tvl_usd / Math.max(1, categoryTvl.get(key) ?? p.tvl_usd);
    const age = ageDays(snapshot.as_of, p.listed_at);
    const mult = proxyMultipliers(p, age, share, snapshot.floor_usd, model);
    const implied = Math.max(1, Math.round(p.tvl_usd * multiple * mult.product));
    return { p, peer, family, multiple, low, high, share, age, mult, implied };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));
  // Strictly decreasing: cap each row one dollar below the row above.
  for (let i = 1; i < scored.length; i++) {
    if (scored[i]!.implied >= scored[i - 1]!.implied) {
      scored[i]!.implied = Math.max(1, scored[i - 1]!.implied - 1);
    }
  }
  return scored.map((s, i) => {
    const rank = i + 1;
    const lowUsd = Math.min(
      Math.max(1, Math.round(s.p.tvl_usd * s.low * s.mult.product)),
      Math.max(1, s.implied - 1),
    );
    const highUsd = Math.max(
      Math.round(s.p.tvl_usd * s.high * s.mult.product),
      s.implied + 1,
    );
    const peers = s.peer?.peers ?? 0;
    return {
      rank,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      family: s.family,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      listed_at: s.p.listed_at,
      age_days: s.age,
      token_status: 'pre-token' as const,
      on_watchlist: watchlist.has(s.p.slug),
      implied_value_usd: s.implied,
      implied_low_usd: lowUsd,
      implied_high_usd: highUsd,
      category_tvl_share: round4(s.share),
      confidence: peers >= 8 ? 'high' as const : peers >= 3 ? 'medium' as const : 'low' as const,
      model: {
        peer_multiple: round4(s.multiple),
        peer_low_multiple: round4(s.low),
        peer_high_multiple: round4(s.high),
        peer_category: s.peer ? (s.p.category ?? 'Uncategorised') : `${s.family} family fallback`,
        peer_family: s.family,
        peer_count: peers,
        raw_category_median: s.peer?.raw_median ?? null,
        multipliers: s.mult,
      },
      farm_steps: farmSteps(s.p, s.age, rank).map(stepText),
    };
  });
}

export function liveRows(snapshot: Snapshot, limit = 24): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, limit)
    .map((p) => ({
      slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank, slug: row.slug, name: row.name, category: row.category,
    family: row.family, chains: row.chains, tvl_usd: row.tvl_usd,
    change_7d: row.change_7d, listed_at: row.listed_at, age_days: row.age_days,
    on_watchlist: row.on_watchlist, implied_value_usd: row.implied_value_usd,
    implied_low_usd: row.implied_low_usd, implied_high_usd: row.implied_high_usd,
    category_tvl_share: row.category_tvl_share, confidence: row.confidence,
    peer_multiple: row.model.peer_multiple,
    peer_low_multiple: row.model.peer_low_multiple,
    peer_high_multiple: row.model.peer_high_multiple,
    peer_category: row.model.peer_category, peer_count: row.model.peer_count,
    multipliers: row.model.multipliers, farm_steps: row.farm_steps,
  };
}

export function buildRadar(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const table = peerMultiples(snapshot.protocols, model);
  const peerList = [...table.byCategory.values()]
    .sort((a, b) => b.multiple - a.multiple || (a.category < b.category ? -1 : 1));
  const values = board.map((r) => r.implied_value_usd).sort((a, b) => a - b);
  const catTotals = new Map<string, { category: string; rows: number; implied_usd: number }>();
  for (const r of board) {
    const key = r.category ?? 'Uncategorised';
    const entry = catTotals.get(key) ?? { category: key, rows: 0, implied_usd: 0 };
    entry.rows += 1;
    entry.implied_usd += r.implied_value_usd;
    catTotals.set(key, entry);
  }
  const buckets: [string, number, number][] = [
    ['<$5M', 0, 5e6], ['$5–15M', 5e6, 15e6], ['$15–40M', 15e6, 40e6],
    ['$40–100M', 40e6, 1e8], ['$100–250M', 1e8, 2.5e8], ['$250M+', 2.5e8, Infinity],
  ];
  const radar: RadarData = {
    as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd,
    model, model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length, board_size: board.length, live_size: 24,
    peer_multiples: peerList, family_multiples: table.families,
    global_multiple: table.global, global_low: table.globalLow, global_high: table.globalHigh,
    winsor_low: table.winsorLow, winsor_high: table.winsorHigh,
    total_implied_usd: board.reduce((s, r) => s + r.implied_value_usd, 0),
    median_implied_usd: Math.round(medianOf(values)),
    watchlist_implied_usd: board.filter((r) => r.on_watchlist)
      .reduce((s, r) => s + r.implied_value_usd, 0),
    growing_count: board.filter((r) => (r.change_7d ?? 0) > 0).length,
    category_totals: [...catTotals.values()]
      .sort((a, b) => b.implied_usd - a.implied_usd).slice(0, 8),
    histogram: buckets.map(([label, lo, hi]) => ({
      label,
      rows: board.filter((r) => r.implied_value_usd >= lo && r.implied_value_usd < hi).length,
    })),
    rows: board.map(radarRow),
    live: liveRows(snapshot, 24),
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SnapshotError('snapshot.json is not a JSON object');
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) {
    throw new SnapshotError('snapshot.json has no as_of date');
  }
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) {
    throw new SnapshotError('snapshot.json has no floor_usd');
  }
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) {
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  }
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    }
    const p = v as Record<string, unknown>;
    if (
      typeof p.slug !== 'string' || typeof p.name !== 'string' ||
      typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)
    ) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug, name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains)
        ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of, source: o.source, floor_usd: o.floor_usd,
    protocols, watchlist: o.watchlist as string[],
  };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  if (slugs.size !== board.length) return 'the board repeats a slug';
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) {
    return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  }
  if (board.length < 100) return `the board holds ${board.length} rows, fewer than 100`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  }
  const byRank = [...board].sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < byRank.length; i++) {
    if (byRank[i]!.implied_value_usd >= byRank[i - 1]!.implied_value_usd) {
      return `row ${i + 1} does not sit strictly below row ${i} on implied value`;
    }
  }
  for (const r of board) {
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) {
      return `${r.slug} has implied value ${r.implied_value_usd}`;
    }
    if (!(r.implied_low_usd < r.implied_value_usd && r.implied_value_usd < r.implied_high_usd)) {
      return `${r.slug} has a broken IQR interval`;
    }
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) {
      return `${r.slug} has ${r.farm_steps.length} farm steps`;
    }
    for (const s of r.farm_steps) {
      if (s.length < 20 || s.length > 600) {
        return `${r.slug} has a farm step of ${s.length} characters`;
      }
      if (!s.includes('Cost:') || !s.includes('Time:') || !s.includes('Risk:')) {
        return `${r.slug} has a farm step without Cost/Time/Risk`;
      }
    }
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
