import { describe, expect, it } from 'vitest';
import { SEXES, heroIds, isHuman, nameOf, speciesOf, type HeroKind } from './heroes';
import { buy, fits, hasLook } from './looks';
import { GROUPS, checkIn, newSave, xpTotals } from './rules';
import { BadSave, parseSave } from '../save';

const T0 = new Date(2026, 5, 1, 12).getTime();
const all = heroIds.flatMap(hero => SEXES.map(sex => ({ hero, sex })));

describe('characters', () => {
  it('has four humans and eight others, each male and female with a name of their own', () => {
    expect(heroIds.filter(isHuman)).toHaveLength(4);
    expect(heroIds).toHaveLength(12);
    expect(new Set(all.map(nameOf)).size).toBe(24);
    expect(all.every(w => speciesOf(w))).toBe(true);
  });
  it('gives every character four colours to buy, and train the same', () => {
    for (const { hero, sex } of all) {
      expect(fits('ravenbeard', hero)).toBe(isHuman(hero));
      expect(fits('honeyfur', hero)).toBe(!isHuman(hero));
      expect(xpTotals(checkIn(newSave(hero, 3, T0, sex), GROUPS, T0).log)).toEqual(xpTotals(checkIn(newSave('bram', 3, T0), GROUPS, T0).log));
    }
  });
  it('keeps everything when you change character', () => {
    let s = checkIn(newSave('bram', 3, T0), GROUPS, T0);
    s = buy({ ...s, hold: { ...s.hold, extra: { ...s.hold.extra, iron: 500 } } }, 'headband');
    const swapped = { ...s, hero: 'skarn' as HeroKind, sex: 'female' as const };
    expect(hasLook(swapped, 'headband')).toBe(true);
    expect(parseSave(JSON.stringify(swapped))).toEqual(swapped);
  });
  it('brings version 6 saves forward and rejects unknown characters', () => {
    const s = checkIn(newSave('tuck', 3, T0), GROUPS, T0), { sex: _, ...old } = s;
    expect(parseSave(JSON.stringify({ ...old, version: 6 }))).toEqual(s);
    expect(() => parseSave(JSON.stringify(old))).toThrow(BadSave);
    expect(() => parseSave(JSON.stringify({ ...s, hero: 'dragon' }))).toThrow(BadSave);
    expect(() => parseSave(JSON.stringify({ ...s, sex: 'x' }))).toThrow(BadSave);
  });
});
