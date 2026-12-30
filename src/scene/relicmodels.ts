import * as THREE from 'three';
import type { RelicId } from '../game/relics';
import { box, flat, loft, mesh } from './lowpoly';

const C = { iron: '#8f9aa8', dark: '#3c414f', gold: '#e0a93e', wood: '#6b4527', pale: '#9d683b', leather: '#5a3520', bone: '#e6dcc2', cloth: '#7c2430', blue: '#3c6a86', crystal: '#7fd4e2', stone: '#7d848c', rope: '#c9a56a', straw: '#d9b45a', soot: '#2b2a35' };
const m = (c: keyof typeof C, glow?: string) => flat(C[c], glow ? { emissive: glow } : {});
export const lit = (c: string) => new THREE.MeshBasicMaterial({ color: c });
export const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, sides = 7) => mesh(new THREE.CylinderGeometry(r1, r0, h, sides), mat, x, y, z);
export const gem = (r: number, mat: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.OctahedronGeometry(r, 0), mat, x, y, z);
export const ring = (r: number, t: number, mat: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.TorusGeometry(r, t, 4, 10), mat, x, y, z);
export const turned = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.rotation.set(x, y, z); return o; };

/** A tapering horn through a few points. */
export function horn(pts: [number, number, number][], r: number, mat: THREE.Material) {
  const g = new THREE.Group(), v = pts.map(p => new THREE.Vector3(...p));
  for (let i = 0; i < v.length - 1; i++) {
    const d = v[i + 1].clone().sub(v[i]), k = 1 - i / (v.length - 1), k1 = 1 - (i + 1) / (v.length - 1);
    const o = cyl(r * (.25 + .75 * k), r * (.25 + .75 * k1), d.length() * 1.12, mat, 0, 0, 0, 6);
    o.position.copy(v[i]).addScaledVector(d, .5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.add(o);
  }
  return g;
}
const both = (f: (s: number) => THREE.Object3D) => [f(-1), f(1)];
/** Skull-cap shape that sits just above the eyes. */
export const cap = (mat: THREE.Material, top = 1.08) => mesh(loft([{ y: .68, w: .43, d: .43 }, { y: .86, w: .4, d: .41 }, { y: 1, w: .27, d: .29 }, { y: top, w: .1, d: .11 }], 9), mat);
export const band = (mat: THREE.Material, y = .68, h = .12, r = .455) => mesh(loft([{ y, w: r, d: r }, { y: y + h, w: r, d: r }], 9), mat);
const cord = () => ring(.2, .025, m('rope'), 0, .3, 0);

/** Head relics use the head's own space, hand relics are held at the origin, and charms hang from it. */
const BUILD: Record<RelicId, () => THREE.Object3D[]> = {
  helm: () => [cap(m('iron')), band(m('dark')), box(.09, .34, .06, m('dark'), 0, .56, .43), box(.14, .1, .05, m('dark'), .2, .93, .32)],
  hood: () => [mesh(loft([{ y: -.12, w: .52, d: .4, z: -.13 }, { y: .4, w: .47, d: .42, z: -.14 }, { y: .84, w: .45, d: .46, z: -.05 }, { y: 1.05, w: .28, d: .34, z: -.1 }, { y: 1.18, w: .08, d: .1, z: -.28 }], 9), m('soot')), box(.62, .07, .08, lit('#d9682a'), 0, .78, .38)],
  hat: () => [mesh(loft([{ y: .7, w: .78, d: .76 }, { y: .77, w: .74, d: .72 }], 11), m('straw')), mesh(loft([{ y: .76, w: .42, d: .42 }, { y: 1.02, w: .34, d: .34 }, { y: 1.1, w: .2, d: .2 }], 9), m('straw')), band(m('cloth'), .77, .1, .43)],
  rams: () => [cap(m('dark')), band(m('gold'), .68, .09), ...both(s => horn([[s * .38, .86, 0], [s * .68, 1, -.1], [s * .84, .78, -.08], [s * .76, .48, .08], [s * .58, .46, .24]], .15, m('bone')))],
  antlers: () => [band(m('leather'), .72, .14), gem(.1, m('crystal', '#1c5a6b'), 0, .82, .46), ...both(s => horn([[s * .3, .85, 0], [s * .5, 1.15, 0], [s * .78, 1.4, .05], [s * .84, 1.75, .05]], .09, m('bone'))), ...both(s => horn([[s * .5, 1.15, 0], [s * .4, 1.5, .08]], .06, m('bone'))), ...both(s => horn([[s * .78, 1.4, .05], [s * 1.05, 1.55, .08]], .05, m('bone')))],
  owl: () => [mesh(loft([{ y: .4, w: .36, d: .08, z: .36 }, { y: .62, w: .48, d: .12, z: .34 }, { y: .92, w: .42, d: .16, z: .26 }], 8), m('pale')), ...both(s => turned(cyl(.15, .15, .05, m('bone'), s * .19, .63, .47, 8), Math.PI / 2, 0, 0)), ...both(s => turned(cyl(.07, .07, .06, lit('#ffc940'), s * .19, .63, .49, 8), Math.PI / 2, 0, 0)), turned(mesh(new THREE.ConeGeometry(.08, .22, 4), m('gold'), 0, .48, .5), Math.PI * .9, 0, 0), ...both(s => turned(mesh(new THREE.ConeGeometry(.11, .34, 4), m('wood'), s * .32, 1.02, .24), 0, 0, -s * .35))],
  crown: () => [band(m('gold', '#4a3006'), .74, .16, .45), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return mesh(new THREE.ConeGeometry(.1, .3, 4), m('gold', '#4a3006'), Math.sin(a) * .41, 1.03, Math.cos(a) * .41); }), gem(.1, lit('#e0483a'), 0, .83, .47), ...both(s => gem(.07, m('crystal', '#1c5a6b'), s * .32, .83, .34))],

  axe: () => [cyl(.05, .05, 1.7, m('wood'), 0, .2), box(.42, .34, .07, m('iron'), .2, .86), box(.12, .5, .06, m('bone'), .42, .86), box(.16, .2, .14, m('dark'), 0, .86)],
  mallet: () => [cyl(.055, .055, 1.4, m('wood'), 0, .15), box(.72, .4, .4, m('pale'), 0, .92), ...both(s => box(.07, .44, .44, m('dark'), s * .28, .92))],
  lamp: () => [ring(.13, .025, m('dark'), 0, -.1), cyl(.2, .1, .1, m('dark'), 0, -.26), cyl(.15, .15, .32, lit('#ffc24a'), 0, -.46, 0, 6), ...[0, 1, 2, 3].map(i => box(.04, .34, .04, m('dark'), Math.sin(i * 1.57 + .8) * .18, -.46, Math.cos(i * 1.57 + .8) * .18)), cyl(.2, .22, .08, m('dark'), 0, -.66)],
  staff: () => [cyl(.06, .045, 3, m('wood'), 0, .1), horn([[0, 1.5, 0], [.22, 1.75, 0], [.1, 2.02, 0], [-.14, 1.92, 0]], .07, m('wood')), gem(.13, m('crystal', '#2b7486'), .02, 1.78), box(.12, .2, .12, m('rope'), 0, 1.2)],
  ladle: () => [cyl(.045, .045, 1.5, m('iron'), 0, .25), mesh(loft([{ y: .92, w: .14, d: .14 }, { y: 1.02, w: .3, d: .3 }, { y: 1.22, w: .33, d: .33 }], 8), m('iron')), cyl(.28, .28, .04, m('straw'), 0, 1.22, 0, 8)],
  banner: () => [cyl(.05, .05, 3, m('wood'), 0, .35), box(1, .07, .07, m('wood'), .1, 1.75), box(.86, 1, .04, m('blue'), .12, 1.22), box(.1, .5, .05, lit('#ffe08a'), .2, 1.36, .02), box(.1, .4, .05, lit('#ffe08a'), .04, 1.08, .02), gem(.13, m('gold'), 0, 1.92)],
  torch: () => [cyl(.05, .08, 1.1, m('wood'), 0, .15), cyl(.12, .16, .22, m('dark'), 0, .75), mesh(new THREE.ConeGeometry(.2, .62, 5), lit('#ff8a2a'), 0, 1.12), mesh(new THREE.ConeGeometry(.11, .38, 5), lit('#ffe08a'), .02, 1.03, .1)],
  titan: () => [cyl(.075, .075, 1.9, m('leather'), 0, .15), box(1.02, .54, .54, m('stone'), 0, 1.15), ...both(s => box(.14, .62, .62, m('gold', '#4a3006'), s * .44, 1.15)), gem(.17, m('crystal', '#3aa0b8'), 0, 1.15, .24), cyl(.11, .11, .14, m('gold'), 0, -.82)],
  shield: () => [turned(cyl(.72, .72, .12, m('blue'), 0, 0, .2, 10), Math.PI / 2, 0, 0), ring(.7, .07, m('gold', '#4a3006'), 0, 0, .22), ...Array.from({ length: 8 }, (_, i) => turned(box(.09, .34, .05, m('gold', '#6b4a10'), Math.sin(i * .785) * .4, Math.cos(i * .785) * .4, .28), 0, 0, -i * .785)), turned(cyl(.21, .21, .1, lit('#ffe08a'), 0, 0, .3, 8), Math.PI / 2, 0, 0)],

  shard: () => [cord(), (() => { const g = gem(.2, m('crystal', '#1c5a6b'), 0, -.15); g.scale.set(.75, 1.6, .75); return g; })()],
  knot: () => [cord(), ring(.17, .055, m('rope'), -.09, -.02), ring(.17, .055, m('rope'), .09, -.1, .03), cyl(.05, .05, .3, m('rope'), 0, -.36)],
  compass: () => [cord(), turned(cyl(.27, .27, .1, m('gold'), 0, -.15, 0, 10), Math.PI / 2, 0, 0), turned(cyl(.21, .21, .12, m('bone'), 0, -.15, 0, 10), Math.PI / 2, 0, 0), turned(box(.05, .34, .03, lit('#c0392b'), 0, -.15, .07), 0, 0, .6)],
  horseshoe: () => [cord(), turned(mesh(new THREE.TorusGeometry(.22, .065, 4, 9, Math.PI * 1.45), m('iron'), 0, -.15), 0, 0, -.7 - Math.PI * .97)],
  locket: () => [cord(), turned(cyl(.26, .26, .09, m('iron'), 0, -.15, 0, 10), Math.PI / 2, 0, 0), turned(cyl(.17, .17, .05, lit('#e2fbff'), -.02, -.15, .05, 10), Math.PI / 2, 0, 0), turned(cyl(.14, .14, .06, m('dark'), .06, -.11, .06, 9), Math.PI / 2, 0, 0)],
  scales: () => [box(.07, .62, .07, m('gold'), 0, -.02), box(.8, .06, .06, m('gold'), 0, .24), ...both(s => box(.025, .3, .025, m('dark'), s * .37, .08)), ...both(s => cyl(.08, .19, .09, m('gold'), s * .37, -.1)), cyl(.2, .1, .08, m('gold'), 0, -.36), gem(.08, lit('#7fd4e2'), 0, .34)],
  hourglass: () => [cyl(.23, .23, .07, m('gold'), 0, .16, 0, 8), cyl(.23, .23, .07, m('gold'), 0, -.44, 0, 8), cyl(.04, .19, .27, m('crystal', '#1c5a6b'), 0, 0), cyl(.19, .04, .27, m('straw', '#6b4a10'), 0, -.28), ...both(s => box(.04, .56, .04, m('gold'), s * .2, -.14))],
  heart: () => [cord(), mesh(new THREE.DodecahedronGeometry(.27, 0), m('stone'), 0, -.16), gem(.2, lit('#ff5a3c'), 0, -.15, .14), box(.05, .2, .05, lit('#ffb13b'), .15, -.02, .16), box(.18, .05, .05, lit('#ffb13b'), -.13, -.27, .15)],

  tusk: () => [cord(), horn([[-.2, .02, 0], [-.12, -.3, 0], [.1, -.5, 0], [.34, -.5, 0]], .12, m('bone')), cyl(.13, .13, .12, m('gold'), -.2, .05)],
  coal: () => [cord(), mesh(new THREE.DodecahedronGeometry(.27, 0), m('soot'), 0, -.16), gem(.19, lit('#ff7a2a'), .04, -.13, .15), gem(.1, lit('#ffd467'), -.1, -.26, .2), mesh(new THREE.ConeGeometry(.07, .22, 4), lit('#ff7a2a'), .02, .12)],
  greatsword: () => [cyl(.05, .05, .6, m('leather'), 0, 0), gem(.1, m('gold'), 0, -.34), box(.74, .1, .13, m('gold'), 0, .34), box(.27, 1.75, .07, flat('#9c6a42'), 0, 1.25), box(.09, 1.6, .09, m('iron'), 0, 1.2), mesh(new THREE.ConeGeometry(.14, .3, 4), flat('#9c6a42'), 0, 2.27)],
  maul: () => [cyl(.07, .07, 1.9, m('wood'), 0, .15), turned(mesh(loft([{ y: -.55, w: .27, d: .27 }, { y: 0, w: .36, d: .36 }, { y: .55, w: .27, d: .27 }], 6), m('crystal', '#1c5a6b'), 0, 1.15), 0, 0, Math.PI / 2), ...[-.3, 0, .3].map(x => mesh(new THREE.ConeGeometry(.09, .34, 4), lit('#e2fbff'), x, 1.55, 0)), box(.2, .16, .2, m('gold'), 0, .72)],
  boarhood: () => [cap(flat('#64442e'), 1.1), band(flat('#432c20'), .68, .1), ...both(s => horn([[s * .4, .7, .16], [s * .62, .62, .34], [s * .66, .86, .44]], .08, m('bone'))), ...both(s => mesh(new THREE.ConeGeometry(.13, .34, 4), flat('#86603f'), s * .32, 1.1, .02)), ...[0, 1, 2, 3].map(i => mesh(new THREE.ConeGeometry(.07, .3, 4), flat('#241812'), 0, 1.2 - i * .06, .14 - i * .15))],
  mask: () => [mesh(loft([{ y: .3, w: .2, d: .08, z: .4 }, { y: .6, w: .44, d: .12, z: .34 }, { y: .9, w: .36, d: .15, z: .27 }], 8), m('bone')), ...both(s => box(.15, .12, .05, lit('#9ff0ff'), s * .18, .6, .47)), ...both(s => horn([[s * .22, .9, .25], [s * .42, 1.2, .2], [s * .72, 1.42, .25]], .07, m('bone'))), ...both(s => horn([[s * .42, 1.2, .2], [s * .36, 1.55, .22]], .05, m('bone')))],
};
export function relicModel(id: RelicId): THREE.Group {
  const g = new THREE.Group();
  g.add(...BUILD[id]());
  return g;
}
/** Hats that need the topknot out of the way. */
export const COVERS_HAIR: ReadonlySet<RelicId> = new Set<RelicId>(['helm', 'hood', 'hat', 'rams']);

/** A model centred on the origin and scaled to a radius of 1, for icons and chests. */
export const relicDisplay = (id: RelicId) => fitted(relicModel(id));
export function fitted(inner: THREE.Object3D): THREE.Group {
  const outer = new THREE.Group(), b = new THREE.Box3().setFromObject(inner), s = b.getBoundingSphere(new THREE.Sphere());
  // Long thin things read better leaning into the corners of a square.
  const size = b.getSize(new THREE.Vector3()), long = size.y > size.x * 1.9;
  inner.position.sub(s.center);
  outer.add(inner);
  outer.scale.setScalar(1 / s.radius);
  if (long) outer.rotation.z = -.62;
  const wrap = new THREE.Group(); wrap.add(outer);
  return wrap;
}
