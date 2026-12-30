import * as THREE from 'three';
import type { BossId } from '../game/bosses';
import { box, flat, loft, mesh, painted } from './lowpoly';
import { cyl, gem, horn, lit, ring, turned } from './relicmodels';

/** Bosses stand on the ground facing +z, a little taller than the hero. */
export interface BossModel { root: THREE.Group; animate(time: number): void }

const sides = (f: (s: number) => THREE.Object3D) => [f(-1), f(1)];
const ico = (r: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.IcosahedronGeometry(r, 0), m, x, y, z);
const cone = (r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, n = 5) => mesh(new THREE.ConeGeometry(r, h, n), m, x, y, z);
const part = (x: number, y: number, z: number, ...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(...o); return g; };
const mottle = (ramp: string[]) => painted(ramp, (x, y, _f, px, py) => .42 + .22 * y - .12 * Math.abs(x) + ((px * 13 + py * 7) % 11 === 0 ? .28 : 0), 64, 48);
const rootOf = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

function mossjaw(): BossModel {
  const skin = mottle(['#24382c', '#3a5a3f', '#547a4c', '#7a9c5c', '#a6bd76']), moss = [flat('#5f8a3a'), flat('#7fa84a')], bone = flat('#e6dcc2'), hide = flat('#5a3520'), dark = flat('#1b1820');
  const jaw = part(0, -.25, .15, mesh(loft([{ y: -.35, w: .7, d: .55, z: .1 }, { y: .1, w: .95, d: .72, z: .12 }, { y: .22, w: .85, d: .6, z: .1 }], 9), skin), ...sides(s => cone(.15, .75, bone, s * .55, .5, .62)), ...sides(s => cone(.09, .32, bone, s * .22, .32, .74)));
  const head = part(0, 4.75, .75, mesh(loft([{ y: 0, w: .8, d: .62 }, { y: .45, w: .68, d: .58 }, { y: .85, w: .36, d: .4 }], 9), skin), jaw, ...sides(s => box(.16, .13, .06, lit('#ffd467'), s * .27, .42, .56)), box(.95, .14, .2, flat('#3a5a3f'), 0, .58, .52), ico(.2, flat('#7a9c5c'), 0, .22, .68), ...sides(s => turned(cone(.17, .7, skin, s * .9, .4, 0), 0, 0, -s * 1.2)), ico(.36, moss[0], .05, .95, -.05), ico(.24, moss[1], -.3, .84, 0));
  const arm = (s: number) => part(s * 1.55, 4.1, .1, mesh(loft([{ y: -3, w: .42, d: .42 }, { y: -2.1, w: .52, d: .5 }, { y: -1.4, w: .32, d: .34 }, { y: -.5, w: .46, d: .46 }, { y: .2, w: .52, d: .5 }], 8), skin), box(.72, .62, .6, skin, 0, -3.2, .05), ico(.62, moss[0], s * .1, .3, 0), ico(.4, moss[1], s * .45, .1, .2));
  const l = arm(-1), r = arm(1);
  const club = turned(rootOf(cyl(.14, .3, 2.6, flat('#6b4527'), 0, 1, 0), ...[0, 1, 2, 3, 4].map(i => turned(cone(.1, .36, bone, Math.sin(i * 2.5) * .28, 1.5 + (i % 3) * .3, Math.cos(i * 2.5) * .28), Math.cos(i * 2.5) * 1.5, 0, -Math.sin(i * 2.5) * 1.5))), .9, 0, 0);
  club.position.set(0, -3.2, .1); r.add(club);
  const root = rootOf(mesh(loft([{ y: 1.3, w: 1.15, d: .9 }, { y: 2.3, w: 1.45, d: 1.15, f: .25 }, { y: 3.4, w: 1.5, d: 1.05 }, { y: 4.4, w: 1.15, d: .85 }, { y: 4.9, w: .5, d: .5, z: .2 }], 12), skin),
    mesh(loft([{ y: .95, w: 1.2, d: .95 }, { y: 1.75, w: 1.3, d: 1.05 }], 12), hide), cyl(1.32, 1.32, .16, flat('#c9a56a'), 0, 1.78, 0, 12), ...sides(s => mesh(loft([{ y: .1, w: .42, d: .5 }, { y: 1.3, w: .55, d: .55 }], 8), skin, s * .62)), ...sides(s => box(.85, .3, 1.1, skin, s * .64, .15, .2)), ...sides(s => cone(.1, .24, dark, s * .64, .2, .82)), l, r, head);
  return { root, animate(t) { head.rotation.z = Math.sin(t * .9) * .07; jaw.position.y = -.25 + Math.sin(t * 1.7) * .05; l.rotation.z = -.12 + Math.sin(t) * .04; r.rotation.z = .12 - Math.sin(t) * .04; l.rotation.x = Math.sin(t * .8) * .08; } };
}

function rust(): BossModel {
  const iron = mottle(['#2b2320', '#4e3a30', '#7a5138', '#9c6a42', '#b98a5e']), steel = flat('#6a6f78'), dark = flat('#17131a'), gold = flat('#b88a22'), glow = lit('#7fe0ff'), cloth = flat('#2f3a5c');
  const head = part(0, 5.2, 0, mesh(loft([{ y: 0, w: .5, d: .5 }, { y: .5, w: .62, d: .62 }, { y: 1, w: .5, d: .52 }, { y: 1.3, w: .12, d: .16 }], 8), iron), box(.86, .13, .1, dark, 0, .58, .58), ...sides(s => box(.16, .07, .06, glow, s * .2, .58, .63)), box(.09, .9, .1, gold, 0, .55, .62), ...[0, 1, 2, 3].map(i => cone(.14, .7, flat('#7c2430'), 0, 1.45 - i * .2, -.15 - i * .2, 4)));
  const arm = (s: number, ...o: THREE.Object3D[]) => part(s * 1.35, 4.5, 0, mesh(loft([{ y: -.35, w: .7, d: .7 }, { y: .15, w: .75, d: .72 }, { y: .5, w: .35, d: .4 }], 7), iron), cone(.13, .55, gold, s * .25, .7, 0), cyl(.2, .2, 1, dark, 0, -.8, 0), mesh(loft([{ y: -2.25, w: .32, d: .34 }, { y: -1.2, w: .42, d: .42 }], 7), iron), box(.5, .5, .5, steel, 0, -2.45, 0), ...o);
  const sword = turned(rootOf(box(.36, 3.5, .1, steel, 0, -2.1, 0), cone(.18, .5, steel, 0, -4.05, 0, 4), box(1.2, .16, .2, gold, 0, -.3, 0), cyl(.09, .09, .7, flat('#5a3520'), 0, .1, 0), ico(.17, gold, 0, .5, 0)), Math.PI, 0, 0);
  sword.position.set(0, -2.45, .3); sword.rotation.x = -Math.PI * .86;
  const l = arm(-1), r = arm(1, sword);
  const root = rootOf(mesh(loft([{ y: 2.4, w: .62, d: .5 }, { y: 3.2, w: .8, d: .65 }, { y: 4.2, w: 1.15, d: .82, f: .12 }, { y: 4.9, w: .75, d: .6 }, { y: 5.2, w: .4, d: .4 }], 9), iron), box(.12, 1.8, .1, gold, 0, 3.9, .88), mesh(loft([{ y: 1.7, w: 1.05, d: .85 }, { y: 2.5, w: .7, d: .55 }], 7), iron), box(1.5, .24, 1.2, flat('#3a2419'), 0, 2.55, 0),
    ...sides(s => mesh(loft([{ y: .2, w: .3, d: .32 }, { y: 1, w: .4, d: .42 }, { y: 1.2, w: .32, d: .34 }, { y: 2.2, w: .46, d: .46 }], 7), iron, s * .52)), ...sides(s => box(.6, .3, 1, steel, s * .52, .15, .18)), ...sides(s => ico(.26, gold, s * .52, 1.15, .3)),
    ...[-2, -1, 0, 1, 2].map(i => turned(box(.44, 3.1 - Math.abs(i) * .25 - (i & 1) * .3, .06, cloth, i * .4, 3.1, -.85 - (i & 1) * .08), .14, 0, i * .04)), l, r, head);
  return { root, animate(t) { head.position.y = 5.2 + Math.sin(t * 1.4) * .07; head.rotation.y = Math.sin(t * .6) * .3; l.rotation.z = -.14; r.rotation.z = .14; r.rotation.x = -.2 + Math.sin(t * .9) * .06; glow.color.setRGB(.4 + Math.sin(t * 5) * .12, .85, 1); } };
}

function bristle(): BossModel {
  const hide = mottle(['#241812', '#432c20', '#64442e', '#86603f', '#a98054']), dark = flat('#241812'), bone = flat('#f1e7cd'), pink = flat('#c9707c'), gold = flat('#ffd467', { emissive: '#4a3006' });
  const body = turned(mesh(loft([{ y: -2.1, w: .7, d: .8 }, { y: -1.4, w: 1.25, d: 1.3 }, { y: -.2, w: 1.35, d: 1.45 }, { y: .9, w: 1.4, d: 1.6 }, { y: 1.6, w: .95, d: 1.15 }], 11), hide), Math.PI / 2, 0, 0);
  body.position.set(0, 2.75, -.7);
  const head = part(0, 3, 1.35, turned(mesh(loft([{ y: 0, w: .95, d: 1 }, { y: .7, w: .75, d: .75 }, { y: 1.4, w: .42, d: .42 }], 9), hide), Math.PI / 2, 0, 0), turned(cyl(.42, .4, .2, pink, 0, 0, 1.48, 8), Math.PI / 2, 0, 0), ...sides(s => box(.12, .18, .05, dark, s * .15, .02, 1.6)), ...sides(s => horn([[s * .42, -.3, 1], [s * .85, -.2, 1.3], [s * .95, .3, 1.42], [s * .75, .75, 1.35]], .17, bone)),
    ...sides(s => box(.15, .15, .08, lit('#ff6a3c'), s * .42, .52, .68)), ...sides(s => turned(box(.5, .12, .1, dark, s * .42, .68, .66), 0, 0, s * .3)), ...sides(s => turned(cone(.28, .7, hide, s * .72, 1, .1, 4), 0, 0, -s * .5)),
    cyl(.4, .46, .24, gold, 0, 1.12, .25, 8), ...[0, 1, 2, 3, 4, 5].map(i => cone(.11, .36, gold, Math.sin(i * 1.047) * .42, 1.4, .25 + Math.cos(i * 1.047) * .42, 4)), gem(.12, lit('#e0483a'), 0, 1.14, .74));
  const tail = part(0, 3.2, -2.75, ring(.24, .06, pink));
  const root = rootOf(body, head, tail, ...Array.from({ length: 13 }, (_, i) => turned(cone(.17, .85 + (i % 3) * .15, dark, (i % 2 ? .18 : -.18), 4.15 + Math.sin(i / 12 * Math.PI) * .28, 1 - i * .3, 4), -.55, 0, i % 2 ? -.2 : .2)),
    ...[-1, 1].flatMap(s => [.75, -1.9].map(z => mesh(loft([{ y: .25, w: .26, d: .3 }, { y: 1.1, w: .34, d: .4 }, { y: 2, w: .55, d: .62 }], 7), hide, s * .8, 0, z))), ...[-1, 1].flatMap(s => [.8, -1.85].map(z => box(.55, .28, .65, dark, s * .8, .14, z))));
  return { root, animate(t) { head.rotation.x = Math.sin(t * 1.2) * .07; head.rotation.y = Math.sin(t * .7) * .13; tail.rotation.z = Math.sin(t * 5) * .4; body.scale.x = 1 + Math.sin(t * 1.8) * .015; } };
}

function cinder(): BossModel {
  const rock = [flat('#3a3540'), flat('#4a4450'), flat('#5b5460')], hot = lit('#ff7a2a'), core = lit('#ffd467');
  const chunk = (r: number, i: number, x: number, y: number, z: number, sy = 1) => { const m = mesh(new THREE.DodecahedronGeometry(r, 0), rock[i % 3], x, y, z); m.scale.y = sy; m.rotation.set(i, i * 2, i * .7); return m; };
  const crack = (x: number, y: number, z: number, h: number, a: number) => turned(box(.09, h, .09, hot, x, y, z), 0, 0, a);
  const head = part(0, 5.1, .45, chunk(.72, 1, 0, .2, 0, .85), box(.24, .14, .08, core, -.26, .25, .68), box(.24, .14, .08, core, .26, .25, .68), box(.6, .1, .08, hot, 0, -.12, .68), cone(.18, .7, hot, -.2, .95, -.1), cone(.22, .95, core, .12, 1.05, -.1), cone(.16, .6, hot, .38, .85, -.05));
  const arm = (s: number) => part(s * 1.75, 4.2, 0, chunk(.8, 2 + s, 0, 0, 0), ico(.36, hot, 0, -.75, 0), chunk(.6, 4, s * .1, -1.4, .1, 1.2), ico(.28, hot, s * .1, -2.05, .15), chunk(.78, 5 + s, s * .1, -2.7, .25), crack(s * .1, .1, .78, .6, .5), crack(s * .1, -2.7, 1, .7, -.6));
  const l = arm(-1), r = arm(1), heart = ico(.42, core, 0, 3.6, 1.05);
  const root = rootOf(chunk(1.6, 1, 0, 3.7, 0, .95), chunk(1.15, 2, 0, 2.3, 0, .8), heart, crack(-.6, 3.9, 1.28, 1, .5), crack(.62, 3.5, 1.28, 1.1, -.4), crack(.3, 4.4, 1.2, .7, .9), crack(-.3, 2.7, 1.12, .8, -.7),
    ...sides(s => ico(.4, hot, s * .65, 1.65, 0)), ...sides(s => chunk(.72, 3 + s, s * .75, 1, 0, 1.15)), ...sides(s => chunk(.65, 6 + s, s * .8, .4, .25, .65)), l, r, head);
  return { root, animate(t) { const k = .8 + Math.sin(t * 3) * .2; hot.color.setRGB(1, .3 * k + .1, .08); heart.scale.setScalar(.85 + k * .25); head.position.y = 5.1 + Math.sin(t * 1.3) * .08; l.rotation.x = Math.sin(t) * .1; r.rotation.x = -Math.sin(t) * .1; } };
}

function stag(): BossModel {
  const pale = mottle(['#5d6b80', '#8b9bb0', '#b6c4d2', '#d8e2ea', '#f6fbff']), bone = flat('#f6ead2'), ghost = lit('#9ff0ff'), dark = flat('#1b2436');
  const body = turned(mesh(loft([{ y: -1.8, w: .5, d: .6 }, { y: -1, w: .82, d: .9 }, { y: .2, w: .78, d: .88 }, { y: 1.1, w: .9, d: 1.1 }, { y: 1.6, w: .5, d: .7 }], 10), pale), Math.PI / 2, 0, 0);
  body.position.set(0, 3.1, -.6);
  const antler = (s: number) => [horn([[s * .2, .55, 0], [s * .7, 1.1, -.1], [s * 1.35, 1.6, 0], [s * 1.5, 2.4, .1]], .14, bone), horn([[s * .7, 1.1, -.1], [s * .6, 1.7, .1], [s * .75, 2.2, .15]], .09, bone), horn([[s * 1.35, 1.6, 0], [s * 1.95, 1.8, .1], [s * 2.1, 2.2, .15]], .08, bone), horn([[s * 1, 1.35, 0], [s * 1.1, 1.95, .2]], .08, bone)];
  const head = part(0, 5.15, 1.55, mesh(loft([{ y: -.2, w: .3, d: .32 }, { y: .3, w: .42, d: .42 }, { y: .62, w: .25, d: .28 }], 8), bone), turned(mesh(loft([{ y: 0, w: .32, d: .3 }, { y: .75, w: .19, d: .17 }], 7), bone, 0, .1, .2), Math.PI / 2 + .35, 0, 0), ...sides(s => box(.15, .2, .1, dark, s * .27, .25, .37)), ...sides(s => box(.08, .1, .06, ghost, s * .27, .25, .43)), ...sides(s => box(.05, .1, .05, dark, s * .08, -.15, .95)), ...sides(s => turned(cone(.13, .5, pale, s * .48, .35, -.1, 4), 0, 0, -s * 1.3)), ...antler(-1), ...antler(1));
  const wisps = [0, 1, 2, 3, 4].map(i => { const m = gem(.12, ghost, 0, 0, 0); m.castShadow = false; m.userData.i = i; return m; });
  const root = rootOf(body, turned(mesh(loft([{ y: 0, w: .62, d: .72 }, { y: 1.2, w: .38, d: .42 }, { y: 1.9, w: .28, d: .3 }], 8), pale, 0, 3.3, .75), .4, 0, 0), ico(.38, flat('#f6fbff'), 0, 3.4, 1.35), ico(.3, flat('#f6fbff'), 0, 3, 1.15), head, cone(.2, .6, pale, 0, 3.5, -2.5),
    ...[-1, 1].flatMap(s => [.35, -1.75].map(z => mesh(loft([{ y: .2, w: .12, d: .14 }, { y: 1.2, w: .15, d: .17 }, { y: 1.4, w: .13, d: .15 }, { y: 2.7, w: .34, d: .42 }], 6), pale, s * .5, 0, z))), ...[-1, 1].flatMap(s => [.38, -1.72].map(z => box(.27, .22, .34, dark, s * .5, .11, z))), ...wisps);
  root.scale.setScalar(.93);
  return { root, animate(t) { head.rotation.y = Math.sin(t * .5) * .25; head.rotation.x = Math.sin(t * .9) * .05; for (const w of wisps) { const i = w.userData.i, a = t * .6 + i * 1.26; w.position.set(Math.sin(a) * 1.9, 3 + Math.sin(t * 1.3 + i * 2) * 1.2, Math.cos(a) * 1.9); } } };
}

function frost(): BossModel {
  const skin = mottle(['#24405e', '#3c6a86', '#5f95ad', '#8fc0d0', '#c6e4ea']), snow = flat('#f2f8fb'), pale = flat('#cfe0e8'), ice = flat('#7fd4e2', { emissive: '#1c5a6b' }), fur = flat('#5b4a44'), dark = flat('#1b2436');
  const head = part(0, 5, .35, mesh(loft([{ y: 0, w: .55, d: .5 }, { y: .5, w: .62, d: .58 }, { y: 1, w: .4, d: .42 }], 9), skin), mesh(loft([{ y: -1.7, w: .14, d: .12, z: .5 }, { y: -.9, w: .55, d: .3, z: .4 }, { y: 0, w: .74, d: .52, z: .14 }, { y: .35, w: .68, d: .6, z: .05 }], 9), snow), ico(.17, skin, 0, .45, .66), ...sides(s => turned(box(.44, .15, .2, snow, s * .27, .72, .56), 0, 0, s * .2)), ...sides(s => box(.14, .12, .06, lit('#e2fbff'), s * .24, .56, .58)), ...sides(s => turned(box(.5, .16, .2, pale, s * .24, .2, .66), 0, 0, -s * .35)),
    ...[0, 1, 2, 3, 4, 5, 6].map(i => cone(.14, .55 + (i % 2) * .35, ice, Math.sin(i * .9) * .45, 1.2 + (i % 2) * .12, Math.cos(i * .9) * .42 - .05, 4)));
  const arm = (s: number, ...o: THREE.Object3D[]) => part(s * 1.6, 4.25, 0, ico(.72, fur, 0, .15, 0), ...[0, 1, 2].map(i => turned(cone(.17, .95 - i * .2, ice, s * (.1 + i * .3), .75 - i * .2, -.1, 4), 0, 0, -s * (.15 + i * .4))), mesh(loft([{ y: -2.6, w: .4, d: .42 }, { y: -1.8, w: .5, d: .5 }, { y: -1.2, w: .34, d: .36 }, { y: 0, w: .48, d: .48 }], 8), skin), mesh(loft([{ y: -2.5, w: .5, d: .52 }, { y: -1.9, w: .58, d: .6 }], 8), fur), box(.68, .6, .62, skin, 0, -2.85, 0), ...o);
  const maul = turned(rootOf(cyl(.11, .11, 2.8, flat('#6b4527'), 0, .9, 0), turned(mesh(loft([{ y: -.75, w: .45, d: .45 }, { y: 0, w: .56, d: .56 }, { y: .75, w: .45, d: .45 }], 6), ice, 0, 2.3, 0), 0, 0, Math.PI / 2)), .5, 0, 0);
  maul.position.set(0, -2.85, .2);
  const l = arm(-1), r = arm(1, maul);
  const root = rootOf(mesh(loft([{ y: 1.6, w: 1.1, d: .9 }, { y: 2.5, w: 1.4, d: 1.15, f: .3 }, { y: 3.6, w: 1.45, d: 1 }, { y: 4.6, w: 1.1, d: .75 }, { y: 5, w: .5, d: .45 }], 12), skin), mesh(loft([{ y: .9, w: 1.25, d: 1 }, { y: 2.1, w: 1.38, d: 1.15, f: .15 }], 11), fur), box(2.6, .26, 2.2, flat('#3a2419'), 0, 2.1, .02), cyl(.34, .34, .14, ice, 0, 2.1, 1.2, 6).rotateX(Math.PI / 2),
    ...sides(s => mesh(loft([{ y: .1, w: .46, d: .5 }, { y: 1.2, w: .55, d: .58 }], 8), skin, s * .65)), ...sides(s => mesh(loft([{ y: 0, w: .56, d: .72, z: .1 }, { y: .55, w: .5, d: .54 }], 8), fur, s * .66)), ...sides(s => box(.08, .5, .05, dark, s * .66, .3, .8)), l, r, head);
  return { root, animate(t) { head.rotation.y = Math.sin(t * .5) * .18; head.rotation.x = Math.sin(t * 1.1) * .04; l.rotation.z = -.16 - Math.sin(t) * .03; r.rotation.z = .16 + Math.sin(t) * .03; r.rotation.x = -.15; } };
}

export const makeBoss = (id: BossId): BossModel => ({ mossjaw, rust, bristle, cinder, stag, frost })[id]();
