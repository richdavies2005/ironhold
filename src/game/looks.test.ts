import { describe, expect, it } from 'vitest';
import * as h from './hold';
import * as k from './looks';
import { GROUPS, checkIn, newSave, undo, type Group, type Save } from './rules';
import { BadSave, parseSave } from '../save';

const DAY = 86_400_000, MON = new Date(2026, 5, 1, 12).getTime(); // a Monday
const fresh = (target = 3) => newSave('bram', target, MON);
const on = (s: Save, days: number[], groups: readonly Group[] = GROUPS) => days.reduce((a, d) => checkIn(a, groups, MON + d * DAY), s);
const days = (n: number, gap = 1) => Array.from({ length: n }, (_, i) => i * gap);
const worth = (s: Save) => h.total(h.balance(s));

describe('the catalogue', () => {
  it('has 35 looks to buy and 4 to earn, each one or the other', () => {
    expect(k.lookIds.filter(id => k.LOOKS[id].price)).toHaveLength(35);
    expect(k.lookIds.filter(id => k.LOOKS[id].earn)).toHaveLength(4);
    expect(k.lookIds).toHaveLength(39);
  });
});

describe('buying', () => {
  it('takes the biggest piles first and exactly the price', () => {
    const have = { iron: 100, timber: 40, crystal: 5, ember: 0, stone: 0, rope: 0, food: 0 };
    expect(k.payment(have, 50)).toEqual({ iron: 50 });
    expect(k.payment(have, 80)).toEqual({ iron: 70, timber: 10 });
    expect(k.payment(have, 146)).toBeNull();
    expect(k.payment(have, 145)).toEqual({ iron: 100, timber: 40, crystal: 5 });
  });
  it('charges once, puts the look on and matches the quote', () => {
    const s = on(fresh(), days(4)), quoted = k.quote(s, 'bobble'), t = k.buy(s, 'bobble');
    expect(worth(s) - worth(t)).toBe(150);
    expect(t.bought).toEqual([{ id: 'bobble', paid: quoted }]);
    expect(k.wornLooks(t).hat).toBe('bobble');
    expect(k.buy(t, 'bobble')).toBe(t);
  });
  it('refuses what you cannot afford, wear or buy', () => {
    const s = on(fresh(), days(4));
    expect(k.buy(s, 'fox')).toBe(s);
    expect(k.buy(s, 'honeyfur')).toBe(s);
    expect(k.buy(s, 'goldbelt')).toBe(s);
    expect(k.buy(fresh(), 'headband')).toEqual(fresh());
  });
  it('blocks undoing a check-in whose materials are spent', () => {
    const s = on(fresh(), [0, 1], ['chest', 'legs']), t = k.buy(s, 'bobble');
    const at = MON + DAY + 1000;
    expect(h.canUndoCheckIn(s, at)).toBe(true);
    expect(h.canUndoCheckIn(t, at)).toBe(false);
  });
  it('never touches XP, chests or levels', () => {
    const s = on(fresh(), days(4)), t = k.buy(s, 'bobble');
    expect({ ...t, bought: s.bought, looks: s.looks }).toEqual(s);
  });
});

describe('earned looks', () => {
  it('come from training alone', () => {
    const a = on(fresh(7), days(49)), b = on(fresh(7), days(50));
    expect(k.hasLook(a, 'mantle')).toBe(false);
    expect(k.newlyEarned(a, b)).toEqual(['mantle']);
    expect(k.hasLook(on(fresh(1), days(11, 7)), 'laurel')).toBe(false);
    expect(k.hasLook(on(fresh(1), days(12, 7)), 'laurel')).toBe(true);
    expect(k.hasLook(on(fresh(7), days(100)), 'goldbelt')).toBe(true);
  });
  it('come off if the check-in that earned them is undone', () => {
    const s = k.toggleLook(on(fresh(7), days(50)), 'mantle');
    expect(k.wornLooks(s).back).toBe('mantle');
    expect(k.wornLooks(undo(s, MON + 49 * DAY + 1000)).back).toBeNull();
  });
});

describe('wearing', () => {
  it('draws a hat over a head relic without losing the bonus', () => {
    let s: Save = { ...on(fresh(), days(4)), found: ['helm', 'axe'], equipped: { head: 'helm', hand: 'axe', charm: null } };
    s = k.buy(s, 'bobble');
    expect(k.shownRelics(s, k.wornLooks(s))).toEqual({ head: null, hand: 'axe', charm: null });
    expect(s.equipped.head).toBe('helm');
    s = k.toggleRelicShown(k.toggleLook(s, 'bobble'), 'hand');
    expect(k.shownRelics(s, k.wornLooks(s))).toEqual({ head: 'helm', hand: null, charm: null });
    expect(k.toggleRelicShown(s, 'hand').hidden).toEqual([]);
  });
});

describe('saves', () => {
  it('brings version 3 saves forward', () => {
    const { bought: _b, looks: _l, hidden: _h, ...old } = on(fresh(), days(3));
    expect(parseSave(JSON.stringify({ ...old, version: 3 }))).toEqual(on(fresh(), days(3)));
  });
  it('round trips and rejects tampering', () => {
    const s = k.toggleRelicShown(k.buy(on(fresh(), days(4)), 'bobble'), 'charm');
    expect(parseSave(JSON.stringify(s))).toEqual(s);
    for (const bad of [{ bought: [{ id: 'nope', paid: {} }] }, { bought: [{ id: 'goldbelt', paid: {} }] }, { bought: [...s.bought, ...s.bought] },
      { bought: [{ id: 'bobble', paid: { iron: -5 } }] }, { looks: { ...s.looks, hat: 'fox' } }, { looks: null }, { hidden: 1 }]) {
      expect(() => parseSave(JSON.stringify({ ...s, ...bad }))).toThrow(BadSave);
    }
    expect(parseSave(JSON.stringify({ ...s, looks: { ...s.looks, back: 'mantle' } })).looks.back).toBeNull();
  });
});
