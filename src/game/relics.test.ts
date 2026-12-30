import { describe, expect, it } from 'vitest';
import * as h from './hold';
import * as q from './relics';
import { GROUPS, checkIn, newSave, rewardFor, undo, type Group, type Save } from './rules';
import { BadSave, parseSave } from '../save';

const DAY = 86_400_000, MON = new Date(2026, 5, 1, 12).getTime(); // a Monday
const fresh = (target = 3) => newSave('tuck', target, MON);
/** Trains on the given days, counted from that Monday. */
const on = (s: Save, days: number[], groups: readonly Group[] = GROUPS) => days.reduce((a, d) => checkIn(a, groups, MON + d * DAY), s);
const openAll = (s: Save) => { for (let o; (o = q.openChest(s));) s = o.save; return s; };
const wearing = (s: Save, ...ids: q.RelicId[]): Save => ({ ...s, equipped: ids.reduce((e, id) => ({ ...e, [q.relics()[id].slot]: id }), s.equipped) });

describe('the collection', () => {
  it('has 24 relics in chests and 6 from bosses, each doing something', () => {
    expect(q.relicIds()).toHaveLength(30);
    expect(q.relicIds().filter(id => q.RARITIES.includes(q.relics()[id].rarity))).toHaveLength(24);
    for (const id of q.relicIds()) expect(Object.keys(q.relics()[id].effect)).toHaveLength(1);
    expect(new Set(q.relicIds().map(id => q.relics()[id].name)).size).toBe(30);
  });
});

describe('streak and chest kinds', () => {
  it('gives one better chest a week, on the session that meets the target', () => {
    expect(q.chestKinds(on(fresh(), [0, 2, 4, 5, 7]).log)).toEqual(['plain', 'plain', 'victory', 'plain', 'plain']);
  });
  it('gives a royal chest every fourth week', () => {
    expect(q.chestKinds(on(fresh(1), [0, 7, 14, 21, 28]).log)).toEqual(['victory', 'victory', 'victory', 'royal', 'victory']);
  });
  it('pauses on a missed week and carries on without loss', () => {
    const s = on(fresh(1), [0, 7]);
    expect(q.streak(s, MON + 8 * DAY)).toEqual({ weeks: 2, paused: false, toRoyal: 2 });
    expect(q.streak(s, MON + 14 * DAY).paused).toBe(false); // this week can still be met
    expect(q.streak(s, MON + 21 * DAY)).toEqual({ weeks: 2, paused: true, toRoyal: 2 });
    expect(q.streak(on(s, [70]), MON + 70 * DAY)).toEqual({ weeks: 3, paused: false, toRoyal: 1 });
    expect(q.streak(fresh(), MON)).toEqual({ weeks: 0, paused: false, toRoyal: 4 });
  });
  it('changing the target leaves past weeks alone', () => {
    const s = on(fresh(2), [0, 1]);
    expect(q.streak({ ...s, target: 7 }, MON + DAY).weeks).toBe(1);
  });
});

describe('chests', () => {
  it('earns one per session and runs out', () => {
    const s = on(fresh(), [0, 2]);
    expect(q.chestsWaiting(s)).toBe(2);
    expect(q.openChest(openAll(s))).toBeNull();
  });
  it('gives the same relic after an undo and redo', () => {
    const s = on(fresh(), [0]), a = q.openChest(s)!;
    const back = undo(q.toggleEquip(a.save, a.relic, MON), MON + 1000);
    expect(back.found).toEqual([]);
    expect(back.equipped).toEqual(q.nothingEquipped());
    expect(q.openChest(checkIn(back, ['legs'], MON + 2000))!.relic).toBe(a.relic);
  });
  it('keeps better chests to their promise, with sensible odds', () => {
    const seen = { plain: [0, 0, 0, 0], victory: [0, 0, 0, 0], royal: [0, 0, 0, 0] };
    for (let i = 0; i < 400; i++) {
      let s: Save = { ...on(fresh(1), [0, 1, 7, 14, 21]), createdAt: MON + i * 7919 };
      for (let o; (o = q.openChest(s));) { s = o.save; seen[o.kind][q.RARITIES.indexOf(q.relics()[o.relic].rarity)]++; }
    }
    expect(seen.victory[0]).toBe(0);
    expect(seen.royal[0] + seen.royal[1]).toBe(0);
    expect(seen.plain[0] / 400).toBeGreaterThan(.52);
    expect(seen.plain[0] / 400).toBeLessThan(.72);
    expect(seen.royal[3]).toBeGreaterThan(40);
  });
  it('collects them all in one to two and a half years for most people', () => {
    const weeks = Array.from({ length: 60 }, (_, i) => {
      let s: Save = { ...fresh(), createdAt: MON + i * 104_729 };
      for (let w = 0; w < 300; w++) { s = openAll(on(s, [w * 7, w * 7 + 2, w * 7 + 4], ['legs'])); if (new Set(s.found).size === 24) return w; }
      return 300;
    }).sort((a, b) => a - b);
    expect(weeks[30]).toBeGreaterThan(40);
    expect(weeks[30]).toBeLessThan(130);
  });
  it('turns duplicates into materials', () => {
    expect(q.duplicateMaterials(['helm', 'axe', 'helm', 'helm', 'shield', 'shield'])).toEqual({ iron: 140 });
    const s = { ...on(fresh(), [0, 1], ['legs']), found: ['helm', 'helm'] as q.RelicId[] };
    expect(h.balance(s).iron).toBe(20);
  });
});

describe('relic effects', () => {
  it('add to training materials but never to XP, and only from then on', () => {
    const plain = on(fresh(), [0], ['chest']), s = checkIn(wearing(fresh(), 'helm', 'titan'), ['chest'], MON);
    expect(h.balance(s).iron).toBe(60 + 33);
    expect(rewardFor(fresh(), s, MON).gains).toEqual([{ ...rewardFor(fresh(), plain, MON).gains[0], materials: 93 }]);
    expect(h.balance({ ...s, equipped: q.nothingEquipped() }).iron).toBe(93);
  });
  it('raise production and how long it lasts', () => {
    const s: Save = { ...fresh(), hold: { ...h.emptyHold(), collectedAt: MON, tiers: { ...h.emptyHold().tiers, kitchen: 4 } } };
    expect(h.pending(s, MON + 30 * DAY).food).toBe(24);
    expect(h.pending(wearing(s, 'crown'), MON + DAY).food).toBe(10);
    expect(h.pending(wearing(s, 'shield', 'hourglass'), MON + 30 * DAY).food).toBe(72);
  });
  it('do not apply to time before they were put on', () => {
    const base = on(fresh(), [0]);
    const s: Save = { ...base, found: ['shield'], hold: { ...base.hold, collectedAt: MON, tiers: { ...base.hold.tiers, kitchen: 4 } } };
    const t = q.toggleEquip(s, 'shield', MON + 30 * DAY);
    expect(h.total(h.pending(t, MON + 30 * DAY))).toBe(0);
    expect(t.hold.extra.food).toBe(24);
  });
  it('make swaps cheaper', () => {
    const s = on(fresh(), [0, 1], ['chest']);
    expect(h.offer(wearing(s, 'scales'), 'kitchen')).toMatchObject({ kind: 'swap', swap: { give: { iron: 90 } } });
  });
  it('cannot be worn before they are found', () => { const s = fresh(); expect(q.toggleEquip(s, 'crown', MON)).toBe(s); });
});

describe('saves', () => {
  it('brings version 2 saves forward with a chest for every past session', () => {
    const { found: _f, equipped: _e, ...old } = on(fresh(), [0, 2, 4]);
    const s = parseSave(JSON.stringify({ ...old, version: 2, log: old.log.map(({ target: _t, ...e }) => e) }));
    expect(q.chestsWaiting(s)).toBe(3);
    expect(q.chestKinds(s.log)[2]).toBe('victory');
  });
  it('round trips and rejects tampering', () => {
    let s = openAll(on(fresh(), [0, 2, 4]));
    s = checkIn(q.toggleEquip(s, s.found[0], MON), GROUPS, MON + 9 * DAY);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
    for (const bad of [{ found: ['nope'] }, { found: Array(9).fill('helm') }, { equipped: { head: 'crown', hand: null, charm: null }, found: [] }, { equipped: undefined }]) {
      expect(() => parseSave(JSON.stringify({ ...s, ...bad }))).toThrow(BadSave);
    }
  });
});
