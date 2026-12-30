import * as THREE from 'three';
import { mesh } from './lowpoly';

/** A handful of bright chips thrown from a point. One set is reused for every burst. */
export class Burst {
  readonly root = new THREE.Group();
  private bits = Array.from({ length: 26 }, (_, i) => {
    const m = mesh(new THREE.OctahedronGeometry(.13, 0), new THREE.MeshBasicMaterial());
    m.castShadow = m.receiveShadow = m.visible = false;
    m.userData.v = new THREE.Vector3(Math.sin(i * 2.4) * (1.6 + (i % 4) * .7), 2.6 + (i % 5) * .9, Math.cos(i * 2.4) * (1 + (i % 3) * .6));
    this.root.add(m);
    return m;
  });
  private t = 9;
  private from = new THREE.Vector3();
  private size = 1;
  fire(x: number, y: number, z: number, colours: string[], size = 1) {
    this.t = 0; this.from.set(x, y, z); this.size = size;
    this.bits.forEach((b, i) => (b.material as THREE.MeshBasicMaterial).color.set(colours[i % colours.length]));
  }
  animate(dt: number) {
    this.t += dt;
    const k = this.t / 1.1, s = this.size;
    this.bits.forEach((b, i) => {
      b.visible = k < 1;
      if (k >= 1) return;
      const v = b.userData.v as THREE.Vector3;
      b.position.set(this.from.x + v.x * this.t * s, this.from.y + (v.y * this.t - 4.2 * this.t ** 2) * s, this.from.z + v.z * this.t * s);
      b.scale.setScalar(s * (1.5 * (1 - k) + .1));
      b.rotation.set(this.t * 7 + i, this.t * 5, 0);
    });
  }
}
