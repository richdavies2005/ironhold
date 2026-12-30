import { describe, expect, it } from 'vitest';
import * as b from './bosses';
import * as h from './hold';
import * as q from './relics';
import { GROUPS, checkIn, newSave, undo, type Group, type Save } from './rules';
import { BadSave, parseSave } from '../save';

const DAY = 86_400_000, MON = new Date(2026, 5, 1, 12).getTime(); // a Monday
const fresh = () => newSave('bram', 3, MON);
const on = (s: Save, days: number[], groups: readonly Group[] = GROUPS) => days.reduce((a, d) => checkIn(a, groups, MON + d * DAY), s);
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
const old = (s: Save): Save => ({ ...s, log: s.log.map(({ hit: _, ...e }) => e) });

describe('the gate', () => {
  it('takes a blow from every session and never heals', () => {
    const s = on(fresh(), [0, 40], ['chest']);
    expect(s.log.map(e => e.hit)).toEqual([60, 60]);
    expect(b.siege(s.log)).toMatchObject({ beaten: 0, max: 300, left: 180 });
  });
  it('moves on to the next boss at full health', () => {
    const s = on(fresh(), upTo(3)); // 105 each
    expect(b.lastFight(on(fresh(), upTo(2)))).toMatchObject({ won: false, relic: null, hit: 105 });
    expect(b.lastFight(s)).toMatchObject({ won: true, relic: 'tusk', before: { left: 90 } });
    expect(b.siege(s.log)).toMatchObject({ beaten: 1, left: 450, boss: { id: 'rust' } });
    expect(q.owns(s, 'tusk')).toBe(true);
  });
  it('starts fresh for saves from before the bosses', () => {
    const s = old(on(fresh(), upTo(30)));
    expect(b.siege(s.log)).toMatchObject({ beaten: 0, left: 300 });
    expect(b.lastFight(s)).toBeNull();
  });
  it('comes round again after the sixth, with no second relic', () => {
    const s = on(fresh(), upTo(50)), x = b.siege(s.log);
    expect(x.beaten).toBeGreaterThan(6);
    expect(x.max).toBe(900);
    expect(b.bossRelics(s.log)).toHaveLength(6);
  });
  it('beats all six in three to five months at three sessions a week', () => {
    const plan: Group[][] = [['chest', 'shoulders', 'arms', 'cardio'], ['back', 'core', 'arms'], ['legs', 'core', 'cardio']];
    let s = fresh(), w = 0;
    for (; b.siege(s.log).beaten < 6; w++) plan.forEach((g, i) => { s = checkIn(s, g, MON + (w * 7 + i * 2) * DAY); });
    expect(w).toBeGreaterThan(12);
    expect(w).toBeLessThan(21);
  });
});

describe('spoils', () => {
  it('add materials, and undoing the winning blow takes everything back', () => {
    const two = on(fresh(), upTo(2)), s = on(fresh(), upTo(3)), at = MON + 2 * DAY + 1000;
    expect(h.total(b.spoils(s.log) as h.Stock)).toBe(140);
    const worn = q.toggleEquip(s, 'tusk', at), back = undo(worn, at);
    expect(back.equipped.charm).toBeNull();
    expect(h.balance(back)).toEqual(h.balance(two));
  });
  it('open the watchtower, then the shrine', () => {
    const two = on(fresh(), upTo(2)), s = on(fresh(), upTo(3));
    expect(b.isOpen(two, 'tower')).toBe(false);
    expect(b.isOpen(two, 'forge')).toBe(true);
    expect(h.build(two, 'tower', MON)).toBe(two);
    const t = h.build(s, 'tower', MON + 2 * DAY + 500);
    expect(t.hold.tiers.tower).toBe(1);
    expect(b.isOpen(t, 'shrine')).toBe(false);
    // Rich enough to pay for it, but the tower would be left standing with its boss unbeaten.
    const rich = { ...t, hold: { ...t.hold, extra: { ...t.hold.extra, timber: 999, rope: 999, stone: 999 } } };
    expect(h.canUndoCheckIn(rich, MON + 2 * DAY + 1000)).toBe(false);
    expect(h.canUndoCheckIn(s, MON + 2 * DAY + 1000)).toBe(true);
  });
  it('tower and relics add damage from then on', () => {
    const s = on(fresh(), upTo(3)), t = q.toggleEquip(h.build(s, 'tower', MON), 'tusk', MON);
    expect(b.hitFor(s, 1)).toBe(60);
    expect(b.hitFor(t, 1)).toBe(75);
    expect(b.siege(t.log)).toEqual(b.siege(s.log));
  });
});

describe('saves', () => {
  it('brings version 5 saves forward with the first boss waiting', () => {
    const s = old(on(fresh(), upTo(5))), { tower: _t, shrine: _s, ...tiers } = s.hold.tiers;
    expect(parseSave(JSON.stringify({ ...s, version: 5, hold: { ...s.hold, tiers } }))).toEqual(s);
  });
  it('round trips and rejects tampering', () => {
    const s = q.toggleEquip(h.build(on(fresh(), upTo(3)), 'tower', MON), 'tusk', MON);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
    expect(() => parseSave(JSON.stringify({ ...s, equipped: { ...s.equipped, hand: 'maul' } }))).toThrow(BadSave);
    expect(() => parseSave(JSON.stringify({ ...s, log: s.log.map(e => ({ ...e, hit: -5 })) }))).toThrow(BadSave);
  });
});
