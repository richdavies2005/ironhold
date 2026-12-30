import { balance, type Stock } from './hold';
import { payment } from './looks';
import { owns, relicIds, relics, rng, type Rarity, type RelicId } from './relics';
import { dayKey, weekKey, type Save } from './rules';

// The weekly relic

/** Legendary relics only come from chests. */
export const RELIC_PRICE: Partial<Record<Rarity, number>> = { common: 250, rare: 500, epic: 900 };
export interface Trade { id: RelicId; paid: Partial<Stock>; week: string }
export type Stall = { kind: 'sale'; id: RelicId; price: number } | { kind: 'sold'; id: RelicId } | { kind: 'none' };

/** One relic you don't have, chosen by the week, so reopening the shop never changes it. */
export function stall(s: Save, now: number): Stall {
  const week = weekKey(dayKey(now)), sold = s.traded.find(t => t.week === week);
  if (sold) return { kind: 'sold', id: sold.id };
  const next = rng(s.createdAt, Date.parse(week) / 86_400_000);
  // Every relic draws a number, owned or not, so finding one doesn't reshuffle the rest.
  const drawn = relicIds().filter(id => RELIC_PRICE[relics()[id].rarity]).map(id => ({ id, n: next() })).filter(d => !owns(s, d.id));
  if (!drawn.length) return { kind: 'none' };
  const { id } = drawn.reduce((a, b) => (b.n < a.n ? b : a));
  return { kind: 'sale', id, price: RELIC_PRICE[relics()[id].rarity]! };
}
export function buyRelic(s: Save, now: number): Save {
  const st = stall(s, now), paid = st.kind === 'sale' ? payment(balance(s), st.price) : null;
  return st.kind === 'sale' && paid ? { ...s, traded: [...s.traded, { id: st.id, paid, week: weekKey(dayKey(now)) }] } : s;
}

// Decorations, which are only for show

export const DECOR = {
  lanterns: { name: 'Path lanterns', price: 150, about: 'Four lights along the path.' },
  banners: { name: 'Hall banners', price: 200, about: 'A pair of banners outside the hall.' },
  garden: { name: 'Garden', price: 300, about: 'Cabbages, pumpkins and flowers.' },
  well: { name: 'Well', price: 450, about: 'Old stone, cold water.' },
  dog: { name: 'Old hound', price: 600, about: 'Sleeps by the fire. Always there.' },
  statue: { name: 'Statue', price: 800, about: 'Your hero, carved in stone.' },
} satisfies Record<string, { name: string; price: number; about: string }>;
export type DecorId = keyof typeof DECOR;
export const decorIds = Object.keys(DECOR) as DecorId[];
export interface DecorPurchase { id: DecorId; paid: Partial<Stock> }

export const hasDecor = (s: Save, id: DecorId) => s.decor.some(p => p.id === id);
export const shownDecor = (s: Save) => decorIds.filter(id => hasDecor(s, id) && !s.packed.includes(id));
export function buyDecor(s: Save, id: DecorId): Save {
  const paid = hasDecor(s, id) ? null : payment(balance(s), DECOR[id].price);
  return paid ? { ...s, decor: [...s.decor, { id, paid }] } : s;
}
export const togglePacked = (s: Save, id: DecorId): Save =>
  !hasDecor(s, id) ? s : { ...s, packed: s.packed.includes(id) ? s.packed.filter(p => p !== id) : [...s.packed, id] };
