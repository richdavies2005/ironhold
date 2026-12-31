import { BUILDINGS, MATERIALS, MATERIAL_FOR, MAX_TIER, TROPHIES, balance, canUndoCheckIn, offer, pending, madeBy, perDay, productionDays, total, trophies,
  type BuildingId, type Material, type Stock } from '../game/hold';
import { BOSSES, SPOILS, hitFor, isOpen, siege, type Fight, type Siege } from '../game/bosses';
import { SEXES, heroIds, nameOf, speciesOf, type Who } from '../game/heroes';
import { DECOR, decorIds, hasDecor, stall, type DecorId } from '../game/trade';
import { LOOKS, fits, hasLook, lookIds, payment, wornLooks, type LookId, type LookSlot } from '../game/looks';
import { DUPLICATE_VALUE, SLOTS, chestsWaiting, nextChest, owns, relicIds, relics, streak,
  type ChestKind, type Effect, type Opened, type Rarity, type RelicId } from '../game/relics';
import { icon } from './icons';
import { GROUPS, MAX_LEVEL, backupDue, levelFor, levelProgress, sessionsThisWeek, trainedToday, xpTotals,
  type Group, type Reward, type Save } from '../game/rules';

const GROUP_NAMES: Record<Group, string> = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms', legs: 'Legs', core: 'Core', cardio: 'Cardio' };

const toggle = (key: string, value: string | number, label: string, on: boolean) =>
  `<button type="button" data-${key}="${value}" aria-pressed="${on}">${label}</button>`;
const act = (name: string, label: string, cls = '') => `<button type="button" data-act="${name}" class="${cls}">${label}</button>`;
type Portrait = (w: Who) => string;
const heroPicker = (w: Who, portrait: Portrait) => `<div class="row" role="group" aria-label="Male or female">${SEXES.map(x => toggle('sex', x, x === 'male' ? 'Male' : 'Female', x === w.sex)).join('')}</div>
  <div class="tiles seven" role="group" aria-label="Character">${heroIds.map(hero => { const t = { hero, sex: w.sex }; return `<button type="button" class="tile look" data-hero="${hero}" aria-pressed="${hero === w.hero}" aria-label="${nameOf(t)}, ${speciesOf(t)}"><img src="${portrait(t)}" alt=""></button>`; }).join('')}</div>`;
export const character = (s: Save, portrait: Portrait) => `<section>
  <div class="week" aria-live="polite"><h2>${nameOf(s)}</h2><span class="price">${capital(speciesOf(s))}</span></div>
  ${heroPicker(s, portrait)}
  <p>Your muscles, looks and relics carry over.</p>
  ${act('chosen', 'Done', 'big')}</section>`;
const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
const targetPicker = (target: number) =>
  `<div class="row tight" role="group" aria-label="Sessions a week">${[1, 2, 3, 4, 5, 6, 7].map(n => toggle('target', n, String(n), n === target)).join('')}</div>`;

export const welcome = (w: Who, target: number, inSafari: boolean, portrait: Portrait) => `<section>
  ${inSafari ? '<p class="tip">First, tap Share, then Add to Home Screen, and play from there. Progress made in Safari stays in Safari.</p>' : ''}
  <h2>Choose your hero</h2>${heroPicker(w, portrait)}
  <h2>Sessions a week</h2>${targetPicker(target)}
  <p>You can change both later in Settings.</p>
  ${act('begin', 'Begin', 'big')}
  ${act('import', 'Restore a backup', 'link')}</section>`;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : one.endsWith('s') ? 'es' : 's'}`;
const CHEST_NAMES: Record<ChestKind, string> = { plain: 'chest', victory: 'victory chest', royal: 'royal chest' };
const openLabel = (s: Save) => {
  const n = chestsWaiting(s);
  return `Open ${CHEST_NAMES[nextChest(s)!]}${n > 1 ? ` (${n})` : ''}`;
};
function streakLine(s: Save, now: number) {
  const k = streak(s, now);
  if (!k.weeks) return 'Hit your weekly target to start a streak.';
  if (k.paused) return `Streak paused at ${plural(k.weeks, 'week')}. Hit your target to carry on.`;
  return `Streak: ${plural(k.weeks, 'week')}. Royal chest in ${k.toRoyal} more.`;
}

const health = (left: number, max: number, from = left) =>
  `<span class="bar health" role="img" aria-label="${left} of ${max} health left"><b style="--from:${from / max * 100}%;--to:${left / max * 100}%"></b></span>`;
/** The boss at the gate, on the home screen. */
const foe = (g: Siege) => `<button type="button" class="foe" data-act="gate"><span>${g.boss.name}</span>${health(g.left, g.max)}<small>${g.left} left</small></button>`;

/** What beating a boss for the first time brings. */
const prize = (g: Siege) => g.beaten < BOSSES.length ? `${relics()[g.boss.relic].name}${g.boss.opens ? ',' : ' and'} ${SPOILS} of every material${g.boss.opens ? ' and a new building' : ''}` : `${SPOILS} of every material`;
export function gate(s: Save) {
  const g = siege(s.log);
  return `<section><div class="week"><h2>${g.boss.name}</h2><span class="price">${g.left} of ${g.max}</span></div>${health(g.left, g.max)}
    <p>${g.beaten < BOSSES.length ? g.boss.about : 'Back for another go.'}</p>
    <p>Every session lands a blow: ${hitFor(s, 1)} for one muscle group, up to ${hitFor(s, GROUPS.length)} for all seven. Bosses never hit back, and this one will wait.</p>
    <p class="gold">Beat it for ${prize(g)}.</p>${act('back', 'Back', 'big')}</section>`;
}
/** `settled` is false until the blow has played out. */
export function fight(s: Save, f: Fight, settled: boolean) {
  const { boss, max, left } = f.before, now = Math.max(0, left - f.hit), r = f.relic && relics()[f.relic];
  const worn = r && s.equipped[r.slot] === f.relic;
  const story = !f.won ? `<p>${now} health left. It will still be there next time.</p>`
    : `<p>${r ? `It dropped <span class="rarity boss">${r.name}</span>: ${lower(effectText(r.effect))}` : 'It stomps off, for now.'} You also get ${SPOILS} of every material.${f.before.beaten < BOSSES.length && boss.opens ? ` <span class="gold">You can now build a ${BUILDING_NAMES[boss.opens].toLowerCase()}.</span>` : ''}</p>`;
  const buttons = `${r ? act('spoil', worn ? 'Equipped' : 'Equip') : ''}${chestsWaiting(s) ? act('open', openLabel(s), 'loot') : ''}`;
  return `<section class="fight ${settled ? '' : 'veiled'}" aria-live="polite"><div class="week"><h2>${settled && f.won ? `${boss.name} is beaten` : boss.name}</h2><span class="gold">${settled ? `${f.hit} damage` : ''}</span></div>
    ${health(now, max, left)}<div ${settled ? '' : 'aria-hidden="true"'}>${story}${buttons ? `<div class="row">${buttons}</div>` : ''}</div>${act('home', 'Done', 'big')}</section>`;
}
const lower = (t: string) => t[0].toLowerCase() + t.slice(1);

export function home(s: Save, now: number) {
  const n = sessionsThisWeek(s, now), done = trainedToday(s, now);
  const pips = Array.from({ length: Math.max(s.target, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  const line = n >= s.target ? `Target met. ${n} this week.` : `${n} of ${s.target} this week`;
  return `<section>
    <div class="week"><span>${line}</span><span class="pips" aria-hidden="true">${pips}</span></div>
    <p>${streakLine(s, now)}</p>
    ${foe(siege(s.log))}
    ${done ? '<p class="done">Trained today. Rest up.</p>' : act('train', 'I trained', 'big')}
    ${chestsWaiting(s) ? act('open', openLabel(s), 'loot') : ''}
    ${canUndoCheckIn(s, now) ? act('undo', 'Undo check-in', 'link') : ''}
    ${backupDue(s, now) ? act('export', 'Time to back up your save', 'link') : ''}</section>`;
}

export const checkin = (ticked: ReadonlySet<Group>) => `<section>
  <h2>What did you train?</h2>
  <div class="grid" role="group" aria-label="Muscle groups">${GROUPS.map(g => toggle('group', g, GROUP_NAMES[g], ticked.has(g))).join('')}</div>
  <div class="row split">${act('cancel', 'Cancel')}<button type="button" data-act="claim" class="big" ${ticked.size ? '' : 'disabled'}>Done</button></div></section>`;

export const reward = (r: Reward, s: Save, earned: LookId[], f: Fight | null) => `<section class="${r.targetMet ? 'party' : ''}">
  ${r.targetMet ? '<h2 class="gold">Weekly target met</h2>' : ''}
  ${r.balanced ? '<p>You hit every muscle group this week. Bonus for all six.</p>' : ''}
  <ul class="gains">${r.gains.map((g, i) => `<li style="--i:${i}"><span>${GROUP_NAMES[g.group]}</span><span class="xp">${icon(MATERIAL_FOR[g.group])}+${g.materials}</span>
    <span class="${g.to > g.from ? 'gold up' : ''}">${g.to > g.from ? `${g.from} to ${g.to}` : `Level ${g.to}`}</span></li>`).join('')}</ul>
  ${earned.map(id => `<p class="gold">New look earned: ${LOOKS[id].name}. It's in your wardrobe.</p>`).join('')}
  ${f ? act('strike', `Strike ${f.before.boss.name}`, 'big') + act('home', 'Skip', 'link') : act('home', 'Continue', 'big')}</section>`;

export function stats(s: Save) {
  const xp = xpTotals(s.log);
  return `<section><ul class="stats">${GROUPS.map(g => {
    const l = levelFor(xp[g]), p = Math.round(levelProgress(xp[g]) * 100);
    return `<li><span>${GROUP_NAMES[g]}</span><span class="bar" role="img" aria-label="${l === MAX_LEVEL ? 'Highest level' : `${p}% to next level`}"><b style="width:${p}%"></b></span><span>${l}</span></li>`;
  }).join('')}</ul><p>${s.log.length} ${s.log.length === 1 ? 'session' : 'sessions'} logged${siege(s.log).beaten ? `, ${plural(siege(s.log).beaten, 'boss')} beaten` : ''}</p></section>`;
}

export const settings = (s: Save, message: string, sound: boolean) => `<section>
  <h2>Character</h2><button type="button" class="pick" data-act="character"><span>${nameOf(s)}, ${speciesOf(s)}</span><small>Change</small></button>
  <h2>Sessions a week</h2>${targetPicker(s.target)}
  <div class="row side"><h2>Sound</h2>${toggle('sound', 'on', 'On', sound)}${toggle('sound', 'off', 'Off', !sound)}</div>
  <h2>Save</h2><div class="row">${act('export', 'Back up')}${act('import', 'Restore')}</div>
  <p role="status">${message || (s.backedUpAt ? `Last backed up ${new Date(s.backedUpAt).toLocaleDateString()}.` : 'Your progress lives on this device. Deleting the app can erase it, so keep a backup.')}</p></section>`;

export const confirmRestore = (s: Save) => `<section>
  <h2>Restore this backup?</h2>
  <p>${nameOf(s)}, ${s.log.length} ${s.log.length === 1 ? 'session' : 'sessions'}${s.log.length ? `, last on ${s.log.at(-1)!.day}` : ''}. It replaces the progress on this device.</p>
  <div class="row split">${act('cancel', 'Cancel')}${act('restore', 'Restore', 'big')}</div></section>`;

export const nav = (current: string) => `<nav>${(['home', 'hold', 'relics', 'stats'] as const).map(t =>
  toggle('tab', t, { home: 'Hero', hold: 'Hold', relics: 'Relics', stats: 'Stats' }[t], t === current)).join('')}</nav>`;

export const BUILDING_NAMES: Record<BuildingId, string> =
  { forge: 'Forge', lumber: 'Sawmill', quarry: 'Quarry', kitchen: 'Kitchen', hall: 'Trophy hall', walls: 'Walls', tower: 'Watchtower', shrine: 'Shrine' };
const MATERIAL_NAMES: Record<Material, string> =
  { iron: 'Iron', timber: 'Timber', crystal: 'Crystal', ember: 'Ember', stone: 'Stone', rope: 'Rope', food: 'Food' };
const list = (s: Partial<Stock>) => MATERIALS.filter(m => s[m]).map(m => `${s[m]} ${MATERIAL_NAMES[m].toLowerCase()}`).join(', ').replace(/, ([^,]*)$/, ' and $1');

export function hold(s: Save, now: number) {
  const have = balance(s), ready = total(pending(s, now)), idle = total(perDay(s)) === 0;
  return `<section>
    <ul class="stock">${MATERIALS.map(m => `<li>${icon(m)}<span><b>${have[m]}</b><small>${MATERIAL_NAMES[m]}</small></span></li>`).join('')}</ul>
    ${ready ? act('collect', `Collect ${ready}`, 'big') : idle ? '<p>Training earns materials. Tap a plot to build on it.</p>' : ''}
    <div class="plots">${BUILDINGS.filter(b => isOpen(s, b)).map(b => {
      const t = s.hold.tiers[b], can = offer(s, b).kind === 'ready';
      return `<button type="button" data-building="${b}" class="${can ? 'can' : ''}">${BUILDING_NAMES[b]}<small>${can ? (t ? 'Upgrade' : 'Build') : t ? `Tier ${t}` : 'Empty'}</small></button>`;
    }).join('')}</div>${act('shop', 'Shop', 'loot')}</section>`;
}

function effect(s: Save, b: BuildingId): string {
  const t = s.hold.tiers[b];
  if (b === 'walls') return `Each tier makes every building 10% more productive.${t ? ` Now ${t * 10}%.` : ''}`;
  if (b === 'tower') return `Each tier makes you hit bosses 10% harder.${t ? ` Now ${t * 10}%.` : ''}`;
  if (b === 'shrine') return `Each tier brings better finds in ordinary chests.`;
  if (b === 'hall') {
    const shown = trophies(s), next = TROPHIES[shown];
    return `Each tier displays a trophy, for ${list0(TROPHIES)} sessions.${t && shown < t ? ` ${next - s.log.length} more to the next.` : ''}`;
  }
  const makes = { forge: 'iron and ember', lumber: 'timber and rope', quarry: 'stone and crystal', kitchen: 'food' }[b];
  return `Makes ${makes} while you're away, for up to ${productionDays(s)} days.${t ? ` ${Math.round(total(madeBy(s, b)))} a day now.` : ''}`;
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

export const RARITY_NAMES: Record<Rarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', boss: 'Boss' };
const SLOT_NAMES = { head: 'Worn on the head', hand: 'Held', charm: 'Hangs from the belt' };

function effectText(e: Effect): string {
  if (e.train) {
    const ms = MATERIALS.filter(m => e.train![m]), pct = Math.round(e.train[ms[0]]! * 100);
    const what = ms.length === MATERIALS.length ? 'every material' : ms.map(m => MATERIAL_NAMES[m].toLowerCase()).join(' and ');
    return `${pct}% more ${what} from training.`;
  }
  if (e.make) return `Your hold makes ${Math.round(e.make * 100)}% more.`;
  if (e.days) return `Your hold keeps working ${plural(e.days, 'extra day')} while you're away.`;
  if (e.luck) return `${e.luck === 1 ? 'Slightly better' : e.luck === 2 ? 'Better' : 'Much better'} finds in ordinary chests.`;
  if (e.hit) return `You hit bosses ${Math.round(e.hit * 100)}% harder.`;
  return 'Swap 3 spare materials for 2, not 2 for 1.';
}

/** `veiled` keeps the space but hides the result until the lid is up. */
export function chest(o: Opened, veiled: boolean) {
  const r = relics()[o.relic], n = chestsWaiting(o.save), on = o.save.equipped[r.slot] === o.relic;
  const result = `<h2>${r.name}</h2><p class="rarity ${r.rarity}">${RARITY_NAMES[r.rarity]}${o.isNew ? ', new' : ''}</p>
    <p>${o.isNew ? effectText(r.effect) : `You have this one, so it became ${DUPLICATE_VALUE[r.rarity]} ${MATERIAL_NAMES[r.material].toLowerCase()}.`}</p>
    <div class="row">${o.isNew ? act('wear', on ? 'Equipped' : 'Equip') : ''}${n ? act('open', openLabel(o.save), 'loot') : ''}</div>`;
  return `<section class="${veiled ? 'veiled' : ''}" aria-live="polite">${veiled ? `<div aria-hidden="true">${result}</div>` : result}
    ${act('home', 'Done', 'big')}</section>`;
}

export function relicsPage(s: Save, chosen: RelicId | null, picture: (id: RelicId) => string) {
  const have = relicIds().filter(id => owns(s, id)).length, r = chosen && relics()[chosen];
  const detail = !r ? `<h2>${have} of ${relicIds().length} relics</h2><p>${have ? 'Tap one to see what it does. You can equip three.' : 'Every session earns a chest with a relic inside.'}</p>`
    : owns(s, chosen) ? `<div class="week"><h2>${r.name}</h2><button type="button" data-act="toggle">${s.equipped[r.slot] === chosen ? 'Take off' : 'Equip'}</button></div>
      <p><span class="rarity ${r.rarity}">${RARITY_NAMES[r.rarity]}.</span> ${SLOT_NAMES[r.slot]}. ${effectText(r.effect)}</p>`
    : `<h2>Not found yet</h2><p><span class="rarity ${r.rarity}">${RARITY_NAMES[r.rarity]}.</span> ${r.rarity === 'boss' ? `${BOSSES.find(x => x.relic === chosen)!.name} is carrying it.` : r.rarity === 'common' ? 'Ordinary chests often hold these.' : r.rarity === 'rare' ? 'Look in ordinary and victory chests.' : 'Victory and royal chests are your best chance.'}</p>`;
  const tiles = relicIds().map(id => {
    const x = relics()[id], mine = owns(s, id), on = s.equipped[x.slot] === id;
    return `<button type="button" class="tile ${x.rarity}${on ? ' on' : ''}" data-relic="${id}" aria-pressed="${id === chosen}"
      aria-label="${mine ? x.name + (on ? ', equipped' : '') : `Undiscovered ${x.rarity} relic`}">${mine ? `<img src="${picture(id)}" alt="">` : '?'}</button>`;
  }).join('');
  return `<section><div class="detail">${detail}</div><div class="tiles seven">${tiles}</div>
    ${chestsWaiting(s) ? act('open', openLabel(s), 'loot') : ''}</section>`;
}

const LOOK_SLOT_NAMES: Record<LookSlot, string> =
  { hat: 'Hat', face: 'Face', back: 'Back', outfit: 'Outfit', hands: 'Hands', belt: 'Belt', beard: 'Hair colour', fur: 'Colour', pet: 'Companion' };
type LookPicture = (id: LookId) => string;
function lookTile(s: Save, id: LookId, chosen: LookId | null, picture: LookPicture, cls: string, label: string) {
  const on = wornLooks(s)[LOOKS[id].slot] === id;
  return `<button type="button" class="tile look ${cls}${on ? ' on' : ''}" data-look="${id}" aria-pressed="${id === chosen}" aria-label="${LOOKS[id].name}, ${on ? 'wearing' : label}"><img src="${picture(id)}" alt=""></button>`;
}

export type Section = 'looks' | 'relic' | 'decor';
export interface ShopView { section: Section; look: LookId | null; decor: DecorId | null; confirming: boolean; /** Shown once, right after buying. */ bought: string }
interface Pictures { look: LookPicture; relic: (id: RelicId) => string; decor: (id: DecorId) => string }

/** Price, then what it would take, then the purchase. */
function saleBox(s: Save, name: string, price: number, about: string, confirming: boolean) {
  const have = total(balance(s)), cost = payment(balance(s), price);
  const top = `<div class="week"><h2>${name}</h2><span class="price">${price}</span></div>`;
  if (!cost) return `${top}<p>${about} You need ${price - have} more materials.</p>`;
  if (confirming) return `${top}<p>This spends ${list(cost)}. You can't return it.</p><div class="row split">${act('unsure', 'Cancel')}${act('pay', 'Confirm', 'pay')}</div>`;
  return `${top}<p>${about} You have ${have} materials.</p>${act('buy', `Buy for ${price}`, 'pay')}`;
}
const ownedBox = (name: string, line: string, button: string) =>
  `<div class="week"><h2>${name}</h2><span class="price">Owned</span></div><p>${line}</p>${button}`;

function looksForSale(s: Save, v: ShopView, picture: LookPicture) {
  const have = total(balance(s)), ids = lookIds.filter(id => LOOKS[id].price && fits(id, s.hero)), l = v.look && LOOKS[v.look];
  const on = !!l && wornLooks(s)[l.slot] === v.look;
  const detail = !l ? `<h2>The shop</h2><p>Tap a look to try it on. You have ${have} materials to spend.</p>`
    : hasLook(s, v.look!) ? ownedBox(l.name, v.bought || `${LOOK_SLOT_NAMES[l.slot]}. ${on ? "You're wearing this." : 'In your wardrobe.'}`, act('dress', on ? 'Take off' : 'Wear'))
    : saleBox(s, l.name, l.price!, `${LOOK_SLOT_NAMES[l.slot]}.`, v.confirming);
  return [detail, `<div class="tiles seven">${ids.map(id => lookTile(s, id, v.look, picture, hasLook(s, id) ? 'mine' : LOOKS[id].price! > have ? 'dear' : '', hasLook(s, id) ? 'owned' : `${LOOKS[id].price} materials`)).join('')}</div>`];
}

function relicForSale(s: Save, v: ShopView, now: number, picture: Pictures['relic']) {
  const st = stall(s, now);
  if (st.kind === 'none') return ['<h2>All sold out</h2><p>You have every relic the merchant can sell. Legendary relics only come from chests.</p>', ''];
  const r = relics()[st.id], on = s.equipped[r.slot] === st.id;
  const detail = st.kind === 'sold' ? ownedBox(r.name, `${v.bought || 'You bought this one.'} A new relic arrives on Monday.`, act('equip', on ? 'Take off' : 'Equip'))
    : saleBox(s, r.name, st.price, `${SLOT_NAMES[r.slot]}.`, v.confirming);
  return [detail, `<div class="ware"><span class="tile ${r.rarity}"><img src="${picture(st.id)}" alt=""></span>
    <p><span class="rarity ${r.rarity}">${RARITY_NAMES[r.rarity]}.</span> ${effectText(r.effect)}${st.kind === 'sale' ? ' Here until Monday.' : ''}</p></div>`];
}

function decorForSale(s: Save, v: ShopView, picture: Pictures['decor']) {
  const have = total(balance(s)), d = v.decor && DECOR[v.decor], away = !!v.decor && s.packed.includes(v.decor);
  const detail = !d ? `<h2>For the hold</h2><p>Tap a decoration to see it in place. You have ${have} materials to spend.</p>`
    : hasDecor(s, v.decor!) ? ownedBox(d.name, v.bought || (away ? 'Put away for now.' : d.about), act('pack', away ? 'Put it out' : 'Put it away'))
    : saleBox(s, d.name, d.price, d.about, v.confirming);
  return [detail, `<div class="tiles">${decorIds.map(id => {
    const mine = hasDecor(s, id), out = mine && !s.packed.includes(id);
    return `<button type="button" class="tile look ${mine ? 'mine' : DECOR[id].price > have ? 'dear' : ''}${out ? ' on' : ''}" data-decor="${id}" aria-pressed="${id === v.decor}" aria-label="${DECOR[id].name}, ${mine ? 'owned' : `${DECOR[id].price} materials`}"><img src="${picture(id)}" alt=""></button>`;
  }).join('')}</div>`];
}

export function shop(s: Save, v: ShopView, now: number, pictures: Pictures) {
  const [detail, wares] = { looks: () => looksForSale(s, v, pictures.look), relic: () => relicForSale(s, v, now, pictures.relic), decor: () => decorForSale(s, v, pictures.decor) }[v.section]();
  return `<section><div class="detail try" aria-live="polite">${detail}</div>${wares}</section>
    <nav aria-label="Shop">${act('leave', 'Back')}${(['looks', 'relic', 'decor'] as const).map(k => toggle('section', k, { looks: 'Looks', relic: 'Relic', decor: 'Decor' }[k], k === v.section)).join('')}</nav>`;
}

export function wardrobe(s: Save, chosen: LookId | null, picture: LookPicture) {
  const ids = lookIds.filter(id => fits(id, s.hero) && (LOOKS[id].earn || hasLook(s, id))), worn = wornLooks(s);
  const l = chosen && LOOKS[chosen], owned = ids.filter(id => hasLook(s, id)).length;
  const detail = !l ? `<h2>Wardrobe</h2><p>${owned ? 'Tap a look to put it on or take it off.' : 'Nothing here yet. Buy looks at the shop, or earn these four by training.'}</p>`
    : `<h2>${l.name}</h2><p>${hasLook(s, chosen) ? `${LOOK_SLOT_NAMES[l.slot]}. ${worn[l.slot] === chosen ? 'Wearing it now.' : 'Taken off.'}` : `Not earned yet. ${l.earn!.how}`}</p>`;
  const relicSlots = SLOTS.filter(k => s.equipped[k] && !(k === 'head' && worn.hat));
  return `<section><div class="detail short" aria-live="polite">${detail}</div>
    <div class="tiles seven">${ids.map(id => lookTile(s, id, chosen, picture, hasLook(s, id) ? 'mine' : 'dear', hasLook(s, id) ? 'owned' : 'not earned yet')).join('')}</div>
    ${relicSlots.length ? `<p>Show these relics? Their bonuses count either way.</p><div class="row relics" role="group" aria-label="Relics to show">${relicSlots.map(k => toggle('show', k, relics()[s.equipped[k]!].name, !s.hidden.includes(k))).join('')}</div>` : ''}
    <div class="row">${act('shop', 'Shop', 'loot')}${act('home', 'Done')}</div></section>`;
}
