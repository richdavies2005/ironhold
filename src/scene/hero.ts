import * as THREE from 'three';
import { box, clamp, flat, loft, mesh, mix, painted } from './lowpoly';

import type { Equipped } from '../game/relics';
import type { Group, HeroKind } from '../game/rules';
import { plainLooks, type Looks } from '../game/looks';
import { BEARDS, COVERS_HAIR_TOO, FURS, LEATHER, backModel, beltModel, check, faceModel, furTrim, handModel, hatModel, petModel, weaveOf, type Fit, type Pet } from './lookmodels';
import { COVERS_HAIR, relicModel } from './relicmodels';

/** 0 is untrained, 1 is the biggest the model goes. Cardio earns trail gear instead of size. */
export type Physique = Record<Group, number>;

interface Skin { ramp: string[]; hair: string; dark: string; kilt: [string, string, string]; belt: string; boot: string }
const SKINS: Record<HeroKind, Skin> = {
  bram: { ramp: ['#4a2219', '#7d3f2a', '#ac6040', '#d08a5c', '#e8b07e', '#f8d6a6'], hair: '#b3431c', dark: '#7d2a14',
    kilt: ['#7c2430', '#4a1524', '#d9a441'], belt: '#3a2419', boot: '#54341f' },
  tuck: { ramp: ['#1d1f2a', '#343846', '#525869', '#747b8a', '#9aa1ab', '#c9cdd0'], hair: '#1b1c26', dark: '#1b1c26',
    kilt: ['#2f5d43', '#173a31', '#e0b64c'], belt: '#5a3520', boot: '#3d2a22' },
};

const ellipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  Math.hypot((x - cx) / rx, (y - cy) / ry);

function torsoPaint(p: Physique) {
  return (x: number, y: number, front: boolean) => {
    const ax = Math.abs(x);
    let s = 0.5 + 0.14 * y - 0.18 * ax;
    if (!front) {
      if (ax < 0.05) s -= 0.12 + 0.25 * p.back;
      const blade = ellipse(ax, y, 0.42, 0.66, 0.34, 0.17);
      if (blade < 1) s += p.back * 0.28 * (1 - blade);
      else if (blade < 1.2) s -= p.back * 0.28;
      return s;
    }
    const pec = ellipse(ax, y, 0.37, 0.66, 0.35, 0.125);
    if (pec < 1) s += p.chest * (0.12 + (y - 0.6) * 1.5);
    else if (pec < 1.22 && y < 0.69) s -= 0.08 + p.chest * 0.32;
    if (ax < 0.035 && y > 0.12 && y < 0.78) s -= 0.06 + 0.24 * Math.max(p.chest, p.core);
    for (const row of [0.2, 0.32, 0.44]) {
      const ab = Math.max(Math.abs(ax - 0.16) / 0.12, Math.abs(y - row) / 0.05);
      if (ab < 0.85) s += p.core * (0.13 + (y - row) * 2);
      else if (ab < 1.25) s -= p.core * 0.26;
    }
    if (ax > 0.4 && ax < 0.85 && y > 0.25 && y < 0.5 && Math.sin((y - ax * 0.25) * 70) > 0.45) s -= p.core * 0.2;
    if (y > 0.83 && y < 0.86 && ax > 0.08 && ax < 0.6) s -= 0.16;
    return s;
  };
}

/** Limb shading: bright belly of the muscle, dark crease at the edge. */
const limbPaint = (level: number, peak: number) => (x: number, y: number, front: boolean) => {
  let s = 0.52 + (front ? 0.05 : -0.05) - 0.12 * Math.abs(x);
  // Lit from above: the crease only shows under the muscle.
  const e = ellipse(x, y, front ? 0.08 : 0, peak, 0.75, 0.3);
  if (e < 1) s += level * 0.3 * (1 - e * e);
  else if (e < 1.2 && y < peak) s -= level * 0.2;
  return s;
};

function bramHead(skin: Skin, topknot: boolean) {
  const g = new THREE.Group(), hair = flat(skin.hair), dark = flat(skin.dark);
  const face = painted(skin.ramp, (x, y, front) => {
    const ax = Math.abs(x);
    if (front) {
      if (y > 0.62 && y < 0.7 && ax > 0.14 && ax < 0.62) return skin.dark;
      if (y > 0.46 && y < 0.51 && ax > 0.2 && ax < 0.56) return 0.3;
    }
    return 0.62 + 0.12 * y - 0.2 * ax;
  });
  g.add(mesh(loft([{ y: 0, w: .22, d: .22 }, { y: .16, w: .31, d: .3 }, { y: .5, w: .35, d: .34 },
    { y: .78, w: .34, d: .34 }, { y: .95, w: .22, d: .24 }]), face));
  for (const s of [-1, 1]) {
    g.add(box(.13, .085, .04, flat('#f4ead6'), s * .145, .54, .315), box(.06, .085, .04, flat('#1b2a3a'), s * .145, .54, .33));
  }
  g.add(box(.11, .2, .14, flat(skin.ramp[4]), 0, .42, .37));
  // Beard, moustache and a braid down the chest.
  g.add(mesh(loft([{ y: -.3, w: .1, d: .1, z: .22 }, { y: -.1, w: .25, d: .2, z: .14 }, { y: .14, w: .35, d: .31, z: .06 },
    { y: .3, w: .37, d: .33, z: .03 }], 8), hair));
  for (const s of [-1, 1]) {
    const m = box(.2, .09, .1, dark, s * .1, .3, .4); m.rotation.z = s * -.3; g.add(m);
    g.add(box(.09, .17, .1, flat(skin.ramp[3]), s * .37, .46, 0));
  }
  g.add(mesh(new THREE.IcosahedronGeometry(.085, 0), flat('#d9a441'), 0, -.32, .24));
  g.add(mesh(new THREE.IcosahedronGeometry(.08, 0), hair, 0, -.43, .25));
  // Swept-back crest and topknot.
  if (!topknot) return g;
  g.add(mesh(loft([{ y: .74, w: .3, d: .36, z: -.05 }, { y: .95, w: .26, d: .32, z: -.05 }, { y: 1.06, w: .13, d: .2, z: -.1 }], 8), hair));
  g.add(mesh(new THREE.IcosahedronGeometry(.16, 0), hair, 0, 1.12, -.2));
  return g;
}

function tuckHead(skin: Skin) {
  const g = new THREE.Group(), white = flat('#ece6d8'), black = flat('#1b1c26');
  const ramp = ['#8d8a86', '#b5b0a8', '#d2ccc0', '#ece6d8', '#fffaf0'];
  const stripes = painted(ramp, (x, y, front) => {
    const ax = Math.abs(x);
    if (!front) return ax < 0.85 ? skin.ramp[1] : '#ece6d8';
    if (ax > 0.22 && ax < 0.6 && y > 0.18) return y > 0.62 && ax > 0.5 ? skin.ramp[1] : '#1b1c26';
    return 0.6 + 0.25 * y - 0.2 * ax;
  });
  for (const s of [-1, 1]) g.add(box(.085, .085, .05, flat('#ffd467', { emissive: '#6b4a10' }), s * .17, .55, .33));
  g.add(mesh(loft([{ y: 0, w: .24, d: .22 }, { y: .16, w: .36, d: .32 }, { y: .5, w: .4, d: .36 },
    { y: .78, w: .33, d: .32 }, { y: .95, w: .17, d: .2 }]), stripes));
  const snout = mesh(loft([{ y: 0, w: .25, d: .2 }, { y: .24, w: .18, d: .14 }, { y: .4, w: .11, d: .09 }], 8), white, 0, .3, .24);
  snout.rotation.x = 1.42; g.add(snout);
  g.add(box(.17, .13, .1, black, 0, .38, .67), box(.2, .035, .3, black, 0, .235, .5));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.IcosahedronGeometry(.13, 0), black, s * .33, .86, -.04));
    g.add(mesh(new THREE.IcosahedronGeometry(.07, 0), white, s * .34, .89, .06));
  }
  return g;
}

export interface Hero { root: THREE.Group; /** `swing` is 1 with the right arm raised to strike, and -1 at the end of the blow. */ animate(time: number, flex: number, swing?: number): void }

export function buildHero(kind: HeroKind, p: Physique, gear: Equipped, looks: Looks = plainLooks()): Hero {
  const skin = { ...SKINS[kind], ...(looks.beard && BEARDS[looks.beard]) }, fur = looks.fur && FURS[looks.fur];
  if (kind === 'tuck' && fur) skin.ramp = fur;
  const root = new THREE.Group(), upper = new THREE.Group();
  root.add(upper);
  const { chest, back, shoulders, arms, legs, core, cardio } = p;

  const chestW = .56 + .36 * back + .24 * chest;
  upper.add(mesh(loft([
    { y: 2.55, w: mix(.42, .54, core), d: mix(.29, .37, core) },
    { y: 2.95, w: mix(.4, .55, core), d: mix(.26, .35, core) },
    { y: 3.4, w: mix(.46, .6, core) + .2 * back, d: .29 + .1 * back, f: .05 * core },
    { y: 3.8, w: chestW, d: .32 + .16 * back, f: .03 + .24 * chest },
    { y: 4.15, w: chestW * 1.03, d: .31 + .16 * back, f: .02 + .22 * chest },
    { y: 4.42, w: chestW * .82, d: .26 + .13 * back, f: .06 * chest },
    { y: 4.62, w: .27 + .2 * back, d: .2 + .1 * back },
    { y: 4.9, w: mix(.15, .27, back), d: mix(.15, .25, back) },
  ], 14), painted(skin.ramp, torsoPaint(p), 128, 80)));

  const head = kind === 'bram' ? bramHead(skin, !(gear.head && COVERS_HAIR.has(gear.head)) && !(looks.hat && COVERS_HAIR_TOO.has(looks.hat))) : tuckHead(skin);
  if (looks.hat) head.add(hatModel(looks.hat));
  if (looks.face) head.add(faceModel(looks.face, kind));
  if (gear.head) head.add(relicModel(gear.head));
  head.position.set(0, 4.76, .05);
  head.scale.setScalar(1.16);
  upper.add(head);

  const fit: Fit = { kind, back, chestW, neck: mix(.2, .33, back), wrist: mix(.105, .29, arms), fist: mix(.13, .2, arms) };
  if (looks.back) upper.add(backModel(looks.back, fit));
  let held: THREE.Group | undefined;
  const joints: { s: number; shoulder: THREE.Group; elbow: THREE.Group }[] = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group(), elbow = new THREE.Group();
    shoulder.position.set(s * (chestW * .9 + .1 + .16 * shoulders), 4.2, 0);
    const dr = .19 + .27 * shoulders;
    const delt = mesh(loft([{ y: -.95, w: .45, d: .45 }, { y: -.35, w: .95, d: .95 }, { y: .3, w: .92, d: .92 }, { y: .85, w: .4, d: .45 }], 8),
      painted(skin.ramp, limbPaint(shoulders, .6), 48, 32));
    delt.scale.set(dr, dr * 1.12, dr);
    shoulder.add(delt);
    const r = mix(.125, .37, arms);
    shoulder.add(mesh(loft([{ y: -1.05, w: r * .72, d: r * .74 }, { y: -.75, w: r * .98, d: r, f: r * .12 },
      { y: -.45, w: r, d: r, f: r * .2 }, { y: 0, w: r * .82, d: r * .85 }], 8), painted(skin.ramp, limbPaint(arms, .5), 64, 40)));
    elbow.position.y = -1;
    const fr = mix(.105, .29, arms);
    elbow.add(mesh(loft([{ y: -.92, w: fr * .55, d: fr * .55 }, { y: -.5, w: fr * .86, d: fr * .86 }, { y: -.2, w: fr * 1.06, d: fr },
      { y: .06, w: fr * .82, d: fr * .85 }], 8), painted(skin.ramp, limbPaint(arms * .8, .7), 64, 40)));
    elbow.add(mesh(loft([{ y: -.93, w: fr * .72, d: fr * .72 }, { y: -.62, w: fr * .95, d: fr * .95 }], 8), flat(skin.belt)));
    const h = mix(.13, .2, arms);
    elbow.add(box(h * 1.3, h * 1.7, h * 1.5, flat(skin.ramp[kind === 'tuck' ? 1 : 3]), 0, -.92 - h * .75, 0));
    if (looks.hands) elbow.add(handModel(looks.hands, fit));
    if (gear.hand && s === 1) {
      held = relicModel(gear.hand);
      held.position.set(0, -.92 - h * .75, h * 1.1); elbow.add(held);
    }
    shoulder.add(elbow); upper.add(shoulder);
    joints.push({ s, shoulder, elbow });

    const lx = mix(.23, .34, legs), t = mix(.17, .37, legs), c = mix(.125, .28, legs);
    const legRamp = looks.outfit === 'trousers' ? LEATHER : skin.ramp;
    root.add(mesh(loft([{ y: 1.2, w: t * .66, d: t * .7 }, { y: 1.6, w: t * .92, d: t, f: t * .12 }, { y: 2.15, w: t * .95, d: t }, { y: 2.6, w: t * .5, d: t * .6 }], 8),
      painted(legRamp, limbPaint(legs, .4), 64, 40), s * lx, 0, 0));
    root.add(mesh(loft([{ y: .35, w: c * .7, d: c * .7 }, { y: .85, w: c, d: c * 1.12, z: -.03 }, { y: 1.24, w: t * .68, d: t * .72 }], 8),
      painted(legRamp, limbPaint(legs, .6), 64, 40), s * lx, 0, 0));
    root.add(mesh(loft([{ y: .1, w: c * .82, d: c * .86 }, { y: .52, w: c * .92, d: c * .95 }, { y: .6, w: c * 1.05, d: c * 1.08 }], 8), flat(skin.boot), s * lx));
    if (cardio > .15) root.add(mesh(loft([{ y: .5, w: c * 1.12, d: c * 1.16 }, { y: .66, w: c * 1.2, d: c * 1.24 }], 8), flat('#d9a441'), s * lx));
    root.add(box(c * 1.7, .2, c * 2 + .24, flat(skin.boot), s * lx, .1, .1));
  }

  const weave = weaveOf(looks.outfit) ?? check(...skin.kilt);
  const hem = Math.max(.6, mix(.23, .34, legs) + mix(.17, .37, legs) + .1), waist = mix(.45, .58, core);
  if (looks.outfit === 'trousers') {
    root.add(mesh(loft([{ y: 2.02, w: hem * .8, d: hem * .6 }, { y: 2.3, w: hem * .93, d: hem * .72 }, { y: 2.68, w: waist, d: waist * .72 }], 14), painted(LEATHER, (x, y) => .5 + .2 * y - .15 * Math.abs(x), 64, 24)));
  } else {
    root.add(mesh(loft([{ y: 1.62, w: hem, d: hem * .74 }, { y: 2.2, w: hem * .96, d: hem * .72 }, { y: 2.68, w: waist, d: waist * .72 }], 14),
      painted(['#000'], (_x, _y, _f, px, py) => weave(px, py), 128, 48)));
    if (looks.outfit === 'furkilt') root.add(furTrim(1.66, hem * .98));
  }
  root.add(mesh(loft([{ y: 2.58, w: waist + .04, d: waist * .72 + .05 }, { y: 2.8, w: waist + .04, d: waist * .72 + .05 }], 14), flat(skin.belt)));
  root.add(box(.26, .26, .1, flat('#d9a441'), 0, 2.69, waist * .72 + .06));

  if (looks.belt) root.add(...beltModel(waist));
  if (gear.charm) {
    const charm = relicModel(gear.charm);
    charm.position.set(-.27, 2.3, hem * .74 + .06); charm.rotation.x = -.08; charm.scale.setScalar(.8); root.add(charm);
  }

  if (kind === 'tuck' && looks.back !== 'cloak' && looks.back !== 'mantle') {
    const tail = mesh(loft([{ y: -.8, w: .06, d: .06 }, { y: -.4, w: .2, d: .16 }, { y: 0, w: .13, d: .12 }], 7), flat(skin.ramp[3]), 0, 2.3, -.45);
    tail.rotation.x = .9; root.add(tail);
  }

  // Whatever is worn on the back takes the place of the travelling gear.
  if (cardio > .33 && !['cape', 'cloak', 'mantle'].includes(looks.back ?? '')) {
    const cloth = flat(skin.kilt[0]), nw = mix(.2, .33, back);
    upper.add(mesh(loft([{ y: 4.66, w: nw + .12, d: nw + .1 }, { y: 4.84, w: nw + .08, d: nw + .06 }], 9), cloth));
    const end = box(.2, .62, .08, cloth, -.42, 4.38, .4 + .2 * back + .16 * chest); end.rotation.set(-.12, 0, -.15); upper.add(end);
  }
  if (cardio > .6 && !looks.back) {
    const z = -(.52 + .2 * back), roll = mesh(new THREE.CylinderGeometry(.22, .22, 1.5, 8), flat('#a88a5a'), 0, 4.3, z);
    roll.rotation.z = Math.PI / 2; upper.add(roll, box(.8, .95, .36, flat('#6b4527'), 0, 3.6, z));
    for (const s of [-1, 1]) {
      const strap = mesh(new THREE.CylinderGeometry(.25, .25, .1, 8), flat(skin.belt), s * .5, 4.3, z); strap.rotation.z = Math.PI / 2; upper.add(strap);
    }
  }

  let pet: Pet | undefined;
  if (looks.pet) {
    pet = petModel(looks.pet);
    if (looks.pet === 'raven') { pet.root.position.set(-(chestW * .9 + .1 + .16 * shoulders), 4.2 + (.19 + .27 * shoulders) * .95, 0); upper.add(pet.root); }
    else { pet.root.position.set(-1.55, 0, .15); pet.root.rotation.y = .35; pet.root.scale.setScalar(1.25); root.add(pet.root); }
  }

  const spread = .1 + .2 * back + .06 * arms;
  return {
    root,
    animate(time, flex, swing = 0) {
      pet?.animate(time);
      const f = clamp(flex), breath = Math.sin(time * 1.8);
      upper.position.y = breath * .018;
      upper.scale.z = 1 + breath * .012 + f * .05;
      head.rotation.y = Math.sin(time * .5) * .16 * (1 - f);
      for (const { s, shoulder, elbow } of joints) {
        shoulder.rotation.z = s * mix(spread + breath * .015, 1.72 + Math.sin(time * 14) * .02, f);
        shoulder.rotation.x = Math.sin(time * .9 + s) * .03 * (1 - f);
        elbow.rotation.z = s * mix(-.12, 1.95, f);
        elbow.rotation.x = mix(-.18, 0, f);
        if (swing && s === 1) {
          const reach = -1.3 - swing * 1.5, on = Math.min(1, Math.abs(swing) * 2.5);
          shoulder.rotation.x = mix(shoulder.rotation.x, reach, on);
          elbow.rotation.x = mix(elbow.rotation.x, -.15 - Math.max(0, swing) * .9, on);
        }
        // Whatever is held stays upright however the arm moves.
        if (held && s === 1) {
          held.rotation.z = (-shoulder.rotation.z - elbow.rotation.z) * (swing ? 0 : 1);
          held.rotation.x = swing ? Math.PI * .62 * Math.min(1, Math.abs(swing) * 2.5) : 0;
        }
      }
    },
  };
}
