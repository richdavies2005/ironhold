import * as THREE from 'three';
import type { ChestKind, Rarity, RelicId } from '../game/relics';
import { box, dispose, flat, mesh, painted } from './lowpoly';
import { relicDisplay } from './relicmodels';
import type { Shot } from './stage';

export const RARITY_COLOR: Record<Rarity, string> = { common: '#3f8a5f', rare: '#2f74a8', epic: '#8a3f9e', legendary: '#b88a22', boss: '#9c3328' };
const LOOK: Record<ChestKind, { wood: string[]; trim: string }> = {
  plain: { wood: ['#2c1a14', '#573420', '#7b4c2b', '#9d683b'], trim: '#5d6675' },
  victory: { wood: ['#3a1218', '#6b1f2a', '#8f2f38', '#b34a48'], trim: '#e0a93e' },
  royal: { wood: ['#23123a', '#43236b', '#623a94', '#8659b8'], trim: '#ffd467' },
};
/** Seconds from the tap to the relic being shown. */
export const REVEAL_AT = 1;

export class ChestScene {
  readonly root = new THREE.Group();
  private body?: THREE.Group;
  private lid = new THREE.Group();
  private relic?: THREE.Group;
  private sparks: THREE.Mesh[] = [];
  private glow = new THREE.PointLight('#ffd467', 0, 7, 1.4);
  private t = 0;
  readonly shot: Shot = { x: 0, y: 1.5, z: 0, w: 4.2, h: 3.9, pitch: .2 };

  constructor() { this.glow.position.set(0, 1.4, .8); this.root.add(this.glow); this.root.visible = false; }

  play(kind: ChestKind, relic: RelicId, rarity: Rarity) {
    for (const o of [this.body, this.relic, ...this.sparks]) if (o) dispose(o);
    const { wood, trim } = LOOK[kind], metal = flat(trim, kind === 'plain' ? {} : { emissive: '#3a2606' });
    const planks = painted(wood, (_x, _y, _f, px, py) => (py % 12 === 0 ? 0 : .55 + Math.sin(px * .5 + Math.floor(py / 12) * 4) * .2), 48, 36);
    const body = this.body = new THREE.Group(), lid = this.lid = new THREE.Group();
    body.add(box(2, .95, 1.2, planks, 0, .5, 0), box(1.84, .02, 1.04, flat('#120d14'), 0, .985, 0));
    for (const x of [-.86, .86]) { body.add(box(.2, 1.02, 1.28, metal, x, .5, 0)); lid.add(box(.2, .5, 1.28, metal, x, .22, .6)); }
    body.add(box(2.06, .12, 1.26, metal, 0, .06, 0));
    lid.add(box(2, .3, 1.2, planks, 0, .15, .6), box(1.9, .18, .8, planks, 0, .37, .6), box(.36, .42, .12, metal, 0, .02, 1.24));
    if (kind === 'royal') for (const x of [-.45, 0, .45]) lid.add(mesh(new THREE.ConeGeometry(.12, .34, 4), metal, x, .6, .6));
    lid.position.set(0, 1, -.6);
    body.add(lid);
    const color = RARITY_COLOR[rarity];
    this.glow.color.set(color).lerp(new THREE.Color('#fff0c0'), .45);
    this.sparks = Array.from({ length: 14 }, () => {
      const s = mesh(new THREE.OctahedronGeometry(.09, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), .35) }));
      s.castShadow = false; this.root.add(s); return s;
    });
    this.relic = relicDisplay(relic);
    this.root.add(body, this.relic);
    this.t = 0;
    this.animate(0, 0);
  }

  animate(time: number, dt: number) {
    if (!this.body || !this.relic) return;
    this.t += dt;
    const shake = this.t < .6 ? Math.sin(this.t * 55) * .05 * (this.t / .6) : 0;
    const open = Math.min(1, Math.max(0, (this.t - .6) / .22)), rise = Math.min(1, Math.max(0, (this.t - .68) / .4));
    this.body.rotation.z = shake;
    this.lid.rotation.x = -1.95 * open + (open === 1 ? Math.sin(Math.min(1, (this.t - .82) * 3) * Math.PI) * .18 : 0);
    const ease = 1 - (1 - rise) ** 3;
    this.relic.visible = rise > 0;
    this.relic.position.set(0, .9 + ease * 1.45 + Math.sin(time * 2) * .05 * rise, .35);
    this.relic.scale.setScalar(.02 + ease * .76);
    this.relic.rotation.y = Math.sin(time * 1.2) * .7 + (1 - ease) * 6;
    this.glow.intensity = open * (10 + Math.sin(time * 9));
    this.sparks.forEach((s, i) => {
      const k = Math.min(1, Math.max(0, (this.t - .62) / .9)), a = i * 2.4;
      s.visible = k > 0 && k < 1;
      s.position.set(Math.sin(a) * k * 2, 1 + (2.6 + (i % 3) * .5) * k - 2.6 * k * k, Math.cos(a) * k * 1.4);
      s.scale.setScalar(1.3 * (1 - k) + .05);
      s.rotation.set(time * 6 + i, time * 5, 0);
    });
  }
}
