import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, simplex3, smoothstep } from './noise';

// A procedural brain drawn in light: MRI-style contour slices, a faint surface mesh and
// glowing vertices. Axes: x = left/right, y = up, z = front (+) / back (-).

const N = simplex3(7);

function ridged(x: number, y: number, z: number) {
  const wx = N(x * 1.2 + 11.3, y * 1.2, z * 1.2) * 0.32;
  const wy = N(x * 1.2, y * 1.2 + 23.1, z * 1.2) * 0.32;
  const wz = N(x * 1.2, y * 1.2, z * 1.2 + 5.7) * 0.32;
  let sum = 0;
  let amp = 1;
  let f = 3.3;
  for (let o = 0; o < 2; o++) {
    const n = 1 - Math.abs(N((x + wx) * f, (y + wy) * f, (z + wz) * f));
    sum += n * n * amp;
    amp *= 0.42;
    f *= 2.15;
  }
  return sum / 1.42;
}

function cerebrum(x: number, y: number, z: number): [number, number, number] {
  const front = smoothstep(-0.2, 1, z);
  const back = smoothstep(0.1, -1, z);
  const rx = 0.74 * (1 - 0.11 * front + 0.03 * back);
  const ry = 0.62 * (1 - 0.07 * front + 0.05 * back);
  const rz = 0.98;
  let px = x * rx;
  let py = y * ry;
  let pz = z * rz;

  // temporal lobes
  const tb = Math.exp(-((Math.abs(x) - 0.85) ** 2 / 0.05 + (y + 0.38) ** 2 / 0.06 + (z - 0.02) ** 2 / 0.12));
  px *= 1 + 0.08 * tb;
  py -= 0.05 * tb;

  // base: temporal lobes hang low at the sides, the frontal base rises, the midline sits higher
  const side = smoothstep(0.25, 0.65, Math.abs(x));
  const yb = -0.1 + 0.07 * smoothstep(0.2, 0.9, z) - 0.2 * side * Math.exp(-((z - 0.02) ** 2) / 0.09) - 0.05 * smoothstep(0.1, -0.7, z);
  if (py < yb) py = yb + (py - yb) * 0.4;

  // longitudinal fissure between the hemispheres
  const fis = Math.exp(-(x * x) / (2 * 0.05 * 0.05)) * smoothstep(-0.4, 0.3, y);
  // lateral (Sylvian) sulcus on each side
  const yl = -0.16 + 0.28 * (0.3 - z);
  const syl =
    smoothstep(0.45, 0.85, Math.abs(x)) * Math.exp(-((y - yl) ** 2) / 0.004) * smoothstep(-0.55, -0.2, z) * smoothstep(0.55, 0.3, z);
  // central sulcus hint
  const cen = smoothstep(0.1, 0.7, y) * Math.exp(-((z - (-0.05 + 0.25 * y)) ** 2) / 0.003) * smoothstep(0.08, 0.25, Math.abs(x));

  const g = ridged(px, py, pz);
  const s = 1 + 0.085 * (g - 0.55) - 0.13 * fis - 0.06 * syl - 0.035 * cen;
  return [px * s, py * s, pz * s];
}

function cerebellum(x: number, y: number, z: number): [number, number, number] {
  let px = x * 0.46;
  let py = y * 0.2;
  let pz = z * 0.3;
  const folia = 1 + 0.028 * Math.abs(Math.sin(py * 70 + N(px * 3, py * 3, pz * 3) * 1.5));
  const mid = 1 - 0.08 * Math.exp(-(x * x) / 0.006) * smoothstep(-0.2, 0.6, -z);
  px *= folia * mid;
  py *= folia * mid;
  pz *= folia * mid;
  return [px, py - 0.36, pz - 0.5];
}

function shapedSphere(detail: number, fn: (x: number, y: number, z: number) => [number, number, number]) {
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = fn(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function stem() {
  const geo = new THREE.CylinderGeometry(0.12, 0.085, 0.62, 28, 14, true);
  geo.rotateX(0.32);
  geo.translate(0, -0.6, -0.28);
  geo.deleteAttribute('uv');
  const merged = mergeVertices(geo);
  merged.computeVertexNormals();
  return merged;
}

/** Slices a triangle mesh with evenly spaced planes along one axis into line segments. */
function slice(geo: THREE.BufferGeometry, axis: 0 | 1 | 2, start: number, step: number, count: number, kind: number,
  outP: number[], outN: number[], outK: number[]) {
  const pos = geo.attributes.position.array as ArrayLike<number>;
  const idx = geo.index!.array;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  const verts = [a, b, c];
  const hits: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < idx.length; t += 3) {
    a.fromArray(pos as number[], idx[t] * 3);
    b.fromArray(pos as number[], idx[t + 1] * 3);
    c.fromArray(pos as number[], idx[t + 2] * 3);
    const va = a.getComponent(axis), vb = b.getComponent(axis), vc = c.getComponent(axis);
    const lo = Math.min(va, vb, vc), hi = Math.max(va, vb, vc);
    const k0 = Math.max(0, Math.ceil((lo - start) / step));
    const k1 = Math.min(count - 1, Math.floor((hi - start) / step));
    if (k0 > k1) continue;
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    n.crossVectors(e1, e2).normalize();
    for (let k = k0; k <= k1; k++) {
      const plane = start + k * step;
      let h = 0;
      for (let e = 0; e < 3; e++) {
        const p = verts[e], q = verts[(e + 1) % 3];
        const dp = p.getComponent(axis) - plane, dq = q.getComponent(axis) - plane;
        if ((dp < 0 && dq >= 0) || (dp >= 0 && dq < 0)) {
          const f = dp / (dp - dq);
          hits[h++].lerpVectors(p, q, f);
          if (h === 2) break;
        }
      }
      if (h === 2) {
        outP.push(hits[0].x, hits[0].y, hits[0].z, hits[1].x, hits[1].y, hits[1].z);
        outN.push(n.x, n.y, n.z, n.x, n.y, n.z);
        outK.push(kind, kind);
      }
    }
  }
}

const lineVert = /* glsl */ `
  attribute float aKind;
  varying float vFres;
  varying vec3 vPos;
  varying float vKind;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vec3 v = normalize(-mv.xyz);
    vFres = 1.0 - abs(dot(n, v));
    vPos = position;
    vKind = aKind;
    gl_Position = projectionMatrix * mv;
  }
`;

const lineFrag = /* glsl */ `
  uniform float uTime, uScan, uBreath, uOpacity, uStreak;
  uniform vec3 uA, uB, uHot;
  varying float vFres;
  varying vec3 vPos;
  varying float vKind;
  void main() {
    float field = sin(vPos.x * 9.0 + uTime * 0.9) * sin(vPos.y * 11.0 - uTime * 0.7) * sin(vPos.z * 10.0 + uTime * 0.8);
    float fire = smoothstep(0.62, 0.98, field);
    float scan = exp(-pow((vPos.y - uScan) * 26.0, 2.0));
    vec3 col = mix(uA, uB, smoothstep(-0.9, 0.9, vPos.z * 0.8 - vPos.y * 0.6));
    float kindGain = vKind < 0.5 ? 1.0 : (vKind < 1.5 ? 0.7 : 0.16);
    float a = (0.07 + 0.55 * pow(vFres, 2.0)) * uBreath * kindGain;
    vec3 c = col * a + uHot * fire * 0.75 * a + vec3(0.85, 1.0, 1.0) * scan * 0.55 * (0.3 + vFres);
    c *= 1.0 + uStreak * 1.2;
    gl_FragColor = vec4(c * uOpacity, 1.0);
  }
`;

export class Brain {
  group = new THREE.Group();
  hit: THREE.Mesh;
  scanY = 0;
  private uniforms = {
    uTime: { value: 0 },
    uScan: { value: -2 },
    uBreath: { value: 1 },
    uOpacity: { value: 1 },
    uStreak: { value: 0 },
    uA: { value: new THREE.Color('#7fe7ff') },
    uB: { value: new THREE.Color('#a78bfa') },
    uHot: { value: new THREE.Color('#ffd7a0') },
  };
  private points: THREE.Points;
  private rim: THREE.ShaderMaterial;
  private spin = -0.7;
  private tilt = new THREE.Vector2();
  // click-and-drag rotation with inertia
  private pitch = 0;
  private velYaw = 0;
  private velPitch = 0;
  private dragging = false;
  private lastDrag = 0;
  private auto = 1; // share of the slow automatic spin, eased back in after a drag
  private sinceDrag = 99;
  segmentCount = 0;

  constructor(detail: number) {
    const hi = shapedSphere(detail, cerebrum);
    const cb = shapedSphere(Math.round(detail * 0.55), cerebellum);
    const st = stem();

    const P: number[] = [], Nn: number[] = [], K: number[] = [];
    const axial = Math.round(detail * 0.4);
    const sag = Math.round(detail * 0.44);
    slice(hi, 1, -0.62, 1.26 / axial, axial + 1, 0, P, Nn, K);
    slice(hi, 0, -0.8, 1.6 / sag, sag + 1, 1, P, Nn, K);
    slice(cb, 1, -0.6, 0.48 / 16, 17, 1, P, Nn, K);
    slice(st, 0, -0.14, 0.28 / 6, 7, 1, P, Nn, K);
    slice(st, 1, -0.9, 0.5 / 4, 5, 0, P, Nn, K);
    this.segmentCount = P.length / 6;

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    lineGeo.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    lineGeo.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));
    const lineMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: lineVert,
      fragmentShader: lineFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.group.add(new THREE.LineSegments(lineGeo, lineMat));

    // faint surface mesh
    const lo = shapedSphere(Math.max(10, Math.round(detail * 0.3)), cerebrum);
    const wire = new THREE.WireframeGeometry(lo);
    const wn = new Float32Array(wire.attributes.position.count * 3);
    const wk = new Float32Array(wire.attributes.position.count).fill(2);
    // approximate per-vertex normals for the fresnel term: radial direction
    const wp = wire.attributes.position.array as Float32Array;
    for (let i = 0; i < wp.length; i += 3) {
      const l = Math.hypot(wp[i], wp[i + 1], wp[i + 2]) || 1;
      wn[i] = wp[i] / l; wn[i + 1] = wp[i + 1] / l; wn[i + 2] = wp[i + 2] / l;
    }
    wire.setAttribute('normal', new THREE.BufferAttribute(wn, 3));
    wire.setAttribute('aKind', new THREE.BufferAttribute(wk, 1));
    const wireMat = lineMat.clone();
    wireMat.uniforms = this.uniforms;
    const wireLines = new THREE.LineSegments(wire, wireMat);
    wireLines.scale.setScalar(1.004);
    this.group.add(wireLines);

    // glowing vertices
    const r = rng(3);
    const vp = lo.attributes.position.array as Float32Array;
    const seeds = new Float32Array(vp.length / 3).map(() => r());
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(vp.slice(), 3));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    this.points = new THREE.Points(
      pg,
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.uniforms.uTime, uOpacity: this.uniforms.uOpacity, uPx: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aSeed; uniform float uTime, uPx; varying float vA;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position * 1.008, 1.0);
            float tw = 0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 40.0);
            vA = 0.12 + 0.6 * pow(tw, 6.0);
            gl_PointSize = (1.2 + 2.6 * pow(tw, 8.0)) * uPx * (3.2 / -mv.z);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uOpacity; varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d);
            gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) * a * vA * uOpacity, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.group.add(this.points);

    // soft fresnel shell; doubles as the click target
    this.rim = new THREE.ShaderMaterial({
      uniforms: { uOpacity: this.uniforms.uOpacity, uBreath: this.uniforms.uBreath, uHover: { value: 0 } },
      vertexShader: /* glsl */ `
        varying float vF;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          vF = 1.0 - abs(dot(n, normalize(-mv.xyz)));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity, uBreath, uHover; varying float vF;
        void main() {
          float a = pow(vF, 3.0) * (0.10 + 0.12 * uHover) * uBreath + 0.012;
          gl_FragColor = vec4(vec3(0.45, 0.8, 1.0) * a * uOpacity, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.hit = new THREE.Mesh(lo, this.rim);
    this.group.add(this.hit);
  }

  setPixelRatio(px: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uPx.value = px;
  }

  set hover(v: number) {
    this.rim.uniforms.uHover.value = v;
  }

  set opacity(v: number) {
    this.uniforms.uOpacity.value = v;
  }

  set streak(v: number) {
    this.uniforms.uStreak.value = v;
  }

  get rotationDeg() {
    return ((((this.spin * 180) / Math.PI) % 360) + 360) % 360;
  }

  get tiltDeg() {
    return (this.group.rotation.x * 180) / Math.PI;
  }

  get isDragging() {
    return this.dragging;
  }

  dragStart() {
    this.dragging = true;
    this.velYaw = this.velPitch = 0;
    this.lastDrag = performance.now();
  }

  /** Rotates by a pointer movement in CSS pixels. */
  dragBy(dx: number, dy: number) {
    const now = performance.now();
    const dt = Math.max(0.008, (now - this.lastDrag) / 1000);
    this.lastDrag = now;
    const yaw = dx * 0.0075;
    const pitch = dy * 0.006;
    this.spin += yaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitch, -0.85, 0.85);
    // smoothed release velocity
    this.velYaw = THREE.MathUtils.lerp(this.velYaw, yaw / dt, 0.5);
    this.velPitch = THREE.MathUtils.lerp(this.velPitch, pitch / dt, 0.5);
  }

  dragEnd() {
    this.dragging = false;
    this.sinceDrag = 0;
    // a pause before letting go means no fling
    if (performance.now() - this.lastDrag > 90) this.velYaw = this.velPitch = 0;
    this.velYaw = THREE.MathUtils.clamp(this.velYaw, -9, 9);
    this.velPitch = THREE.MathUtils.clamp(this.velPitch, -6, 6);
  }

  update(t: number, dt: number, pointer: THREE.Vector2, spinSpeed = 0.11) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.uBreath.value = 0.84 + 0.16 * Math.sin((t * Math.PI * 2) / 6);
    // MRI-style scan: a sweep every 7 s, bottom to top
    const cycle = (t % 7) / 7;
    this.scanY = cycle < 0.6 ? -1.0 + (cycle / 0.6) * 1.9 : -2;
    u.uScan.value = this.scanY;

    if (!this.dragging) {
      this.sinceDrag += dt;
      // inertia after a fling
      this.spin += this.velYaw * dt;
      this.pitch = THREE.MathUtils.clamp(this.pitch + this.velPitch * dt, -0.85, 0.85);
      const decay = Math.exp(-dt * 2.6);
      this.velYaw *= decay;
      this.velPitch *= decay;
      // after a while, settle back to the resting pose and the slow spin
      if (this.sinceDrag > 2.5) this.pitch += (0 - this.pitch) * Math.min(1, dt * 0.9);
      this.tilt.lerp(pointer, Math.min(1, dt * 2));
    }
    const autoTarget = this.dragging || this.sinceDrag < 1.5 ? 0 : 1;
    this.auto += (autoTarget - this.auto) * Math.min(1, dt * 1.2);
    this.spin += dt * spinSpeed * this.auto;
    this.group.rotation.set(0.12 - this.tilt.y * 0.22 + this.pitch, this.spin + this.tilt.x * 0.35, 0);
  }
}
