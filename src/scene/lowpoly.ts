import * as THREE from 'three';

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** One cross-section of a lofted shape. `f` pushes only the front (+z) half out, and `b` only the back. */
export interface Ring { y: number; w: number; d: number; f?: number; b?: number; x?: number; z?: number }

/** Faceted solid through a stack of rings, listed bottom to top. The front faces +z at u = 0.5. */
export function loft(rings: Ring[], segs = 10): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  const y0 = rings[0].y, y1 = rings[rings.length - 1].y;
  const at = (r: Ring, i: number) => {
    const a = (i / segs - 0.5) * Math.PI * 2, c = Math.cos(a);
    return [(r.x ?? 0) + Math.sin(a) * r.w, r.y, (r.z ?? 0) + c * (r.d + (c > 0 ? r.f ?? 0 : r.b ?? 0))];
  };
  const put = (p: number[], u: number, v: number) => { pos.push(...p); uv.push(u, v); };
  const v = (r: Ring) => (r.y - y0) / (y1 - y0);
  for (let j = 0; j < rings.length - 1; j++) {
    const lo = rings[j], hi = rings[j + 1];
    for (let i = 0; i < segs; i++) {
      const a = i / segs, b = (i + 1) / segs;
      put(at(lo, i), a, v(lo)); put(at(lo, i + 1), b, v(lo)); put(at(hi, i + 1), b, v(hi));
      put(at(lo, i), a, v(lo)); put(at(hi, i + 1), b, v(hi)); put(at(hi, i), a, v(hi));
    }
  }
  for (const [r, top] of [[rings[0], false], [rings[rings.length - 1], true]] as const) {
    const c = [r.x ?? 0, r.y, r.z ?? 0];
    for (let i = 0; i < segs; i++) {
      const p = at(r, i), q = at(r, i + 1);
      put(c, 0.5, v(r)); put(top ? p : q, i / segs, v(r)); put(top ? q : p, i / segs, v(r));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function flat(color: THREE.ColorRepresentation, extra: THREE.MeshLambertMaterialParameters = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

export const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Hand-painted look: `paint` returns a brightness (snapped with dither to the
 * dark-to-light ramp) or an exact colour. x is -1..1 across the facing half, y is 0..1 upward.
 */
export function painted(
  ramp: string[], paint: (x: number, y: number, front: boolean, px: number, py: number) => number | string,
  w = 96, h = 64,
): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const a = ((px + 0.5) / w - 0.5) * Math.PI * 2;
    const s = paint(Math.sin(a), 1 - (py + 0.5) / h, Math.cos(a) > 0, px, py);
    if (typeof s === 'string') g.fillStyle = s;
    else {
      const dither = (BAYER[(py % 4) * 4 + (px % 4)] / 16 - 0.47) * 0.32;
      g.fillStyle = ramp[Math.round(clamp(s * (ramp.length - 1) + dither, 0, ramp.length - 1))];
    }
    g.fillRect(px, py, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return flat(0xffffff, { map: t });
}

export function dispose(root: THREE.Object3D) {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) { m.map?.dispose(); m.dispose(); }
  });
  root.removeFromParent();
}
