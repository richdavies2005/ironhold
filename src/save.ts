import { BUILDINGS, MATERIALS, MAX_TIER, emptyHold, type Hold } from './game/hold';
import { SLOTS, nothingEquipped, relicIds, relics, type Equipped, type RelicId } from './game/relics';
import { GROUPS, type Group, type Save, type Session } from './game/rules';

export class BadSave extends Error {}

/** Checks a save from storage or a backup file. Throws BadSave with a message fit to show. */
export function parseSave(text: string): Save {
  let d: any;
  try { d = JSON.parse(text); } catch { throw new BadSave("That file isn't an Ironhold backup."); }
  if (typeof d !== 'object' || d === null || !('version' in d) || !Array.isArray(d.log)) throw new BadSave("That file isn't an Ironhold backup.");
  if (typeof d.version === 'number' && d.version > 3) throw new BadSave('That backup is from a newer version of Ironhold. Update the game first.');
  const damaged = () => new BadSave('That backup is damaged, so nothing was changed.');
  const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (![1, 2, 3].includes(d.version) || !['bram', 'tuck'].includes(d.hero) || !Number.isInteger(d.target) || d.target < 1 || d.target > 7
    || !time(d.createdAt) || !(d.backedUpAt === null || time(d.backedUpAt))) throw damaged();
  const days = new Set<string>();
  const log = d.log.map((e: any): Session => {
    const ok = e && time(e.t) && typeof e.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.day) && !Number.isNaN(Date.parse(e.day))
      && !days.has(e.day) && Array.isArray(e.groups) && e.groups.length > 0 && e.groups.every((g: Group) => GROUPS.includes(g))
      && (d.version < 3 || (Number.isInteger(e.target) && e.target >= 1 && e.target <= 7 && (e.bonus === undefined
        || (e.bonus && Object.entries(e.bonus).every(([m, n]) => (MATERIALS as readonly string[]).includes(m) && time(n) && n > 0)))));
    if (!ok) throw damaged();
    days.add(e.day);
    const out: Session = { t: e.t, day: e.day, groups: GROUPS.filter(g => e.groups.includes(g)), target: e.target ?? d.target };
    if (e.bonus) out.bonus = { ...e.bonus };
    return out;
  });
  // Version 1 saves are from before the hold existed.
  let hold: Hold = emptyHold();
  if (d.version >= 2) {
    const h = d.hold;
    if (!h || !time(h.collectedAt) || !BUILDINGS.every(b => Number.isInteger(h.tiers?.[b]) && h.tiers[b] >= 0 && h.tiers[b] <= MAX_TIER)
      || !MATERIALS.every(m => time(h.extra?.[m]))) throw damaged();
    hold = { collectedAt: h.collectedAt, tiers: { ...hold.tiers }, extra: { ...hold.extra } };
    for (const b of BUILDINGS) hold.tiers[b] = h.tiers[b];
    for (const m of MATERIALS) hold.extra[m] = h.extra[m];
  }
  // Before version 3 there were no relics, so every past session has a chest waiting.
  let found: RelicId[] = [];
  const equipped: Equipped = nothingEquipped();
  if (d.version >= 3) {
    if (!Array.isArray(d.found) || d.found.length > log.length || !d.found.every((id: RelicId) => relicIds().includes(id)) || !d.equipped) throw damaged();
    found = [...d.found];
    for (const k of SLOTS) {
      const id: RelicId | null = d.equipped[k];
      if (id === null) continue;
      if (!found.includes(id) || relics()[id].slot !== k) throw damaged();
      equipped[k] = id;
    }
  }
  return { version: 3, hero: d.hero, target: d.target, createdAt: d.createdAt, backedUpAt: d.backedUpAt, log, hold, found, equipped };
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
