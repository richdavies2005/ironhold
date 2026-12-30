import { bossRelics } from './bosses';
import { MATERIALS, MATERIAL_FOR, collect, type Material, type Stock } from './hold';
import { dayKey, weekKey, xpPerGroup, type Group, type Save, type Session } from './rules';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'boss';
export type Slot = 'head' | 'hand' | 'charm';
/** What chests can hold. Boss relics only come from bosses. */
export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
export const SLOTS: Slot[] = ['head', 'hand', 'charm'];

export interface Effect {
  /** Extra share of these materials from training. */
  train?: Partial<Stock>;
  /** Extra share of everything the hold makes. */
  make?: number;
  /** Extra days before production pauses. */
  days?: number;
  /** Better odds in ordinary chests. */
  luck?: number;
  /** Spare materials given per one received when swapping. */
  swap?: number;
  /** Extra share of damage to bosses. */
  hit?: number;
}
export interface Relic { name: string; rarity: Rarity; slot: Slot; effect: Effect; /** What a duplicate turns into. */ material: Material }

const all = (n: number) => Object.fromEntries(MATERIALS.map(m => [m, n])) as Stock;
// Written lazily because this file and hold.ts refer to each other.
const list = () => ({
  helm: { name: 'Dented Helm', rarity: 'common', slot: 'head', effect: { train: { iron: .2 } }, material: 'iron' },
  axe: { name: "Woodcutter's Axe", rarity: 'common', slot: 'hand', effect: { train: { timber: .2 } }, material: 'timber' },
  shard: { name: 'Shard Pendant', rarity: 'common', slot: 'charm', effect: { train: { crystal: .2 } }, material: 'crystal' },
  hood: { name: 'Soot Hood', rarity: 'common', slot: 'head', effect: { train: { ember: .2 } }, material: 'ember' },
  mallet: { name: "Mason's Mallet", rarity: 'common', slot: 'hand', effect: { train: { stone: .2 } }, material: 'stone' },
  knot: { name: "Climber's Knot", rarity: 'common', slot: 'charm', effect: { train: { rope: .2 } }, material: 'rope' },
  hat: { name: 'Harvest Hat', rarity: 'common', slot: 'head', effect: { train: { food: .2 } }, material: 'food' },

  lamp: { name: "Miner's Lamp", rarity: 'rare', slot: 'hand', effect: { make: .1 }, material: 'ember' },
  compass: { name: 'Old Compass', rarity: 'rare', slot: 'charm', effect: { days: 1 }, material: 'iron' },
  horseshoe: { name: 'Bent Horseshoe', rarity: 'rare', slot: 'charm', effect: { luck: 1 }, material: 'iron' },
  rams: { name: "Ram's Helm", rarity: 'rare', slot: 'head', effect: { train: { iron: .3, stone: .3 } }, material: 'stone' },
  staff: { name: "Ranger's Staff", rarity: 'rare', slot: 'hand', effect: { train: { timber: .3, rope: .3 } }, material: 'timber' },
  ladle: { name: 'Great Ladle', rarity: 'rare', slot: 'hand', effect: { train: { food: .3, ember: .3 } }, material: 'food' },
  locket: { name: 'Moon Locket', rarity: 'rare', slot: 'charm', effect: { train: { crystal: .5 } }, material: 'crystal' },

  antlers: { name: 'Antler Crown', rarity: 'epic', slot: 'head', effect: { train: all(.2) }, material: 'timber' },
  banner: { name: 'Storm Banner', rarity: 'epic', slot: 'hand', effect: { make: .15 }, material: 'rope' },
  scales: { name: "Trader's Scales", rarity: 'epic', slot: 'charm', effect: { swap: 1.5 }, material: 'iron' },
  owl: { name: 'Owl Mask', rarity: 'epic', slot: 'head', effect: { luck: 2 }, material: 'food' },
  torch: { name: 'Undying Torch', rarity: 'epic', slot: 'hand', effect: { train: { ember: .5, iron: .5 } }, material: 'ember' },
  hourglass: { name: 'Slow Hourglass', rarity: 'epic', slot: 'charm', effect: { days: 2 }, material: 'crystal' },

  crown: { name: 'Crown of the Hold', rarity: 'legendary', slot: 'head', effect: { make: .25 }, material: 'crystal' },
  titan: { name: "Titan's Hammer", rarity: 'legendary', slot: 'hand', effect: { train: all(.35) }, material: 'stone' },
  heart: { name: 'Mountain Heart', rarity: 'legendary', slot: 'charm', effect: { luck: 4 }, material: 'stone' },
  shield: { name: 'Dawn Shield', rarity: 'legendary', slot: 'hand', effect: { days: 4 }, material: 'iron' },

  tusk: { name: "Mossjaw's Tusk", rarity: 'boss', slot: 'charm', effect: { hit: .15 }, material: 'stone' },
  greatsword: { name: 'Rusted Greatsword', rarity: 'boss', slot: 'hand', effect: { hit: .25 }, material: 'iron' },
  boarhood: { name: 'Bristle Hood', rarity: 'boss', slot: 'head', effect: { train: { food: .6, stone: .6 } }, material: 'food' },
  coal: { name: 'Living Coal', rarity: 'boss', slot: 'charm', effect: { make: .2 }, material: 'ember' },
  mask: { name: 'Pale Mask', rarity: 'boss', slot: 'head', effect: { luck: 5 }, material: 'crystal' },
  maul: { name: "Winter's Maul", rarity: 'boss', slot: 'hand', effect: { train: all(.4) }, material: 'crystal' },
} satisfies Record<string, Relic>);
export type RelicId = keyof ReturnType<typeof list>;
let cache: Record<RelicId, Relic> | undefined;
export const relics = (): Record<RelicId, Relic> => (cache ??= list());
export const relicIds = () => Object.keys(relics()) as RelicId[];

export type Equipped = Record<Slot, RelicId | null>;
export const nothingEquipped = (): Equipped => ({ head: null, hand: null, charm: null });

const worn = (s: Save) => SLOTS.flatMap(k => (s.equipped[k] ? [relics()[s.equipped[k]].effect] : []));
export const makeBonus = (s: Save) => worn(s).reduce((n, e) => n + (e.make ?? 0), 0);
export const extraDays = (s: Save) => worn(s).reduce((n, e) => n + (e.days ?? 0), 0);
export const swapRate = (s: Save) => Math.min(2, ...worn(s).map(e => e.swap ?? 2));
const luck = (s: Save) => worn(s).reduce((n, e) => n + (e.luck ?? 0), 0) + s.hold.tiers.shrine * SHRINE_LUCK;
export const hitBonus = (s: Save) => worn(s).reduce((n, e) => n + (e.hit ?? 0), 0);
export const SHRINE_LUCK = .5;

/** Fixed at check-in, so changing relics later never alters past sessions. */
export function trainingBonus(s: Save, groups: readonly Group[]): Partial<Stock> {
  const out: Partial<Stock> = {};
  for (const g of groups) {
    const m = MATERIAL_FOR[g], n = Math.round(xpPerGroup(groups.length) * worn(s).reduce((t, e) => t + (e.train?.[m] ?? 0), 0));
    if (n > 0) out[m] = n;
  }
  return out;
}

// Streak

/** Every fourth week you hit your target brings a royal chest. */
export const ROYAL_EVERY = 4;
export type ChestKind = 'plain' | 'victory' | 'royal';

/** One chest per session. The one that reaches the weekly target is better. */
export function chestKinds(log: readonly Session[]): ChestKind[] {
  const count = new Map<string, number>(), met = new Set<string>();
  return log.map(e => {
    const w = weekKey(e.day), n = (count.get(w) ?? 0) + 1;
    count.set(w, n);
    if (n < e.target || met.has(w)) return 'plain';
    met.add(w);
    return met.size % ROYAL_EVERY === 0 ? 'royal' : 'victory';
  });
}
export interface Streak { weeks: number; paused: boolean; toRoyal: number }
/** Weeks you've hit your target. A missed week pauses it and never takes anything away. */
export function streak(s: Save, now: number): Streak {
  const kinds = chestKinds(s.log), met = s.log.filter((_, i) => kinds[i] !== 'plain').map(e => weekKey(e.day));
  const last = met.at(-1), thisWeek = weekKey(dayKey(now));
  const gap = last ? (Date.parse(thisWeek) - Date.parse(last)) / (7 * 86_400_000) : 0;
  return { weeks: met.length, paused: gap > 1, toRoyal: ROYAL_EVERY - (met.length % ROYAL_EVERY) };
}

// Chests

const ODDS: Record<ChestKind, number[]> = { plain: [64, 28, 7, 1], victory: [0, 70, 26, 4], royal: [0, 0, 82, 18] };
/** Chance that a chest looks for something you don't have yet. */
const PREFER_NEW = .4;
export const DUPLICATE_VALUE: Record<Rarity, number> = { common: 20, rare: 35, epic: 60, legendary: 100, boss: 0 };

/** Seeded, so undoing and redoing a check-in can't be used to try for a better chest. */
export function rng(seed: number, index: number) {
  let a = (Math.imul(seed >>> 0, 2654435761) ^ Math.floor(seed / 2 ** 32) ^ Math.imul(index + 1, 1597334677)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const chestsWaiting = (s: Save) => s.log.length - s.found.length;
export const nextChest = (s: Save): ChestKind | null => chestKinds(s.log)[s.found.length] ?? null;
export const owns = (s: Save, id: RelicId) => s.found.includes(id) || s.traded.some(t => t.id === id) || bossRelics(s.log).includes(id);

export interface Opened { save: Save; relic: RelicId; kind: ChestKind; isNew: boolean }
export function openChest(s: Save): Opened | null {
  const kind = nextChest(s);
  if (!kind) return null;
  const next = rng(s.createdAt, s.found.length), l = kind === 'plain' ? luck(s) : 0;
  const odds = ODDS[kind].map((w, i) => w * [1, 1 + l * .25, 1 + l * .5, 1 + l * .5][i]);
  let roll = next() * odds.reduce((a, b) => a + b), tier = 0;
  while (tier < odds.length - 1 && roll >= odds[tier]) roll -= odds[tier++];
  let pool = relicIds().filter(id => relics()[id].rarity === RARITIES[tier]);
  const unseen = pool.filter(id => !owns(s, id));
  if (next() < PREFER_NEW && unseen.length) pool = unseen;
  const relic = pool[Math.floor(next() * pool.length)];
  return { save: { ...s, found: [...s.found, relic] }, relic, kind, isNew: !owns(s, relic) };
}

/**
 * Materials from every duplicate found so far. The shop only sells relics you don't have,
 * so any chest holding one you bought came later and is a duplicate.
 */
export function duplicateMaterials(found: readonly RelicId[], traded: readonly RelicId[] = []): Partial<Stock> {
  const seen = new Set<RelicId>(traded), out: Partial<Stock> = {};
  for (const id of found) {
    if (seen.has(id)) { const { material: m, rarity } = relics()[id]; out[m] = (out[m] ?? 0) + DUPLICATE_VALUE[rarity]; }
    seen.add(id);
  }
  return out;
}

/** Puts a relic on, or takes it off if it's already on. Production so far is counted first, at the old rate. */
export function toggleEquip(s: Save, id: RelicId, now: number): Save {
  if (!owns(s, id)) return s;
  const { slot } = relics()[id];
  return { ...collect(s, now), equipped: { ...s.equipped, [slot]: s.equipped[slot] === id ? null : id } };
}
/** Takes off anything that is no longer owned, after an undo. */
export const keepOwned = (s: Save): Save =>
  ({ ...s, equipped: Object.fromEntries(SLOTS.map(k => { const id = s.equipped[k]; return [k, id && owns(s, id) ? id : null]; })) as Equipped });
