import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/new-rocker/latin.css';
import './style.css';
import * as h from './game/hold';
import * as foes from './game/bosses';
import { nameOf, type HeroKind, type Sex, type Who } from './game/heroes';
import * as k from './game/looks';
import * as q from './game/relics';
import * as d from './game/trade';
import * as r from './game/rules';
import { exportSave, load, parseSave, store } from './save';
import { buildHero, type Hero, type Physique } from './scene/hero';
import { clamp, dispose, mix } from './scene/lowpoly';
import * as THREE from 'three';
import { BossScene, SPOILS_AT, HIT_AT } from './scene/bossscene';
import { Burst } from './scene/burst';
import { headModel, skinOf } from './scene/heads';
import { decorModel } from './scene/decor';
import { ChestScene, RARITY_COLOR, REVEAL_AT } from './scene/chest';
import { HoldScene } from './scene/holdscene';
import { cart, lookDisplay } from './scene/lookmodels';
import { fitted, relicDisplay } from './scene/relicmodels';
import { Stage, type Shot } from './scene/stage';
import * as ui from './ui/screens';
import { play, playChest, setSound, soundOn } from './ui/sound';

type Screen = 'welcome' | 'home' | 'checkin' | 'reward' | 'stats' | 'settings' | 'confirm' | 'hold' | 'building' | 'relics' | 'chest' | 'shop' | 'wardrobe' | 'gate' | 'fight' | 'character';

// ?debug plays a separate save, with a button to skip days.
const debug = new URLSearchParams(location.search).has('debug');
const KEY = debug ? 'ironhold.debug' : 'ironhold.save';
let skipped = debug ? Number(localStorage.getItem('ironhold.debug.skipped')) || 0 : 0;
const now = () => Date.now() + skipped * 86_400_000;

// On iPhone the Home Screen app keeps its own storage, apart from Safari's.
const inSafari = (navigator as { standalone?: boolean }).standalone === false && navigator.maxTouchPoints > 0;

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const canvas = $<HTMLCanvasElement>('#view'), panel = $('#panel'), caption = $('#caption'), filePicker = $<HTMLInputElement>('#file');
const stage = new Stage(canvas);

let save: r.Save | null = null;
let message = '';
try {
  const found = load(localStorage, KEY);
  save = found.save;
  if (found.damaged) message = "Your save couldn't be read. It has been set aside. Restore a backup if you have one.";
} catch { message = "This browser is blocking storage, so progress can't be saved."; }

let screen: Screen = save ? 'home' : 'welcome';
let draft: Who & { target: number } = { hero: 'bram', sex: 'male', target: 3 };
const who = (): Who => save ?? draft;
let ticked = new Set<r.Group>();
let lastReward: r.Reward | null = null;
let incoming: r.Save | null = null;
let chosen: h.BuildingId | null = null;
let relic: q.RelicId | null = null;
let fight: foes.Fight | null = null, settled = true, settling = 0, cameFrom: Screen = 'home';
let look: k.LookId | null = null, confirming = false, bought = '';
let section: ui.Section = 'looks', decor: d.DecorId | null = null, offered: q.RelicId | null = null;
let earned: k.LookId[] = [];
let opened: q.Opened | null = null, veiled = false, revealing = 0;

// Hero

const bodyOf = (s: r.Save | null): Physique => {
  const xp = r.xpTotals(s?.log ?? []);
  return Object.fromEntries(r.GROUPS.map(g => [g, r.sizeFor(r.levelFor(xp[g]))])) as Physique;
};
let hero: Hero | undefined, shown = '', holding = false, tall = false, showing: q.Slot | null = null;
const holdScene = new HoldScene();
const chestScene = new ChestScene(), burst = new Burst(), bossScene = new BossScene(burst);
stage.scene.add(bossScene.root, burst.root);
const atGate = () => screen === 'gate' || screen === 'fight';
const shopCart = cart();
shopCart.root.position.set(2.5, 0, -2.6); shopCart.root.rotation.y = -.45;
stage.scene.add(holdScene.root, chestScene.root, shopCart.root);
const dressing = () => screen === 'shop' || screen === 'wardrobe';
const atHold = () => screen === 'hold' || screen === 'building' || (screen === 'shop' && section === 'decor');
const view = () => (atHold() ? 'hold' : screen === 'chest' ? 'chest' : atGate() ? 'gate' : 'hero');

const pictures = new Map<q.RelicId, string>();
function picture(id: q.RelicId): string {
  if (!pictures.has(id)) {
    const o = relicDisplay(id);
    pictures.set(id, stage.icon(o, RARITY_COLOR[q.relics()[id].rarity]));
    dispose(o);
  }
  return pictures.get(id)!;
}
const lookPictures = new Map<k.LookId, string>();
function lookPicture(id: k.LookId): string {
  if (!lookPictures.has(id)) {
    const o = lookDisplay(id);
    lookPictures.set(id, stage.icon(o, k.LOOKS[id].earn ? '#7a5514' : '#4d4250'));
    dispose(o);
  }
  return lookPictures.get(id)!;
}
const decorPictures = new Map<string, string>();
function decorPicture(id: d.DecorId): string {
  const key = id === 'statue' ? id + save!.hero + save!.sex : id;
  if (!decorPictures.has(key)) {
    const o = fitted(decorModel(id, save!));
    decorPictures.set(key, stage.icon(o, '#4d4250'));
    dispose(o);
  }
  return decorPictures.get(key)!;
}
const portraits = new Map<string, string>();
function portrait(w: Who): string {
  const key = w.hero + w.sex;
  if (!portraits.has(key)) {
    const o = new THREE.Group(), head = headModel(w, skinOf(w)), tall = w.hero === 'hopkin', size = tall ? 1.05 : 1.4;
    head.scale.setScalar(size); head.position.y = -size * (tall ? .85 : .5); o.add(head);
    portraits.set(key, stage.icon(o, '#4d4250'));
    dispose(o);
  }
  return portraits.get(key)!;
}
/** The relic for sale, while it's being shown on the hero. */
const relicOnShow = () => { const st = save && screen === 'shop' && section === 'relic' ? d.stall(save, now()) : null; return st && st.kind !== 'none' ? st : null; };
function updateHold(celebrate?: h.BuildingId) {
  const placed = d.shownDecor(save!), s = save!;
  if (screen === 'shop' && decor && !d.hasDecor(save!, decor)) placed.push(decor);
  holdScene.update({ tiers: s.hold.tiers, trophies: h.trophies(s), hero: s, boss: foes.siege(s.log).boss.id, open: id => foes.isOpen(s, id), decor: placed }, celebrate);
}
let turn = 0, flex = 0, flexUntil = 0, punch = 0, growing = 0;

function showHero(w: Who, body: Physique) {
  const looks = save ? k.wornLooks(save) : k.plainLooks();
  // Trying on something you don't own yet.
  if (save && look && dressing() && !k.hasLook(save, look)) looks[k.LOOKS[look].slot] = look;
  const ware = relicOnShow(), wareSlot = ware && q.relics()[ware.id].slot;
  if (wareSlot === 'head') looks.hat = null;
  const gear = save ? k.shownRelics(save, looks) : q.nothingEquipped();
  if (ware?.kind === 'sale') gear[wareSlot!] = ware.id;
  const id = w.hero + w.sex + JSON.stringify([body, gear, looks]);
  if (id === shown) return;
  shown = id;
  if (hero) dispose(hero.root);
  hero = buildHero(w, body, gear, looks);
  holding = !!gear.hand; showing = wareSlot; tall = looks.hat === 'wizard' || (w.hero === 'hopkin' && !looks.hat);
  stage.scene.add(hero.root);
}
const syncHero = () => { clearInterval(growing); showHero(who(), bodyOf(save)); };

/** Grows in a few hard pops while the hero flexes, which suits the pixels better than a smooth morph. */
function grow(from: Physique, to: Physique, w: Who) {
  const steps = 5;
  let i = 0;
  turn = 0; flexUntil = performance.now() + 2600;
  clearInterval(growing);
  growing = window.setInterval(() => {
    i++; punch = 1;
    if (i === steps) burst.fire(0, 3.6, .8, lastReward?.targetMet ? ['#ffd467', '#fff0c0', '#e0483a', '#7fd4e2'] : ['#ffd467', '#fff0c0'], lastReward?.targetMet ? 1.25 : .8);
    showHero(w, Object.fromEntries(r.GROUPS.map(g => [g, mix(from[g], to[g], i / steps)])) as Physique);
    if (i === steps) clearInterval(growing);
  }, 280);
}

// Screens

function draw() {
  const t = now();
  const body: Record<Screen, () => string> = {
    welcome: () => ui.welcome(draft, draft.target, inSafari, portrait),
    home: () => ui.home(save!, t),
    checkin: () => ui.checkin(ticked),
    reward: () => ui.reward(lastReward!, save!, earned, fight),
    stats: () => ui.stats(save!),
    settings: () => ui.settings(save!, message, soundOn()),
    hold: () => ui.hold(save!, t),
    building: () => ui.building(save!, chosen!),
    relics: () => ui.relicsPage(save!, relic, picture),
    chest: () => ui.chest({ ...opened!, save: save! }, veiled),
    shop: () => ui.shop(save!, { section, look, decor, confirming, bought }, t, { look: lookPicture, relic: picture, decor: decorPicture }),
    wardrobe: () => ui.wardrobe(save!, look, lookPicture),
    character: () => ui.character(save!, portrait),
    gate: () => ui.gate(save!),
    fight: () => ui.fight(save!, fight!, settled),
    confirm: () => ui.confirmRestore(incoming!),
  };
  const tabs = ['home', 'hold', 'relics', 'stats', 'settings'].includes(screen);
  $('#cog').hidden = !tabs || screen === 'settings';
  $('#closet').hidden = screen !== 'home';
  const notice = message && screen !== 'settings' ? `<p class="notice" role="alert">${message}</p>` : '';
  panel.innerHTML = notice + body[screen]() + (tabs ? ui.nav(screen) : '')
    + (debug ? `<p class="debug">${r.dayKey(t)} <button type="button" data-act="skip">Skip a day</button></p>` : '');
  panel.scrollTop = 0;
  if (save && atHold()) updateHold();
  caption.textContent = screen === 'shop' ? 'The shop' : atGate() ? 'The gate' : atHold() ? 'The hold' : save ? `${nameOf(save)}, might ${r.might(r.xpTotals(save.log))}` : nameOf(draft);
  statusSeen = status();
}
/** What screens depend on besides taps: a new day, the undo window closing, and production. */
const status = () => save ? `${r.dayKey(now())} ${h.canUndoCheckIn(save, now())} ${h.total(h.pending(save, now()))}` : '';
let statusSeen = '';

function go(next: Screen) {
  const was = view(), dressed = dressing();
  screen = next; message = '';
  if (dressed || dressing()) { look = decor = null; section = 'looks'; bought = ''; confirming = false; turn = 0; syncHero(); }
  if (was !== view()) turn = 0;
  draw();
}

/** A damage number that jumps off the boss. */
function popup(text: string, delay: number) {
  const el = document.createElement('b');
  el.className = 'popup'; el.textContent = text; el.style.animationDelay = `${delay}s`; el.setAttribute('aria-hidden', 'true');
  el.addEventListener('animationend', () => el.remove());
  $('header').append(el);
}

function commit(next: r.Save): boolean {
  save = next;
  try { store(localStorage, KEY, next); return true; } catch {
    message = "Couldn't save on this device. Back up from Settings before closing the game.";
    return false;
  }
}

const actions: Record<string, () => void> = {
  begin() {
    commit(r.newSave(draft.hero, draft.target, now(), draft.sex));
    void navigator.storage?.persist?.().catch(() => false);
    screen = 'home'; draw();
  },
  train() { ticked = new Set(); go('checkin'); },
  cancel() { incoming = null; go(save ? (screen === 'confirm' ? 'settings' : 'home') : 'welcome'); },
  claim() {
    const before = save!, after = r.checkIn(before, [...ticked], now());
    if (after === before) return go('home');
    lastReward = r.rewardFor(before, after, now());
    message = '';
    earned = k.newlyEarned(before, after);
    commit(after);
    fight = foes.lastFight(after);
    play('grow'); if (lastReward.targetMet) play('target');
    grow(bodyOf(before), bodyOf(after), after);
    screen = 'reward'; draw();
  },
  home() { go('home'); },
  character() { go('character'); },
  chosen() { go('settings'); },
  gate() { cameFrom = 'home'; go('gate'); bossScene.show(foes.siege(save!.log).boss.id); },
  back() { go(cameFrom); },
  strike() {
    if (!fight) return go('home');
    go('fight'); clearInterval(growing); syncHero();
    flexUntil = 0; settled = false; draw();
    bossScene.show(fight.before.boss.id); bossScene.strike(fight.won, fight.relic);
    play('hit'); if (fight.won) play('fall');
    popup(`${fight.hit}`, HIT_AT);
    clearTimeout(settling);
    settling = window.setTimeout(() => { settled = true; if (screen === 'fight') draw(); }, (fight.won ? SPOILS_AT : 1.1) * 1000);
  },
  spoil() {
    const id = fight?.relic;
    if (!id || save!.equipped[q.relics()[id].slot] === id) return;
    message = ''; play('wear'); commit(q.toggleEquip(save!, id, now())); syncHero(); draw();
  },
  open() {
    opened = q.openChest(save!);
    if (!opened) return go('home');
    message = ''; commit(opened.save);
    chestScene.play(opened.kind, opened.relic, q.relics()[opened.relic].rarity);
    playChest(q.RARITIES.indexOf(q.relics()[opened.relic].rarity));
    screen = 'chest'; veiled = true; turn = 0; draw();
    clearTimeout(revealing);
    revealing = window.setTimeout(() => { veiled = false; if (screen === 'chest') draw(); }, REVEAL_AT * 1000);
  },
  wear() {
    const id = opened!.relic;
    if (save!.equipped[q.relics()[id].slot] === id) return;
    message = ''; play('wear'); commit(q.toggleEquip(save!, id, now())); syncHero(); draw();
  },
  toggle() { message = ''; play('wear'); commit(q.toggleEquip(save!, relic!, now())); syncHero(); draw(); },
  collect() { message = ''; play('collect'); commit(h.collect(save!, now())); draw(); },
  build() {
    const before = save!, after = h.build(before, chosen!, now());
    message = '';
    if (after !== before) { commit(after); play('build'); updateHold(chosen!); }
    draw();
  },
  shop() { go('shop'); },
  buy() { confirming = true; offered = relicOnShow()?.id ?? null; draw(); },
  unsure() { confirming = false; draw(); },
  pay() {
    // Monday came while the shop was open, so show the new relic instead of selling it unseen.
    if (section === 'relic' && relicOnShow()?.id !== offered) { confirming = false; syncHero(); return draw(); }
    const after = section === 'relic' ? d.buyRelic(save!, now()) : section === 'decor' ? d.buyDecor(save!, decor!) : k.buy(save!, look!);
    confirming = false; message = '';
    if (after !== save) {
      commit(after); play('buy');
      bought = { looks: "It's yours, and you're wearing it.", relic: "It's yours.", decor: "It's yours, and it's in place." }[section];
      punch = 1; turn = 0; if (section !== 'decor') flexUntil = performance.now() + 1500; }
    syncHero(); draw();
  },
  dress() { message = ''; bought = ''; play('wear'); commit(k.toggleLook(save!, look!)); syncHero(); draw(); },
  equip() { const w = relicOnShow(); if (!w) return; message = bought = ''; play('wear'); commit(q.toggleEquip(save!, w.id, now())); syncHero(); draw(); },
  pack() { message = bought = ''; commit(d.togglePacked(save!, decor!)); draw(); },
  leave() { chosen = null; go('hold'); },
  undo() { message = ''; fight = null; play('undo'); if (h.canUndoCheckIn(save!, now())) commit(r.undo(save!, now())); syncHero(); draw(); },
  async export() {
    const t = now(), stamped = { ...save!, backedUpAt: t };
    if (!await exportSave(stamped, r.dayKey(t))) return;
    message = '';
    if (commit({ ...save!, backedUpAt: t })) message = 'Backup made. Keep the file somewhere safe, such as iCloud Drive.';
    screen = 'settings'; draw();
  },
  import() { filePicker.value = ''; filePicker.click(); },
  restore() {
    message = '';
    if (commit(incoming!)) message = 'Backup restored.';
    incoming = null; screen = 'settings'; syncHero(); draw();
  },
  skip() { skipped++; localStorage.setItem('ironhold.debug.skipped', String(skipped)); if (screen === 'reward') screen = 'home'; draw(); },
};

panel.addEventListener('click', e => {
  const button = (e.target as HTMLElement).closest('button');
  if (!button) return;
  const { act, tab, hero: kind, sex, target, group, building, relic: tile, look: worn, show, section: part, decor: ornament, sound } = button.dataset;
  if (act) return actions[act]();
  if (tab) return go(tab as Screen);
  if (tile) { relic = tile as q.RelicId; draw(); return panel.querySelector<HTMLElement>(`[data-relic=${tile}]`)?.focus({ preventScroll: true }); }
  if (worn) {
    const id = worn as k.LookId;
    look = id; confirming = false; bought = ''; message = '';
    // The wardrobe is for changing clothes, so one tap is enough.
    if (screen === 'wardrobe' && k.hasLook(save!, id)) { play('wear'); commit(k.toggleLook(save!, id)); }
    turn = k.LOOKS[id].slot === 'back' ? 2.6 : 0;
    syncHero(); draw();
    return panel.querySelector<HTMLElement>(`[data-look=${id}]`)?.focus({ preventScroll: true });
  }
  if (sound) { setSound(sound === 'on'); play('collect'); draw(); return panel.querySelector<HTMLElement>(`[data-sound=${sound}]`)?.focus(); }
  if (part) {
    section = part as ui.Section; look = decor = null; confirming = false; bought = message = ''; turn = 0;
    syncHero(); draw();
    return panel.querySelector<HTMLElement>(`[data-section=${part}]`)?.focus({ preventScroll: true });
  }
  if (ornament) {
    decor = ornament as d.DecorId; confirming = false; bought = message = ''; turn = 0; draw();
    return panel.querySelector<HTMLElement>(`[data-decor=${ornament}]`)?.focus({ preventScroll: true });
  }
  if (show) {
    look = null; turn = 0; message = ''; commit(k.toggleRelicShown(save!, show as q.Slot)); syncHero(); draw();
    return panel.querySelector<HTMLElement>(`[data-show=${show}]`)?.focus({ preventScroll: true });
  }
  if (building) { chosen = building as h.BuildingId; return go('building'); }
  if (group) {
    // Updated in place so the buttons don't lose focus.
    const g = group as r.Group, on = !ticked.delete(g);
    if (on) ticked.add(g);
    play('tick');
    button.setAttribute('aria-pressed', String(on));
    panel.querySelector<HTMLButtonElement>('[data-act=claim]')!.disabled = !ticked.size;
    return;
  }
  const change = { ...(kind && { hero: kind as HeroKind }), ...(sex && { sex: sex as Sex }), ...(target && { target: Number(target) }) };
  message = '';
  if (save) commit({ ...save, ...change }); else draft = { ...draft, ...change };
  if (kind || sex) { play('wear'); turn = 0; }
  syncHero(); draw();
  panel.querySelector<HTMLElement>(kind ? `[data-hero=${kind}]` : sex ? `[data-sex=${sex}]` : `[data-target="${target}"]`)?.focus();
});

$('#closet').addEventListener('click', () => go('wardrobe'));
$('#cog').addEventListener('click', () => go('settings'));
filePicker.addEventListener('change', async () => {
  const f = filePicker.files?.[0];
  if (!f) return;
  try { incoming = parseSave(await f.text()); screen = 'confirm'; message = ''; } catch (e) { message = (e as Error).message; }
  draw();
});
// Another tab changed the save: pick it up rather than overwrite it later.
addEventListener('storage', e => {
  if (e.key !== KEY) return;
  try { save = load(localStorage, KEY).save; } catch { return; }
  screen = save ? 'home' : 'welcome'; syncHero(); draw();
});
const tick = () => { if ((screen === 'home' || screen === 'hold') && status() !== statusSeen) draw(); };
setInterval(tick, 5000);
document.addEventListener('visibilitychange', tick);

// View

let dragX: number | null = null, dragged = 0;
canvas.addEventListener('pointerdown', e => { dragX = e.clientX; dragged = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (dragX === null) return;
  const dx = e.clientX - dragX;
  dragX = e.clientX; dragged += Math.abs(dx); turn += dx * .01;
  if (atHold() || atGate()) turn = clamp(turn, -.6, .6); // any further and the trees get in the way
});
canvas.addEventListener('pointerup', e => {
  dragX = null;
  if (dragged > 6 || screen === 'shop' || !(atHold() || screen === 'home')) return;
  const box = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
  const tap = new THREE.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2);
  ray.setFromCamera(tap, stage.camera);
  if (screen === 'home') { if (hero && ray.intersectObject(hero.root, true).length) go('wardrobe'); return; }
  const hit = holdScene.pick(ray, tap, stage.camera, box.width, box.height);
  if (hit === 'shop') go('shop'); else if (hit === 'boss') { cameFrom = 'hold'; go('gate'); bossScene.show(foes.siege(save!.log).boss.id); } else if (hit) { chosen = hit; go('building'); }
});
canvas.addEventListener('pointercancel', () => { dragX = null; });
// The title's top padding includes the notch, which CSS knows and we don't.
const fit = () => { stage.resize(); topInset = parseFloat(getComputedStyle($('header')).paddingTop) || 12; };
new ResizeObserver(fit).observe(canvas);

let last = 0, spin = 0, lastView = '', topInset = 12;
/** Where to look when trying something on. */
const HEAD: Shot = { x: 0, y: 5.45, z: 0, w: 2.6, h: 3, pitch: 0 };
const CLOSE: Record<k.LookSlot, Shot> = {
  hat: { ...HEAD, y: 5.75, h: 3.1 }, face: { ...HEAD, y: 5.3, h: 2 }, beard: { ...HEAD, y: 5.2, h: 2.4 }, fur: { x: 0, y: 4, z: 0, w: 4.2, h: 4.8, pitch: 0 },
  back: { x: 0, y: 3.4, z: 0, w: 4.6, h: 5.8, pitch: 0 }, outfit: { x: 0, y: 1.9, z: 0, w: 3.4, h: 3.4, pitch: 0 }, belt: { x: 0, y: 2.6, z: 0, w: 2.8, h: 2.2, pitch: 0 },
  hands: { x: 0, y: 2.7, z: 0, w: 4.4, h: 2.8, pitch: 0 }, pet: { x: -.3, y: 3.1, z: 0, w: 5, h: 6.6, pitch: 0 },
};
const RELIC_CLOSE: Record<q.Slot, Shot> = { head: { ...CLOSE.hat, h: 3.6 }, hand: { x: .4, y: 3.12, z: 0, w: 4.9, h: 6.6, pitch: 0 }, charm: CLOSE.belt };
const shot: Shot = { x: 0, y: 3.12, z: 0, w: 4.9, h: 6.6, pitch: 0 };
function frame(ms: number) {
  requestAnimationFrame(frame);
  if (!hero || ms - last < 30) return; // ~30fps suits the style and saves battery
  const dt = Math.min(.1, (ms - last) / 1000); last = ms;
  flex = clamp(flex + (ms < flexUntil ? dt : -dt) * 4);
  punch = Math.max(0, punch - dt * 5);
  const at = view();
  hero.animate(ms / 1000, flex * flex * (3 - 2 * flex), at === 'gate' ? bossScene.swing : 0);
  burst.animate(dt);
  bossScene.root.visible = at === 'gate';
  if (at === 'gate') bossScene.animate(ms / 1000, dt);
  const hold = at === 'hold', size = hold ? .42 : 1;
  hero.root.visible = at !== 'chest';
  chestScene.root.visible = at === 'chest';
  if (at === 'chest') chestScene.animate(ms / 1000, dt);
  shopCart.root.visible = screen === 'shop' && !hold;
  if (screen === 'shop') shopCart.animate(ms / 1000);
  holdScene.root.visible = hold;
  if (hold) holdScene.animate(ms / 1000, dt);
  hero.root.scale.set(size * (1 + punch * .05), size * (1 + punch * .025), size * (1 + punch * .05));
  const same = at === lastView;
  spin = same ? mix(spin, turn, .3) : turn;
  // In the hold the hero stands by the fire and turns with everything else.
  holdScene.root.rotation.y = spin;
  hero.root.rotation.y = hold ? spin + .35 : spin;
  if (hold) hero.root.position.set(.95, .04, 1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin); 
  else if (at === 'gate') { hero.root.position.set(-1.95 + bossScene.lunge * .9, 0, .5).applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin); hero.root.rotation.y = spin + .85; bossScene.root.rotation.y = spin; }
  else hero.root.position.set(0, 0, 0);

  chestScene.root.rotation.y = spin;

  // A raised weapon needs headroom.
  const lift = Math.max(holding ? flex * 1.5 : 0, tall ? .9 : 0);
  let want: Shot = at === 'chest' ? chestScene.shot : at === 'gate' ? bossScene.shot : hold ? holdScene.shot(screen === 'building' ? chosen : screen === 'shop' ? decor : null)
    : dressing() && look && flex < .1 ? CLOSE[k.LOOKS[look].slot] : showing && flex < .1 ? RELIC_CLOSE[showing] : { x: 0, y: 3.12 + lift / 2, z: 0, w: 4.9 + flex * .9, h: 6.6 + flex * .3 + lift, pitch: 0 };
  if (hold) { const p = new THREE.Vector3(want.x, want.y, want.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin); want = { ...want, x: p.x, z: p.z }; }
  // Glide between shots, but cut when switching scene.
  const pace = same ? .22 : 1;
  for (const key of Object.keys(shot) as (keyof Shot)[]) shot[key] = mix(shot[key], want[key], pace);
  lastView = at;
  stage.frame(shot, topInset + (hold ? 34 : 6), 10);
  stage.render(ms / 1000);
}

if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js', { updateViaCache: 'none' }).catch(() => undefined);

syncHero(); draw(); fit();
requestAnimationFrame(frame);
