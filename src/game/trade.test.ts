import { describe, expect, it } from 'vitest';
import * as h from './hold';
import * as q from './relics';
import * as t from './trade';
import { GROUPS, checkIn, newSave, undo, type Group, type Save } from './rules';
import { BadSave, parseSave } from '../save';

const DAY = 86_400_000, MON = new Date(2026, 5, 1, 12).getTime(); // a Monday
const fresh = (at = MON) => newSave('bram', 3, at);
const on = (s: Save, days: number[], groups: readonly Group[] = GROUPS) => days.reduce((a, d) => checkIn(a, groups, MON + d * DAY), s);
const rich = (s = fresh()): Save => ({ ...s, hold: { ...s.hold, extra: { ...s.hold.extra, iron: 50_000 } } });
const worth = (s: Save) => h.total(h.balance(s));
const sale = (s: Save, now: number) => { const x = t.stall(s, now); if (x.kind !== 'sale') throw new Error(x.kind); return x; };

describe('the weekly relic', () => {
  it('holds all week and changes on Monday', () => {
    const s = fresh(), a = sale(s, MON).id;
    for (let d = 0; d < 7; d++) expect(sale(s, MON + d * DAY).id).toBe(a);
    expect(new Set(Array.from({ length: 12 }, (_, w) => sale(s, MON + w * 7 * DAY).id)).size).toBeGreaterThan(5);
  });
  it('is never legendary or one you have, and runs out after 20', () => {
    let s = rich();
    for (let w = 0; w < 20; w++) {
      const x = sale(s, MON + w * 7 * DAY);
      expect(q.owns(s, x.id)).toBe(false);
      expect(q.relics()[x.id].rarity).not.toBe('legendary');
      s = t.buyRelic(s, MON + w * 7 * DAY);
      expect(q.owns(s, x.id)).toBe(true);
    }
    expect(t.stall(s, MON + 20 * 7 * DAY)).toEqual({ kind: 'none' });
  });
  it('sells one a week at the marked price', () => {
    const s = rich(), x = sale(s, MON), b = t.buyRelic(s, MON);
    expect(worth(s) - worth(b)).toBe(x.price);
    expect(t.stall(b, MON + 6 * DAY)).toEqual({ kind: 'sold', id: x.id });
    expect(t.buyRelic(b, MON + 6 * DAY)).toBe(b);
    expect(t.buyRelic(fresh(), MON)).toEqual(fresh());
  });
  it('can be worn, survives an undo, and makes later chest copies duplicates', () => {
    const b = t.buyRelic(rich(on(fresh(), [0])), MON), { id } = b.traded[0], { slot, rarity } = q.relics()[id];
    const w = q.toggleEquip(b, id, MON), back = undo(w, MON + 1000);
    expect(w.equipped[slot]).toBe(id);
    expect(back.log).toHaveLength(0);
    expect(back.equipped[slot]).toBe(id);
    expect(worth({ ...b, found: [id] }) - worth(b)).toBe(q.DUPLICATE_VALUE[rarity]);
  });
});

describe('decorations', () => {
  it('are bought once and can be put away', () => {
    const s = rich(), b = t.buyDecor(s, 'well');
    expect(worth(s) - worth(b)).toBe(450);
    expect(t.buyDecor(b, 'well')).toBe(b);
    expect(t.shownDecor(b)).toEqual(['well']);
    expect(t.shownDecor(t.togglePacked(b, 'well'))).toEqual([]);
    expect(t.shownDecor(t.togglePacked(t.togglePacked(b, 'well'), 'well'))).toEqual(['well']);
    expect(t.togglePacked(s, 'dog')).toBe(s);
    expect(t.buyDecor(fresh(), 'lanterns')).toEqual(fresh());
  });
});

describe('saves', () => {
  it('brings version 4 saves forward', () => {
    const { traded: _t, decor: _d, packed: _p, ...old } = on(fresh(), [0, 2]);
    expect(parseSave(JSON.stringify({ ...old, version: 4 }))).toEqual(on(fresh(), [0, 2]));
  });
  it('round trips and rejects tampering', () => {
    let s = t.togglePacked(t.buyDecor(t.buyRelic(rich(on(fresh(), [0])), MON), 'dog'), 'dog');
    s = q.toggleEquip(s, s.traded[0].id, MON);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
    const paid = { iron: 1 }, week = '2026-06-08';
    for (const bad of [{ traded: [{ id: 'crown', paid, week }] }, { traded: [...s.traded, { id: 'nope', paid, week }] }, { traded: [s.traded[0], { ...s.traded[0], week }] },
      { traded: [{ ...s.traded[0], week: 'x' }] }, { decor: [{ id: 'moat', paid }] }, { decor: [{ id: 'dog', paid: null }] }, { packed: null }]) {
      expect(() => parseSave(JSON.stringify({ ...s, ...bad }))).toThrow(BadSave);
    }
  });
});
