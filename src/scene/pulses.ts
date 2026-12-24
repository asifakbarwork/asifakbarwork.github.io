import * as THREE from 'three';
import { rng } from './noise';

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

// A beam is a short comet: a bright head and a trail of overlapping points behind it.
const TRAIL = 12;
const SPACING = 0.085; // world units between trail points
const AMBER = new THREE.Color('#ffb86b');
const PALE = new THREE.Color('#9fe9ff');
const WHITE = new THREE.Color('#fff2dc');

// Action potentials. Every bond between two memories carries two beams half a cycle
// apart, so while one arrives the next is already on its way and the path is never dark.
// A bond from a memory into the background carries one beam, and only some background
// links carry one at all, dimmer and slower. Strong bonds glow brighter; brightness also
// falls off with the camera's distance, so near activity reads as near.
export class Pulses {
  points: THREE.Points;
  private curves: Curve[];
  private lanes: number; // steady beams; burst beams follow
  private total: number;
  private cur: Int32Array;
  private t: Float32Array;
  private speed: Float32Array;
  private dir: Int8Array;
  private inten: Float32Array;
  private size: Float32Array;
  private wait: Float32Array; // pause before (re)starting; Infinity = idle burst slot
  private pause: Float32Array; // pause between runs on this lane
  private burst: Uint8Array;
  private col: Float32Array;
  private pos: Float32Array;
  private aI: Float32Array;
  private aS: Float32Array;
  private aC: Float32Array;
  uniforms = { uPx: { value: 1 }, uNear: { value: 4 }, uFar: { value: 46 }, uGain: { value: 1 } };

  constructor(curves: Curve[], bgShare: number, burstPool = 64) {
    this.curves = curves;
    const r = rng(7);

    // plan the steady lanes
    type Lane = { c: number; phase: number; speed: number; dir: number; I: number; size: number; pause: number; col: THREE.Color };
    const plan: Lane[] = [];
    curves.forEach((c, ci) => {
      const dir = r() < 0.5 ? 1 : -1;
      if (c.mem) {
        const v = 2.4 + 1.6 * c.weight; // world units per second
        const I = (1.25 + 0.75 * c.weight) * (c.forming ? 0.5 : 1);
        const size = 1.35 + 0.9 * c.weight;
        for (let k = 0; k < 2; k++) plan.push({ c: ci, phase: k * 0.5, speed: v / c.len, dir, I, size, pause: 0, col: AMBER });
      } else if (c.a >= 0) {
        plan.push({ c: ci, phase: r(), speed: (2 + r()) / c.len, dir: 1, I: 0.7 * (c.forming ? 0.5 : 1), size: 1.05, pause: 0.6 + r() * 1.4, col: AMBER });
      } else if (r() < bgShare) {
        plan.push({ c: ci, phase: r(), speed: (1.3 + r() * 1.4) / c.len, dir, I: 0.32 + r() * 0.3, size: 0.75 + r() * 0.4, pause: 1 + r() * 4, col: r() < 0.15 ? AMBER : PALE });
      }
    });

    this.lanes = plan.length;
    this.total = plan.length + burstPool;
    const n = this.total;
    this.cur = new Int32Array(n);
    this.t = new Float32Array(n);
    this.speed = new Float32Array(n);
    this.dir = new Int8Array(n);
    this.inten = new Float32Array(n);
    this.size = new Float32Array(n);
    this.wait = new Float32Array(n);
    this.pause = new Float32Array(n);
    this.burst = new Uint8Array(n);
    this.col = new Float32Array(n * 3);
    plan.forEach((l, i) => {
      this.cur[i] = l.c;
      this.t[i] = l.phase * this.cycle(l.c);
      this.speed[i] = l.speed;
      this.dir[i] = l.dir;
      this.inten[i] = l.I;
      this.size[i] = l.size;
      this.pause[i] = l.pause;
      this.wait[i] = l.pause ? r() * l.pause : 0;
      this.col.set([l.col.r, l.col.g, l.col.b], i * 3);
    });
    for (let i = this.lanes; i < n; i++) {
      this.wait[i] = Infinity;
      this.burst[i] = 1;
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
            vI = aI * (0.14 + 0.86 * near);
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
            vec3 c = mix(vC, vec3(1.0), smoothstep(0.22, 0.0, r) * 0.75);
            gl_FragColor = vec4(c * a * vI * uGain, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
  }

  /** Length of one run in curve parameter units: the path plus the beam's own tail. */
  private cycle(c: number) {
    return 1 + (TRAIL * SPACING) / this.curves[c].len;
  }

  /**
   * Fires one bright beam along each given curve. Outbound beams leave `node`;
   * inbound ones (a recall) arrive at it.
   */
  fire(curveIds: number[], node: number, inbound = false) {
    let k = 0;
    for (let i = this.lanes; i < this.total && k < curveIds.length; i++) {
      if (this.wait[i] !== Infinity) continue;
      const ci = curveIds[k++];
      const c = this.curves[ci];
      const fromA = c.a === node;
      this.cur[i] = ci;
      this.t[i] = 0;
      this.speed[i] = (inbound ? 9 : 6.5) / c.len;
      this.dir[i] = fromA !== inbound ? 1 : -1;
      this.inten[i] = inbound ? 2.2 : 1.7;
      this.size[i] = 2.3;
      this.col.set([WHITE.r, WHITE.g, WHITE.b], i * 3);
      this.wait[i] = 0;
    }
  }

  update(dt: number) {
    const { pos, aI, aS, aC } = this;
    for (let i = 0; i < this.total; i++) {
      const base = i * TRAIL;
      if (this.wait[i] > 0) {
        if (this.wait[i] !== Infinity) this.wait[i] -= dt;
        for (let k = 0; k < TRAIL; k++) aI[base + k] = 0;
        continue;
      }
      const ci = this.cur[i];
      const c = this.curves[ci];
      this.t[i] += this.speed[i] * dt;
      const L = this.cycle(ci);
      if (this.t[i] > L) {
        if (this.burst[i]) {
          this.wait[i] = Infinity;
          for (let k = 0; k < TRAIL; k++) aI[base + k] = 0;
          continue;
        }
        this.t[i] -= L;
        if (this.pause[i]) this.wait[i] = this.pause[i] * (0.5 + Math.random());
      }
      const gap = SPACING / c.len;
      const cr = this.col[i * 3], cg = this.col[i * 3 + 1], cb = this.col[i * 3 + 2];
      for (let k = 0; k < TRAIL; k++) {
        const j = base + k;
        let tk = this.t[i] - k * gap;
        if (tk < 0 || tk > 1) {
          aI[j] = 0;
          continue;
        }
        if (this.dir[i] < 0) tk = 1 - tk;
        const f = tk * (c.n - 1);
        const s = Math.min(c.n - 2, Math.floor(f));
        const u = f - s;
        const p = c.pts;
        pos[j * 3] = p[s * 3] + (p[s * 3 + 3] - p[s * 3]) * u;
        pos[j * 3 + 1] = p[s * 3 + 1] + (p[s * 3 + 4] - p[s * 3 + 1]) * u;
        pos[j * 3 + 2] = p[s * 3 + 2] + (p[s * 3 + 5] - p[s * 3 + 2]) * u;
        const fall = 1 - k / TRAIL;
        // the trail points overlap, so each carries only part of the beam's light
        aI[j] = this.inten[i] * (k === 0 ? 0.9 : 0.42 * fall * fall);
        aS[j] = this.size[i] * (k === 0 ? 1.15 : 0.35 + 0.6 * fall);
        aC[j * 3] = cr;
        aC[j * 3 + 1] = cg;
        aC[j * 3 + 2] = cb;
      }
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aI.needsUpdate = true;
    g.attributes.aS.needsUpdate = true;
    g.attributes.aC.needsUpdate = true;
  }
}
