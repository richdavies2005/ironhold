import { BUILDINGS, MATERIALS, MATERIAL_FOR, MAX_TIER, TROPHIES, balance, canUndoCheckIn, offer, pending, perDay, total, trophies,
  type BuildingId, type Material, type Stock } from '../game/hold';
import { icon } from './icons';
import { GROUPS, MAX_LEVEL, backupDue, levelFor, levelProgress, sessionsThisWeek, trainedToday, xpTotals,
  type Group, type HeroKind, type Reward, type Save } from '../game/rules';

export const HERO_NAMES: Record<HeroKind, string> = { bram: 'Bram', tuck: 'Tuck' };
const GROUP_NAMES: Record<Group, string> = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms', legs: 'Legs', core: 'Core', cardio: 'Cardio' };

const toggle = (key: string, value: string | number, label: string, on: boolean) =>
  `<button type="button" data-${key}="${value}" aria-pressed="${on}">${label}</button>`;
const act = (name: string, label: string, cls = '') => `<button type="button" data-act="${name}" class="${cls}">${label}</button>`;
const heroPicker = (hero: HeroKind) =>
  `<div class="row" role="group" aria-label="Hero">${(['bram', 'tuck'] as const).map(k => toggle('hero', k, HERO_NAMES[k], hero === k)).join('')}</div>`;
const targetPicker = (target: number) =>
  `<div class="row tight" role="group" aria-label="Sessions a week">${[1, 2, 3, 4, 5, 6, 7].map(n => toggle('target', n, String(n), n === target)).join('')}</div>`;

export const welcome = (hero: HeroKind, target: number, inSafari: boolean) => `<section>
  ${inSafari ? '<p class="tip">First, tap Share, then Add to Home Screen, and play from there. Progress made in Safari stays in Safari.</p>' : ''}
  <h2>Choose your hero</h2>${heroPicker(hero)}
  <h2>Sessions a week</h2>${targetPicker(target)}
  <p>You can change both later.</p>
  ${act('begin', 'Begin', 'big')}
  ${act('import', 'Restore a backup', 'link')}</section>`;

export function home(s: Save, now: number) {
  const n = sessionsThisWeek(s, now), done = trainedToday(s, now);
  const pips = Array.from({ length: Math.max(s.target, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  const line = n >= s.target ? `Target met. ${n} this week.` : `${n} of ${s.target} this week`;
  return `<section>
    <div class="week"><span>${line}</span><span class="pips" aria-hidden="true">${pips}</span></div>
    ${done ? '<p class="done">Trained today. Rest up.</p>' : act('train', 'I trained', 'big')}
    ${canUndoCheckIn(s, now) ? act('undo', 'Undo check-in', 'link') : ''}
    ${backupDue(s, now) ? act('export', 'Time to back up your save', 'link') : ''}</section>`;
}

export const checkin = (ticked: ReadonlySet<Group>) => `<section>
  <h2>What did you train?</h2>
  <div class="grid" role="group" aria-label="Muscle groups">${GROUPS.map(g => toggle('group', g, GROUP_NAMES[g], ticked.has(g))).join('')}</div>
  <div class="row split">${act('cancel', 'Cancel')}<button type="button" data-act="claim" class="big" ${ticked.size ? '' : 'disabled'}>Done</button></div></section>`;

export const reward = (r: Reward) => `<section>
  ${r.targetMet ? '<h2 class="gold">Weekly target met</h2>' : ''}
  ${r.balanced ? '<p>You hit every muscle group this week. Bonus for all six.</p>' : ''}
  <ul class="gains">${r.gains.map(g => `<li><span>${GROUP_NAMES[g.group]}</span><span class="xp">${icon(MATERIAL_FOR[g.group])}+${g.xp}</span>
    <span class="${g.to > g.from ? 'gold' : ''}">${g.to > g.from ? `${g.from} to ${g.to}` : `Level ${g.to}`}</span></li>`).join('')}</ul>
  ${act('home', 'Continue', 'big')}</section>`;

export function stats(s: Save) {
  const xp = xpTotals(s.log);
  return `<section><ul class="stats">${GROUPS.map(g => {
    const l = levelFor(xp[g]), p = Math.round(levelProgress(xp[g]) * 100);
    return `<li><span>${GROUP_NAMES[g]}</span><span class="bar" role="img" aria-label="${l === MAX_LEVEL ? 'Highest level' : `${p}% to next level`}"><b style="width:${p}%"></b></span><span>${l}</span></li>`;
  }).join('')}</ul><p>${s.log.length} ${s.log.length === 1 ? 'session' : 'sessions'} logged</p></section>`;
}

export const settings = (s: Save, message: string) => `<section>
  <h2>Hero</h2>${heroPicker(s.hero)}
  <h2>Sessions a week</h2>${targetPicker(s.target)}
  <h2>Save</h2><div class="row">${act('export', 'Back up')}${act('import', 'Restore')}</div>
  <p role="status">${message || (s.backedUpAt ? `Last backed up ${new Date(s.backedUpAt).toLocaleDateString()}.` : 'Your progress lives on this device. Deleting the app can erase it, so keep a backup.')}</p></section>`;

export const confirmRestore = (s: Save) => `<section>
  <h2>Restore this backup?</h2>
  <p>${HERO_NAMES[s.hero]}, ${s.log.length} ${s.log.length === 1 ? 'session' : 'sessions'}${s.log.length ? `, last on ${s.log.at(-1)!.day}` : ''}. It replaces the progress on this device.</p>
  <div class="row split">${act('cancel', 'Cancel')}${act('restore', 'Restore', 'big')}</div></section>`;

export const nav = (current: string) => `<nav>${(['home', 'hold', 'stats', 'settings'] as const).map(t =>
  toggle('tab', t, { home: 'Hero', hold: 'Hold', stats: 'Stats', settings: 'Settings' }[t], t === current)).join('')}</nav>`;

export const BUILDING_NAMES: Record<BuildingId, string> =
  { forge: 'Forge', lumber: 'Sawmill', quarry: 'Quarry', kitchen: 'Kitchen', hall: 'Trophy hall', walls: 'Walls' };
const MATERIAL_NAMES: Record<Material, string> =
  { iron: 'Iron', timber: 'Timber', crystal: 'Crystal', ember: 'Ember', stone: 'Stone', rope: 'Rope', food: 'Food' };
const list = (s: Partial<Stock>) => MATERIALS.filter(m => s[m]).map(m => `${s[m]} ${MATERIAL_NAMES[m].toLowerCase()}`).join(', ').replace(/, ([^,]*)$/, ' and $1');

export function hold(s: Save, now: number) {
  const have = balance(s), ready = total(pending(s, now)), idle = total(perDay(s.hold.tiers)) === 0;
  return `<section>
    <ul class="stock">${MATERIALS.map(m => `<li>${icon(m)}<span><b>${have[m]}</b><small>${MATERIAL_NAMES[m]}</small></span></li>`).join('')}</ul>
    ${ready ? act('collect', `Collect ${ready}`, 'big') : idle ? '<p>Training earns materials. Tap a plot to build on it.</p>' : ''}
    <div class="plots">${BUILDINGS.map(b => {
      const t = s.hold.tiers[b], can = offer(s, b).kind === 'ready';
      return `<button type="button" data-building="${b}" class="${can ? 'can' : ''}">${BUILDING_NAMES[b]}<small>${can ? (t ? 'Upgrade' : 'Build') : t ? `Tier ${t}` : 'Empty'}</small></button>`;
    }).join('')}</div></section>`;
}

function effect(s: Save, b: BuildingId): string {
  const t = s.hold.tiers[b];
  if (b === 'walls') return `Each tier makes every building 10% more productive.${t ? ` Now ${t * 10}%.` : ''}`;
  if (b === 'hall') {
    const shown = trophies(s), next = TROPHIES[shown];
    return `Each tier displays a trophy, for ${list0(TROPHIES)} sessions.${t && shown < t ? ` ${next - s.log.length} more to the next.` : ''}`;
  }
  const makes = { forge: 'iron and ember', lumber: 'timber and rope', quarry: 'stone and crystal', kitchen: 'food' }[b];
  return `Makes ${makes} while you're away, for up to 3 days.${t ? ` ${Math.round(t * 2 * (1 + s.hold.tiers.walls / 10))} a day now.` : ''}`;
}
const list0 = (n: number[]) => `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;

export function building(s: Save, b: BuildingId) {
  const t = s.hold.tiers[b], o = offer(s, b), have = balance(s), verb = t ? `Upgrade to tier ${t + 1}` : 'Build';
  const costs = o.kind === 'done' ? '' : `<ul class="stock cost">${MATERIALS.filter(m => o.cost[m]).map(m =>
    `<li class="${have[m] < o.cost[m]! ? 'lack' : ''}">${icon(m)}<span><b>${o.cost[m]}</b><small>${MATERIAL_NAMES[m]}, have ${have[m]}</small></span></li>`).join('')}</ul>`;
  const next = {
    done: () => `<p class="done">Finished</p>`,
    ready: () => act('build', verb, 'big'),
    swap: () => o.kind === 'swap' ? `<p>You're short ${list(o.swap.get)}. You can swap ${list(o.swap.give)} for it.</p>${act('build', `Swap and ${t ? 'upgrade' : 'build'}`, 'big')}` : '',
    short: () => '<p>Not enough materials yet. Your next session will help.</p>',
  }[o.kind]();
  return `<section><h2>${BUILDING_NAMES[b]}${t ? `, tier ${t} of ${MAX_TIER}` : ''}</h2><p>${effect(s, b)}</p>${costs}${next}${act('leave', 'Back to the hold', 'link')}</section>`;
}
