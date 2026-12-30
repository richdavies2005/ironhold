import { MATERIAL_FOR, emptyHold, type Hold, type Stock } from './hold';
import { plainLooks, type Looks, type Purchase } from './looks';
import type { DecorId, DecorPurchase, Trade } from './trade';
import type { HeroKind, Sex } from './heroes';
import { hitFor } from './bosses';
import { keepOwned, nothingEquipped, trainingBonus, type Equipped, type RelicId, type Slot } from './relics';

/** The rules of Ironhold. Pure functions: every screen is worked out from the save and the current time. */

export const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
export const GROUPS = [...MUSCLES, 'cardio'] as const;
export type Muscle = (typeof MUSCLES)[number];
export type Group = (typeof GROUPS)[number];

/** `day` is fixed when you check in, so travelling between time zones never rewrites history. */
export interface Session {
  t: number; day: string; groups: Group[];
  /** The weekly target at the time. */
  target: number;
  /** Extra materials from relics worn at the time. */
  bonus?: Partial<Stock>;
  /** Damage to the boss at the gate. */
  hit?: number;
}
export interface Save {
  version: 7;
  hero: HeroKind;
  sex: Sex;
  /** Sessions a week you're aiming for. */
  target: number;
  createdAt: number;
  backedUpAt: number | null;
  log: Session[];
  hold: Hold;
  /** The relic from each opened chest, oldest first. Session n earns chest n. */
  found: RelicId[];
  equipped: Equipped;
  /** Looks from the shop, with what was paid. */
  bought: Purchase[];
  looks: Looks;
  /** Relics worn for their bonus but not drawn. */
  hidden: Slot[];
  /** Relics bought from the shop, at most one a week. */
  traded: Trade[];
  decor: DecorPurchase[];
  /** Decorations owned but put away. */
  packed: DecorId[];
}

export const MAX_LEVEL = 50;
export const UNDO_MS = 5 * 60_000;
const BACKUP_EVERY_MS = 21 * 86_400_000;
/** A session that ends after midnight still belongs to the evening it started. */
const DAY_STARTS_AT = 4;
const BALANCE_BONUS = 10;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(now: number): string {
  const d = new Date(now);
  if (d.getHours() < DAY_STARTS_AT) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The Monday of that day's week. Done in UTC so daylight saving can't shift it. */
export function weekKey(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export const newSave = (hero: HeroKind, target: number, now: number, sex: Sex = 'male'): Save =>
  ({ version: 7, hero, sex, target, createdAt: now, backedUpAt: null, log: [], hold: emptyHold(), found: [], equipped: nothingEquipped(),
    bought: [], looks: plainLooks(), hidden: [], traded: [], decor: [], packed: [] });

export const trainedToday = (s: Save, now: number) => s.log.some(e => e.day === dayKey(now));

/** Returns the same save if today is already logged or nothing was ticked. */
export function checkIn(s: Save, groups: readonly Group[], now: number): Save {
  const ticked = GROUPS.filter(g => groups.includes(g));
  if (!ticked.length || trainedToday(s, now)) return s;
  const bonus = trainingBonus(s, ticked), entry: Session = { t: now, day: dayKey(now), groups: ticked, target: s.target, hit: hitFor(s, ticked.length) };
  if (Object.keys(bonus).length) entry.bonus = bonus;
  return { ...s, log: [...s.log, entry] };
}

export function canUndo(s: Save, now: number): boolean {
  const last = s.log.at(-1);
  return !!last && now >= last.t && now - last.t <= UNDO_MS;
}
/** Also takes back the session's chest, if it was opened. */
export function undo(s: Save, now: number): Save {
  if (!canUndo(s, now)) return s;
  const log = s.log.slice(0, -1), found = s.found.slice(0, log.length);
  return keepOwned({ ...s, log, found });
}

export const sessionsThisWeek = (s: Save, now: number) => {
  const week = weekKey(dayKey(now));
  return s.log.filter(e => weekKey(e.day) === week).length;
};

/** Focusing gives each group more; a varied session gives slightly more in total. */
export const xpPerGroup = (count: number) => Math.round(120 / (count + 1));

export type Totals = Record<Group, number>;
export function xpTotals(log: readonly Session[]): Totals {
  const xp = Object.fromEntries(GROUPS.map(g => [g, 0])) as Totals;
  const weeks = new Map<string, Set<Group>>();
  for (const e of log) {
    const week = weekKey(e.day), hit = weeks.get(week) ?? new Set<Group>();
    weeks.set(week, hit);
    const before = MUSCLES.every(m => hit.has(m));
    for (const g of e.groups) { xp[g] += xpPerGroup(e.groups.length); hit.add(g); }
    if (!before && MUSCLES.every(m => hit.has(m))) for (const m of MUSCLES) xp[m] += BALANCE_BONUS;
  }
  return xp;
}

/** Total XP needed to reach a level. Early levels come almost every session; 50 takes a couple of years. */
export const xpForLevel = (level: number) => Math.round(1.4 * (level - 1) ** 2 + 12 * (level - 1));

export function levelFor(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}
/** How far through the current level, 0 to 1. */
export function levelProgress(xp: number): number {
  const l = levelFor(xp);
  return l === MAX_LEVEL ? 1 : (xp - xpForLevel(l)) / (xpForLevel(l + 1) - xpForLevel(l));
}
export const might = (xp: Totals) => GROUPS.reduce((sum, g) => sum + levelFor(xp[g]), 0);

/** Model size for a level, 0 to 1. Bends upward early so the first weeks are visible. */
export const sizeFor = (level: number) => ((level - 1) / (MAX_LEVEL - 1)) ** 0.7;

export interface Gain { group: Group; xp: number; /** XP plus any relic bonus. */ materials: number; from: number; to: number }
export interface Reward { gains: Gain[]; balanced: boolean; targetMet: boolean }
export function rewardFor(before: Save, after: Save, now: number): Reward {
  const a = xpTotals(before.log), b = xpTotals(after.log);
  const last = after.log.at(-1), ticked = last?.groups ?? [];
  const gains = GROUPS.filter(g => b[g] > a[g]).map(g => ({ group: g, xp: b[g] - a[g], materials: b[g] - a[g] + (last?.bonus?.[MATERIAL_FOR[g]] ?? 0), from: levelFor(a[g]), to: levelFor(b[g]) }));
  return {
    gains,
    balanced: gains.some(g => g.xp > xpPerGroup(ticked.length) || !ticked.includes(g.group)),
    targetMet: sessionsThisWeek(before, now) < after.target && sessionsThisWeek(after, now) >= after.target,
  };
}

export const backupDue = (s: Save, now: number) =>
  s.log.length >= 3 && now - (s.backedUpAt ?? s.createdAt) > BACKUP_EVERY_MS;
