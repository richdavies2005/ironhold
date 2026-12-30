import * as THREE from 'three';
import type { DecorId } from '../game/trade';
import { nothingEquipped } from '../game/relics';
import type { HeroKind } from '../game/rules';
import type { Building } from './buildings';
import { buildHero } from './hero';
import { box, dispose, flat, loft, mesh, painted } from './lowpoly';
import { cyl, gem, lit, ring, turned } from './relicmodels';
import type { Shot } from './stage';

const still = () => undefined;
const sides = (f: (s: number) => THREE.Object3D) => [f(-1), f(1)];
const make = (parts: THREE.Object3D[], animate: Building['animate'] = still): Building => { const root = new THREE.Group(); root.add(...parts); return { root, animate }; };

/** Built in the hold's own units, around the spot where each one stands. */
const BUILD: Record<DecorId, (hero: HeroKind) => Building> = {
  lanterns() {
    const wood = flat('#4b2d1d'), iron = flat('#3c414f'), glow = lit('#ffc24a');
    return make([-1, 1].flatMap(s => [-.6, .6].flatMap(z => [cyl(.05, .07, 1.05, wood, s * .92, .52, z, 5), box(.3, .06, .06, wood, s * .8, 1.02, z), box(.17, .24, .17, glow, s * .7, .82, z), box(.23, .06, .23, iron, s * .7, .96, z), box(.21, .05, .21, iron, s * .7, .69, z)])),
      t => { glow.color.set('#ffc24a').multiplyScalar(.94 + Math.sin(t * 7) * .06); });
  },
  banners() {
    const pole = flat('#6b4527'), gold = flat('#d9a441');
    const cloth = painted(['#7c2430'], (_x, _y, _f, px, py) => { const d = Math.abs(px % 32 - 16) + Math.abs(py - 20); return d < 5 ? '#ffe08a' : d < 9 ? '#d9a441' : px % 32 < 3 || px % 32 > 28 ? '#d9a441' : '#7c2430'; }, 32, 48);
    const flags = sides(s => { const g = new THREE.Group(); g.add(box(.62, 1.25, .04, cloth, 0, -.62, 0), turned(box(.3, .3, .035, cloth, 0, -1.25, 0), 0, 0, Math.PI / 4)); g.position.set(s * 1.75, 2.1, .06); return g; });
    return make([...sides(s => cyl(.05, .06, 2.35, pole, s * 1.75, 1.17, 0, 6)), ...sides(s => box(.78, .06, .06, pole, s * 1.75, 2.12, .02)), ...sides(s => gem(.12, gold, s * 1.75, 2.42, 0)), ...flags],
      t => flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.7 + i) * .07; }));
  },
  garden() {
    const soil = flat('#4b3020'), plank = flat('#8a5c36'), leaf = [flat('#5f9a4e'), flat('#7fb85e')], parts: THREE.Object3D[] = [];
    for (const z of [-.42, .42]) parts.push(box(2.1, .16, .6, soil, 0, .08, z), box(2.2, .2, .06, plank, 0, .1, z - .32), box(2.2, .2, .06, plank, 0, .1, z + .32), ...sides(s => box(.06, .2, .68, plank, s * 1.08, .1, z)));
    for (let i = 0; i < 5; i++) {
      const x = -.84 + i * .42;
      if (i % 2) { const p = mesh(new THREE.IcosahedronGeometry(.19, 0), flat('#d9772a'), x, .28, -.42); p.scale.y = .8; parts.push(p, box(.05, .12, .05, leaf[0], x, .45, -.42)); }
      else parts.push(mesh(new THREE.IcosahedronGeometry(.18, 0), leaf[1], x, .27, -.42), mesh(new THREE.IcosahedronGeometry(.12, 0), leaf[0], x, .36, -.36));
      parts.push(cyl(.02, .02, .34, leaf[0], x, .32, .42, 4), mesh(new THREE.IcosahedronGeometry(.12, 0), flat(['#e87a90', '#f6ead2', '#8f6bab', '#e8b04a', '#e87a90'][i]), x, .52, .42), box(.16, .05, .08, leaf[1], x, .26, .42));
    }
    return make(parts);
  },
  well() {
    const stone = painted(['#4f5763', '#6a727c', '#8a919a', '#a9afb5'], (_x, y, _f, px, py) => (py % 8 === 0 || (px + (Math.floor(py / 8) % 2) * 6) % 12 === 0 ? .1 : .45 + .25 * y + ((px * 7 + py) % 5) * .05), 72, 24);
    const wood = flat('#6b4527'), roof = flat('#a63a2c'), bucket = new THREE.Group();
    bucket.add(cyl(.11, .14, .2, flat('#9d683b'), 0, 0, 0, 7), cyl(.02, .02, .42, flat('#c9a56a'), 0, .3, 0, 4)); bucket.position.set(0, .92, 0);
    return make([cyl(.62, .58, .6, stone, 0, .3, 0, 11), cyl(.5, .5, .02, flat('#2f8294'), 0, .605, 0, 11), ...Array.from({ length: 11 }, (_, i) => box(.3, .12, .2, flat(i % 2 ? '#8a919a' : '#a9afb5'), 0, 0, 0)).map((b, i) => { const a = i * Math.PI * 2 / 11; b.position.set(Math.sin(a) * .56, .64, Math.cos(a) * .56); b.rotation.y = a; return b; }),
      ...sides(s => box(.1, 1.3, .1, wood, s * .6, .95, 0)), turned(cyl(.05, .05, 1.2, wood, 0, 1.3, 0, 6), 0, 0, Math.PI / 2), ...sides(s => turned(box(1.45, .07, .46, roof, 0, 1.68, s * .2), s * .75, 0, 0)), bucket],
      t => { bucket.rotation.z = Math.sin(t * 1.3) * .08; });
  },
  dog() {
    const fur = flat('#8a7f74'), pale = flat('#b8ada0'), dark = flat('#4c443e'), ink = flat('#1b1820'), body = new THREE.Group(), tail = new THREE.Group();
    // Curled up on a rug with his chin on his paws.
    const trunk = turned(mesh(loft([{ y: -.5, w: .2, d: .2 }, { y: -.3, w: .29, d: .3 }, { y: .1, w: .26, d: .27 }, { y: .42, w: .24, d: .25 }, { y: .56, w: .14, d: .15 }], 8), fur, 0, .24, 0), 0, 0, -Math.PI / 2);
    body.add(trunk, mesh(new THREE.IcosahedronGeometry(.22, 0), dark, -.3, .3, .1));
    tail.add(turned(cyl(.09, .04, .5, fur, -.18, 0, .12, 5), Math.PI / 2, 0, .9)); tail.position.set(-.5, .12, .1);
    return make([cyl(.86, .86, .05, flat('#7c2430'), 0, .03, .05, 12), cyl(.66, .66, .06, flat('#d9a441'), 0, .035, .05, 12), cyl(.58, .58, .07, flat('#7c2430'), 0, .04, .05, 12), body, tail,
      mesh(new THREE.IcosahedronGeometry(.27, 0), fur, .62, .29, .16), box(.22, .15, .26, pale, .72, .17, .34), box(.09, .07, .06, ink, .74, .2, .48), box(.09, .025, .02, ink, .56, .27, .37), box(.09, .025, .02, ink, .76, .29, .34),
      turned(box(.09, .27, .16, dark, .43, .24, .24), 0, 0, -.25), turned(box(.09, .27, .16, dark, .82, .26, .12), 0, 0, .3), box(.13, .1, .4, pale, .48, .1, .42), box(.13, .1, .4, pale, .9, .1, .34)],
      t => { body.scale.set(1, 1 + Math.sin(t * 1.5) * .045, 1); tail.rotation.y = Math.max(0, Math.sin(t * .6)) * Math.sin(t * 9) * .25; });
  },
  statue(kind) {
    const hero = buildHero(kind, { chest: .8, back: .7, shoulders: .8, arms: .8, legs: .7, core: .8, cardio: 0 }, nothingEquipped());
    hero.animate(0, 1);
    const pale = flat('#a9afb5'), mid = flat('#8a919a'), dim = flat('#6a727c');
    hero.root.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const old = o.material as THREE.MeshLambertMaterial, c = old.map ? null : old.color.getHSL({ h: 0, s: 0, l: 0 }).l;
      old.map?.dispose(); old.dispose();
      o.material = c === null ? pale : c < .12 ? dim : mid;
    });
    hero.root.scale.setScalar(.36); hero.root.position.y = .72;
    return make([box(1.25, .22, 1.05, dim, 0, .11, 0), box(.98, .5, .8, mid, 0, .45, 0), box(1.08, .08, .9, pale, 0, .7, 0), box(.5, .2, .03, flat('#d9a441'), 0, .46, .42), hero.root]);
  },
};
const PLACE: Record<DecorId, [x: number, z: number, turn: number]> = {
  lanterns: [0, 3.35, 0], banners: [0, -2.95, 0], garden: [-3.5, -4.75, .06], well: [-3.3, 4.35, .25], dog: [-1.4, .95, -.55], statue: [3.5, -4.75, -.15],
};
export function makeDecor(id: DecorId, hero: HeroKind): Building {
  const b = BUILD[id](hero), [x, z, turn] = PLACE[id];
  b.root.position.set(x, 0, z); b.root.rotation.y = turn;
  if (id === 'well') b.root.children.forEach(o => { o.position.multiplyScalar(.8); o.scale.multiplyScalar(.8); });
  return b;
}
export function decorShot(id: DecorId): Shot {
  const [x, z] = PLACE[id], wide = id === 'banners' || id === 'garden' || id === 'lanterns';
  return { x, y: id === 'statue' ? 1.5 : id === 'dog' ? .3 : id === 'garden' ? .4 : .8, z, w: wide ? 4.8 : 3.4, h: id === 'statue' ? 3.8 : 2.8, pitch: z > 0 || id === 'garden' ? .72 : .55 };
}
/** For icons, with everything turned to face the front. */
export function decorModel(id: DecorId, hero: HeroKind): THREE.Group {
  const { root } = BUILD[id](hero);
  if (id === 'lanterns') { const [post, ...rest] = [new THREE.Group(), ...root.children.slice(0, 5)]; post.add(...rest); dispose(root); return post; }
  return root;
}
