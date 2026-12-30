import * as THREE from 'three';
import { flat, mesh } from './lowpoly';

/** What to look at: a centre, how much must fit on screen, and how steeply to look down. */
export interface Shot { x: number; y: number; z: number; w: number; h: number; pitch: number }

/** CSS pixels per game pixel. */
const PIXEL = 2.5;

const POST = /* glsl */`
uniform sampler2D tColor, tDepth; uniform vec2 res; uniform float near, far, time, aspectShift, inkFar, hazeFrom, plain; uniform vec3 bg;
uniform vec3 s0, s1, s2, s3, s4, ink; varying vec2 vUv;
float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2. - 1.; return 2.*near*far/(far+near-z*(far-near)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }
vec3 sky(vec2 px){
  vec2 p = px / res.y;
  float h = p.y + (fbm(p*3.2 + vec2(time*.012 + aspectShift, 0.)) - .5) * .75;
  float sun = 1. - smoothstep(.0, .62, distance(p, vec2(res.x/res.y*.76, .86)));
  float v = clamp(h*.55 + sun*.62, 0., 1.);
  if (v < .24) return s0; if (v < .42) return s1; if (v < .60) return s2; if (v < .80) return s3; return s4;
}
void main(){
  vec2 px = floor(vUv*res), uv = (px+.5)/res, o = 1./res;
  float d = lin(uv);
  float r = lin(uv+vec2(o.x,0.)), l = lin(uv-vec2(o.x,0.)), t = lin(uv+vec2(0.,o.y)), b = lin(uv-vec2(0.,o.y));
  float n = min(min(r,l),min(t,b));
  // 1/depth is straight across any flat surface, however steeply it recedes, so only real edges bend it.
  float bend = max(1./r + 1./l, 1./t + 1./b) - 2./d;
  vec3 c = d > far*.98 ? (plain > .5 ? bg : sky(px)) : texture2D(tColor, uv).rgb;
  if (d <= far*.98) c = mix(c, s1, smoothstep(hazeFrom, hazeFrom + 30., d)*.8);
  if (n < inkFar && bend*d*n > .16 + n*.012) c = ink;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 1, 80);
  private renderer: THREE.WebGLRenderer;
  private target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private quad = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private post: THREE.ShaderMaterial;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.target.depthTexture = new THREE.DepthTexture(2, 2);
    const col = (c: string) => ({ value: new THREE.Color(c) });
    this.post = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: POST, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: this.target.texture }, tDepth: { value: this.target.depthTexture }, res: { value: new THREE.Vector2() },
        near: { value: 1 }, far: { value: 80 }, time: { value: 0 }, inkFar: { value: 20 }, hazeFrom: { value: 16 }, plain: { value: 0 }, bg: { value: new THREE.Color() }, aspectShift: { value: 4.2 },
        s0: col('#1d5a72'), s1: col('#2f8294'), s2: col('#62abab'), s3: col('#f0b98a'), s4: col('#ffe6bd'), ink: col('#120d14') },
    });
    this.quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post));

    const key = new THREE.DirectionalLight('#fff0d2', 2.9);
    key.position.set(5, 9, 8); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.002; key.shadow.normalBias = .04;
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
    const rim = new THREE.DirectionalLight('#58c8e0', 1.5); rim.position.set(-6, 5, -6);
    this.scene.add(key, rim, new THREE.HemisphereLight('#bfe4ea', '#5a4636', 1.35));
    this.scenery();
  }

  private scenery() {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const g = new THREE.PlaneGeometry(90, 70, 40, 32).toNonIndexed();
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute, cols: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      const lift = Math.min(1, Math.max(0, (r - 17) / 12));
      p.setY(i, lift * (Math.sin(x * .7) * Math.cos(z * .55) * .9 + .3) - .01);
    }
    const shades = ['#3f7a4c', '#4a8750', '#569355', '#387047'].map(c => new THREE.Color(c));
    for (let i = 0; i < p.count; i += 3) { const c = shades[Math.floor(rnd() * 4)]; for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    this.scene.add(mesh(g, flat(0xffffff, { vertexColors: true })));

    const needle = [flat('#1f5145'), flat('#2a6350'), flat('#377558')], bark = flat('#4b2d1d'), rock = flat('#7d848c');
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, r = 9 + rnd() * 22, s = .8 + rnd() * 1.1, t = new THREE.Group();
      t.add(mesh(new THREE.CylinderGeometry(.16, .22, .9, 5), bark, 0, .45, 0));
      for (let k = 0; k < 3; k++) t.add(mesh(new THREE.ConeGeometry(1.15 - k * .28, 1.5, 6), needle[(i + k) % 3], 0, 1.4 + k * .85, 0));
      t.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); t.scale.setScalar(s); t.rotation.y = rnd() * 6;
      if (t.position.z < 6) this.scene.add(t);
    }
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, r = 4.6 + rnd() * 8, m = mesh(new THREE.DodecahedronGeometry(.2 + rnd() * .45, 0), rock, Math.sin(a) * r, .1, Math.cos(a) * r);
      m.scale.y = .7; if (m.position.z < 3) this.scene.add(m);
    }
  }

  resize() {
    const w = Math.max(2, Math.round(this.canvas.clientWidth / PIXEL)), h = Math.max(2, Math.round(this.canvas.clientHeight / PIXEL));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.target.setSize(w, h);
    this.post.uniforms.res.value.set(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Fits a shot into the part of the canvas that isn't under the notch or title. Insets are in CSS pixels. */
  frame(s: Shot, top: number, bottom: number) {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const usable = Math.max(.35, 1 - (top + bottom) / h);
    const dist = Math.max(s.h / 2 / (tan * usable), s.w / 2 / (tan * (w / h)));
    this.camera.position.set(s.x, s.y + Math.sin(s.pitch) * dist, s.z + Math.cos(s.pitch) * dist);
    this.camera.lookAt(s.x, s.y, s.z);
    this.camera.setViewOffset(w, h, 0, -(top - bottom) / 2, w, h);
    // Only the subject gets ink lines; the forest behind stays soft.
    this.post.uniforms.inkFar.value = dist + Math.max(3.5, s.h * .75);
    this.post.uniforms.hazeFrom.value = dist + 3;
  }

  /** Draws an object about 1 unit in radius as a small square icon, using the same pixels and ink as the game. */
  icon(o: THREE.Object3D, background: string, size = 32): string {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 80), u = this.post.uniforms;
    const key = new THREE.DirectionalLight('#fff0d2', 3); key.position.set(3, 5, 6);
    scene.add(o, key, new THREE.HemisphereLight('#dfeef2', '#6a5648', 1.7));
    camera.position.set(1.1, .8, 4.1); camera.lookAt(0, 0, 0);
    this.renderer.setSize(size, size, false); this.target.setSize(size, size); u.res.value.set(size, size);
    Object.assign(u.inkFar, { value: 60 }); Object.assign(u.hazeFrom, { value: 60 });
    u.plain.value = 1; u.bg.value.set(background);
    this.draw(scene, camera);
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d')!.drawImage(this.canvas, 0, 0);
    u.plain.value = 0;
    this.resize();
    return c.toDataURL();
  }

  render(time: number) {
    this.post.uniforms.time.value = time;
    this.draw(this.scene, this.camera);
  }
  private draw(scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quad, this.quadCam);
  }
}
