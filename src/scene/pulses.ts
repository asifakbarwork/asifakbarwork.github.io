import * as THREE from 'three';

export interface Curve {
  pts: Float32Array; // sampled points, xyz…
  n: number;
  len: number;
  weight: number; // 0..1
  mem: boolean; // a link between two memories
  forming: boolean; // touches a memory that is still forming
  a: number; // memory index or -1
  b: number;
}

const TRAIL = 5;
const AMBER = new THREE.Color('#ffb86b');
const PALE = new THREE.Color('#9fe9ff');
const WHITE = new THREE.Color('#fff2dc');

// Action potentials: bright points racing along synapses, each with its own speed and
// strength. Strong bonds fire more often and brighter; brightness also falls off with the
// camera's distance, so near activity reads as near.
export class Pulses {
  points: THREE.Points;
  private curves: Curve[];
  private total: number;
  private cur: Int32Array;
  private t: Float32Array;
  private speed: Float32Array;
  private dir: Int8Array;
  private inten: Float32Array;
  private size: Float32Array;
  private delay: Float32Array;
  private burst: Uint8Array;
  private col: Float32Array; // per pulse rgb
  private pos: Float32Array;
  private aI: Float32Array;
  private aS: Float32Array;
  private aC: Float32Array;
  private cdf: Float32Array;
  private ambient: number;
  private rand = Math.random;
  uniforms = { uPx: { value: 1 }, uNear: { value: 4 }, uFar: { value: 46 }, uGain: { value: 1 } };

  constructor(curves: Curve[], ambient: number, burstPool = 72) {
    this.curves = curves;
    this.ambient = ambient;
    this.total = ambient + burstPool;
    const n = this.total;
    this.cur = new Int32Array(n);
    this.t = new Float32Array(n);
    this.speed = new Float32Array(n);
    this.dir = new Int8Array(n);
    this.inten = new Float32Array(n);
    this.size = new Float32Array(n);
    this.delay = new Float32Array(n);
    this.burst = new Uint8Array(n);
    this.col = new Float32Array(n * 3);

    // weighted choice of curves: memory bonds fire far more often than background ones
    this.cdf = new Float32Array(curves.length);
    let acc = 0;
    curves.forEach((c, i) => {
      acc += c.mem ? 1.5 + c.weight * 6 : 0.55;
      this.cdf[i] = acc;
    });
    for (let i = 0; i < n; i++) {
      if (i < ambient) {
        this.spawn(i);
        this.t[i] = this.rand();
        this.delay[i] = this.rand() * 2;
      } else {
        this.delay[i] = Infinity;
        this.burst[i] = 1;
      }
    }

    const pts = n * TRAIL;
    this.pos = new Float32Array(pts * 3);
    this.aI = new Float32Array(pts);
    this.aS = new Float32Array(pts);
    this.aC = new Float32Array(pts * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aI', new THREE.BufferAttribute(this.aI, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(this.aS, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aC', new THREE.BufferAttribute(this.aC, 3).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);

    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
          attribute float aI; attribute float aS; attribute vec3 aC;
          uniform float uPx, uNear, uFar;
          varying float vI; varying vec3 vC;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float d = -mv.z;
            float near = smoothstep(uFar, uNear, d);
            vI = aI * (0.12 + 0.88 * near);
            vC = aC;
            gl_PointSize = aS * uPx * 70.0 / max(d, 0.5);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uGain;
          varying float vI; varying vec3 vC;
          void main() {
            float r = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, r);
            a *= a;
            vec3 c = mix(vC, vec3(1.0), smoothstep(0.25, 0.0, r) * 0.7);
            gl_FragColor = vec4(c * a * vI * uGain, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
  }

  private pick() {
    const x = this.rand() * this.cdf[this.cdf.length - 1];
    let lo = 0, hi = this.cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cdf[mid] < x) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  private spawn(i: number, curve = this.pick(), from?: number) {
    const c = this.curves[curve];
    this.cur[i] = curve;
    this.t[i] = 0;
    // physical speed in world units per second
    const v = c.mem ? 3 + this.rand() * 6 : 2 + this.rand() * 4.5;
    this.speed[i] = v / c.len;
    this.dir[i] = from === undefined ? (this.rand() < 0.5 ? 1 : -1) : from === c.a ? 1 : -1;
    let I = c.mem ? 0.55 + 0.75 * c.weight + this.rand() * 0.3 : 0.18 + this.rand() * 0.42;
    if (c.forming) I *= 0.45;
    this.inten[i] = I;
    this.size[i] = c.mem ? 1.1 + c.weight * 1.3 + this.rand() * 0.5 : 0.6 + this.rand() * 0.7;
    const colr = c.mem ? AMBER : this.rand() < 0.2 ? AMBER : PALE;
    this.col[i * 3] = colr.r; this.col[i * 3 + 1] = colr.g; this.col[i * 3 + 2] = colr.b;
  }

  /** Fires a volley of bright pulses outward along the given curves. */
  fire(curveIds: number[], fromNode: number) {
    let k = 0;
    for (let i = this.ambient; i < this.total && k < curveIds.length; i++) {
      if (this.delay[i] !== Infinity) continue;
      const curve = curveIds[k++];
      this.spawn(i, curve, fromNode);
      this.speed[i] *= 1.8;
      this.inten[i] = 1.9;
      this.size[i] = 2.6;
      this.col[i * 3] = WHITE.r; this.col[i * 3 + 1] = WHITE.g; this.col[i * 3 + 2] = WHITE.b;
      this.delay[i] = 0;
    }
  }

  update(dt: number) {
    const { pos, aI, aS, aC } = this;
    for (let i = 0; i < this.total; i++) {
      const base = i * TRAIL;
      if (this.delay[i] > 0) {
        this.delay[i] -= dt;
        for (let k = 0; k < TRAIL; k++) aI[base + k] = 0;
        continue;
      }
      this.t[i] += this.speed[i] * dt;
      if (this.t[i] > 1 + 0.12) {
        if (this.burst[i]) {
          this.delay[i] = Infinity;
        } else {
          this.spawn(i);
          this.delay[i] = this.rand() * 1.6; // refractory period
        }
        for (let k = 0; k < TRAIL; k++) aI[base + k] = 0;
        continue;
      }
      const c = this.curves[this.cur[i]];
      const gap = 0.6 / c.len; // trail spacing in world units
      for (let k = 0; k < TRAIL; k++) {
        const j = base + k;
        let tk = this.t[i] - k * gap;
        if (tk < 0 || tk > 1) { aI[j] = 0; continue; }
        if (this.dir[i] < 0) tk = 1 - tk;
        const f = tk * (c.n - 1);
        const s = Math.min(c.n - 2, Math.floor(f));
        const u = f - s;
        const p = c.pts;
        pos[j * 3] = p[s * 3] + (p[s * 3 + 3] - p[s * 3]) * u;
        pos[j * 3 + 1] = p[s * 3 + 1] + (p[s * 3 + 4] - p[s * 3 + 1]) * u;
        pos[j * 3 + 2] = p[s * 3 + 2] + (p[s * 3 + 5] - p[s * 3 + 2]) * u;
        const fall = 1 - k / TRAIL;
        aI[j] = this.inten[i] * fall * fall;
        aS[j] = this.size[i] * (0.45 + 0.55 * fall);
        aC[j * 3] = this.col[i * 3]; aC[j * 3 + 1] = this.col[i * 3 + 1]; aC[j * 3 + 2] = this.col[i * 3 + 2];
      }
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aI.needsUpdate = true;
    g.attributes.aS.needsUpdate = true;
    g.attributes.aC.needsUpdate = true;
  }
}
