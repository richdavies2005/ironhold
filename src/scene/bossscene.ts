import * as THREE from 'three';
import type { BossId } from '../game/bosses';
import type { RelicId } from '../game/relics';
import { makeBoss, type BossModel } from './bossmodels';
import type { Burst } from './burst';
import { clamp, dispose, mix } from './lowpoly';
import { relicDisplay } from './relicmodels';
import type { Shot } from './stage';

/** Seconds from the tap to the blow landing, and to a beaten boss's spoils. */
export const HIT_AT = .55, SPOILS_AT = 2.1;
const SPOT = { x: 1.9, z: -.5 };

/** The hero and a boss, face to face. */
export class BossScene {
  readonly root = new THREE.Group();
  private boss?: BossModel & { id: BossId };
  private relic?: THREE.Group;
  private t = 99;
  private won = false;
  private landed = true;
  readonly shot: Shot = { x: .15, y: 3.45, z: 0, w: 8.4, h: 7.6, pitch: .06 };

  constructor(private burst: Burst) { this.root.visible = false; }

  show(id: BossId) {
    this.clearRelic(); this.t = 99; this.won = false;
    if (this.boss?.id === id) return;
    if (this.boss) dispose(this.boss.root);
    this.boss = { ...makeBoss(id), id };
    this.root.add(this.boss.root);
  }
  strike(won: boolean, relic: RelicId | null) {
    this.t = 0; this.won = won; this.landed = false;
    if (relic) { this.relic = relicDisplay(relic); this.relic.visible = false; this.root.add(this.relic); }
  }
  private clearRelic() { if (this.relic) dispose(this.relic); this.relic = undefined; }

  /** 0 at rest, up to 1 with the arm raised, then to -1 as it comes down. */
  get swing() { const t = this.t; return t < .38 ? t / .38 : t < HIT_AT ? mix(1, -1, (t - .38) / (HIT_AT - .38)) : t < 1.1 ? mix(-1, 0, (t - HIT_AT) / (1.1 - HIT_AT)) : 0; }
  get lunge() { return clamp(this.t / HIT_AT) * (1 - clamp((this.t - .8) / .4)); }

  animate(time: number, dt: number) {
    if (!this.boss) return;
    this.t += dt;
    if (!this.landed && this.t >= HIT_AT) {
      this.landed = true;
      this.burst.fire(SPOT.x - .9, 3.6, 1, ['#fff0c0', '#ffd467', '#ff8a2a'], .8);
    }
    const r = this.boss.root, since = this.t - HIT_AT, hurt = since >= 0 ? Math.exp(-since * 5) : 0;
    const fall = this.won ? clamp((this.t - .95) / .75) : 0;
    this.boss.animate(fall ? 0 : time);
    r.position.set(SPOT.x + hurt * .55, Math.max(0, Math.sin(fall * Math.PI) * .3) - Math.max(0, fall - .6) * 7, SPOT.z - fall * 1.2);
    r.rotation.set(-hurt * .16 - fall ** 2 * 1.45, -.55 + Math.sin(since * 40) * hurt * .06, 0);
    r.visible = fall < 1;
    if (this.relic) {
      const up = clamp((this.t - SPOILS_AT + .3) / .4), ease = 1 - (1 - up) ** 3;
      if (up > 0 && !this.relic.visible) this.burst.fire(SPOT.x, 2.6, .4, ['#ffd467', '#fff0c0', '#e0483a']);
      this.relic.visible = up > 0;
      this.relic.position.set(SPOT.x, 1.2 + ease * 1.9 + Math.sin(time * 2) * .08, .4);
      this.relic.scale.setScalar(.02 + ease * 1.15);
      this.relic.rotation.y = Math.sin(time * 1.2) * .7 + (1 - ease) * 6;
    }
  }
}
