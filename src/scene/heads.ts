import * as THREE from 'three';
import { isHuman, type HeroKind, type Sex, type Who } from '../game/heroes';
import { box, flat, loft, mesh, painted } from './lowpoly';
import { cyl, horn, ring, turned } from './relicmodels';

export interface Skin {
  /** Dark to light. */ ramp: string[]; hair: string; dark: string; kilt: [string, string, string]; belt: string; boot: string;
  /** Which step of the ramp the hands are. */ hand: number;
  /** How much paler the belly is. */ belly?: number;
}
const WARM = { belt: '#3a2419', boot: '#54341f', hand: 3 }, DARK = { belt: '#5a3520', boot: '#3d2a22' };
const SKINS: Record<HeroKind, Skin & { /** Changes for the female version. */ female?: Partial<Skin> }> = {
  bram: { ...WARM, ramp: ['#4a2219', '#7d3f2a', '#ac6040', '#d08a5c', '#e8b07e', '#f8d6a6'], hair: '#b3431c', dark: '#7d2a14', kilt: ['#7c2430', '#4a1524', '#d9a441'] },
  oren: { ...WARM, ramp: ['#1f0f0c', '#3a1d15', '#5b3021', '#7c4630', '#a06344', '#c78a62'], hair: '#241a20', dark: '#120c12', kilt: ['#1f6f74', '#123f4a', '#f0c25a'] },
  jun: { ...WARM, ramp: ['#4d2a1c', '#83502f', '#b57a4a', '#d9a26c', '#efc492', '#fce3ba'], hair: '#1f1d29', dark: '#100f17', kilt: ['#2c3a72', '#1a2148', '#d9dfe6'] },
  soren: { ...WARM, ramp: ['#5a2c26', '#94533f', '#c5805f', '#e5a983', '#f6cda8', '#ffe8cf'], hair: '#dfb04e', dark: '#a8742a', kilt: ['#3f6f9a', '#26476b', '#f6ead2'] },
  duo: { ...WARM, ramp: ['#5f332a', '#9c6250', '#cd9279', '#ebba9f', '#f9dac5', '#fff0e4'], hair: '#5d412b', dark: '#3b2719', kilt: ['#5a6b3a', '#38451f', '#f0c25a'],
    female: { hair: '#70402a', dark: '#472415' } },
  tuck: { ...DARK, hand: 1, ramp: ['#1d1f2a', '#343846', '#525869', '#747b8a', '#9aa1ab', '#c9cdd0'], hair: '#1b1c26', dark: '#1b1c26', kilt: ['#2f5d43', '#173a31', '#e0b64c'],
    female: { kilt: ['#7a4a86', '#4a2a58', '#e0b64c'] } },
  burl: { ...DARK, hand: 1, belly: .16, ramp: ['#24130d', '#432519', '#653a25', '#875234', '#ab734a', '#d3a274'], hair: '#432519', dark: '#24130d', kilt: ['#b0552a', '#6e2f1a', '#f0d08a'],
    female: { ramp: ['#33200f', '#5f3d1d', '#8a5c2d', '#b08044', '#cfa365', '#ecd09a'], kilt: ['#2f6f5a', '#1a443b', '#f0d08a'] } },
  fenn: { ...DARK, hand: 2, belly: .22, ramp: ['#1b2230', '#333e50', '#546174', '#7a8798', '#a7b1bc', '#dde3e6'], hair: '#333e50', dark: '#1b2230', kilt: ['#4a4f8a', '#2a2d58', '#c9d3e8'],
    female: { ramp: ['#241c24', '#44363f', '#6b5760', '#947e84', '#bda9aa', '#eadedb'], kilt: ['#8a2f4a', '#521a30', '#f0c9b0'] } },
  goldric: { ...WARM, belly: .16, ramp: ['#54300f', '#875019', '#b87a2a', '#dba145', '#f0c46e', '#fde6ab'], hair: '#7a3212', dark: '#4f1d0c', kilt: ['#7a2230', '#4a1220', '#ffd467'] },
  angus: { ...DARK, hand: 1, ramp: ['#3a160c', '#66290f', '#944217', '#b95f27', '#d88545', '#f0b278'], hair: '#c06a2b', dark: '#8a431a', kilt: ['#2f5d43', '#1a3a2c', '#e6dcc2'],
    female: { ramp: ['#4d2e16', '#7d5128', '#ab783f', '#cf9f5c', '#e8c283', '#fae3b4'], hair: '#e3b468', dark: '#ab783f', kilt: ['#3a6a9a', '#21426b', '#f6ead2'] } },
  skarn: { ...DARK, hand: 1, belly: .3, ramp: ['#0f2b26', '#1b4a3c', '#2c6e50', '#479264', '#78b87c', '#c0dd9c'], hair: '#d9662a', dark: '#8f3518', kilt: ['#8a5a22', '#5a3614', '#7fd4e2'],
    female: { ramp: ['#13263f', '#1f4263', '#2f658a', '#4a8cae', '#7db8c9', '#c5e4dc'], hair: '#e0a13a', dark: '#a0601f', kilt: ['#8a3a5a', '#58203a', '#ffd98a'] } },
  gorm: { ...DARK, hand: 3, ramp: ['#1c2c17', '#334d24', '#507236', '#71964a', '#97b863', '#c5d98d'], hair: '#1d1a22', dark: '#0f0d13', kilt: ['#5a4034', '#35241d', '#c0392b'] },
  hopkin: { ...DARK, hand: 4, belly: .24, ramp: ['#3f2c20', '#6a4d38', '#937054', '#b99676', '#d9bc9c', '#f5e6d0'], hair: '#6a4d38', dark: '#3f2c20', kilt: ['#4d7a3a', '#2c4c24', '#ffe08a'],
    female: { ramp: ['#4a4650', '#77727e', '#a19ca6', '#c4c0c8', '#e2dfe4', '#ffffff'], kilt: ['#c0566a', '#7e3044', '#fff0c0'] } },
};
export const skinOf = ({ hero, sex }: Who): Skin => ({ ...SKINS[hero], ...(sex === 'female' ? SKINS[hero].female : {}) });

/** Where things worn on the face go. */
export const FACE = (hero: HeroKind) => {
  const flatFace = isHuman(hero) || hero === 'gorm';
  return { flatFace, x: flatFace ? .145 : .17, y: flatFace ? .54 : .55, z: flatFace ? .37 : .39, r: flatFace ? .375 : .425, nose: NOSE[hero] ?? .47 };
};
const NOSE: Partial<Record<HeroKind, number>> = { tuck: .72, burl: .66, fenn: .8, goldric: .66, angus: .72, skarn: .78, gorm: .46, hopkin: .58 };

const ico = (r: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.IcosahedronGeometry(r, 0), m, x, y, z);
const cone = (r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.ConeGeometry(r, h, 4), m, x, y, z);
const both = (f: (s: number) => THREE.Object3D) => [f(-1), f(1)];
const GOLD = '#d9a441';

/** A plait hanging in front of a shoulder. */
const plait = (s: number, m: THREE.Material, long = 5) => [
  ...Array.from({ length: long }, (_, i) => ico(.105 - i * .008, m, s * (.36 + i * .015), .2 - i * .15, .02 + i * .075)),
  cyl(.06, .06, .07, flat(GOLD), s * (.36 + long * .015), .23 - long * .15, .02 + long * .073), ico(.065, m, s * (.36 + long * .015), .14 - long * .15, .02 + long * .075)];
const lashes = (x: number, y: number, z: number) => both(s => turned(box(.12, .035, .05, flat('#15131b'), s * (x + .03), y, z), 0, 0, s * .3));
/** Hair close to the skull, which goes under any hat, and hair down the back of the neck. */
const scalp = (m: THREE.Material, bare: boolean, nape = .1) => [
  mesh(loft([{ y: nape, w: .27, d: .16, z: -.2 }, { y: .5, w: .37, d: .27, z: -.13 }, { y: .74, w: .375, d: .3, z: -.1 }], 9), m),
  ...(bare ? [mesh(loft([{ y: .7, w: .38, d: .37, z: -.02 }, { y: .88, w: .37, d: .37, z: -.03 }, { y: 1.02, w: .25, d: .26, z: -.05 }, { y: 1.06, w: .1, d: .1, z: -.05 }], 9), m)] : [])];

function human(kind: HeroKind, sex: Sex, skin: Skin, bare: boolean, plain: boolean): THREE.Object3D[] {
  const hair = flat(skin.hair), dark = flat(skin.dark), female = sex === 'female', o: THREE.Object3D[] = [];
  const face = painted(skin.ramp, (x, y, front, px, py) => {
    const ax = Math.abs(x);
    if (front) {
      if (kind === 'duo' && female && y > .32 && y < .45 && ax > .3 && ax < .62) return (px * 5 + py * 3) % 7 === 0 ? '#c98468' : '#f3b5a2';
      if (y > (female ? .64 : .62) && y < .7 && ax > .14 && ax < .62) return skin.dark;
      if (y > .46 && y < .51 && ax > .2 && ax < .56) return female ? .5 : .3;
    }
    return .62 + .12 * y - .2 * ax;
  });
  o.push(mesh(loft(female
    ? [{ y: .02, w: .15, d: .18, z: .03 }, { y: .16, w: .26, d: .27, z: .01 }, { y: .5, w: .34, d: .33 }, { y: .78, w: .34, d: .34 }, { y: .95, w: .22, d: .24 }]
    : [{ y: 0, w: .22, d: .22 }, { y: .16, w: .31, d: .3 }, { y: .5, w: .35, d: .34 }, { y: .78, w: .34, d: .34 }, { y: .95, w: .22, d: .24 }]), face));
  const iris = flat({ oren: '#3a1d15', jun: '#2a1a14', soren: '#2f658a', duo: '#5f8a9c' }[kind as string] ?? (female ? '#2f5d43' : '#1b2a3a'));
  o.push(...both(s => box(.13, .085, .04, flat('#f4ead6'), s * .145, .54, .315)), ...both(s => box(.06, .085, .04, iris, s * .145, .54, .33)));
  o.push(female ? box(.085, .15, .1, flat(skin.ramp[4]), 0, .42, .35) : box(.11, .2, .14, flat(skin.ramp[4]), 0, .42, .37));
  o.push(...both(s => box(.09, .17, .1, flat(skin.ramp[3]), s * .37, .46, 0)));
  if (female) o.push(...lashes(.145, .6, .325), box(.15, .04, .05, flat('#a8483f'), 0, .24, .3), ...both(s => ico(.04, flat(GOLD), s * .41, .34, .02)));

  if (kind === 'duo') {
    if (!female) o.push(box(.17, .035, .05, flat('#b9685a'), 0, .22, .31));
    o.push(...both(s => turned(box(.05, .03, .05, flat(female ? '#a8483f' : '#b9685a'), s * .095, female ? .25 : .232, .295), 0, 0, s * .6)));
    const wire = flat('#23222b');
    if (!female && !plain) o.push(...[...both(s => { const r = ring(.125, .017, wire, s * .15, .53, .385); r.scale.y = .92; return r; }), box(.07, .022, .03, wire, 0, .56, .4), ...both(s => box(.022, .025, .36, wire, s * .335, .56, .2))].map(m => { m.castShadow = false; return m; }));
    if (female) o.push(...(plain ? [] : [ring(.036, .012, flat('#ffd98a', { emissive: '#6b4a10' }), -.055, .35, .4)]), ...both(s => ico(.045, flat('#b8322c'), s * .41, .26, .02)));
  }

  // Beards
  const tache = (w: number, drop: number) => both(s => turned(box(w, .08, .1, dark, s * w * .5, .3, .39), 0, 0, -s * drop));
  if (!female && kind === 'bram') {
    o.push(mesh(loft([{ y: -.3, w: .1, d: .1, z: .22 }, { y: -.1, w: .25, d: .2, z: .14 }, { y: .14, w: .35, d: .31, z: .06 }, { y: .3, w: .37, d: .33, z: .03 }], 8), hair),
      ...both(s => turned(box(.2, .09, .1, dark, s * .1, .3, .4), 0, 0, -s * .3)), ico(.085, flat(GOLD), 0, -.32, .24), ico(.08, hair, 0, -.43, .25));
  }
  if (!female && kind === 'oren') o.push(mesh(loft([{ y: -.06, w: .2, d: .2, z: .07 }, { y: .1, w: .32, d: .3, z: .03 }, { y: .27, w: .355, d: .325, z: .015 }], 8), hair), ...tache(.15, .25));
  if (!female && kind === 'jun') o.push(...tache(.19, .5), mesh(loft([{ y: -.2, w: .03, d: .03, z: .31 }, { y: .02, w: .09, d: .07, z: .26 }, { y: .16, w: .1, d: .06, z: .27 }], 6), hair));
  if (!female && kind === 'soren') o.push(mesh(loft([{ y: -.24, w: .08, d: .08, z: .18 }, { y: -.02, w: .25, d: .22, z: .1 }, { y: .14, w: .34, d: .31, z: .05 }, { y: .29, w: .365, d: .33, z: .02 }], 8), hair), ...tache(.17, .3));

  // Hair
  if (kind === 'bram') {
    if (female) o.push(...scalp(hair, bare), ...plait(1, hair, 6), ...(bare ? [ico(.13, hair, -.12, 1.02, .1), ico(.12, hair, .1, 1.04, .05)] : []));
    else if (bare) o.push(mesh(loft([{ y: .74, w: .3, d: .36, z: -.05 }, { y: .95, w: .26, d: .32, z: -.05 }, { y: 1.06, w: .13, d: .2, z: -.1 }], 8), hair), ico(.16, hair, 0, 1.12, -.2));
  }
  if (kind === 'oren') {
    // Locs, longer for Zuri, with gold beads.
    o.push(...scalp(hair, bare, .3));
    const n = female ? 13 : 11, long = female ? .85 : .5;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i - (n - 1) / 2) * (female ? .31 : .34), h = long - (i % 3) * .07, x = Math.sin(a) * .42, z = Math.cos(a) * .36 - .03;
      o.push(cyl(.055, .04, h, i % 2 ? hair : dark, x, .72 - h / 2, z, 5));
      if (i % 3 === 1) o.push(cyl(.06, .06, .06, flat(GOLD), x, .8 - h, z, 5));
    }
    if (bare) o.push(...[0, 1, 2, 3, 4].map(i => turned(cyl(.06, .05, .34, i % 2 ? dark : hair, (i - 2) * .12, 1.03, -.02, 5), 1.1, 0, (i - 2) * -.2)));
  }
  if (kind === 'jun') {
    o.push(...scalp(hair, bare, .25));
    if (female) o.push(...both(s => mesh(loft([{ y: .08, w: .05, d: .07 }, { y: .72, w: .07, d: .13 }], 5), hair, s * .36, 0, .13)), ...(bare ? [box(.44, .1, .07, hair, 0, .74, .34)] : []));
    if (bare) o.push(ico(female ? .2 : .15, hair, 0, 1.17, -.1), cyl(.11, .13, .07, flat(female ? '#c0392b' : '#d9dfe6'), 0, 1.05, -.08), ...(female ? both(s => turned(cyl(.02, .02, .62, flat(GOLD), 0, 1.2, -.1, 4), 0, 0, s * .95)) : []));
  }
  if (kind === 'duo') {
    o.push(...scalp(hair, bare && !female, female ? -.35 : .3));
    const lock = (x: number, y: number, z: number, h: number, w: number, lean: number, m = hair) => turned(mesh(loft([{ y: -h, w: w * .25, d: .03 }, { y: -h * .5, w, d: .055 }, { y: .05, w: w * .8, d: .06 }], 6), m, x, y, z), -.1, 0, lean);
    if (female) {
      // Half up, with the rest loose over both shoulders.
      o.push(...both(s => mesh(loft([{ y: -.62, w: .04, d: .04, x: s * .06, z: .3 }, { y: -.36, w: .1, d: .09, x: s * .06, z: .19 }, { y: .1, w: .1, d: .13, x: s * .02, z: 0 }, { y: .74, w: .06, d: .17, x: -s * .03, z: 0 }], 7), hair, s * .37, 0, 0)),
        ...both(s => mesh(loft([{ y: -.5, w: .03, d: .03, z: .12 }, { y: -.1, w: .06, d: .07 }, { y: .6, w: .05, d: .08 }], 5), dark, s * .44, 0, -.12)));
      if (bare) o.push(mesh(loft([{ y: .72, w: .375, d: .29, z: -.1 }, { y: .84, w: .37, d: .33, z: -.06 }, { y: .95, w: .3, d: .32, z: -.05 }, { y: 1.04, w: .13, d: .18, z: -.07 }], 10), painted([skin.dark, skin.hair], (x, y, front) => (front && Math.abs(x) < .07) || y > .9 ? 0 : 1, 48, 16)), ico(.13, dark, 0, .93, -.38), ico(.1, hair, 0, .78, -.44));
    } else {
      // A tousled fringe, swept to one side.
      o.push(...[-.27, -.15, -.03, .1, .22, .31].map((x, i) => lock(x, .86, .35 - Math.abs(x) * .28, [.17, .23, .27, .24, .18, .2][i], .085, .32 + i * .04, i % 2 ? dark : hair)));
      if (bare) o.push(...[[-.2, 1.02, .1], [.02, 1.08, .14], [.22, 1.03, .06], [-.08, 1.07, -.1], [.14, 1.07, -.14], [-.26, .95, -.12], [.3, .92, -.08]].map(([x, y, z], i) => turned(ico(.13, i % 3 === 1 ? dark : hair, x, y, z), i, i * 2, i)));
    }
  }
  if (kind === 'soren') {
    o.push(...scalp(hair, bare, female ? -.3 : -.1), ...both(s => mesh(loft([{ y: female ? 0 : .1, w: .06, d: .12 }, { y: .4, w: .1, d: .17 }, { y: .78, w: .05, d: .15 }], 6), hair, s * .37, 0, -.04)));
    if (female) o.push(...plait(-1, hair), ...plait(1, hair));
    if (female && bare) o.push(...Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * .36; return ico(.085, i % 2 ? hair : dark, Math.sin(a) * .39, .9, Math.cos(a) * .37 - .02); }));
  }
  return o;
}

/** Tapers from the face to the nose. */
const muzzle = (w: number, d: number, long: number, m: THREE.Material, y = .3) => {
  const o = mesh(loft([{ y: 0, w, d }, { y: long * .6, w: w * .78, d: d * .75 }, { y: long, w: w * .5, d: d * .5 }], 8), m, 0, y, .24);
  o.rotation.x = 1.42; return o;
};
const eyes = (c: string, glow: string) => both(s => box(.09, .09, .05, flat(c, { emissive: glow }), s * .17, .55, .33));

function badger(skin: Skin): THREE.Object3D[] {
  const white = flat('#ece6d8'), black = flat('#1b1c26');
  const stripes = painted(['#8d8a86', '#b5b0a8', '#d2ccc0', '#ece6d8', '#fffaf0'], (x, y, front) => {
    const ax = Math.abs(x);
    if (!front) return ax < .85 ? skin.ramp[1] : '#ece6d8';
    if (ax > .22 && ax < .6 && y > .18) return y > .62 && ax > .5 ? skin.ramp[1] : '#1b1c26';
    return .6 + .25 * y - .2 * ax;
  });
  return [...both(s => box(.085, .085, .05, flat('#ffd467', { emissive: '#6b4a10' }), s * .17, .55, .33)),
    mesh(loft([{ y: 0, w: .24, d: .22 }, { y: .16, w: .36, d: .32 }, { y: .5, w: .4, d: .36 }, { y: .78, w: .33, d: .32 }, { y: .95, w: .17, d: .2 }]), stripes),
    muzzle(.25, .2, .4, white), box(.17, .13, .1, black, 0, .38, .67), box(.2, .035, .3, black, 0, .235, .5),
    ...both(s => ico(.13, black, s * .33, .86, -.04)), ...both(s => ico(.07, white, s * .34, .89, .06))];
}

/** Heads that aren't human share a skull, so every hat fits. Tall parts fold away under a close-fitting hat. */
function creature(kind: HeroKind, sex: Sex, skin: Skin, bare: boolean, horned: boolean): THREE.Object3D[] {
  const female = sex === 'female', at = (i: number) => flat(skin.ramp[i]), ink = flat('#17141c'), hair = flat(skin.hair), dark = flat(skin.dark), bone = flat('#efe3c6'), pink = flat('#c97a7c');
  const jaw = female ? .92 : 1;
  /** `mask` is how pale the lower face is. */
  const skull = (mask: number, w = 1) => mesh(loft([{ y: 0, w: .24 * w * jaw, d: .22 }, { y: .16, w: .36 * w * jaw, d: .32 }, { y: .5, w: .4 * w, d: .36 }, { y: .78, w: .35, d: .33 }, { y: .97, w: .2, d: .22 }]),
    painted(skin.ramp, (x, y, front) => .52 + .12 * y - .22 * Math.abs(x) + (front && (y < .36 || (Math.abs(x) > .5 && y < .6)) ? mask : 0) - (front && Math.abs(x) < .1 && y > .6 ? .16 : 0)));
  const o: THREE.Object3D[] = [];
  const nose = (z: number, w: number, m: THREE.Material = ink) => o.push(box(w, .12, .1, m, 0, .39, z), box(w * 1.1, .035, z * .4, ink, 0, .23, z * .72));

  if (kind === 'burl') {
    o.push(skull(.12, 1.08), ...eyes('#2a1810', '#000000'), ...both(s => box(.035, .035, .03, flat('#fff0d2'), s * .155, .575, .35)), muzzle(.27, .21, .34, at(5)));
    nose(.6, .19);
    o.push(...both(s => ico(.17, at(2), s * .32, .92, -.04)), ...both(s => ico(.09, at(4), s * .33, .95, .07)), ...both(s => ico(.15, at(3), s * .36, .24, .04)));
  }
  if (kind === 'fenn') {
    o.push(skull(.36), ...eyes('#ffd467', '#6b4a10'), muzzle(.21, .17, .5, at(5)));
    nose(.76, .13);
    o.push(...both(s => bare ? turned(cone(.15, .46, at(1), s * .25, 1.06, -.04), -.05, Math.PI / 4, -s * .16) : turned(cone(.13, .4, at(1), s * .5, .72, -.06), 0, 0, -s * 1.35)),
      ...(bare ? both(s => turned(cone(.08, .28, pink, s * .25, 1.03, .05), -.05, Math.PI / 4, -s * .16)) : []),
      ...both(s => turned(cone(.16, .42, at(4), s * .35, .12, .02), 0, 0, -s * 2.75)), ...both(s => turned(cone(.13, .36, at(3), s * .42, .3, -.04), 0, 0, -s * 2.3)),
      ...(female ? [] : [ico(.14, at(1), 0, .98, -.12)]));
  }
  if (kind === 'goldric') {
    o.push(skull(.16, 1.03), ...eyes('#3f7a4c', '#10240f'), muzzle(.26, .2, .32, at(5)));
    nose(.58, .17, pink);
    o.push(...both(s => ico(.14, at(female ? 1 : 3), s * .35, .87, 0)), ...both(s => ico(.085, at(5), s * .36, .88, .1)));
    if (!female) for (let i = 0; i < 26; i++) {
      const outer = i >= 13, a = (i % 13) / 13 * Math.PI * 2 + (outer ? .24 : 0), r = outer ? .54 : .45, y = .42 + Math.cos(a) * r * 1.12;
      if (!bare && y > .66) continue;
      const c = cone(.17, .46, outer ? dark : hair, Math.sin(a) * r, y, outer ? -.18 : -.04); c.rotation.z = -a; c.rotation.y = .3; o.push(c);
    }
    if (female && bare) o.push(ico(.1, at(1), 0, 1, .02));
    if (!female) o.push(cone(.1, .26, hair, 0, -.02, .28).rotateX(Math.PI));
  }
  if (kind === 'angus') {
    o.push(skull(0, 1.02), ...eyes('#2a1810', '#000000'), muzzle(.27, .22, .42, at(4), .27), turned(cyl(.17, .19, .13, flat('#d9a08c'), 0, .33, .64, 8), Math.PI / 2, 0, 0), ...both(s => box(.055, .06, .04, ink, s * .08, .36, .71)), box(.2, .03, .04, ink, 0, .25, .7),
      ...both(s => turned(mesh(loft([{ y: 0, w: .06, d: .04 }, { y: .18, w: .13, d: .06 }, { y: .4, w: .03, d: .03 }], 6), at(2), s * .36, .68, -.06), 0, 0, -s * 1.9)));
    if (!horned) o.push(...both(s => female ? horn([[s * .32, .82, -.04], [s * .62, .92, 0], [s * .82, 1.15, .04], [s * .86, 1.42, .04]], .085, bone) : horn([[s * .32, .8, -.04], [s * .64, .82, .02], [s * .86, .98, .1], [s * .92, 1.32, .14]], .125, bone)));
    // The shaggy fringe hangs below a hat too.
    o.push(...[-2, -1, 0, 1, 2].map(i => turned(mesh(loft([{ y: -.34 + Math.abs(i) * .03, w: .02, d: .02 }, { y: 0, w: .09, d: .06 }], 5), i % 2 ? dark : hair, i * .13, .86, .33 - Math.abs(i) * .03), -.12, 0, i * .08)));
    if (bare) o.push(mesh(loft([{ y: .82, w: .36, d: .35 }, { y: 1.02, w: .24, d: .25 }, { y: 1.08, w: .1, d: .1 }], 8), hair));
  }
  if (kind === 'skarn') {
    o.push(skull(.26, .96), ...eyes('#ffd23f', '#7a5a10'), ...both(s => box(.03, .09, .03, ink, s * .17, .55, .35)), ...both(s => turned(box(.2, .07, .16, at(1), s * .19, .64, .3), 0, 0, s * .2)), muzzle(.25, .15, .5, at(3), .32),
      ...both(s => box(.035, .04, .04, ink, s * .06, .42, .74)), box(.3, .03, .42, ink, 0, .23, .5), ...both(s => cone(.03, .08, bone, s * .1, .2, .68).rotateX(Math.PI)));
    if (female) o.push(...both(s => new THREE.Group().add(...[0, 1, 2].map(i => turned(cone(.13, .52 - i * .06, i % 2 ? dark : hair, s * (.5 + i * .02), .72 - i * .24, -.12), .2, 0, -s * (1.05 + i * .35))))));
    else o.push(...[0, 1, 2, 3, 4].filter(i => bare || i > 2).map(i => turned(cone(.1, .36 - i * .03, i % 2 ? dark : hair, 0, 1.06 - i * i * .055, .1 - i * .14), -.35 - i * .3, 0, 0)), ...both(s => turned(cone(.07, .26, at(1), s * .4, .3, -.05), 0, 0, -s * 1.7)));
  }
  if (kind === 'gorm') {
    o.push(mesh(loft([{ y: -.04, w: .27 * jaw, d: .26, z: .03 }, { y: .14, w: .38 * jaw, d: .34, z: .02 }, { y: .5, w: .36, d: .34 }, { y: .78, w: .34, d: .33 }, { y: .95, w: .21, d: .23 }]), painted(skin.ramp, (x, y, front) => front && y > .47 && y < .52 && Math.abs(x) > .2 && Math.abs(x) < .56 ? .25 : .55 + .14 * y - .2 * Math.abs(x))),
      ...both(s => box(.13, .08, .04, flat('#f4e9b0'), s * .145, .54, .315)), ...both(s => box(.055, .08, .04, flat('#a03020'), s * .145, .54, .33)), ...both(s => turned(box(.22, .08, .12, at(1), s * .14, .63, .31), 0, 0, s * .22)),
      box(.17, .15, .12, at(4), 0, .41, .36), box(.26, .035, .04, ink, 0, .22, .36), ...both(s => cone(female ? .045 : .06, female ? .17 : .26, bone, s * .14, female ? .27 : .3, .38)),
      ...both(s => turned(cone(.1, .46, at(3), s * .52, .56, -.04), 0, 0, -s * 1.25)), ...both(s => ico(.045, flat(GOLD), s * .5, .46, .02)));
    if (female) o.push(...scalp(hair, bare, .2), ...plait(-1, hair, 6), ...plait(1, hair, 6));
    else o.push(...(bare ? [0, 1, 2, 3, 4].map(i => mesh(loft([{ y: 0, w: .09, d: .12 }, { y: .3 - i * .02, w: .035, d: .08, z: -.05 }], 5), i % 2 ? dark : hair, 0, .92 - i * i * .03, .16 - i * .11)) : []), cyl(.06, .05, .3, hair, 0, .3, -.34, 5));
  }
  if (kind === 'hopkin') {
    o.push(skull(.3), ...eyes('#3a1d15', '#000000'), ...both(s => box(.035, .035, .03, flat('#ffffff'), s * .155, .575, .35)), muzzle(.21, .17, .26, at(5)));
    nose(.52, .1, pink);
    o.push(box(.1, .09, .04, flat('#fffaf0'), 0, .18, .46), ...both(s => ico(.13, at(5), s * .27, .24, .16)));
    // Up in the open, down the sides of the head under a hat. Juniper keeps one lopped over.
    o.push(...both(s => {
      const ear = new THREE.Group(), lop = female && s === 1;
      ear.add(mesh(loft([{ y: 0, w: .08, d: .06 }, { y: .4, w: .14, d: .07 }, { y: lop ? .44 : .8, w: .11, d: .06 }, { y: lop ? .48 : 1.02, w: .02, d: .02 }], 7), at(3)), box(.13, lop ? .3 : .62, .03, pink, 0, lop ? .26 : .46, .06));
      if (lop && bare) ear.add(turned(mesh(loft([{ y: 0, w: .12, d: .06 }, { y: .3, w: .12, d: .06 }, { y: .52, w: .03, d: .03 }], 7), at(3), .02, .46, 0), .15, 0, -2.4));
      if (bare) ear.position.set(s * .17, .88, -.05); else ear.position.set(s * .43, .72, -.06);
      ear.rotation.z = bare ? -s * .16 : -s * 2.75; return ear;
    }));
    if (female && bare) o.push(ico(.09, at(5), 0, 1, .1));
  }
  return o;
}

/** `plain` leaves off a character's own glasses or nose ring, to make way for something worn there. */
export function headModel(who: Who, skin: Skin, bare = true, horned = false, plain = false): THREE.Group {
  const g = new THREE.Group(), { hero, sex } = who;
  g.add(...(isHuman(hero) ? human(hero, sex, skin, bare, plain) : hero === 'tuck' ? badger(skin) : creature(hero, sex, skin, bare, horned)));
  if (sex === 'female' && !isHuman(hero)) { const f = FACE(hero); g.add(...lashes(f.x, f.y + .07, f.z - .035)); }
  return g;
}

/** Hangs from the back of the belt, or null for those without one. */
export function tailModel(hero: HeroKind, skin: Skin): THREE.Object3D | null {
  const m = (i: number) => flat(skin.ramp[i]), g = new THREE.Group();
  if (hero === 'tuck') g.add(mesh(loft([{ y: -.8, w: .06, d: .06 }, { y: -.4, w: .2, d: .16 }, { y: 0, w: .13, d: .12 }], 7), m(3)));
  else if (hero === 'burl') g.add(ico(.2, m(2), 0, -.1, 0));
  else if (hero === 'hopkin') g.add(ico(.24, m(5), 0, -.05, 0));
  else if (hero === 'fenn') g.add(mesh(loft([{ y: -1.15, w: .04, d: .04 }, { y: -.9, w: .17, d: .15 }, { y: -.45, w: .24, d: .2 }, { y: 0, w: .1, d: .1 }], 7), m(2)), mesh(loft([{ y: -1.2, w: .03, d: .03 }, { y: -.92, w: .18, d: .16 }], 7), m(5)));
  else if (hero === 'goldric' || hero === 'angus') g.add(cyl(.05, .04, 1.05, m(3), 0, -.5, 0, 5), ico(.15, flat(skin.hair), 0, -1.08, 0));
  else if (hero === 'skarn') g.add(horn([[0, .1, .1], [.05, -.35, -.05], [.2, -.95, 0], [.55, -1.5, .3], [.95, -1.65, .65]], .27, m(2)));
  else return null;
  g.position.set(0, 2.3, -.45); g.rotation.x = hero === 'skarn' ? .5 : .9;
  return g;
}
