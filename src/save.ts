import { BUILDINGS, MATERIALS, MAX_TIER, emptyHold, type Hold } from './game/hold';
import { SEXES, heroIds } from './game/heroes';
import { bossRelics } from './game/bosses';
import { RELIC_PRICE, decorIds, type DecorPurchase, type Trade } from './game/trade';
import { LOOKS, LOOK_SLOTS, hasLook, lookIds, plainLooks, type Purchase } from './game/looks';
import { SLOTS, nothingEquipped, relicIds, relics, type Equipped, type RelicId, type Slot } from './game/relics';
import { GROUPS, type Group, type Save, type Session } from './game/rules';

export class BadSave extends Error {}

/** Checks a save from storage or a backup file. Throws BadSave with a message fit to show. */
export function parseSave(text: string): Save {
  let d: any;
  try { d = JSON.parse(text); } catch { throw new BadSave("That file isn't an Ironhold backup."); }
  if (typeof d !== 'object' || d === null || !('version' in d) || !Array.isArray(d.log)) throw new BadSave("That file isn't an Ironhold backup.");
  if (typeof d.version === 'number' && d.version > 7) throw new BadSave('That backup is from a newer version of Ironhold. Update the game first.');
  const damaged = () => new BadSave('That backup is damaged, so nothing was changed.');
  const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (![1, 2, 3, 4, 5, 6, 7].includes(d.version) || !heroIds.includes(d.hero) || (d.version >= 7 && !SEXES.includes(d.sex)) || !Number.isInteger(d.target) || d.target < 1 || d.target > 7
    || !time(d.createdAt) || !(d.backedUpAt === null || time(d.backedUpAt))) throw damaged();
  const days = new Set<string>();
  const log = d.log.map((e: any): Session => {
    const ok = e && time(e.t) && typeof e.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.day) && !Number.isNaN(Date.parse(e.day))
      && !days.has(e.day) && Array.isArray(e.groups) && e.groups.length > 0 && e.groups.every((g: Group) => GROUPS.includes(g))
      && (d.version < 3 || (Number.isInteger(e.target) && e.target >= 1 && e.target <= 7 && (e.bonus === undefined
        || (e.bonus && Object.entries(e.bonus).every(([m, n]) => (MATERIALS as readonly string[]).includes(m) && time(n) && n > 0)))))
      && (e.hit === undefined || (time(e.hit) && e.hit > 0));
    if (!ok) throw damaged();
    days.add(e.day);
    const out: Session = { t: e.t, day: e.day, groups: GROUPS.filter(g => e.groups.includes(g)), target: e.target ?? d.target };
    if (e.bonus) out.bonus = { ...e.bonus };
    if (e.hit) out.hit = e.hit;
    return out;
  });
  // Version 1 saves are from before the hold existed.
  let hold: Hold = emptyHold();
  if (d.version >= 2) {
    const h = d.hold;
    if (!h || !time(h.collectedAt) || !BUILDINGS.every(b => (d.version < 6 && (b === 'tower' || b === 'shrine')) || Number.isInteger(h.tiers?.[b]) && h.tiers[b] >= 0 && h.tiers[b] <= MAX_TIER)
      || !MATERIALS.every(m => time(h.extra?.[m]))) throw damaged();
    hold = { collectedAt: h.collectedAt, tiers: { ...hold.tiers }, extra: { ...hold.extra } };
    for (const b of BUILDINGS) hold.tiers[b] = h.tiers[b] ?? 0;
    for (const m of MATERIALS) hold.extra[m] = h.extra[m];
  }
  // Before version 3 there were no relics, so every past session has a chest waiting.
  let found: RelicId[] = [];
  const equipped: Equipped = nothingEquipped();
  const paidOk = (p: any) => p && typeof p.paid === 'object' && p.paid !== null
    && Object.entries(p.paid).every(([m, n]) => (MATERIALS as readonly string[]).includes(m) && time(n) && n > 0);
  const unique = (ids: string[]) => new Set(ids).size === ids.length;
  // The weekly relic and decorations arrived in version 5.
  let traded: Trade[] = [], decor: DecorPurchase[] = [];
  if (d.version >= 5) {
    if (!Array.isArray(d.traded) || !Array.isArray(d.decor) || !Array.isArray(d.packed)
      || !d.traded.every((t: any) => paidOk(t) && relicIds().includes(t.id) && RELIC_PRICE[relics()[t.id as RelicId].rarity] && /^\d{4}-\d\d-\d\d$/.test(t.week))
      || !d.decor.every((p: any) => paidOk(p) && decorIds.includes(p.id))) throw damaged();
    traded = d.traded.map((t: any) => ({ id: t.id, paid: { ...t.paid }, week: t.week }));
    decor = d.decor.map((p: any) => ({ id: p.id, paid: { ...p.paid } }));
    if (!unique(traded.map(t => t.id)) || !unique(traded.map(t => t.week)) || !unique(decor.map(p => p.id))) throw damaged();
  }
  if (d.version >= 3) {
    if (!Array.isArray(d.found) || d.found.length > log.length || !d.found.every((id: RelicId) => relicIds().includes(id)) || !d.equipped) throw damaged();
    found = [...d.found];
    for (const k of SLOTS) {
      const id: RelicId | null = d.equipped[k];
      if (id === null) continue;
      if (!(found.includes(id) || traded.some(t => t.id === id) || bossRelics(log).includes(id)) || relics()[id].slot !== k) throw damaged();
      equipped[k] = id;
    }
  }
  // The shop arrived in version 4.
  const save: Save = { version: 7, hero: d.hero, sex: d.sex ?? 'male', target: d.target, createdAt: d.createdAt, backedUpAt: d.backedUpAt, log, hold, found, equipped,
    bought: [], looks: plainLooks(), hidden: [],
    traded, decor, packed: decorIds.filter(id => d.packed?.includes(id) && decor.some(p => p.id === id)) };
  if (d.version < 4) return save;
  if (!Array.isArray(d.bought) || !d.looks || typeof d.looks !== 'object' || !Array.isArray(d.hidden)) throw damaged();
  save.bought = d.bought.map((p: any): Purchase => {
    if (!paidOk(p) || !lookIds.includes(p.id) || LOOKS[p.id as Purchase['id']].price === undefined) throw damaged();
    return { id: p.id, paid: { ...p.paid } };
  });
  if (!unique(save.bought.map(p => p.id))) throw damaged();
  for (const k of LOOK_SLOTS) {
    const id = d.looks[k] ?? null;
    if (id === null) continue;
    if (!lookIds.includes(id) || LOOKS[id as Purchase['id']].slot !== k) throw damaged();
    if (hasLook(save, id)) save.looks[k] = id;
  }
  save.hidden = SLOTS.filter((k: Slot) => d.hidden.includes(k));
  return save;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** An unreadable save is set aside under another key, never overwritten. */
export function load(store: Store, key: string): { save: Save | null; damaged: boolean } {
  const text = store.getItem(key);
  if (text === null) return { save: null, damaged: false };
  try { return { save: parseSave(text), damaged: false }; } catch {
    store.setItem(`${key}.damaged`, text);
    return { save: null, damaged: true };
  }
}
export const store = (s: Store, key: string, save: Save) => s.setItem(key, JSON.stringify(save));

/** Opens the share sheet on a phone, or downloads elsewhere. False if you cancelled. */
export async function exportSave(save: Save, day: string): Promise<boolean> {
  const file = new File([JSON.stringify(save, null, 1)], `ironhold-${day}.json`, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}
