import { MATERIALS, type BuildingId, type Stock } from './hold';
import { hitBonus, type RelicId } from './relics';
import { xpPerGroup, type Save, type Session } from './rules';

/** One boss waits at the gate at a time. Every session lands a blow. They never hit back and never leave. */
export interface Boss { id: BossId; name: string; about: string; hp: number; relic: RelicId; opens?: BuildingId }
export type BossId = 'mossjaw' | 'rust' | 'bristle' | 'cinder' | 'stag' | 'frost';
export const BOSSES: Boss[] = [
  { id: 'mossjaw', name: 'Mossjaw', about: 'A troll who charges a toll for a road he does not own.', hp: 300, relic: 'tusk', opens: 'tower' },
  { id: 'rust', name: 'The Rust Knight', about: 'Nobody is in there. The armour just likes arguing.', hp: 450, relic: 'greatsword' },
  { id: 'bristle', name: 'Queen Bristle', about: 'She ate the last three gates.', hp: 600, relic: 'boarhood', opens: 'shrine' },
  { id: 'cinder', name: 'Cinderback', about: 'A hill that woke up hot and angry.', hp: 700, relic: 'coal' },
  { id: 'stag', name: 'The Pale Stag', about: 'It only came to look. It has been looking for days.', hp: 800, relic: 'mask' },
  { id: 'frost', name: 'Old Hoarfrost', about: 'Winter, with a beard.', hp: 900, relic: 'maul' },
];
/** After the sixth, they come round again at full strength. */
const RETURN_HP = 900;
/** Of each material, for every boss beaten. */
export const SPOILS = 20;

export interface Siege { /** Bosses beaten so far. */ beaten: number; boss: Boss; max: number; left: number }
const facing = (beaten: number, left?: number): Siege => {
  const boss = BOSSES[beaten % BOSSES.length], max = beaten < BOSSES.length ? boss.hp : RETURN_HP;
  return { beaten, boss, max, left: left ?? max };
};
/** Worked out from the log, so undoing a check-in takes its blow back. Sessions from before the bosses have no hit. */
export function siege(log: readonly Session[]): Siege {
  let s = facing(0);
  for (const e of log) if (e.hit) s = e.hit >= s.left ? facing(s.beaten + 1) : { ...s, left: s.left - e.hit };
  return s;
}
/** Fixed at check-in. A tower or relic only helps from then on. */
export const hitFor = (s: Save, groups: number) =>
  Math.round(xpPerGroup(groups) * groups * (1 + .1 * s.hold.tiers.tower + hitBonus(s)));

export const bossRelics = (log: readonly Session[]): RelicId[] => BOSSES.slice(0, siege(log).beaten).map(b => b.relic);
export const spoils = (log: readonly Session[]): Partial<Stock> => {
  const n = siege(log).beaten * SPOILS;
  return n ? Object.fromEntries(MATERIALS.map(m => [m, n])) : {};
};
/** Some buildings only open once their boss is beaten. */
export function isOpen(s: Save, b: BuildingId): boolean {
  const at = BOSSES.findIndex(x => x.opens === b);
  return at < siege(s.log).beaten;
}

export interface Fight { before: Siege; hit: number; won: boolean; /** The first win against each boss gives its relic. */ relic: RelicId | null }
export function lastFight(s: Save): Fight | null {
  const hit = s.log.at(-1)?.hit;
  if (!hit) return null;
  const before = siege(s.log.slice(0, -1)), won = hit >= before.left;
  return { before, hit, won, relic: won && before.beaten < BOSSES.length ? before.boss.relic : null };
}
