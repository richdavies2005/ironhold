import { isOpen, spoils } from './bosses';
import { duplicateMaterials, extraDays, makeBonus, swapRate } from './relics';
import { GROUPS, canUndo, undo, xpTotals, type Group, type Save } from './rules';

/** Each muscle group earns one material, in the same amount as its XP. */
export const MATERIALS = ['iron', 'timber', 'crystal', 'ember', 'stone', 'rope', 'food'] as const;
export type Material = (typeof MATERIALS)[number];
export const MATERIAL_FOR: Record<Group, Material> =
  { chest: 'iron', back: 'timber', shoulders: 'crystal', arms: 'ember', legs: 'stone', core: 'rope', cardio: 'food' };

export const BUILDINGS = ['forge', 'lumber', 'quarry', 'kitchen', 'hall', 'walls', 'tower', 'shrine'] as const;
export type BuildingId = (typeof BUILDINGS)[number];
export type Stock = Record<Material, number>;

export interface Hold {
  /** 0 is an empty plot, 4 is finished. */
  tiers: Record<BuildingId, number>;
  /** Net materials from production and swaps. Training income and building costs are worked out, not stored. */
  extra: Stock;
  /** Production has been counted up to here. */
  collectedAt: number;
}

export const MAX_TIER = 4;
/** Production waits this long for you, then pauses. */
export const PRODUCTION_DAYS = 3;
/** Sessions needed for each trophy. The hall shows one per tier. */
export const TROPHIES = [10, 25, 50, 100];
const DAY = 86_400_000;
const TIER_COST = [20, 60, 140, 280];
const NEEDS: Record<BuildingId, Material[]> = {
  forge: ['iron', 'ember', 'stone'],
  lumber: ['timber', 'rope', 'iron'],
  quarry: ['stone', 'timber', 'food'],
  kitchen: ['food', 'ember', 'rope'],
  hall: ['crystal', 'iron', 'timber'],
  walls: ['stone', 'crystal', 'rope'],
  tower: ['timber', 'rope', 'stone'],
  shrine: ['crystal', 'food', 'ember'],
};
/** Made per day, per tier. */
const MAKES: Partial<Record<BuildingId, Partial<Stock>>> = {
  forge: { iron: 1, ember: 1 },
  lumber: { timber: 1, rope: 1 },
  quarry: { stone: 1, crystal: 1 },
  kitchen: { food: 2 },
};
const WALL_BONUS = 0.1;

const stock = (f: (m: Material) => number) => Object.fromEntries(MATERIALS.map(m => [m, f(m)])) as Stock;
/** Whole units, forgiving tiny rounding errors. */
const whole = (n: number) => Math.floor(n + 1e-6);

export const emptyHold = (): Hold =>
  ({ tiers: { forge: 0, lumber: 0, quarry: 0, kitchen: 0, hall: 0, walls: 0, tower: 0, shrine: 0 }, extra: stock(() => 0), collectedAt: 0 });

export const costOf = (b: BuildingId, tier: number): Partial<Stock> =>
  Object.fromEntries(NEEDS[b].map(m => [m, TIER_COST[tier - 1]]));

function exact(s: Save): Stock {
  const xp = xpTotals(s.log), have = { ...s.hold.extra };
  for (const g of GROUPS) have[MATERIAL_FOR[g]] += xp[g];
  const more = [spoils(s.log), duplicateMaterials(s.found, s.traded.map(t => t.id)), ...s.log.map(e => e.bonus ?? {})];
  for (const add of more) for (const m of MATERIALS) have[m] += add[m] ?? 0;
  for (const { paid } of [...s.bought, ...s.traded, ...s.decor]) for (const m of MATERIALS) have[m] -= paid[m] ?? 0;
  for (const b of BUILDINGS) for (let t = 1; t <= s.hold.tiers[b]; t++) for (const m of NEEDS[b]) have[m] -= TIER_COST[t - 1];
  return have;
}
export function balance(s: Save): Stock { const e = exact(s); return stock(m => Math.max(0, whole(e[m]))); }

const boost = (s: Save) => 1 + WALL_BONUS * s.hold.tiers.walls + makeBonus(s);
export const madeBy = (s: Save, b: BuildingId) => stock(m => boost(s) * (MAKES[b]?.[m] ?? 0) * s.hold.tiers[b]);
export function perDay(s: Save): Stock {
  const each = BUILDINGS.map(b => madeBy(s, b));
  return stock(m => each.reduce((sum, e) => sum + e[m], 0));
}
export const productionDays = (s: Save) => PRODUCTION_DAYS + extraDays(s);
function waiting(s: Save, now: number): Stock {
  const days = Math.min(productionDays(s), Math.max(0, now - s.hold.collectedAt) / DAY), rate = perDay(s);
  return stock(m => rate[m] * days);
}
/** Whole units ready to pick up. */
export function pending(s: Save, now: number): Stock { const w = waiting(s, now); return stock(m => whole(w[m])); }
export const total = (s: Stock) => MATERIALS.reduce((sum, m) => sum + s[m], 0);

/** Part-made units are kept, so collecting often never costs you anything. */
export function collect(s: Save, now: number): Save {
  const w = waiting(s, now);
  return { ...s, hold: { ...s.hold, extra: stock(m => s.hold.extra[m] + w[m]), collectedAt: now } };
}

export interface Swap { give: Partial<Stock>; get: Partial<Stock> }
/** Covers a shortfall from whatever is most plentiful, or null if there isn't enough spare. */
export function swapFor(have: Stock, cost: Partial<Stock>, rate = 2): Swap | null {
  const get: Partial<Stock> = {}, give: Partial<Stock> = {}, spare = stock(m => Math.max(0, have[m] - (cost[m] ?? 0)));
  let owed = 0;
  for (const m of MATERIALS) { const short = (cost[m] ?? 0) - have[m]; if (short > 0) { get[m] = short; owed += short; } }
  owed = Math.ceil(owed * rate);
  while (owed > 0) {
    const m = MATERIALS.reduce((a, b) => (spare[b] > spare[a] ? b : a)), n = Math.min(owed, spare[m]);
    if (!n) return null;
    give[m] = n; spare[m] = 0; owed -= n;
  }
  return { give, get };
}

export type Offer = { kind: 'done' } | { kind: 'ready' | 'short'; cost: Partial<Stock> } | { kind: 'swap'; cost: Partial<Stock>; swap: Swap };
export function offer(s: Save, b: BuildingId): Offer {
  if (s.hold.tiers[b] >= MAX_TIER) return { kind: 'done' };
  const have = balance(s), cost = costOf(b, s.hold.tiers[b] + 1);
  if (MATERIALS.every(m => have[m] >= (cost[m] ?? 0))) return { kind: 'ready', cost };
  const swap = swapFor(have, cost, swapRate(s));
  return swap ? { kind: 'swap', cost, swap } : { kind: 'short', cost };
}

/** Raises a building one tier, swapping if needed. Returns the same save if you can't afford it. */
export function build(s: Save, b: BuildingId, now: number): Save {
  const o = offer(s, b);
  if (!isOpen(s, b)) return s;
  if (o.kind === 'done' || o.kind === 'short') return s;
  // Count production at the old rate before the rate changes.
  const c = collect(s, now), extra = { ...c.hold.extra };
  if (o.kind === 'swap') for (const m of MATERIALS) extra[m] += (o.swap.get[m] ?? 0) - (o.swap.give[m] ?? 0);
  return { ...c, hold: { ...c.hold, extra, tiers: { ...c.hold.tiers, [b]: c.hold.tiers[b] + 1 } } };
}

/** A check-in can't be undone once its materials are spent, or once you've built what its boss was guarding. */
export function canUndoCheckIn(s: Save, now: number): boolean {
  if (!canUndo(s, now)) return false;
  const back = undo(s, now);
  return Object.values(exact(back)).every(n => n > -1e-6) && BUILDINGS.every(b => !s.hold.tiers[b] || isOpen(back, b));
}

export const trophies = (s: Save) => TROPHIES.filter((n, i) => i < s.hold.tiers.hall && s.log.length >= n).length;
