import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { memories, memoryLinks, regions, type Memory } from '../data/memories';
import { rng } from './noise';
import { Pulses, type Curve } from './pulses';
import type { Quality } from './renderer';

export interface MemNode {
  m: Memory;
  index: number;
  pos: THREE.Vector3;
  radius: number;
  hit: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  halo: THREE.Sprite;
  ring: THREE.LineLoop;
  shock: THREE.LineLoop;
  label: CSS2DObject;
  hover: number;
  lit: number; // 1 = full brightness, lower while another memory is in focus
  shockT: number; // shockwave progress 0..1, or -1 when idle
  curves: number[];
}

const FOG = 0.027;

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.45)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// An out-of-focus speck: a soft disc with a faintly brighter rim, like lens bokeh.
function bokehTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,0.35)');
  grd.addColorStop(0.82, 'rgba(255,255,255,0.45)');
  grd.addColorStop(0.92, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(64, 64, 62, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const somaVert = /* glsl */ `
  varying float vF;
  varying vec3 vP;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vF = 1.0 - abs(dot(n, normalize(-mv.xyz)));
    vP = position;
    gl_Position = projectionMatrix * mv;
  }`;

// Membrane in the region's colour, a small warm nucleus, and slow-moving veins.
const somaFrag = /* glsl */ `
  uniform float uTime, uHover, uSeed, uForming, uDim;
  uniform vec3 uColor;
  varying float vF;
  varying vec3 vP;
  void main() {
    float beat = 0.5 + 0.5 * sin(uTime * 1.7 + uSeed * 6.283);
    float core = pow(1.0 - vF, 4.0);
    float veins = smoothstep(0.72, 1.0, sin(vP.x * 14.0 + uTime) * sin(vP.y * 13.0 - uTime * 0.8) * sin(vP.z * 15.0));
    vec3 c = uColor * (0.12 + 0.78 * pow(vF, 1.4));
    c += mix(uColor, vec3(1.0, 0.94, 0.86), 0.5) * core * (0.2 + 0.16 * beat + 0.7 * uHover);
    c += uColor * veins * 0.4;
    float flick = mix(1.0, 0.55 + 0.45 * step(0.35, fract(sin(floor(uTime * 7.0) * 12.9898 + uSeed) * 43758.5453)), uForming);
    gl_FragColor = vec4(c * flick * uDim, 1.0);
  }`;

const lineVert = /* glsl */ `
  attribute float aAlpha;
  attribute vec3 aCol;
  attribute float aA;
  attribute float aB;
  uniform float uHover, uFog;
  varying float vAlpha;
  varying vec3 vCol;
  varying float vH;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = -mv.z;
    float fog = exp(-pow(d * uFog, 2.0));
    vH = (abs(aA - uHover) < 0.5 || abs(aB - uHover) < 0.5) ? 1.0 : 0.0;
    vAlpha = aAlpha * fog;
    vCol = aCol;
    gl_Position = projectionMatrix * mv;
  }`;

const lineFrag = /* glsl */ `
  uniform float uDim, uOthers;
  varying float vAlpha;
  varying vec3 vCol;
  varying float vH;
  void main() {
    float k = mix(uOthers, 1.0 + 2.2 * uDim, vH);
    gl_FragColor = vec4(vCol * vAlpha * k * uDim, 1.0);
  }`;

export class Interior {
  group = new THREE.Group();
  nodes: MemNode[] = [];
  curves: Curve[] = [];
  pulses: Pulses;
  hovered = -1;
  private dust: THREE.Points;
  private bokeh: THREE.Points;
  private lineUniforms = {
    uHover: { value: -9 },
    uFog: { value: FOG },
    uDim: { value: 1 },
    uOthers: { value: 1 },
  };
  private burstClock = 0;
  private regionLabels: CSS2DObject[] = [];
  private focused = -1;
  private othersTarget = 1;
  onSelect?: (id: string) => void;
  onHover?: (index: number) => void;

  constructor(q: Quality) {
    const r = rng(42);
    const rv = () => new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
    const regionColour = new Map(regions.map((g) => [g.id, new THREE.Color(g.colour)]));
    const tex = glowTexture();
    const circle = (seg: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
      }
      return new THREE.BufferGeometry().setFromPoints(pts);
    };
    const ringGeo = circle(96);

    // ── memory neurons ──
    memories.forEach((m, index) => {
      const pos = new THREE.Vector3(...m.pos);
      const radius = m.hub ? 0.85 : m.parent ? 0.42 : 0.55;
      const colour = regionColour.get(m.region)!;
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uHover: { value: 0 },
          uSeed: { value: r() },
          uForming: { value: m.ongoing ? 1 : 0 },
          uDim: { value: 1 },
          uColor: { value: colour.clone() },
        },
        vertexShader: somaVert,
        fragmentShader: somaFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const soma = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 3), mat);
      soma.position.copy(pos);
      this.group.add(soma);

      const hit = new THREE.Mesh(new THREE.SphereGeometry(radius * 2.4, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(pos);
      hit.userData.index = index;
      this.group.add(hit);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, color: colour, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      halo.scale.setScalar(radius * 7);
      halo.position.copy(pos);
      this.group.add(halo);

      const ring = new THREE.LineLoop(
        ringGeo,
        new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      ring.position.copy(pos);
      ring.scale.setScalar(radius * 2.1);
      this.group.add(ring);

      const shock = new THREE.LineLoop(
        ringGeo,
        new THREE.LineBasicMaterial({ color: new THREE.Color('#ffe2b8'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      shock.position.copy(pos);
      shock.visible = false;
      this.group.add(shock);

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `nlabel${m.hub ? ' hub' : ''}${m.ongoing ? ' forming' : ''}`;
      el.style.setProperty('--c', regions.find((g) => g.id === m.region)!.colour);
      el.innerHTML = `<span class="nl-title">${m.label}</span><span class="nl-meta">${m.year === '—' ? '' : m.year + ' · '}${
        regions.find((g) => g.id === m.region)!.label
      }${m.ongoing ? ' · forming' : ''}</span>`;
      el.addEventListener('click', () => this.onSelect?.(m.id));
      el.addEventListener('pointerenter', () => this.setHover(index));
      el.addEventListener('pointerleave', () => this.setHover(-1));
      const label = new CSS2DObject(el);
      label.position.copy(pos).add(new THREE.Vector3(0, -(radius * 1.9 + 0.45), 0));
      this.group.add(label);

      this.nodes.push({ m, index, pos, radius, hit, mat, halo, ring, shock, label, hover: 0, lit: 1, shockT: -1, curves: [] });
    });

    for (const g of regions) {
      const el = document.createElement('div');
      el.className = 'rlabel';
      el.style.setProperty('--c', g.colour);
      el.innerHTML = `<span>${g.cortex}</span><b>${g.label}</b>`;
      const o = new CSS2DObject(el);
      o.position.set(...g.labelPos);
      this.group.add(o);
      this.regionLabels.push(o);
    }

    // ── a coloured haze around each region, and faint colour far away ──
    const haze = (pos: THREE.Vector3, colour: THREE.Color, scale: number, opacity: number) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, color: colour, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
      );
      s.position.copy(pos);
      s.scale.setScalar(scale);
      s.renderOrder = -1;
      this.group.add(s);
    };
    for (const g of regions) {
      const ms = this.nodes.filter((n) => n.m.region === g.id);
      const c = ms.reduce((acc, n) => acc.add(n.pos), new THREE.Vector3()).divideScalar(ms.length);
      const col = regionColour.get(g.id)!;
      haze(c, col, 15 + ms.length * 1.2, 0.055);
      for (let k = 0; k < 2; k++) haze(c.clone().add(rv().multiplyScalar(3.5)), col, 9, 0.035);
    }
    const deep = [new THREE.Color('#2a5a8a'), new THREE.Color('#4b3a8a'), new THREE.Color('#1f6a6a')];
    for (let k = 0; k < 7; k++) haze(rv().multiplyScalar(48 + r() * 14), deep[k % 3], 60 + r() * 30, 0.12);

    // ── background neurons ──
    const bg: THREE.Vector3[] = [];
    let guard = 0;
    while (bg.length < q.bgNeurons && guard++ < 20000) {
      const d = rv();
      const rad = 3 + 31 * Math.sqrt(r());
      const p = d.multiplyScalar(rad);
      p.y *= 0.72;
      if (this.nodes.some((n) => n.pos.distanceTo(p) < 2.4)) continue;
      bg.push(p);
    }
    const bgGeo = new THREE.IcosahedronGeometry(0.11, 1);
    const bgMesh = new THREE.InstancedMesh(
      bgGeo,
      new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }),
      bg.length,
    );
    const mtx = new THREE.Matrix4();
    const cA = new THREE.Color('#7fe7ff');
    const cB = new THREE.Color('#a78bfa');
    bg.forEach((p, i) => {
      const s = 0.6 + r() * 1.1;
      mtx.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      bgMesh.setMatrixAt(i, mtx);
      bgMesh.setColorAt(i, cA.clone().lerp(cB, r()).multiplyScalar(0.55 + r() * 0.5));
    });
    this.group.add(bgMesh);

    // ── dendrites (thin lines) ──
    const LP: number[] = [], LA: number[] = [], LC: number[] = [], LEa: number[] = [], LEb: number[] = [];
    const push = (p: THREE.Vector3, q2: THREE.Vector3, a0: number, a1: number, col: THREE.Color, owner: number) => {
      LP.push(p.x, p.y, p.z, q2.x, q2.y, q2.z);
      LA.push(a0, a1);
      LC.push(col.r, col.g, col.b, col.r, col.g, col.b);
      LEa.push(owner, owner);
      LEb.push(-5, -5);
    };
    const grow = (o: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number, a0: number, col: THREE.Color, owner: number) => {
      const steps = 5 + Math.floor(len * 2.5);
      const step = len / steps;
      const p = o.clone();
      const d = dir.clone();
      for (let i = 0; i < steps; i++) {
        d.add(rv().multiplyScalar(0.42)).normalize();
        const q2 = p.clone().addScaledVector(d, step);
        push(p, q2, a0 * (1 - i / steps), a0 * (1 - (i + 1) / steps), col, owner);
        if (depth > 0 && r() < 0.24) {
          grow(q2, d.clone().add(rv().multiplyScalar(0.9)).normalize(), len * 0.55 * (1 - i / steps), depth - 1, a0 * 0.75 * (1 - i / steps), col, owner);
        }
        p.copy(q2);
      }
    };
    for (const n of this.nodes) {
      const col = regionColour.get(n.m.region)!;
      const branches = n.m.hub ? 11 : 7;
      for (let b = 0; b < branches; b++) {
        const dir = rv();
        grow(n.pos.clone().addScaledVector(dir, n.radius * 0.9), dir, (n.m.hub ? 2.6 : 1.7) + r() * 1.2, 2, 0.55, col, n.index);
      }
    }
    for (const p of bg) {
      const col = cA.clone().lerp(cB, r()).multiplyScalar(0.8);
      const branches = 2 + Math.floor(r() * 3);
      for (let b = 0; b < branches; b++) {
        const dir = rv();
        grow(p.clone().addScaledVector(dir, 0.1), dir, 0.6 + r() * 1.1, 1, 0.3, col, -5);
      }
    }

    // ── synapses ──
    const addCurve = (A: THREE.Vector3, B: THREE.Vector3, weight: number, mem: boolean, a: number, b: number) => {
      const dist = A.distanceTo(B);
      const mid = A.clone().add(B).multiplyScalar(0.5).addScaledVector(rv(), dist * (mem ? 0.22 : 0.3));
      const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
      const n = mem ? 40 : 20;
      const pts = curve.getPoints(n - 1);
      const arr = new Float32Array(n * 3);
      pts.forEach((p, i) => p.toArray(arr, i * 3));
      const forming = (a >= 0 && !!memories[a].ongoing) || (b >= 0 && !!memories[b].ongoing);
      const c: Curve = { pts: arr, n, len: curve.getLength(), weight, mem, forming, a, b };
      const id = this.curves.push(c) - 1;
      if (a >= 0) this.nodes[a].curves.push(id);
      if (b >= 0) this.nodes[b].curves.push(id);
      const taper = (t: number) => 0.55 + 0.45 * Math.sin(t * Math.PI);

      const colA = mem ? new THREE.Color('#ffcf9a') : cA;
      for (let i = 0; i < n - 1; i++) {
        const t0 = i / (n - 1), t1 = (i + 1) / (n - 1);
        const base = mem ? 0.1 + 0.32 * weight : 0.07;
        LP.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
        LA.push(base * taper(t0), base * taper(t1));
        const col = mem ? cA.clone().lerp(colA, 0.35) : colA;
        LC.push(col.r, col.g, col.b, col.r, col.g, col.b);
        LEa.push(a, a);
        LEb.push(b, b);
      }
    };

    const maxW = Math.max(...memoryLinks().map((l) => l.weight));
    for (const l of memoryLinks()) {
      addCurve(this.nodes[l.a].pos, this.nodes[l.b].pos, l.weight / maxW, true, l.a, l.b);
    }
    // background wiring: each neuron to its two nearest neighbours
    const seen = new Set<string>();
    bg.forEach((p, i) => {
      const near = bg
        .map((q2, j) => ({ j, d: p.distanceTo(q2) }))
        .filter((x) => x.j !== i && x.d < 7.5)
        .sort((x, y) => x.d - y.d)
        .slice(0, 2);
      for (const { j } of near) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        addCurve(p, bg[j], 0, false, -1, -1);
      }
    });
    // every memory sits inside the network: wire it to its three nearest background neurons
    for (const n of this.nodes) {
      bg.map((p) => ({ p, d: p.distanceTo(n.pos) }))
        .sort((x, y) => x.d - y.d)
        .slice(0, 3)
        .forEach(({ p }) => addCurve(n.pos, p, 0.15, false, n.index, -1));
    }

    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3));
    lg.setAttribute('aAlpha', new THREE.Float32BufferAttribute(LA, 1));
    lg.setAttribute('aCol', new THREE.Float32BufferAttribute(LC, 3));
    lg.setAttribute('aA', new THREE.Float32BufferAttribute(LEa, 1));
    lg.setAttribute('aB', new THREE.Float32BufferAttribute(LEb, 1));
    this.group.add(
      new THREE.LineSegments(
        lg,
        new THREE.ShaderMaterial({
          uniforms: this.lineUniforms,
          vertexShader: lineVert,
          fragmentShader: lineFrag,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );

    // ── action potentials ──
    this.pulses = new Pulses(this.curves, q.tier === 'high' ? 0.4 : 0.25);
    this.group.add(this.pulses.points);

    // ── dust ──
    const dp = new Float32Array(q.dust * 3);
    for (let i = 0; i < q.dust; i++) {
      const p = rv().multiplyScalar(2 + 60 * Math.cbrt(r()));
      p.toArray(dp, i * 3);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(
      dg,
      new THREE.PointsMaterial({ color: 0x6f8fb8, size: 0.06, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.group.add(this.dust);

    // ── bokeh: big, faint, out-of-focus specks that drift past near the camera ──
    const bn = q.tier === 'high' ? 70 : 34;
    const bp = new Float32Array(bn * 3);
    for (let i = 0; i < bn; i++) rv().multiplyScalar(4 + 34 * Math.sqrt(r())).toArray(bp, i * 3);
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    this.bokeh = new THREE.Points(
      bgeo,
      new THREE.PointsMaterial({
        map: bokehTexture(),
        color: 0x9fc8ff,
        size: 0.85,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.group.add(this.bokeh);
  }

  setPixelRatio(px: number) {
    this.pulses.uniforms.uPx.value = px;
  }

  setHover(index: number) {
    if (index === this.hovered) return;
    if (this.focused >= 0 && index !== this.focused) return; // a recall holds the light
    this.hovered = index;
    this.lineUniforms.uHover.value = index < 0 ? -9 : index;
    this.burstClock = 0;
    this.onHover?.(index);
  }

  /**
   * Holds the light on one memory while it is recalled: the others and their wiring fade
   * back, and beams converge on it. Pass -1 to release.
   */
  focus(index: number) {
    if (index < 0) {
      this.focused = -1;
      this.othersTarget = 1;
      this.setHover(-1);
      return;
    }
    this.focused = -1;
    this.setHover(index);
    this.focused = index;
    this.othersTarget = 0.28;
    const n = this.nodes[index];
    this.pulses.fire(n.curves, index, true);
  }

  /** A ring of light that expands from the neuron: the moment of recall. */
  shockwave(index: number) {
    const n = this.nodes[index];
    n.shockT = 0;
    n.shock.visible = true;
  }

  /** Dims the whole field (used behind a flashback). */
  set dim(v: number) {
    this.lineUniforms.uDim.value = v;
    for (const n of this.nodes) n.mat.uniforms.uDim.value = v * n.lit;
    this.pulses.uniforms.uGain.value = v;
  }

  pick(ray: THREE.Raycaster): number {
    const hits = ray.intersectObjects(this.nodes.map((n) => n.hit), false);
    return hits.length ? (hits[0].object.userData.index as number) : -1;
  }

  update(t: number, dt: number, camera: THREE.Camera, labelsOn: boolean) {
    const o = this.lineUniforms.uOthers;
    o.value += (this.othersTarget - o.value) * Math.min(1, dt * 3);

    if (this.hovered >= 0 && this.focused < 0) {
      this.burstClock -= dt;
      if (this.burstClock <= 0) {
        this.pulses.fire(this.nodes[this.hovered].curves, this.hovered);
        this.burstClock = 1.1;
      }
    }
    this.pulses.update(dt);
    this.dust.rotation.y += dt * 0.004;
    this.bokeh.rotation.y -= dt * 0.006;

    const dimAll = this.lineUniforms.uDim.value;
    for (const n of this.nodes) {
      const target = n.index === this.hovered ? 1 : 0;
      n.hover += (target - n.hover) * Math.min(1, dt * 6);
      const litTarget = this.focused < 0 || n.index === this.focused ? 1 : 0.3;
      n.lit += (litTarget - n.lit) * Math.min(1, dt * 3);
      n.mat.uniforms.uTime.value = t;
      n.mat.uniforms.uHover.value = n.hover;
      n.mat.uniforms.uDim.value = dimAll * n.lit;
      (n.halo.material as THREE.SpriteMaterial).opacity = (0.24 + 0.4 * n.hover) * n.lit;
      n.ring.quaternion.copy(camera.quaternion);
      n.ring.scale.setScalar(n.radius * (2.1 + 0.5 * n.hover + 0.06 * Math.sin(t * 2 + n.index)));
      (n.ring.material as THREE.LineBasicMaterial).opacity = (0.18 + 0.5 * n.hover) * n.lit;
      if (n.shockT >= 0) {
        n.shockT += dt / 1.1;
        const k = Math.min(1, n.shockT);
        const e = 1 - Math.pow(1 - k, 3);
        n.shock.quaternion.copy(camera.quaternion);
        n.shock.scale.setScalar(n.radius * (2 + 14 * e));
        (n.shock.material as THREE.LineBasicMaterial).opacity = 0.9 * (1 - k);
        if (k >= 1) {
          n.shockT = -1;
          n.shock.visible = false;
        }
      }
      const d = camera.position.distanceTo(n.pos);
      const op = labelsOn ? Math.max(n.hover, Math.min(1, Math.max(0.55, (36 - d) / 14))) : 0;
      n.label.element.style.opacity = op.toFixed(2);
      n.label.element.style.pointerEvents = op > 0.3 ? 'auto' : 'none';
      n.label.element.classList.toggle('is-hover', n.hover > 0.5);
      n.label.element.classList.toggle('near', d < 15);
    }
    for (const l of this.regionLabels) {
      const d = camera.position.distanceTo(l.position);
      l.element.style.opacity = labelsOn ? Math.min(0.9, Math.max(0, (d - 7) / 14)).toFixed(2) : '0';
    }
  }
}
