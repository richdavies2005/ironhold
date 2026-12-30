import { MATERIALS, balance, total, type Stock } from './hold';
import { streak, type Equipped, type Slot } from './relics';
import { isHuman, type HeroKind } from './heroes';
import { MUSCLES, levelFor, xpTotals, type Save } from './rules';

/** Looks are only for show. Nothing here changes what training earns. */
export const LOOK_SLOTS = ['hat', 'face', 'back', 'outfit', 'hands', 'belt', 'beard', 'fur', 'pet'] as const;
export type LookSlot = (typeof LOOK_SLOTS)[number];
interface Look {
  name: string; slot: LookSlot;
  /** In materials of any kind. Earned looks have none. */
  price?: number;
  earn?: { how: string; met: (s: Save) => boolean };
}
/** Weeks for the wreath. Paused weeks don't count against it. */
const streakOf = (weeks: number) => (s: Save) => streak(s, s.createdAt).weeks >= weeks;

const LIST = {
  headband: { name: 'Headband', slot: 'hat', price: 100 },
  bobble: { name: 'Bobble hat', slot: 'hat', price: 150 },
  flowers: { name: 'Flower crown', slot: 'hat', price: 200 },
  pot: { name: 'Cooking pot', slot: 'hat', price: 300 },
  wizard: { name: 'Wizard hat', slot: 'hat', price: 400 },
  laurel: { name: 'Laurel wreath', slot: 'hat', earn: { how: 'Reach a 12-week streak.', met: streakOf(12) } },

  paint: { name: 'War paint', slot: 'face', price: 100 },
  patch: { name: 'Eye patch', slot: 'face', price: 150 },
  glasses: { name: 'Round glasses', slot: 'face', price: 200 },
  nosering: { name: 'Nose ring', slot: 'face', price: 250 },

  cape: { name: 'Short cape', slot: 'back', price: 250 },
  cloak: { name: 'Fur cloak', slot: 'back', price: 500 },
  barbell: { name: 'Strapped barbell', slot: 'back', price: 650 },
  wings: { name: 'Small wings', slot: 'back', price: 800 },
  mantle: { name: 'Star mantle', slot: 'back', earn: { how: 'Log 50 sessions.', met: s => s.log.length >= 50 } },

  moss: { name: 'Moss check kilt', slot: 'outfit', price: 100 },
  heather: { name: 'Heather stripe kilt', slot: 'outfit', price: 150 },
  frost: { name: 'Frost diamond kilt', slot: 'outfit', price: 200 },
  hornet: { name: 'Hornet hoop kilt', slot: 'outfit', price: 200 },
  midnight: { name: 'Midnight dot kilt', slot: 'outfit', price: 250 },
  flame: { name: 'Flame hem kilt', slot: 'outfit', price: 300 },
  trousers: { name: 'Leather trousers', slot: 'outfit', price: 350 },
  furkilt: { name: 'Fur-trimmed kilt', slot: 'outfit', price: 400 },

  straps: { name: 'Lifting straps', slot: 'hands', price: 100 },
  wraps: { name: 'Boxing wraps', slot: 'hands', price: 150 },
  bracers: { name: 'Spiked bracers', slot: 'hands', price: 250 },
  gauntlets: { name: 'Titan gauntlets', slot: 'hands',
    earn: { how: 'Get all six muscles to level 20.', met: s => { const xp = xpTotals(s.log); return MUSCLES.every(m => levelFor(xp[m]) >= 20); } } },

  goldbelt: { name: 'Champion belt', slot: 'belt', earn: { how: 'Log 100 sessions.', met: s => s.log.length >= 100 } },

  ravenbeard: { name: 'Raven hair dye', slot: 'beard', price: 150 },
  snowbeard: { name: 'Snow hair dye', slot: 'beard', price: 150 },
  goldbeard: { name: 'Golden hair dye', slot: 'beard', price: 150 },
  seabeard: { name: 'Sea hair dye', slot: 'beard', price: 150 },
  honeyfur: { name: 'Honey dye', slot: 'fur', price: 150 },
  russetfur: { name: 'Russet dye', slot: 'fur', price: 150 },
  snowfur: { name: 'Snow dye', slot: 'fur', price: 150 },
  nightfur: { name: 'Night dye', slot: 'fur', price: 150 },

  piglet: { name: 'Piglet', slot: 'pet', price: 600 },
  raven: { name: 'Raven', slot: 'pet', price: 800 },
  fox: { name: 'Fox', slot: 'pet', price: 1000 },
} satisfies Record<string, Look>;
export type LookId = keyof typeof LIST;
export const LOOKS: Record<LookId, Look> = LIST;
export const lookIds = Object.keys(LIST) as LookId[];

export type Looks = Record<LookSlot, LookId | null>;
export interface Purchase { id: LookId; paid: Partial<Stock> }
export const plainLooks = (): Looks => Object.fromEntries(LOOK_SLOTS.map(k => [k, null])) as Looks;

/** Hair dye is for humans and fur dye is for everyone else. All other looks fit anyone. */
export const fits = (id: LookId, hero: HeroKind) => LOOKS[id].slot !== (isHuman(hero) ? 'fur' : 'beard');
export const hasLook = (s: Save, id: LookId) => LOOKS[id].earn?.met(s) ?? s.bought.some(p => p.id === id);
/** What's chosen and still owned: undoing a check-in can take back an earned look. */
export const wornLooks = (s: Save): Looks =>
  Object.fromEntries(LOOK_SLOTS.map(k => { const id = s.looks[k]; return [k, id && hasLook(s, id) ? id : null]; })) as Looks;
/** Relics to draw. A hat goes over a head relic, and any relic can be hidden. Bonuses count either way. */
export const shownRelics = (s: Save, looks: Looks): Equipped => ({
  head: looks.hat || s.hidden.includes('head') ? null : s.equipped.head,
  hand: s.hidden.includes('hand') ? null : s.equipped.hand,
  charm: s.hidden.includes('charm') ? null : s.equipped.charm,
});
export const newlyEarned = (before: Save, after: Save) => lookIds.filter(id => LOOKS[id].earn && !hasLook(before, id) && hasLook(after, id));

/** Takes from the biggest piles first, levelling them down. Null if there isn't enough. */
export function payment(have: Stock, price: number): Partial<Stock> | null {
  if (total(have) < price) return null;
  const left = { ...have }, paid: Partial<Stock> = {};
  for (let i = 0; i < price; i++) {
    const m = MATERIALS.reduce((a, b) => (left[b] > left[a] ? b : a));
    left[m]--; paid[m] = (paid[m] ?? 0) + 1;
  }
  return paid;
}
export function quote(s: Save, id: LookId): Partial<Stock> | null {
  const { price } = LOOKS[id];
  return price === undefined || hasLook(s, id) ? null : payment(balance(s), price);
}
/** Buys a look and puts it on. Returns the same save if you can't. */
export function buy(s: Save, id: LookId): Save {
  const paid = quote(s, id);
  if (!paid || !fits(id, s.hero)) return s;
  return { ...s, bought: [...s.bought, { id, paid }], looks: { ...s.looks, [LOOKS[id].slot]: id } };
}
/** Puts a look on, or takes it off if it's already on. */
export function toggleLook(s: Save, id: LookId): Save {
  if (!hasLook(s, id)) return s;
  const { slot } = LOOKS[id];
  return { ...s, looks: { ...s.looks, [slot]: s.looks[slot] === id ? null : id } };
}
export const toggleRelicShown = (s: Save, slot: Slot): Save =>
  ({ ...s, hidden: s.hidden.includes(slot) ? s.hidden.filter(k => k !== slot) : [...s.hidden, slot] });
