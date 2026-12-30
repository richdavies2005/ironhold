import * as THREE from 'three';
import type { LookId } from '../game/looks';
import type { HeroKind } from '../game/rules';
import { box, flat, loft, mesh, painted, type Ring } from './lowpoly';
import { band, cap, cyl, fitted, gem, horn, lit, ring, turned } from './relicmodels';

/** The measurements a look has to follow, since the hero's body changes as you train. */
export interface Fit { kind: HeroKind; back: number; chestW: number; neck: number; wrist: number; fist: number }
const DUMMY: Fit = { kind: 'bram', back: .4, chestW: .8, neck: .24, wrist: .2, fist: .17 };

// Colours and cloth

export interface Hair { hair: string; dark: string }
export const BEARDS: Partial<Record<LookId, Hair>> = {
  ravenbeard: { hair: '#2b2a38', dark: '#15141d' }, snowbeard: { hair: '#dfe3e6', dark: '#a9b0b8' },
  goldbeard: { hair: '#e0a93e', dark: '#a8701f' }, seabeard: { hair: '#2f8294', dark: '#1d5a72' },
};
export const FURS: Partial<Record<LookId, string[]>> = {
  honeyfur: ['#3a2210', '#6b431c', '#96652a', '#bd8a3e', '#dcb060', '#f3d796'],
  russetfur: ['#34130e', '#5f2417', '#8c3a20', '#b2552d', '#d07c48', '#ecb07e'],
  snowfur: ['#5d6675', '#8f9aa8', '#b5bec8', '#d0d7dd', '#e6ebee', '#ffffff'],
  nightfur: ['#0f1430', '#1d2750', '#2c3a72', '#41539a', '#6478bd', '#9fb0e2'],
};

export type Weave = (px: number, py: number) => string;
/** The heroes' own check, in any colours. */
export const check = (a: string, b: string, line: string): Weave => (px, py) =>
  px % 16 === 3 || py % 16 === 5 ? line : (px % 16 > 8) !== (py % 16 > 9) ? b : a;
/** Cloth is 128 by 48 pixels, wrapped once round the hips. */
const CLOTH: Partial<Record<LookId, Weave>> = {
  moss: check('#6b7a34', '#3d4a24', '#e6dcc2'),
  heather: px => ['#6a4a86', '#8f6bab', '#d9c3e6', '#8f6bab'][Math.floor(px / 4) % 4],
  frost: (px, py) => { const d = Math.abs(px % 16 - 7.5) + Math.abs(py % 16 - 7.5); return d < 3 ? '#ffffff' : d < 7.5 ? '#7fb8d0' : '#3c6a86'; },
  hornet: (_px, py) => (Math.floor(py / 8) % 2 ? '#e8b04a' : '#231c26'),
  midnight: (px, py) => ((px + (Math.floor(py / 8) % 2) * 5) % 10 < 3 && py % 8 < 3 ? '#ffd98a' : '#1f2950'),
  flame: (px, py) => { const h = py - 20 + Math.abs(px % 16 - 8) * 1.6 - 6; return h > 16 ? '#ffe08a' : h > 9 ? '#ee7b2a' : h > 3 ? '#a63a2c' : '#2b2a35'; },
  furkilt: check('#5a3520', '#3f2416', '#a88a5a'),
};
export const weaveOf = (id: LookId | null): Weave | undefined => (id ? CLOTH[id] : undefined);
export const LEATHER = ['#24140d', '#3f2416', '#5a3520', '#754a2c', '#8f613b'];
export const furTrim = (y: number, r: number) => {
  const g = new THREE.Group(), m = [flat('#e6dcc2'), flat('#cdbf9f')];
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.add(mesh(new THREE.IcosahedronGeometry(.15, 0), m[i % 2], Math.sin(a) * r, y, Math.cos(a) * r * .76)); }
  return g;
};

// Shapes

/** Cloth hanging behind: part of a loft, open at the front, with folds. */
function drape(rings: Ring[], arc: number, m: THREE.Material, segs = 10) {
  const pos: number[] = [], uv: number[] = [], y0 = rings[0].y, y1 = rings[rings.length - 1].y;
  const at = (r: Ring, i: number) => {
    const a = Math.PI + (i / segs * 2 - 1) * arc, fold = 1 + (i % 2 ? .035 : -.035);
    return [Math.sin(a) * r.w * fold, r.y, (r.z ?? 0) + Math.cos(a) * r.d * fold];
  };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < segs; i++) {
    const lo = rings[j], hi = rings[j + 1];
    for (const [r, k] of [[lo, i], [hi, i + 1], [lo, i + 1], [lo, i], [hi, i], [hi, i + 1]] as [Ring, number][]) {
      pos.push(...at(r, k)); uv.push(k / segs, (r.y - y0) / (y1 - y0));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  m.side = THREE.DoubleSide;
  return mesh(g, m);
}
const collar = (f: Fit, m: THREE.Material, puff = .16) =>
  mesh(loft([{ y: 4.5, w: f.neck + puff + .1, d: f.neck + puff + .02 }, { y: 4.64, w: f.neck + puff + .08, d: f.neck + puff + .04 }, { y: 4.76, w: f.neck + puff - .04, d: f.neck + puff - .06 }], 11), m);
const cloak = (f: Fit, bottom: number, flare: number, m: THREE.Material) => {
  const d = .46 + .24 * f.back;
  return drape([{ y: bottom, w: f.chestW * flare, d: d + .34 }, { y: 3.2, w: f.chestW * (1 + flare) / 2, d: d + .16 },
    { y: 4.2, w: f.chestW * 1.08, d }, { y: 4.7, w: f.neck + .1, d: f.neck + .08 }], 1.25, m);
};
const sides = (f: (s: number) => THREE.Object3D) => [f(-1), f(1)];

const HATS: Partial<Record<LookId, () => THREE.Object3D[]>> = {
  headband: () => [band(flat('#c0392b'), .66, .13, .445), box(.16, .16, .1, flat('#c0392b'), .4, .72, -.18),
    turned(box(.11, .42, .04, flat('#a32e22'), .48, .5, -.22), .1, 0, .3), turned(box(.1, .34, .04, flat('#c0392b'), .43, .5, -.3), .2, 0, .05)],
  bobble: () => [cap(flat('#2f8294'), 1.14), band(flat('#f6ead2'), .68, .17, .47), band(flat('#c0392b'), .9, .06, .42), mesh(new THREE.IcosahedronGeometry(.17, 0), flat('#f6ead2'), 0, 1.24, 0)],
  flowers: () => [band(flat('#3f7a4c'), .74, .08, .44), ...Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5, x = Math.sin(a) * .45, z = Math.cos(a) * .45, g = new THREE.Group();
    g.add(mesh(new THREE.IcosahedronGeometry(.115, 0), flat(['#e87a90', '#f6ead2', '#e8b04a', '#8f6bab'][i % 4]), x, .8, z), box(.07, .07, .07, flat(i % 4 === 2 ? '#a63a2c' : '#ffd467'), x * 1.22, .81, z * 1.22));
    return g;
  })],
  pot: () => [mesh(loft([{ y: .66, w: .47, d: .47 }, { y: 1.08, w: .47, d: .47 }, { y: 1.14, w: .4, d: .4 }], 11), flat('#5d6675')), band(flat('#8f9aa8'), .64, .08, .51),
    turned(cyl(.05, .05, .72, flat('#573420'), .8, .98, 0), 0, 0, Math.PI / 2 - .12), box(.16, .13, .16, flat('#3c414f'), 0, 1.18, 0)],
  wizard: () => [mesh(loft([{ y: .7, w: .74, d: .72 }, { y: .76, w: .7, d: .68 }], 11), flat('#3a2f6b')), band(flat('#e8b04a'), .76, .1, .435),
    mesh(loft([{ y: .74, w: .42, d: .42 }, { y: 1.12, w: .28, d: .28 }, { y: 1.45, w: .16, d: .16, x: .07 }, { y: 1.68, w: .07, d: .07, x: .24 }, { y: 1.72, w: .02, d: .02, x: .38 }], 9), flat('#4c3f8c')),
    gem(.09, lit('#ffd98a'), .02, 1.02, .34), gem(.06, lit('#ffd98a'), -.2, 1.16, .2)],
  laurel: () => [band(flat('#b88a22'), .72, .05, .43), ...Array.from({ length: 14 }, (_, i) => {
    const a = (i < 7 ? 1 : -1) * (.32 + (i % 7) * .4), leaf = mesh(new THREE.OctahedronGeometry(.13, 0), flat('#ffd467', { emissive: '#4a3006' }), Math.sin(a) * .47, .8, Math.cos(a) * .47);
    leaf.scale.set(.6, 1.35, .4); leaf.rotation.set(0, a, i < 7 ? .7 : -.7); return leaf;
  })],
};
export const COVERS_HAIR_TOO: ReadonlySet<LookId> = new Set<LookId>(['bobble', 'pot', 'wizard']);

function face(id: LookId, kind: HeroKind): THREE.Object3D[] {
  const bram = kind === 'bram', ex = bram ? .145 : .17, ey = bram ? .54 : .55, ez = bram ? .37 : .39, r = bram ? .375 : .425, ink = flat('#1b1820');
  if (id === 'patch') return [box(.21, .19, .05, ink, ex, ey, ez), turned(ring(r, .025, ink, 0, ey + .06, 0), Math.PI / 2, .2, 0)];
  if (id === 'glasses') return [...sides(s => ring(.125, .024, flat('#e0a93e'), s * ex, ey, ez + .02)), ...sides(s => box(.17, .17, .015, lit('#bfe9f0'), s * ex, ey, ez - .02)),
    ...sides(s => box(.08, .09, .02, ink, s * ex, ey, ez)), box(.1, .03, .03, flat('#e0a93e'), 0, ey + .03, ez + .02), ...sides(s => box(.03, .03, .36, flat('#e0a93e'), s * (r - .02), ey + .02, .16))];
  if (id === 'nosering') return [ring(.075, .022, flat('#ffd467', { emissive: '#6b4a10' }), 0, .29, bram ? .47 : .72)];
  return [...sides(s => turned(box(.05, .2, .04, lit('#4fb0c6'), s * (ex + .07), ey - .15, ez - .05), -.1, s * .45, s * .2)), ...sides(s => turned(box(.05, .15, .04, lit('#4fb0c6'), s * (ex - .02), ey - .14, ez - .02), -.1, s * .3, s * .2)),
    box(.34, .05, .04, lit('#4fb0c6'), 0, bram ? .74 : .73, bram ? .34 : .335)];
}

function back(id: LookId, f: Fit): THREE.Object3D[] {
  const z = -(.42 + .2 * f.back), gold = flat('#d9a441');
  if (id === 'cape') return [cloak(f, 2.75, 1.2, flat('#a63a2c')), collar(f, flat('#7c2430'), .1), box(.16, .16, .08, gold, 0, 4.6, f.neck + .16)];
  if (id === 'cloak') return [cloak(f, .75, 1.4, flat('#4a3324')), collar(f, flat('#cdbf9f'), .28),
    ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i - 4) * .36, w = f.neck + .42; return mesh(new THREE.IcosahedronGeometry(.17, 0), flat(i % 2 ? '#e6dcc2' : '#b3a37f'), Math.sin(a) * w, 4.56, Math.cos(a) * w * .85); })];
  if (id === 'mantle') return [cloak(f, 1.1, 1.35, painted(['#1f2950'], (_x, _y, _f, px, py) => ((px * 7 + py * 13) % 53 === 0 ? '#ffe9b0' : py > 58 ? '#e8b04a' : py > 40 ? '#2b3a72' : '#1f2950'), 48, 64)),
    collar(f, flat('#e8b04a', { emissive: '#3a2606' }), .14), gem(.12, lit('#bfe9f0'), 0, 4.58, f.neck + .24)];
  if (id === 'barbell') {
    const g = new THREE.Group(), steel = flat('#8f9aa8'), plate = flat('#2b2a35');
    g.add(turned(cyl(.06, .06, 3.5, steel), 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(turned(cyl(.52, .52, .16, plate, s * 1.42, 0, 0, 10), 0, 0, Math.PI / 2), turned(cyl(.38, .38, .14, flat('#a63a2c'), s * 1.24, 0, 0, 10), 0, 0, Math.PI / 2), turned(cyl(.12, .12, .1, gold, s * 1.56, 0, 0), 0, 0, Math.PI / 2));
    g.position.set(0, 3.95, z - .22); g.rotation.z = .55;
    return [g, box(f.chestW * 1.1, .14, .12, flat('#5a3520'), 0, 3.95, z)];
  }
  return sides(s => {
    const g = new THREE.Group(), pale = [flat('#fffaf0'), flat('#d9dfe6'), flat('#b9c6d6')];
    for (let i = 0; i < 6; i++) { const q = box(.2, 1.25 - i * .13, .07, pale[i % 3], 0, 0, -i * .025), a = -s * (.45 + i * .27); q.position.set(-Math.sin(a) * (.62 - i * .05), Math.cos(a) * (.62 - i * .05), -i * .03); q.rotation.z = a; g.add(q); }
    g.position.set(s * .25, 3.85, z - .04); g.rotation.y = s * .15; g.scale.setScalar(1 + f.chestW * .75);
    return g;
  });
}

/** In the forearm's space, with the wrist near y = -0.93. */
function hands(id: LookId, f: Fit): THREE.Object3D[] {
  const w = f.wrist, h = f.fist, tube = (y0: number, y1: number, k0: number, k1: number, m: THREE.Material) => mesh(loft([{ y: y0, w: w * k0, d: w * k0 }, { y: y1, w: w * k1, d: w * k1 }], 8), m);
  const mitt = (k: number, m: THREE.Material) => box(h * 1.3 * k, h * 1.7 * k, h * 1.5 * k, m, 0, -.92 - h * .75, 0);
  if (id === 'straps') return [tube(-.95, -.74, .9, 1.02, flat('#c0392b')), tube(-.9, -.86, .95, .97, flat('#f6ead2')), turned(box(.1, .46, .04, flat('#a32e22'), w * .75, -1.12, w * .3), 0, 0, .2)];
  if (id === 'wraps') return [tube(-.95, -.4, .84, 1.12, flat('#e6dcc2')), ...[-.84, -.68, -.52].map(y => tube(y, y + .04, 1 + (y + .84) * .5, 1.02 + (y + .84) * .5, flat('#b3a37f'))), mitt(1.12, flat('#f6ead2'))];
  if (id === 'bracers') return [tube(-.96, -.4, .9, 1.2, flat('#2b2a35')), ...Array.from({ length: 10 }, (_, i) => {
    const a = (i % 5) * 1.257 + (i > 4 ? .6 : 0), y = i > 4 ? -.54 : -.8, r = w * (i > 4 ? 1.16 : 1), c = mesh(new THREE.ConeGeometry(.055, .2, 4), flat('#d3dbe2'));
    c.position.set(Math.sin(a) * (r + .06), y, Math.cos(a) * (r + .06)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, Math.cos(a))); return c;
  })];
  const gold = flat('#d9a441', { emissive: '#3a2606' }), stone = flat('#7d848c');
  return [tube(-.96, -.36, 1, 1.42, stone), tube(-.46, -.34, 1.4, 1.5, gold), tube(-.98, -.88, 1.08, 1.12, gold), mitt(1.4, stone), gem(w * .5, lit('#7fd4e2'), 0, -.64, w * 1.18)];
}

export const beltModel = (waist: number) => {
  const gold = flat('#e0a93e', { emissive: '#3a2606' }), d = waist * .72, r = waist + .07;
  return [mesh(loft([{ y: 2.53, w: r, d: d + .08 }, { y: 2.86, w: r, d: d + .08 }], 14), flat('#231c26')), turned(cyl(.3, .3, .1, gold, 0, 2.69, d + .11, 9), Math.PI / 2, 0, 0),
    ...sides(s => turned(box(.24, .24, .07, gold, s * r * .66, 2.69, d * .82 + .08), 0, s * .75, 0)), gem(.13, lit('#e0483a'), 0, 2.69, d + .19)];
};

export interface Pet { root: THREE.Group; animate(t: number): void }
export function petModel(id: LookId): Pet {
  const root = new THREE.Group(), dark = flat('#1b1820');
  const eyes = (x: number, y: number, z: number, m: THREE.Material = dark) => sides(s => box(.06, .07, .04, m, s * x, y, z));
  if (id === 'raven') {
    const b = flat('#2b2a3c'), w = flat('#1b1a28'), head = new THREE.Group();
    head.add(mesh(new THREE.IcosahedronGeometry(.17, 0), b), turned(mesh(new THREE.ConeGeometry(.07, .26, 4), flat('#5d6675'), 0, -.02, .24), Math.PI / 2, 0, 0), ...eyes(.11, .04, .12, lit('#ffd467')));
    head.position.set(0, .5, .1);
    root.add(turned(mesh(loft([{ y: 0, w: .1, d: .1 }, { y: .2, w: .2, d: .24 }, { y: .44, w: .13, d: .13, z: .06 }], 7), b), .15, 0, 0), ...sides(s => turned(box(.05, .34, .3, w, s * .18, .24, -.06), .5, 0, s * .12)),
      turned(box(.17, .4, .05, w, 0, .02, -.27), .9, 0, 0), ...sides(s => box(.03, .12, .03, flat('#5d6675'), s * .07, -.03, .03)), head);
    return { root, animate(t) { const k = Math.floor(t * .8) % 5; head.rotation.y = [0, .7, .7, -.6, 0][k]; head.rotation.z = k === 3 ? .25 : 0; } };
  }
  const head = new THREE.Group(), tail = new THREE.Group();
  if (id === 'fox') {
    const o = flat('#d9682a'), w = flat('#f6ead2');
    root.add(mesh(loft([{ y: 0, w: .3, d: .38, z: -.06 }, { y: .3, w: .26, d: .3 }, { y: .68, w: .15, d: .17, z: .08 }], 8), o), mesh(loft([{ y: .16, w: .13, d: .1, z: .2 }, { y: .6, w: .12, d: .1, z: .17 }], 6), w),
      ...sides(s => cyl(.05, .06, .42, dark, s * .11, .2, .28, 5)));
    head.add(mesh(loft([{ y: -.14, w: .15, d: .14 }, { y: .04, w: .26, d: .21 }, { y: .2, w: .16, d: .14 }], 7), o), turned(mesh(new THREE.ConeGeometry(.13, .34, 5), w, 0, -.05, .27), Math.PI / 2, 0, 0), box(.07, .06, .06, dark, 0, -.03, .45), ...eyes(.12, .06, .2),
      ...sides(s => mesh(new THREE.ConeGeometry(.09, .26, 4), o, s * .16, .27, 0)), ...sides(s => mesh(new THREE.ConeGeometry(.05, .14, 4), dark, s * .16, .34, .01)));
    head.position.set(0, .82, .14);
    tail.add(horn([[0, 0, 0], [-.3, .02, -.05], [-.55, .2, 0], [-.62, .5, .05]], .01, o), mesh(loft([{ y: 0, w: .08, d: .08 }, { y: .22, w: .19, d: .18 }, { y: .55, w: .14, d: .13 }], 7), o, -.42, .06, -.1), mesh(loft([{ y: 0, w: .14, d: .13 }, { y: .26, w: .02, d: .02 }], 7), w, -.42, .6, -.1));
  } else {
    const p = flat('#e89aa0'), q = flat('#c9707c');
    const body = mesh(new THREE.IcosahedronGeometry(.36, 1), p, 0, .42, -.04); body.scale.set(.9, .86, 1.2);
    root.add(body, ...[-1, 1].flatMap(s => [cyl(.06, .08, .24, q, s * .18, .12, .2, 5), cyl(.06, .08, .24, q, s * .18, .12, -.26, 5)]));
    head.add(mesh(new THREE.IcosahedronGeometry(.25, 0), p), turned(cyl(.12, .12, .12, q, 0, -.03, .27, 7), Math.PI / 2, 0, 0), ...sides(s => box(.03, .05, .02, dark, s * .045, -.03, .34)), ...eyes(.13, .08, .2), ...sides(s => turned(mesh(new THREE.ConeGeometry(.1, .2, 4), q, s * .17, .22, .02), .5, 0, -s * .5)));
    head.position.set(0, .56, .42);
    tail.add(ring(.08, .025, q, 0, 0, -.04)); tail.position.set(0, .5, -.5);
  }
  root.add(head, tail);
  return { root, animate(t) { head.rotation.y = Math.sin(t * .7) * .4; head.rotation.x = Math.sin(t * 1.9) * .05; tail.rotation.y = Math.sin(t * 2.4) * .22; } };
}

const group = (parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return g; };
export const hatModel = (id: LookId) => group(HATS[id]!());
export const faceModel = (id: LookId, kind: HeroKind) => group(face(id, kind));
export const backModel = (id: LookId, f: Fit) => group(back(id, f));
export const handModel = (id: LookId, f: Fit) => group(hands(id, f));

/** A pot of dye, for colours. */
const dye = (light: string, dark: string) => group([mesh(loft([{ y: 0, w: .3, d: .3 }, { y: .22, w: .44, d: .44 }, { y: .5, w: .36, d: .36 }, { y: .58, w: .4, d: .4 }], 9), flat(light)), cyl(.33, .33, .06, flat(dark), 0, .58, 0, 9), turned(cyl(.035, .035, .8, flat('#6b4527'), .16, .9, 0), 0, 0, -.4), box(.2, .28, .1, flat(dark), .32, 1.24, 0), box(.3, .16, .06, flat('#f6ead2'), 0, .26, .42)]);
const folded = (w: Weave) => mesh(loft([{ y: 0, w: .8, d: .6 }, { y: .58, w: .76, d: .56 }, { y: 1.05, w: .56, d: .4 }], 14), painted(['#000'], (_x, _y, _f, px, py) => w(px, py), 128, 48));
export function lookDisplay(id: LookId): THREE.Group {
  const beard = BEARDS[id], fur = FURS[id], weave = weaveOf(id);
  let o: THREE.Object3D;
  if (beard) o = dye(beard.hair, beard.dark);
  else if (fur) o = dye(fur[3], fur[2]);
  else if (weave) o = id === 'furkilt' ? group([folded(weave), furTrim(.04, .78)]) : folded(weave);
  else if (id === 'trousers') o = group([mesh(loft([{ y: 1.2, w: .46, d: .34 }, { y: 1.7, w: .42, d: .3 }], 10), flat(LEATHER[3])), ...sides(s => mesh(loft([{ y: 0, w: .19, d: .2 }, { y: 1.3, w: .25, d: .28 }], 8), flat(LEATHER[2]), s * .24)), box(.94, .12, .7, flat('#231c26'), 0, 1.66, 0), box(.16, .16, .06, flat('#d9a441'), 0, 1.66, .36)]);
  else if (id === 'goldbelt') o = group(beltModel(.5));
  else if (id in HATS) o = hatModel(id);
  else if (['patch', 'glasses', 'nosering', 'paint'].includes(id)) o = faceModel(id, 'bram');
  else if (['cape', 'cloak', 'mantle', 'wings', 'barbell'].includes(id)) { o = backModel(id, DUMMY); o.rotation.y = Math.PI; }
  else if (['piglet', 'raven', 'fox'].includes(id)) { o = petModel(id).root; o.rotation.y = .5; }
  else { o = handModel(id, DUMMY); o.rotation.z = Math.PI; }
  return fitted(o);
}

/** The travelling merchant, a mole, and the shop. */
export function cart(): { root: THREE.Group; animate(t: number): void } {
  const root = new THREE.Group(), wood = flat('#6b4527'), pale = flat('#9d683b'), dark = flat('#3a2419'), gold = flat('#d9a441');
  root.add(box(2.4, .14, 1.2, pale, 0, .72, 0), box(2.4, .5, .1, wood, 0, .98, .58), box(2.4, .5, .1, wood, 0, .98, -.58), ...sides(s => box(.1, .5, 1.2, wood, s * 1.18, .98, 0)));
  for (const s of [-1, 1]) {
    for (const z of [-.7, .7]) root.add(ring(.46, .07, dark, s * .7, .48, z), ...[0, 1, 2].map(i => turned(box(.07, .86, .06, wood, s * .7, .48, z), 0, 0, i * 1.05)));
    for (const z of [-.55, .55]) root.add(cyl(.05, .05, 1.5, dark, s * 1.12, 1.8, z, 5));
  }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) root.add(turned(box(.345, .07, .9, flat(i % 2 ? '#f6ead2' : '#a63a2c'), (i - 3.5) * .345, 2.62, s * .4), s * .42, 0, 0));
  root.add(turned(cyl(.16, .16, .8, flat('#2f8294'), -.8, 1.32, .2), 0, 0, Math.PI / 2), turned(cyl(.16, .16, .8, flat('#e8b04a'), -.8, 1.32, -.16), 0, 0, Math.PI / 2), box(.4, .36, .4, wood, .85, 1.4, .1), mesh(new THREE.IcosahedronGeometry(.14, 0), flat('#c0392b'), .85, 1.66, .1),
    cyl(.02, .02, .3, dark, 1.12, 2.24, .72), box(.2, .28, .2, lit('#ffc24a'), 1.12, 1.98, .72), box(.26, .06, .26, dark, 1.12, 2.15, .72));
  const mole = new THREE.Group(), fur = flat('#3a3444'), pink = flat('#e89aa0');
  mole.add(mesh(loft([{ y: 0, w: .34, d: .3 }, { y: .4, w: .32, d: .28 }, { y: .62, w: .2, d: .2 }], 8), flat('#3f7a4c')), mesh(loft([{ y: .56, w: .2, d: .2 }, { y: .78, w: .27, d: .26 }, { y: 1, w: .16, d: .16 }], 8), fur),
    turned(mesh(new THREE.ConeGeometry(.13, .34, 6), fur, 0, .76, .3), Math.PI / 2, 0, 0), mesh(new THREE.IcosahedronGeometry(.075, 0), pink, 0, .76, .47), ...sides(s => ring(.075, .02, gold, s * .1, .87, .26)), ...sides(s => box(.16, .12, .14, pink, s * .3, .36, .24)));
  mole.position.set(0, 1.02, .1); root.add(mole);
  return { root, animate(t) { mole.rotation.y = Math.sin(t * .6) * .35; mole.position.y = 1.02 + Math.abs(Math.sin(t * 1.6)) * .04; } };
}
