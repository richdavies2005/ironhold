import * as THREE from 'three';
import { box, flat, loft, mesh, painted } from './lowpoly';

export interface Building { root: THREE.Group; animate(time: number): void }

const brick = (ramp: string[], w = 64, h = 48) => painted(ramp, (_x, _y, _f, px, py) => {
  const row = Math.floor(py / 8), off = row % 2 ? 8 : 0;
  if (py % 8 === 0 || (px + off) % 16 === 0) return 0;
  const n = Math.sin((Math.floor((px + off) / 16) * 12.9 + row * 78.2)) * 43758.5;
  return .45 + (n - Math.floor(n)) * .4 + (py % 8 === 1 ? .15 : 0);
}, w, h);

const planks = (ramp: string[]) => painted(ramp, (_x, _y, _f, px, py) =>
  px % 10 === 0 ? 0 : .55 + Math.sin(px * 3.1 + Math.floor(px / 10) * 5 + Math.sin(py * .25)) * .22, 60, 48);

/** Tier 1 is an open hearth; each tier adds to it. */
export function buildForge(tier: number): Building {
  const root = new THREE.Group();
  const stone = brick(['#23262f', '#444a58', '#666d7a', '#8b909a', '#b3b4b6']);
  const wood = planks(['#2c1a14', '#573420', '#7b4c2b', '#9d683b']);
  const iron = flat('#3c414f'), gold = flat('#d9a441'), beam = flat('#4b2d1d');
  const roof = planks(tier >= 4 ? ['#1b2b3d', '#2b4a63', '#3c6a86', '#5790a6'] : ['#3a1a18', '#6b2b22', '#94402b', '#b95c36']);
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
