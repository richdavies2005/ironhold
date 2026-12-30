import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as r from './rules';
import { BadSave, load, parseSave } from '../save';

beforeAll(() => { vi.stubEnv('TZ', 'Australia/Sydney'); });
const at = (y: number, m: number, d: number, h = 18, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const fresh = (target = 3) => r.newSave('bram', target, at(2026, 1, 1));

describe('days and weeks', () => {
  it('counts a session after midnight as the evening before', () => {
    expect(r.dayKey(at(2026, 3, 11, 1))).toBe('2026-03-10');
    expect(r.dayKey(at(2026, 3, 11, 4))).toBe('2026-03-11');
    expect(r.dayKey(at(2026, 1, 1, 2))).toBe('2025-12-31');
  });
  it('starts weeks on Monday', () => {
    expect(r.weekKey('2026-12-27')).toBe('2026-12-21');
    expect(r.weekKey('2026-12-28')).toBe('2026-12-28');
    expect(r.weekKey('2027-01-02')).toBe('2026-12-28');
  });
  it('holds steady across daylight saving changes', () => {
    expect(new Date(at(2026, 4, 4)).getTimezoneOffset()).toBe(-660);
    expect(new Date(at(2026, 4, 6)).getTimezoneOffset()).toBe(-600);
    for (const [m, d] of [[4, 5], [10, 4]]) {
      for (const h of [4, 12, 23]) expect(r.dayKey(at(2026, m, d, h))).toBe(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
      expect(r.weekKey(r.dayKey(at(2026, m, d)))).not.toBe(r.weekKey(r.dayKey(at(2026, m, d + 1))));
    }
  });
  it('resets the weekly count on Monday', () => {
    let s = r.checkIn(fresh(), ['legs'], at(2026, 3, 13));
    s = r.checkIn(s, ['chest'], at(2026, 3, 15));
    expect(r.sessionsThisWeek(s, at(2026, 3, 15, 23))).toBe(2);
    expect(r.sessionsThisWeek(s, at(2026, 3, 16, 9))).toBe(0);
  });
});

describe('check-in', () => {
  it('rewards one session a day', () => {
    const s = r.checkIn(fresh(), ['legs'], at(2026, 3, 10, 7));
    expect(r.checkIn(s, ['chest'], at(2026, 3, 10, 19))).toBe(s);
    expect(r.checkIn(s, ['chest'], at(2026, 3, 11, 5)).log).toHaveLength(2);
  });
  it('ignores an empty check-in', () => { const s = fresh(); expect(r.checkIn(s, [], at(2026, 3, 10))).toBe(s); });
  it('can be undone for five minutes, then trained again', () => {
    const t = at(2026, 3, 10), before = fresh(), s = r.checkIn(before, ['legs'], t);
    expect(r.undo(s, t + r.UNDO_MS)).toEqual(before);
    expect(r.undo(s, t + r.UNDO_MS + 1)).toBe(s);
    expect(r.trainedToday(r.undo(s, t + 1000), t + 2000)).toBe(false);
  });
  it('loses nothing in a long absence', () => {
    const s = r.checkIn(fresh(), ['legs'], at(2026, 3, 10));
    const later = r.checkIn(s, ['chest'], at(2026, 9, 10));
    expect(r.xpTotals(later.log).legs).toBe(r.xpTotals(s.log).legs);
  });
});

describe('growth', () => {
  it('gives more in total for variety and more each for focus', () => {
    for (let n = 1; n < 7; n++) {
      expect(r.xpPerGroup(n)).toBeGreaterThan(r.xpPerGroup(n + 1));
      expect(r.xpPerGroup(n) * n).toBeLessThanOrEqual(r.xpPerGroup(n + 1) * (n + 1));
    }
  });
  it('levels up on the first session and stops at the cap', () => {
    const s = r.checkIn(fresh(), ['chest', 'back', 'arms'], at(2026, 3, 10));
    expect(r.levelFor(r.xpTotals(s.log).chest)).toBeGreaterThan(1);
    expect(r.levelFor(1e9)).toBe(r.MAX_LEVEL);
    expect(r.levelProgress(1e9)).toBe(1);
    expect(r.sizeFor(1)).toBe(0);
    expect(r.sizeFor(r.MAX_LEVEL)).toBe(1);
  });
  it('pays the balance bonus once a week', () => {
    let s = r.checkIn(fresh(), ['chest', 'back', 'shoulders'], at(2026, 3, 9));
    const b = r.checkIn(s, ['arms', 'legs', 'core'], at(2026, 3, 11));
    expect(r.rewardFor(s, b, at(2026, 3, 11))).toMatchObject({ balanced: true, targetMet: false });
    expect(r.xpTotals(b.log).chest).toBe(40);
    s = r.checkIn(b, ['chest', 'cardio'], at(2026, 3, 13));
    expect(r.rewardFor(b, s, at(2026, 3, 13))).toMatchObject({ balanced: false, targetMet: true });
  });
  it('reaches level 50 in roughly two years of three sessions a week', () => {
    let s = fresh(), weeks = 0;
    const plan: r.Group[][] = [['chest', 'shoulders', 'arms'], ['back', 'core', 'arms'], ['legs', 'core', 'cardio']];
    while (r.levelFor(r.xpTotals(s.log).legs) < 50 && weeks < 300) {
      plan.forEach((g, i) => { s = r.checkIn(s, g, at(2026, 1, 5 + weeks * 7 + i * 2)); });
      weeks++;
    }
    expect(weeks).toBeGreaterThan(75);
    expect(weeks).toBeLessThan(120);
  });
});

describe('saves', () => {
  const good = r.checkIn(fresh(), ['legs', 'core'], at(2026, 3, 10));
  it('survives a round trip', () => expect(parseSave(JSON.stringify(good))).toEqual(good));
  it('rejects bad files', () => {
    const e = good.log[0];
    for (const bad of ['', 'null', '[]', '{}', JSON.stringify({ ...good, version: 3 }), JSON.stringify({ ...good, target: 0 }),
      JSON.stringify({ ...good, log: [e, e] }), JSON.stringify({ ...good, log: [{ ...e, groups: ['<b>'] }] }), JSON.stringify({ ...good, log: [null] })]) {
      expect(() => parseSave(bad)).toThrow(BadSave);
    }
  });
  it('sets a damaged save aside', () => {
    const m = new Map([['k', '{oops']]);
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(load(s, 'k')).toEqual({ save: null, damaged: true });
    expect(m.get('k.damaged')).toBe('{oops');
  });
  it('asks for a backup after three weeks', () => {
    let s = fresh();
    for (const d of [2, 3, 4]) s = r.checkIn(s, ['legs'], at(2026, 1, d));
    expect(r.backupDue(s, at(2026, 1, 20))).toBe(false);
    expect(r.backupDue(s, at(2026, 1, 23))).toBe(true);
    expect(r.backupDue({ ...s, backedUpAt: at(2026, 1, 22) }, at(2026, 1, 23))).toBe(false);
  });
});
