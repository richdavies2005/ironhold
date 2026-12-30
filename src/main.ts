import '@fontsource/jacquard-12';
import '@fontsource/pixelify-sans';
import './style.css';
import * as r from './game/rules';
import { exportSave, load, parseSave, store } from './save';
import { buildHero, type Hero, type Physique } from './scene/hero';
import { clamp, dispose, mix } from './scene/lowpoly';
import { Stage } from './scene/stage';
import * as ui from './ui/screens';

type Screen = 'welcome' | 'home' | 'checkin' | 'reward' | 'stats' | 'settings' | 'confirm';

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

// Hero

const bodyOf = (s: r.Save | null): Physique => {
  const xp = r.xpTotals(s?.log ?? []);
  return Object.fromEntries(r.GROUPS.map(g => [g, r.sizeFor(r.levelFor(xp[g]))])) as Physique;
};
let hero: Hero | undefined, shown = '';
let turn = 0, flex = 0, flexUntil = 0, punch = 0, growing = 0;

function showHero(kind: r.HeroKind, body: Physique) {
  const id = kind + JSON.stringify(body);
  if (id === shown) return;
  shown = id;
  const facing = hero?.root.rotation.y ?? 0;
  if (hero) dispose(hero.root);
  hero = buildHero(kind, body);
  hero.root.rotation.y = facing;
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
    reward: () => ui.reward(lastReward!),
    stats: () => ui.stats(save!),
    settings: () => ui.settings(save!, message),
    confirm: () => ui.confirmRestore(incoming!),
  };
  const tabs = ['home', 'stats', 'settings'].includes(screen);
  const notice = message && screen !== 'settings' ? `<p class="notice" role="alert">${message}</p>` : '';
  panel.innerHTML = notice + body[screen]() + (tabs ? ui.nav(screen) : '')
    + (debug ? `<p class="debug">${r.dayKey(t)} <button type="button" data-act="skip">Skip a day</button></p>` : '');
  panel.dataset.screen = screen;
  const kind = save?.hero ?? draft.hero;
  caption.textContent = save ? `${ui.HERO_NAMES[kind]}, might ${r.might(r.xpTotals(save.log))}` : ui.HERO_NAMES[kind];
  statusSeen = status();
}
/** What the home screen depends on besides taps: the day turning over and the undo window closing. */
const status = () => save ? `${r.dayKey(now())} ${r.canUndo(save, now())}` : '';
let statusSeen = '';

function go(next: Screen) { screen = next; message = ''; draw(); }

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
  undo() { message = ''; commit(r.undo(save!, now())); syncHero(); draw(); },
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
  const { act, tab, hero: kind, target, group } = b.dataset;
  if (act) return actions[act]();
  if (tab) return go(tab as Screen);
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
const tick = () => { if (screen === 'home' && status() !== statusSeen) draw(); };
setInterval(tick, 5000);
document.addEventListener('visibilitychange', tick);

// View

let dragX: number | null = null;
canvas.addEventListener('pointerdown', e => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (dragX !== null) { turn += (e.clientX - dragX) * .01; dragX = e.clientX; } });
for (const ev of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(ev, () => { dragX = null; });
new ResizeObserver(() => stage.resize()).observe(canvas);

let last = 0;
function frame(ms: number) {
  requestAnimationFrame(frame);
  if (!hero || ms - last < 30) return; // ~30fps suits the style and saves battery
  const dt = Math.min(.1, (ms - last) / 1000); last = ms;
  flex = clamp(flex + (ms < flexUntil ? dt : -dt) * 4);
  punch = Math.max(0, punch - dt * 5);
  hero.animate(ms / 1000, flex * flex * (3 - 2 * flex));
  hero.root.scale.set(1 + punch * .05, 1 + punch * .025, 1 + punch * .05);
  hero.root.rotation.y = mix(hero.root.rotation.y, turn, .3);
  // Narrow screens need the camera further back to keep the arms in frame.
  const fit = Math.max(1, .78 / stage.camera.aspect);
  stage.camera.position.set(0, 3.2, (12.4 + flex * 2.2) * fit);
  stage.camera.lookAt(-.12, 3.12, 0);
  stage.render(ms / 1000);
}

if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js', { updateViaCache: 'none' }).catch(() => undefined);

syncHero(); draw(); stage.resize();
requestAnimationFrame(frame);
