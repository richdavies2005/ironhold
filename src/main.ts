import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/new-rocker/latin.css';
import './style.css';
import * as h from './game/hold';
import * as q from './game/relics';
import * as r from './game/rules';
import { exportSave, load, parseSave, store } from './save';
import { buildHero, type Hero, type Physique } from './scene/hero';
import { clamp, dispose, mix } from './scene/lowpoly';
import * as THREE from 'three';
import { ChestScene, RARITY_COLOR, REVEAL_AT } from './scene/chest';
import { HoldScene } from './scene/holdscene';
import { relicDisplay } from './scene/relicmodels';
import { Stage, type Shot } from './scene/stage';
import * as ui from './ui/screens';

type Screen = 'welcome' | 'home' | 'checkin' | 'reward' | 'stats' | 'settings' | 'confirm' | 'hold' | 'building' | 'relics' | 'chest';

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
let draft: { hero: r.HeroKind; target: number } = { hero: 'bram', target: 3 };
let ticked = new Set<r.Group>();
let lastReward: r.Reward | null = null;
let incoming: r.Save | null = null;
let chosen: h.BuildingId | null = null;
let relic: q.RelicId | null = null;
let opened: q.Opened | null = null, veiled = false, revealing = 0;

// Hero

const bodyOf = (s: r.Save | null): Physique => {
  const xp = r.xpTotals(s?.log ?? []);
  return Object.fromEntries(r.GROUPS.map(g => [g, r.sizeFor(r.levelFor(xp[g]))])) as Physique;
};
let hero: Hero | undefined, shown = '';
const holdScene = new HoldScene();
const chestScene = new ChestScene();
stage.scene.add(holdScene.root, chestScene.root);
const atHold = () => screen === 'hold' || screen === 'building';
const view = () => (atHold() ? 'hold' : screen === 'chest' ? 'chest' : 'hero');

const pictures = new Map<q.RelicId, string>();
function picture(id: q.RelicId): string {
  if (!pictures.has(id)) {
    const o = relicDisplay(id);
    pictures.set(id, stage.icon(o, RARITY_COLOR[q.relics()[id].rarity]));
    dispose(o);
  }
  return pictures.get(id)!;
}
let turn = 0, flex = 0, flexUntil = 0, punch = 0, growing = 0;

function showHero(kind: r.HeroKind, body: Physique) {
  const gear = save?.equipped ?? q.nothingEquipped(), id = kind + JSON.stringify([body, gear]);
  if (id === shown) return;
  shown = id;
  if (hero) dispose(hero.root);
  hero = buildHero(kind, body, gear);
  stage.scene.add(hero.root);
}
const syncHero = () => { clearInterval(growing); showHero(save?.hero ?? draft.hero, bodyOf(save)); };

/** Grows in a few hard pops while the hero flexes, which suits the pixels better than a smooth morph. */
function grow(from: Physique, to: Physique, kind: r.HeroKind) {
  const steps = 5;
  let i = 0;
  turn = 0; flexUntil = performance.now() + 2600;
  clearInterval(growing);
  growing = window.setInterval(() => {
    i++; punch = 1;
    showHero(kind, Object.fromEntries(r.GROUPS.map(g => [g, mix(from[g], to[g], i / steps)])) as Physique);
    if (i === steps) clearInterval(growing);
  }, 280);
}

// Screens

function draw() {
  const t = now();
  const body: Record<Screen, () => string> = {
    welcome: () => ui.welcome(draft.hero, draft.target, inSafari),
    home: () => ui.home(save!, t),
    checkin: () => ui.checkin(ticked),
    reward: () => ui.reward(lastReward!, save!),
    stats: () => ui.stats(save!),
    settings: () => ui.settings(save!, message),
    hold: () => ui.hold(save!, t),
    building: () => ui.building(save!, chosen!),
    relics: () => ui.relicsPage(save!, relic, picture),
    chest: () => ui.chest({ ...opened!, save: save! }, veiled),
    confirm: () => ui.confirmRestore(incoming!),
  };
  const tabs = ['home', 'hold', 'relics', 'stats', 'settings'].includes(screen);
  $('#cog').hidden = !tabs || screen === 'settings';
  const notice = message && screen !== 'settings' ? `<p class="notice" role="alert">${message}</p>` : '';
  panel.innerHTML = notice + body[screen]() + (tabs ? ui.nav(screen) : '')
    + (debug ? `<p class="debug">${r.dayKey(t)} <button type="button" data-act="skip">Skip a day</button></p>` : '');
  panel.scrollTop = 0;
  if (save && atHold()) holdScene.update(save.hold.tiers, h.trophies(save));
  const kind = save?.hero ?? draft.hero;
  caption.textContent = atHold() ? 'The hold' : save ? `${ui.HERO_NAMES[kind]}, might ${r.might(r.xpTotals(save.log))}` : ui.HERO_NAMES[kind];
  statusSeen = status();
}
/** What screens depend on besides taps: a new day, the undo window closing, and production. */
const status = () => save ? `${r.dayKey(now())} ${h.canUndoCheckIn(save, now())} ${h.total(h.pending(save, now()))}` : '';
let statusSeen = '';

function go(next: Screen) {
  const was = view();
  screen = next; if (was !== view()) turn = 0; message = ''; draw(); }

function commit(next: r.Save): boolean {
  save = next;
  try { store(localStorage, KEY, next); return true; } catch {
    message = "Couldn't save on this device. Back up from Settings before closing the game.";
    return false;
  }
}

const actions: Record<string, () => void> = {
  begin() {
    commit(r.newSave(draft.hero, draft.target, now()));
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
    commit(after);
    grow(bodyOf(before), bodyOf(after), after.hero);
    screen = 'reward'; draw();
  },
  home() { go('home'); },
  open() {
    opened = q.openChest(save!);
    if (!opened) return go('home');
    message = ''; commit(opened.save);
    chestScene.play(opened.kind, opened.relic, q.relics()[opened.relic].rarity);
    screen = 'chest'; veiled = true; turn = 0; draw();
    clearTimeout(revealing);
    revealing = window.setTimeout(() => { veiled = false; if (screen === 'chest') draw(); }, REVEAL_AT * 1000);
  },
  wear() {
    const id = opened!.relic;
    if (save!.equipped[q.relics()[id].slot] === id) return;
    message = ''; commit(q.toggleEquip(save!, id, now())); syncHero(); draw();
  },
  toggle() { message = ''; commit(q.toggleEquip(save!, relic!, now())); syncHero(); draw(); },
  collect() { message = ''; commit(h.collect(save!, now())); draw(); },
  build() {
    const before = save!, after = h.build(before, chosen!, now());
    message = '';
    if (after !== before) { commit(after); holdScene.update(after.hold.tiers, h.trophies(after), chosen!); }
    draw();
  },
  leave() { chosen = null; go('hold'); },
  undo() { message = ''; if (h.canUndoCheckIn(save!, now())) commit(r.undo(save!, now())); syncHero(); draw(); },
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
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  const { act, tab, hero: kind, target, group, building, relic: tile } = b.dataset;
  if (act) return actions[act]();
  if (tab) return go(tab as Screen);
  if (tile) { relic = tile as q.RelicId; draw(); return panel.querySelector<HTMLElement>(`[data-relic=${tile}]`)?.focus({ preventScroll: true }); }
  if (building) { chosen = building as h.BuildingId; return go('building'); }
  if (group) {
    // Updated in place so the buttons don't lose focus.
    const g = group as r.Group, on = !ticked.delete(g);
    if (on) ticked.add(g);
    b.setAttribute('aria-pressed', String(on));
    panel.querySelector<HTMLButtonElement>('[data-act=claim]')!.disabled = !ticked.size;
    return;
  }
  const change = { ...(kind && { hero: kind as r.HeroKind }), ...(target && { target: Number(target) }) };
  message = '';
  if (save) commit({ ...save, ...change }); else draft = { ...draft, ...change };
  syncHero(); draw();
  panel.querySelector<HTMLElement>(kind ? `[data-hero=${kind}]` : `[data-target="${target}"]`)?.focus();
});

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
  if (atHold()) turn = clamp(turn, -.6, .6); // any further and the trees get in the way
});
canvas.addEventListener('pointerup', e => {
  dragX = null;
  if (dragged > 6 || !atHold()) return;
  const box = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
  const tap = new THREE.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2);
  ray.setFromCamera(tap, stage.camera);
  const hit = holdScene.pick(ray, tap, stage.camera, box.width, box.height);
  if (hit) { chosen = hit; go('building'); }
});
canvas.addEventListener('pointercancel', () => { dragX = null; });
// The title's top padding includes the notch, which CSS knows and we don't.
const fit = () => { stage.resize(); topInset = parseFloat(getComputedStyle($('header')).paddingTop) || 12; };
new ResizeObserver(fit).observe(canvas);

let last = 0, spin = 0, lastView = '', topInset = 12;
const shot: Shot = { x: 0, y: 3.12, z: 0, w: 4.9, h: 6.6, pitch: 0 };
function frame(ms: number) {
  requestAnimationFrame(frame);
  if (!hero || ms - last < 30) return; // ~30fps suits the style and saves battery
  const dt = Math.min(.1, (ms - last) / 1000); last = ms;
  flex = clamp(flex + (ms < flexUntil ? dt : -dt) * 4);
  punch = Math.max(0, punch - dt * 5);
  hero.animate(ms / 1000, flex * flex * (3 - 2 * flex));
  const at = view(), hold = at === 'hold', k = hold ? .42 : 1;
  hero.root.visible = at !== 'chest';
  chestScene.root.visible = at === 'chest';
  if (at === 'chest') chestScene.animate(ms / 1000, dt);
  holdScene.root.visible = hold;
  if (hold) holdScene.animate(ms / 1000, dt);
  hero.root.scale.set(k * (1 + punch * .05), k * (1 + punch * .025), k * (1 + punch * .05));
  const same = at === lastView;
  spin = same ? mix(spin, turn, .3) : turn;
  // In the hold the hero stands by the fire and turns with everything else.
  holdScene.root.rotation.y = spin;
  hero.root.rotation.y = hold ? spin + .35 : spin;
  if (hold) hero.root.position.set(.95, .04, 1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin); else hero.root.position.set(0, 0, 0);

  chestScene.root.rotation.y = spin;

  // A raised weapon needs headroom.
  const lift = save?.equipped.hand ? flex * 1.5 : 0;
  let want: Shot = at === 'chest' ? chestScene.shot : hold ? holdScene.shot(screen === 'building' ? chosen : null)
    : { x: 0, y: 3.12 + lift / 2, z: 0, w: 4.9 + flex * .9, h: 6.6 + flex * .3 + lift, pitch: 0 };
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
