import * as THREE from 'three';
import { BUILDINGS, type BuildingId } from '../game/hold';
import type { Who } from '../game/heroes';
import { DECOR, decorIds, type DecorId } from '../game/trade';
import type { BossId } from '../game/bosses';
import { makeBoss } from './bossmodels';
import { campfire, makeBuilding, type Building } from './buildings';
import { decorShot, makeDecor } from './decor';
import { cart } from './lookmodels';
import { dispose, flat, mesh } from './lowpoly';
import type { Shot } from './stage';

const SCALE = .62;
const SPOTS: Record<Exclude<BuildingId, 'walls'>, [x: number, z: number, turn: number]> = {
  hall: [0, -4.5, 0], forge: [-2.9, -1.5, .3], lumber: [2.9, -1.5, -.3], quarry: [-2.9, 2.6, .35], kitchen: [2.7, 2.6, -.35], tower: [-3.7, 7.7, .2], shrine: [3.7, 7.7, -.2],
};

/** Anything in the hold that can be tapped. */
export type Spot = BuildingId | 'shop' | 'boss';
export interface HoldView {
  tiers: Record<BuildingId, number>; trophies: number; hero: Who; boss: BossId;
  /** Buildings whose boss is still standing are left out. */
  open(id: BuildingId): boolean;
  decor: readonly DecorId[];
}
/** The boss waits outside the gate. */
const GATE: [x: number, z: number, turn: number] = [0, 8.1, .35];
const CART: [x: number, z: number, turn: number] = [2.9, 4.7, -.35];

/** The whole base. Buildings are only rebuilt when their tier or trophies change. */
export class HoldScene {
  readonly root = new THREE.Group();
  private built = new Map<BuildingId | DecorId | 'boss', { key: string; b: Building; pop: number; scale: number }>();
  private fire = campfire();
  private shop = cart();

  constructor() {
    const dirt = flat('#8a7049');
    const yard = mesh(new THREE.CylinderGeometry(1.9, 2, .05, 11), dirt, 0, .01, .4);
    const path = mesh(new THREE.BoxGeometry(1.3, .05, 9), dirt, 0, .005, 5.5);
    yard.castShadow = path.castShadow = false;
    this.fire.root.position.set(0, .03, .2);
    this.shop.root.position.set(CART[0], 0, CART[1]); this.shop.root.rotation.y = CART[2]; this.shop.root.scale.setScalar(.6);
    this.shop.root.userData.id = 'shop';
    this.root.add(yard, path, this.fire.root, this.shop.root);
  }

  update({ tiers, trophies: trophyCount, hero, boss, open, decor }: HoldView, celebrate?: BuildingId) {
    for (const id of BUILDINGS) {
      if (!open(id)) { const b = this.built.get(id); if (b) { dispose(b.b.root); this.built.delete(id); } continue; }
      const key = `${tiers[id]} ${id === 'hall' ? trophyCount : ''}`, old = this.built.get(id);
      if (old?.key === key) continue;
      if (old) dispose(old.b.root);
      const b = makeBuilding(id, tiers[id], trophyCount);
      if (id !== 'walls') {
        const [x, z, turn] = SPOTS[id];
        b.root.position.set(x, 0, z); b.root.rotation.y = turn; b.root.scale.setScalar(SCALE);
      }
      b.root.userData.id = id;
      this.root.add(b.root);
      this.built.set(id, { key, b, pop: id === celebrate ? 1 : 0, scale: id === 'walls' ? 1 : SCALE });
    }
    for (const id of decorIds) {
      const key = decor.includes(id) ? hero.hero + hero.sex : '', old = this.built.get(id);
      if ((old?.key ?? '') === key) continue;
      if (old) { dispose(old.b.root); this.built.delete(id); }
      if (!key) continue;
      const b = makeDecor(id, hero);
      this.root.add(b.root);
      this.built.set(id, { key, b, pop: 1, scale: 1 });
    }
    const old = this.built.get('boss');
    if (old?.key !== boss) {
      if (old) dispose(old.b.root);
      const b = makeBoss(boss);
      b.root.position.set(GATE[0], 0, GATE[1]); b.root.rotation.y = GATE[2]; b.root.scale.setScalar(.36); b.root.userData.id = 'boss';
      this.root.add(b.root);
      this.built.set('boss', { key: boss, b, pop: 0, scale: .36 });
    }
  }

  animate(time: number, dt: number) {
    this.fire.animate(time); this.shop.animate(time);
    for (const e of this.built.values()) {
      e.b.animate(time);
      if (!e.pop) continue;
      e.pop = Math.max(0, e.pop - dt * 1.6);
      // Drops in short and wide, then springs up to height.
      const s = e.scale, k = Math.sin(e.pop * 9) * e.pop * .3;
      e.b.root.scale.set(s * (1 + k), s * (1 - k), s * (1 + k));
    }
  }

  shot(id: BuildingId | DecorId | null): Shot {
    if (id && id in DECOR) return decorShot(id as DecorId);
    if (!id || id === 'walls') return { x: 0, y: .3, z: 1.9, w: 12.2, h: 12.6, pitch: .72 };
    const [x, z] = SPOTS[id as keyof typeof SPOTS];
    return { x, y: 1, z, w: 4.6, h: 3.9, pitch: z > 0 ? .72 : .5 };
  }

  /** The building under a tap, or failing that the nearest one within a thumb's width. */
  pick(ray: THREE.Raycaster, tap: THREE.Vector2, camera: THREE.Camera, width: number, height: number): Spot | null {
    for (const hit of ray.intersectObject(this.root, true)) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o.userData.id) return o.userData.id;
    }
    let best: Spot | null = null, reach = 48;
    const spots = { ...SPOTS, shop: CART, boss: GATE };
    for (const id of Object.keys(spots) as (keyof typeof spots)[]) {
      if (id !== 'shop' && !this.built.has(id)) continue;
      const p = this.root.localToWorld(new THREE.Vector3(spots[id][0], .4, spots[id][1])).project(camera);
      const px = Math.hypot((p.x - tap.x) * width / 2, (p.y - tap.y) * height / 2);
      if (px < reach) { reach = px; best = id; }
    }
    return best;
  }
}
