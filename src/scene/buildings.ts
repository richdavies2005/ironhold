import * as THREE from 'three';
import type { BuildingId } from '../game/hold';
import { box, flat, loft, mesh, mix, painted } from './lowpoly';

export interface Building { root: THREE.Group; animate(time: number): void }

const brick = (ramp: string[], w = 64, h = 48) => painted(ramp, (_x, _y, _f, px, py) => {
  const row = Math.floor(py / 8), off = row % 2 ? 8 : 0;
  if (py % 8 === 0 || (px + off) % 16 === 0) return 0;
  const n = Math.sin((Math.floor((px + off) / 16) * 12.9 + row * 78.2)) * 43758.5;
  return .45 + (n - Math.floor(n)) * .4 + (py % 8 === 1 ? .15 : 0);
}, w, h);

const planks = (ramp: string[]) => painted(ramp, (_x, _y, _f, px, py) =>
  px % 10 === 0 ? 0 : .55 + Math.sin(px * 3.1 + Math.floor(px / 10) * 5 + Math.sin(py * .25)) * .22, 60, 48);

const STONE = ['#23262f', '#444a58', '#666d7a', '#8b909a', '#b3b4b6'];
const WOOD = ['#2c1a14', '#573420', '#7b4c2b', '#9d683b'];
const BLUE_ROOF = ['#1b2b3d', '#2b4a63', '#3c6a86', '#5790a6'], RED_ROOF = ['#3a1a18', '#6b2b22', '#94402b', '#b95c36'];
/** Finished buildings all share the blue roof, so progress reads at a glance. */
const roofFor = (tier: number) => planks(tier >= 4 ? BLUE_ROOF : RED_ROOF);

/** Tier 1 is an open hearth; each tier adds to it. */
function forge(tier: number): Building {
  const root = new THREE.Group();
  const stone = brick(STONE);
  const wood = planks(WOOD);
  const iron = flat('#3c414f'), gold = flat('#d9a441'), beam = flat('#4b2d1d');
  const roof = roofFor(tier);
  const glow = new THREE.MeshBasicMaterial({ color: '#ffb13b' });
  const light = new THREE.PointLight('#ff8a30', 14, 7, 1.6);

  // Hearth
  root.add(box(1.9, 1, 1.4, stone, 0, .5, 0), box(1.1, .5, .1, flat('#14100f'), 0, .55, .7));
  const coal = mesh(new THREE.IcosahedronGeometry(.34, 0), glow, 0, .48, .72);
  coal.scale.set(1.35, .7, .5); coal.castShadow = false; root.add(coal);
  light.position.set(0, .9, 1.5); root.add(light);
  const chimney = 1.6 + tier * .45;
  root.add(mesh(loft([{ y: 1, w: .8, d: .6 }, { y: 1.6, w: .42, d: .4 }, { y: 1 + chimney, w: .36, d: .34 }], 6), stone, 0, 0, -.15));
  root.add(mesh(loft([{ y: 0, w: .48, d: .46 }, { y: .16, w: .48, d: .46 }], 6), iron, 0, 1 + chimney, -.15));

  // Anvil on a stump
  const anvil = new THREE.Group();
  anvil.add(mesh(new THREE.CylinderGeometry(.3, .36, .5, 7), wood, 0, .25, 0), box(.3, .2, .24, iron, 0, .6, 0), box(.8, .2, .34, iron, 0, .79, 0));
  const horn = mesh(new THREE.ConeGeometry(.15, .42, 5), iron, .58, .8, 0); horn.rotation.z = -Math.PI / 2; anvil.add(horn);
  anvil.position.set(-1.55, 0, 1.25); root.add(anvil);

  if (tier >= 2) {
    for (const x of [-1.9, 1.9]) for (const z of [-1, 1.05]) root.add(box(.2, 2.5, .2, beam, x, 1.25, z));
    root.add(box(3.9, 2.1, .14, wood, 0, 1.05, -1.05));
    for (const s of [-1, 1]) {
      const r = box(2.5, .15, 2.8, roof, s * 1.12, 2.92, 0); r.rotation.z = -s * .46; root.add(r);
    }
    root.add(box(4, .16, .16, beam, 0, 2.42, 1.08), box(.24, .24, 3, beam, 0, 3.46, 0));
  }
  if (tier >= 3) {
    root.add(box(1.7, 1.8, 2.2, stone, 2.85, .9, -.05), box(.6, 1.15, .1, beam, 2.85, .58, 1.08));
    const r = box(2.1, .16, 2.6, roof, 2.95, 2, 0); r.rotation.z = -.22; root.add(r);
    root.add(box(.36, .3, .06, glow, 3.4, 1.25, 1.08));
    for (let i = 0; i < 3; i++) root.add(mesh(new THREE.CylinderGeometry(.24, .24, .55, 7), wood, 1.35 + i * .5, .28, 1.75 - i * .12));
  }
  if (tier >= 4) {
    for (const x of [-1.9, 1.9]) {
      root.add(box(.05, 1.1, .62, flat('#7c2430'), x + Math.sign(x) * .16, 1.75, 1.05), box(.3, .3, .3, gold, x, 2.62, 1.05));
    }
    root.add(mesh(new THREE.OctahedronGeometry(.28, 0), gold, 0, 3.86, 1.35), box(4.4, .16, 3.1, stone, .1, .05, .1));
  }

  const smoke = Array.from({ length: 5 }, () => {
    const m = mesh(new THREE.IcosahedronGeometry(.24, 0), flat('#c9c7c4'));
    m.castShadow = false; root.add(m); return m;
  });
  return {
    root,
    animate(time) {
      const fl = .85 + Math.sin(time * 11) * .08 + Math.sin(time * 17.3) * .07;
      light.intensity = 14 * fl;
      glow.color.setRGB(1, .42 * fl + .1, .06);
      smoke.forEach((m, i) => {
        const t = (time * .22 + i / smoke.length) % 1;
        m.position.set(t * t * .9, 1.3 + chimney + t * 2.1, -.15);
        m.scale.setScalar(Math.sin(t * Math.PI) * (.6 + t * 1.1) + .01);
        m.rotation.set(time * .3 + i, time * .4, 0);
      });
    },
  };
}

const still = () => {};
const cyl = (r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, sides = 7) => mesh(new THREE.CylinderGeometry(r, r, h, sides), m, x, y, z);

/** Two slopes and a ridge beam. `y` is the height of the eaves. */
function gable(root: THREE.Group, w: number, d: number, y: number, roof: THREE.Material, beam: THREE.Material, x = 0, z = 0) {
  const pitch = .5, run = w / 2 / Math.cos(pitch);
  for (const s of [-1, 1]) {
    const r = box(run, .15, d, roof, x + s * w / 4, y + Math.tan(pitch) * w / 4, z);
    r.rotation.z = -s * pitch; root.add(r);
  }
  root.add(box(.2, .2, d + .15, beam, x, y + Math.tan(pitch) * w / 2 + .03, z));
}
function posts(root: THREE.Group, w: number, d: number, h: number, m: THREE.Material, x = 0, z = 0) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) root.add(box(.18, h, .18, m, x + sx * w / 2, h / 2, z + sz * d / 2));
}
function banner(root: THREE.Group, x: number, z: number, h = 2.6) {
  root.add(box(.1, h, .1, flat('#4b2d1d'), x, h / 2, z), box(.5, .9, .05, flat('#7c2430'), x + .3, h - .5, z), box(.2, .2, .2, flat('#d9a441'), x, h, z));
}
const logs = (root: THREE.Group, bark: THREE.Material, x: number, z: number, rows: number) => {
  for (let r = 0; r < rows; r++) for (let i = 0; i < rows - r; i++) {
    const l = cyl(.24, 1.9, bark, x + (i - (rows - r - 1) / 2) * .5, .25 + r * .42, z); l.rotation.x = Math.PI / 2; root.add(l);
  }
};

function lumber(tier: number): Building {
  const root = new THREE.Group(), wood = planks(WOOD), bark = flat('#6b4527'), beam = flat('#4b2d1d'), steel = flat('#aeb6bd'), gold = flat('#d9a441');
  logs(root, bark, -1.2, .1, tier >= 2 ? 3 : 2);
  // Chopping block and axe
  root.add(cyl(.38, .5, wood, .7, .25, 1.35));
  const handle = box(.09, 1, .09, beam, .85, .95, 1.35); handle.rotation.z = -.5;
  root.add(handle, box(.34, .24, .07, steel, .62, .58, 1.35));
  if (tier >= 2) {
    posts(root, 3.6, 2.2, 1.9, beam, .1, -.2);
    root.add(box(3.6, 1.7, .12, wood, .1, .85, -1.3));
    gable(root, 4.3, 2.8, 1.85, roofFor(tier), beam, .1, -.2);
  }
  let blade: THREE.Object3D | undefined;
  if (tier >= 3) {
    root.add(box(1.5, .14, .8, wood, .95, .8, .1), box(.12, .8, .7, beam, .35, .4, .1), box(.12, .8, .7, beam, 1.55, .4, .1));
    blade = cyl(.46, .06, steel, .95, .95, .1, 9); blade.rotation.x = Math.PI / 2; root.add(blade);
    logs(root, bark, 2.75, -.2, 2);
  }
  if (tier >= 4) {
    banner(root, -2.3, 1.2);
    root.add(mesh(new THREE.OctahedronGeometry(.26, 0), gold, .1, 3.25, 1.2));
    for (let i = 0; i < 3; i++) root.add(box(1.2, .12, .5, flat('#c79a5e'), 2.1, .1 + i * .14, 1.5));
  }
  return { root, animate(t) { if (blade) blade.rotation.y = t * 5; } };
}

function quarry(tier: number): Building {
  const root = new THREE.Group(), stone = brick(STONE), rock = flat('#7d848c'), dark = flat('#5b626d'), beam = flat('#4b2d1d'), crystal = flat('#7fd4e2', { emissive: '#1c5a6b' });
  const lump = (r: number, x: number, y: number, z: number, m = rock) => { const o = mesh(new THREE.DodecahedronGeometry(r, 0), m, x, y, z); o.rotation.set(x, z, r * 9); root.add(o); };
  lump(1, -.5, .5, -.6); lump(.7, .7, .35, -.7, dark); lump(.4, -1.5, .2, .4);
  const pick = box(.09, 1.1, .09, beam, .9, .5, .7); pick.rotation.z = .45; root.add(pick);
  const head = box(.75, .12, .1, flat('#aeb6bd'), .67, 1, .7); head.rotation.z = .45; root.add(head);
  root.add(mesh(new THREE.OctahedronGeometry(.24, 0), crystal, -.1, 1.05, .3));
  if (tier >= 2) {
    root.add(box(3.6, .9, 1.2, stone, 0, .45, -1.1), box(2.4, .9, .9, stone, -.4, 1.3, -1.3));
    for (const [x, y, z] of [[-1.6, .25, 1.3], [-1, .25, 1.5], [-1.3, .72, 1.4]]) root.add(box(.55, .45, .5, rock, x, y, z));
  }
  let load: THREE.Group | undefined;
  if (tier >= 3) {
    root.add(box(.2, 3.1, .2, beam, 1.9, 1.55, -.1));
    const arm = box(2.5, .17, .17, beam, 1, 3, -.1); arm.rotation.z = -.12; root.add(arm);
    load = new THREE.Group(); load.position.set(.1, 3.05, -.1);
    load.add(box(.05, 1.1, .05, flat('#c9a56a'), 0, -.55, 0), box(.6, .5, .5, rock, 0, -1.3, 0)); root.add(load);
  }
  if (tier >= 4) {
    for (const [x, y, z, s] of [[-.9, 2.1, -1.2, .55], [-.3, 1.95, -1.1, .4], [-1.4, 1.9, -1.1, .34], [1.2, 1.2, -1, .4]]) {
      const c = mesh(new THREE.OctahedronGeometry(s, 0), crystal, x, y, z); c.scale.y = 1.7; c.rotation.z = x * .2; root.add(c);
    }
    root.add(box(1, .5, .7, beam, 1.6, .5, 1.4), mesh(new THREE.DodecahedronGeometry(.36, 0), crystal, 1.6, .85, 1.4));
    for (const x of [1.25, 1.95]) { const w = cyl(.22, .8, flat('#3c414f'), x, .22, 1.4, 8); w.rotation.x = Math.PI / 2; root.add(w); }
    banner(root, -2.2, .4);
  }
  return { root, animate(t) { if (load) load.rotation.z = Math.sin(t * 1.3) * .07; } };
}

function kitchen(tier: number): Building {
  const root = new THREE.Group(), stone = brick(STONE), wood = planks(WOOD), beam = flat('#4b2d1d'), iron = flat('#3c414f');
  const glow = new THREE.MeshBasicMaterial({ color: '#ffb13b' }), stew = flat('#c9742e');
  // Cauldron on a tripod
  const cx = tier >= 2 ? -1.1 : 0, cz = tier >= 2 ? .9 : .2;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + .5, leg = box(.08, 1.9, .08, beam, cx + Math.sin(a) * .42, .9, cz + Math.cos(a) * .42);
    leg.rotation.set(-Math.cos(a) * .45, 0, Math.sin(a) * .45); root.add(leg);
  }
  root.add(mesh(loft([{ y: .4, w: .3, d: .3 }, { y: .62, w: .52, d: .52 }, { y: .9, w: .5, d: .5 }, { y: 1, w: .42, d: .42 }], 8), iron, cx, 0, cz), cyl(.38, .06, stew, cx, 1.01, cz, 8));
  const fire = mesh(new THREE.ConeGeometry(.3, .5, 5), glow, cx, .2, cz); fire.castShadow = false; root.add(fire);
  if (tier >= 2) {
    posts(root, 3, 1.9, 1.8, beam, .5, -.5);
    root.add(box(3, 1.6, .12, wood, .5, .8, -1.45), box(1.6, .1, .7, wood, .9, .75, .1), box(.1, .7, .6, beam, .25, .35, .1), box(.1, .7, .6, beam, 1.55, .35, .1));
    for (const [x, c] of [[.5, '#b93a2c'], [.9, '#d9a441'], [1.3, '#7fa844']] as const) root.add(mesh(new THREE.IcosahedronGeometry(.14, 0), flat(c), x, .92, .15));
    gable(root, 3.7, 2.5, 1.75, roofFor(tier), beam, .5, -.5);
  }
  if (tier >= 3) {
    root.add(box(1.3, 1.9, 1.7, stone, 2.5, .95, -.5), box(.6, .5, .08, flat('#14100f'), 2.5, .6, .36), box(.4, .24, .1, glow, 2.5, .5, .37));
    root.add(mesh(loft([{ y: 1.9, w: .6, d: .75 }, { y: 2.4, w: .3, d: .3 }, { y: 3.4, w: .26, d: .26 }], 6), stone, 2.5, 0, -.5));
  }
  if (tier >= 4) {
    root.add(box(1.7, .1, .9, flat('#5a3a24'), 1.7, .05, 1.5));
    for (let i = 0; i < 3; i++) { const p = mesh(new THREE.IcosahedronGeometry(.24, 0), flat('#dd7f2a'), 1.15 + i * .55, .25, 1.5); p.scale.y = .8; root.add(p); }
    banner(root, -2, -.6);
  }
  return { root, animate(t) { fire.scale.set(1, 1 + Math.sin(t * 13) * .15, 1); glow.color.setRGB(1, .45 + Math.sin(t * 9) * .06, .06); } };
}

function hall(tier: number, trophyCount: number): Building {
  const root = new THREE.Group(), stone = brick(STONE), wood = planks(WOOD), beam = flat('#4b2d1d'), gold = flat('#e8b04a', { emissive: '#5a3a08' });
  root.add(box(4.2, .24, 3.2, stone, 0, .12, 0));
  if (tier === 1) root.add(box(1, 1.9, .3, stone, 0, 1.1, -.8), mesh(new THREE.ConeGeometry(.6, .5, 4), stone, 0, 2.2, -.8));
  if (tier >= 2) {
    root.add(box(3.2, 1.9, 1.7, wood, 0, 1.15, -.5), box(.8, 1.35, .1, flat('#2a1812'), 0, .9, .38));
    gable(root, 4.2, 2.5, 2.05, roofFor(tier), beam, 0, -.4);
    for (const s of [-1, 1]) root.add(box(.14, 1.9, .14, beam, s * 1.6, 1.15, .72));
  }
  if (tier >= 3) {
    for (const s of [-1, 1]) {
      root.add(box(.9, 1.4, 1.4, stone, s * 2, .9, -.6));
      const r = box(1.2, .14, 1.8, roofFor(tier), s * 2.1, 1.7, -.6); r.rotation.z = -s * .35; root.add(r);
      const horn = box(.12, .95, .12, beam, s * .28, 3.4, .85); horn.rotation.z = -s * .6; root.add(horn);
    }
  }
  if (tier >= 4) { banner(root, -2.1, 1.2); banner(root, 1.75, 1.2); root.add(mesh(new THREE.OctahedronGeometry(.3, 0), gold, 0, 2.3, .9)); }
  // One plinth per tier; each fills when its milestone is reached.
  for (let i = 0; i < tier; i++) {
    const x = (i - (tier - 1) / 2) * .85;
    root.add(box(.42, .45, .42, stone, x, .45, 1.2));
    if (i >= trophyCount) continue;
    root.add(cyl(.06, .2, gold, x, .77, 1.2, 5), mesh(loft([{ y: .85, w: .08, d: .08 }, { y: 1, w: .19, d: .19 }, { y: 1.22, w: .22, d: .22 }], 7), gold, x, 0, 1.2));
  }
  return { root, animate: still };
}

/** Half-size of the walled yard, in the hold's own units. */
export const YARD = { x: 5.1, back: -6.2, front: 5.6 };
function walls(tier: number): Building {
  const root = new THREE.Group(), stone = brick(STONE), wood = planks(WOOD), beam = flat('#4b2d1d'), rope = flat('#c9a56a');
  const { x: X, back, front } = YARD, gate = 1.1;
  const runs: [number, number, number, number][] = [[-X, back, X, back], [-X, back, -X, front], [X, back, X, front], [-X, front, -gate, front], [gate, front, X, front]];
  for (const [x0, z0, x1, z1] of runs) {
    const len = Math.hypot(x1 - x0, z1 - z0), along = x0 === x1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const slab = (h: number, t: number, y: number, m: THREE.Material) => root.add(box(along ? t : len, h, along ? len : t, m, cx, y, cz));
    const n = Math.round(len / (tier === 1 ? 1.3 : .36));
    if (tier === 1) slab(.05, .05, .5, rope);
    if (tier <= 2) for (let i = 0; i <= n; i++) {
      const h = tier === 1 ? .65 : .95 + (i % 2) * .12, k = i / n;
      root.add(mesh(new THREE.CylinderGeometry(tier === 1 ? .06 : .04, tier === 1 ? .08 : .17, h, 5), tier === 1 ? beam : wood, mix(x0, x1, k), h / 2, mix(z0, z1, k)));
    }
    if (tier >= 3) {
      const h = tier === 3 ? .9 : 1.15; slab(h, .34, h / 2, stone);
      for (let i = 0; i <= len / .8; i++) { const k = i / Math.floor(len / .8); root.add(box(.36, .24, .36, stone, mix(x0, x1, k), h + .12, mix(z0, z1, k))); }
    }
  }
  if (tier >= 2) { for (const s of [-1, 1]) root.add(box(.26, 1.9, .26, beam, s * gate, .95, front)); root.add(box(2.7, .22, .26, beam, 0, 1.9, front)); }
  if (tier >= 4) {
    const roof = roofFor(4), gold = flat('#d9a441');
    for (const sx of [-1, 1]) for (const z of [back, front]) {
      root.add(cyl(.52, 1.9, stone, sx * X, .95, z, 8), mesh(new THREE.ConeGeometry(.74, .9, 8), roof, sx * X, 2.35, z), box(.14, .14, .14, gold, sx * X, 2.85, z));
    }
  }
  return { root, animate: still };
}

/** A pegged-out plot waiting for its first tier. */
function plot(): Building {
  const root = new THREE.Group(), beam = flat('#6b4527'), rope = flat('#c9a56a');
  root.add(box(3.4, .06, 2.6, flat('#6d5a3c'), 0, .03, 0));
  posts(root, 3.4, 2.6, .5, beam);
  for (const s of [-1, 1]) root.add(box(3.4, .05, .05, rope, 0, .4, s * 1.3), box(.05, .05, 2.6, rope, s * 1.7, .4, 0));
  return { root, animate: still };
}

export function campfire(): Building {
  const root = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: '#ffb13b' }), rock = flat('#7d848c'), bark = flat('#4b2d1d');
  for (let i = 0; i < 8; i++) root.add(mesh(new THREE.DodecahedronGeometry(.16, 0), rock, Math.sin(i * .785) * .55, .08, Math.cos(i * .785) * .55));
  for (let i = 0; i < 3; i++) { const l = cyl(.08, .9, bark, 0, .14, 0, 5); l.rotation.set(Math.PI / 2 - .2, 0, i * 1.05); root.add(l); }
  const flames = [[0, .5, 0, .3], [.16, .36, .08, .2], [-.15, .34, .1, .18]].map(([x, y, z, r]) => {
    const f = mesh(new THREE.ConeGeometry(r, r * 2.6, 5), glow, x, y, z); f.castShadow = false; root.add(f); return f;
  });
  const light = new THREE.PointLight('#ff8a30', 8, 5, 1.6); light.position.y = 1; root.add(light);
  return { root, animate(t) {
    flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (9 + i * 3) + i) * .2; });
    light.intensity = 8 + Math.sin(t * 11) + Math.sin(t * 17);
  } };
}

/** A lookout beside the road. */
function tower(tier: number): Building {
  const root = new THREE.Group(), stone = brick(STONE), wood = planks(WOOD), beam = flat('#4b2d1d'), h = 1.5 + tier * .75, glow = new THREE.MeshBasicMaterial({ color: '#ffb13b' });
  if (tier >= 3) root.add(mesh(loft([{ y: 0, w: 1.15, d: 1.15 }, { y: h, w: .9, d: .9 }], 8), stone), box(.6, 1.1, .1, beam, 0, .55, 1.08));
  else { for (const x of [-.75, .75]) for (const z of [-.75, .75]) root.add(box(.18, h, .18, beam, x, h / 2, z)); for (const y of [.35, .7]) root.add(box(1.7, .12, .12, beam, 0, h * y, .78), box(.12, .12, 1.7, beam, .78, h * y, 0)); }
  root.add(box(2.2, .2, 2.2, wood, 0, h, 0));
  for (const s of [-1, 1]) root.add(box(2.2, .4, .1, wood, 0, h + .3, s * 1.05), box(.1, .4, 2.2, wood, s * 1.05, h + .3, 0));
  if (tier >= 2) { for (const x of [-.9, .9]) for (const z of [-.9, .9]) root.add(box(.13, 1.4, .13, beam, x, h + .8, z)); root.add(mesh(new THREE.ConeGeometry(1.85, 1.1, 4), roofFor(tier), 0, h + 2, 0).rotateY(Math.PI / 4)); }
  const fire = mesh(new THREE.ConeGeometry(.24, .6, 5), glow, 0, h + .55, 0); fire.castShadow = false;
  root.add(fire, cyl(.3, .2, flat('#3c414f'), 0, h + .2, 0, 6));
  if (tier >= 4) { banner(root, 1.2, 1.1); root.add(mesh(new THREE.OctahedronGeometry(.24, 0), flat('#d9a441'), 0, h + 2.75, 0)); }
  return { root, animate(t) { fire.scale.y = 1 + Math.sin(t * 11) * .2; } };
}

/** Standing stones round a pool of light. */
function shrine(tier: number): Building {
  const root = new THREE.Group(), stone = brick(STONE), pale = flat('#a9afb5'), glow = new THREE.MeshBasicMaterial({ color: '#7fd4e2' });
  root.add(cyl(1.6, .16, stone, 0, .08, 0, 10), cyl(.7, .4, pale, 0, .3, 0, 8), cyl(.55, .05, glow, 0, .52, 0, 8));
  const n = 1 + tier * 2;
  for (let i = 0; i < n; i++) { const a = Math.PI + (i - (n - 1) / 2) * (tier >= 4 ? .62 : .75), s = mesh(loft([{ y: 0, w: .3, d: .22 }, { y: 1.3 + (i % 2) * .4, w: .22, d: .16 }, { y: 1.6 + (i % 2) * .4, w: .08, d: .08 }], 5), pale, Math.sin(a) * 1.35, 0, Math.cos(a) * 1.35); s.rotation.y = a; root.add(s, box(.1, .3, .05, glow, Math.sin(a) * 1.13, .95, Math.cos(a) * 1.13).rotateY(a)); }
  const star = mesh(new THREE.OctahedronGeometry(.2 + tier * .07, 0), glow, 0, 1.4, 0); star.castShadow = false; root.add(star);
  if (tier >= 3) for (const s of [-1, 1]) root.add(cyl(.1, .5, flat('#d9a441'), s * 1.25, .3, .95, 5), mesh(new THREE.ConeGeometry(.12, .32, 5), new THREE.MeshBasicMaterial({ color: '#ffd467' }), s * 1.25, .7, .95));
  if (tier >= 4) { const r = mesh(new THREE.TorusGeometry(.75, .07, 4, 12), flat('#d9a441', { emissive: '#4a3006' }), 0, 1.4, 0); root.add(r); }
  return { root, animate(t) { star.position.y = 1.4 + Math.sin(t * 1.4) * .12; star.rotation.y = t; } };
}

export function makeBuilding(id: BuildingId, tier: number, trophyCount: number): Building {
  if (tier === 0) return id === 'walls' ? { root: new THREE.Group(), animate: still } : plot();
  if (id === 'hall') return hall(tier, trophyCount);
  return { forge, lumber, quarry, kitchen, walls, tower, shrine }[id](tier);
}
