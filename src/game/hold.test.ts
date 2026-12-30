import { describe, expect, it } from 'vitest';
import * as h from './hold';
import { GROUPS, UNDO_MS, checkIn, newSave, undo, type Group, type Save } from './rules';
import { BadSave, parseSave } from '../save';

const DAY = 86_400_000, T0 = new Date(2026, 5, 1, 12).getTime();
const train = (s: Save, days: number, groups: readonly Group[] = GROUPS, from = T0) => {
  for (let i = 0; i < days; i++) s = checkIn(s, groups, from + i * DAY);
  return s;
};
const fresh = () => newSave('bram', 3, T0);
const withTiers = (s: Save, tiers: Partial<h.Hold['tiers']>, at = T0): Save =>
  ({ ...s, hold: { ...s.hold, collectedAt: at, tiers: { ...s.hold.tiers, ...tiers } } });

describe('materials', () => {
  it('come from training, one per muscle group', () => {
    const b = h.balance(train(fresh(), 1, ['chest', 'cardio']));
    expect(b).toMatchObject({ iron: 40, food: 40, timber: 0 });
  });
  it('are spent on buildings', () => {
    const s = train(fresh(), 1, ['chest', 'arms', 'legs']), t = h.build(s, 'forge', T0);
    expect(t.hold.tiers.forge).toBe(1);
    expect(h.balance(t)).toMatchObject({ iron: 10, ember: 10, stone: 10 });
  });
  it('are not spent when you cannot afford it, or at the top tier', () => {
    const s = fresh();
    expect(h.build(s, 'forge', T0)).toBe(s);
    const top = withTiers(train(fresh(), 300), { forge: 4 });
    expect(h.build(top, 'forge', T0)).toBe(top);
  });
  it('every building uses materials that training provides', () => {
    for (const b of h.BUILDINGS) expect(h.build(train(fresh(), 5), b, T0).hold.tiers[b]).toBe(1);
  });
});

describe('swapping', () => {
  it('lets one muscle group build anything, two for one', () => {
    const s = train(fresh(), 2, ['chest']), o = h.offer(s, 'kitchen');
    expect(o).toMatchObject({ kind: 'swap', swap: { give: { iron: 120 }, get: { food: 20, ember: 20, rope: 20 } } });
    expect(h.balance(h.build(s, 'kitchen', T0))).toMatchObject({ iron: 0, food: 0, ember: 0, rope: 0 });
  });
  it('never dips into what the building itself needs', () => {
    const have = { iron: 25, timber: 0, crystal: 0, ember: 20, stone: 18, rope: 0, food: 0 };
    expect(h.swapFor(have, { iron: 20, ember: 20, stone: 20 })).toEqual({ give: { iron: 4 }, get: { stone: 2 } });
    expect(h.swapFor({ ...have, iron: 23 }, { iron: 20, ember: 20, stone: 20 })).toBeNull();
  });
});

describe('production', () => {
  it('stops after three days and resumes when collected', () => {
    const s = withTiers(fresh(), { forge: 2, kitchen: 1 });
    expect(h.pending(s, T0 + DAY)).toMatchObject({ iron: 2, ember: 2, food: 2 });
    expect(h.pending(s, T0 + 90 * DAY)).toEqual(h.pending(s, T0 + 3 * DAY));
    const c = h.collect(s, T0 + 90 * DAY);
    expect(h.total(h.pending(c, T0 + 90 * DAY))).toBe(0);
    expect(h.pending(c, T0 + 91 * DAY).iron).toBe(2);
  });
  it('gives the same however often you collect', () => {
    let s = withTiers(train(fresh(), 5), { lumber: 1 }), t = s;
    const start = h.balance(s).timber;
    for (let i = 1; i <= 48; i++) s = h.collect(s, T0 + i * DAY / 24);
    t = h.collect(t, T0 + 2 * DAY);
    expect(h.balance(s)).toEqual(h.balance(t));
    expect(h.balance(s).timber).toBe(start + 2);
  });
  it('is not paid at the new rate for time before an upgrade', () => {
    const s = withTiers(train(fresh(), 5), { forge: 1 }), before = h.balance(s).iron;
    const up = h.build(s, 'forge', T0 + DAY);
    expect(h.balance(up).iron).toBe(before + 1 - 60);
    expect(h.pending(up, T0 + 2 * DAY).iron).toBe(2);
  });
  it('ignores a clock set backwards', () => {
    expect(h.total(h.pending(withTiers(fresh(), { forge: 4 }), T0 - DAY))).toBe(0);
  });
  it('gets a boost from walls but stays below regular training', () => {
    const max = h.perDay(withTiers(fresh(), { forge: 4, lumber: 4, quarry: 4, kitchen: 4, hall: 4, walls: 4 }));
    expect(max.iron).toBeCloseTo(5.6);
    expect(max.iron * 7).toBeLessThan(40);
  });
});

describe('undo and trophies', () => {
  it('blocks undo only once the materials are spent', () => {
    const s = checkIn(fresh(), ['chest', 'arms', 'legs'], T0);
    expect(h.canUndoCheckIn(s, T0 + 1000)).toBe(true);
    expect(h.canUndoCheckIn(s, T0 + UNDO_MS + 1)).toBe(false);
    expect(h.canUndoCheckIn(h.build(s, 'forge', T0 + 1000), T0 + 2000)).toBe(false);
    expect(h.total(h.balance(undo(s, T0 + 1000)))).toBe(0);
  });
  it('shows a trophy per tier for sessions reached', () => {
    const s = train(fresh(), 30);
    expect(h.trophies(s)).toBe(0);
    expect(h.trophies(withTiers(s, { hall: 1 }))).toBe(1);
    expect(h.trophies(withTiers(s, { hall: 4 }))).toBe(2);
  });
});

describe('pacing', () => {
  it('builds something in the first week and finishes in six months to a year', () => {
    const plan: Group[][] = [['chest', 'shoulders', 'arms'], ['back', 'core', 'arms'], ['legs', 'core', 'cardio']];
    let s = fresh(), first = 0, week = 0;
    const left = () => h.BUILDINGS.some(b => s.hold.tiers[b] < h.MAX_TIER);
    for (; left() && week < 150; week++) plan.forEach((g, i) => {
      const now = T0 + (week * 7 + i * 2) * DAY;
      s = h.collect(checkIn(s, g, now), now);
      for (const b of h.BUILDINGS) if (h.offer(s, b).kind === 'ready') { s = h.build(s, b, now); first ||= week + 1; }
    });
    expect(first).toBe(1);
    expect(week).toBeGreaterThan(24);
    expect(week).toBeLessThan(54);
  });
});

describe('saves', () => {
  it('brings version 1 saves forward with materials for past sessions', () => {
    const { hold: _, found: _f, equipped: _e, ...old } = train(fresh(), 3), s = parseSave(JSON.stringify({ ...old, version: 1, log: old.log.map(({ target: _t, ...e }) => e) }));
    expect(s.version).toBe(5);
    expect(s.log[0].target).toBe(3);
    expect(s.log).toHaveLength(3);
    expect(h.balance(s).iron).toBeGreaterThan(0);
  });
  it('round trips and rejects a broken hold', () => {
    const s = h.build(train(fresh(), 5), 'walls', T0 + 5 * DAY);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
    for (const hold of [undefined, {}, { ...s.hold, tiers: { ...s.hold.tiers, forge: 9 } }, { ...s.hold, extra: { iron: 1 } }]) {
      expect(() => parseSave(JSON.stringify({ ...s, hold }))).toThrow(BadSave);
    }
  });
});
