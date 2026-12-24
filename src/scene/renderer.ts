import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

export interface Quality {
  tier: 'high' | 'low';
  dpr: number;
  bgNeurons: number;
  dust: number;
  brainDetail: number;
  bloomScale: number;
}

export function pickQuality(): Quality {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const low = coarse || small || (navigator.hardwareConcurrency ?? 8) <= 4;
  return low
    ? { tier: 'low', dpr: Math.min(devicePixelRatio, 1.5), bgNeurons: 150, dust: 1100, brainDetail: 34, bloomScale: 0.5 }
    : { tier: 'high', dpr: Math.min(devicePixelRatio, 2), bgNeurons: 320, dust: 2600, brainDetail: 52, bloomScale: 1 };
}

// Colour grade, film grain, vignette, chromatic fringe, the synaptic white flash, the
// fade to black and a radial zoom blur toward uCenter (the rush of the dive and of a
// recall). uMemory turns on the warm "flashback" look.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uMemory: { value: 0 },
    uFade: { value: 0 },
    uZoom: { value: 0 },
    uSharp: { value: 0.3 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uFlash, uMemory, uFade, uZoom, uSharp;
    uniform vec2 uRes, uCenter;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 fringe(vec2 uv, float ca) {
      vec2 d = uv - 0.5;
      return vec3(texture2D(tDiffuse, uv + d * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d * ca).b);
    }
    void main() {
      vec2 d = vUv - 0.5;
      float ca = 0.0045 * uMemory + 0.01 * uFlash + 0.012 * uZoom;
      vec3 col;
      if (uZoom > 0.002) {
        // samples along the line to the centre, jittered so the streaks stay smooth
        float j = hash(vUv * uRes);
        vec3 acc = vec3(0.0);
        for (int i = 0; i < 10; i++) {
          float k = (float(i) + j) / 10.0;
          acc += fringe(mix(vUv, uCenter, k * uZoom * 0.22), ca);
        }
        col = acc / 10.0;
      } else {
        col = fringe(vUv, ca);
        // light sharpening for crisper fibres; it may brighten detail but darkens a
        // pixel only by a sliver, so thin lines never get a dark outline
        vec2 px = 1.0 / uRes;
        vec3 nb = (texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb
                + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb) * 0.25;
        col += clamp(col - nb, vec3(-0.01), vec3(1.0)) * uSharp;
      }
      // never let an invalid value from any pass reach the screen as a black speck
      col = clamp(col, 0.0, 64.0);
      if (col.r != col.r || col.g != col.g || col.b != col.b) col = vec3(0.0);

      // memory grade: shadows fall to deep teal, light turns tangerine, like an old archive screen
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 split = mix(vec3(0.02, 0.11, 0.12), vec3(1.0, 0.55, 0.22), smoothstep(0.03, 0.55, lum)) * (0.3 + 1.2 * lum);
      col = mix(col, split * 0.75, uMemory * 0.85);
      col *= 1.0 - uMemory * 0.07 * (0.5 + 0.5 * sin(gl_FragCoord.y * 3.14159));

      float r = length(d * vec2(uRes.x / uRes.y, 1.0));
      float vig = smoothstep(1.05, 0.25, r);
      col *= mix(0.78 + 0.22 * vig, vig * 0.9, uMemory);

      float g = hash(vUv * uRes + fract(uTime * 13.0) * 100.0) - 0.5;
      col += g * (0.008 + 0.05 * uMemory);

      col = mix(col, vec3(1.0, 0.97, 0.92), uFlash);
      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  labels: CSS2DRenderer;
  q: Quality;
  private dprScale = 1;

  constructor(canvas: HTMLCanvasElement, labelsHost: HTMLElement, q: Quality) {
    this.q = q;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.tier === 'high', powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x05070d, 1);
    this.renderer.setPixelRatio(q.dpr);
    this.scene.background = new THREE.Color(0x05070d);

    // the canvas's own antialiasing is lost once post-processing renders into textures,
    // so the composer gets multisampled targets instead
    const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
      type: THREE.HalfFloatType,
      samples: q.tier === 'high' ? 4 : 2,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.72, 0.34, 0.2);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels-layer';
    labelsHost.appendChild(this.labels.domElement);

    this.resize();
    addEventListener('resize', () => this.resize());
  }

  private bloomDegraded = false;

  /**
   * Called by the frame monitor when the device struggles. First the glow is computed at
   * a lower resolution; then the render resolution steps down, but never below the
   * screen's own pixels (anything less is stretched and looks soft).
   */
  degrade() {
    if (!this.bloomDegraded) {
      this.bloomDegraded = true;
      this.resize();
      return true;
    }
    const floor = Math.max(1, Math.min(devicePixelRatio, 2) * 0.7);
    if (this.q.dpr * (this.dprScale - 0.15) < floor - 1e-3) return false;
    this.dprScale -= 0.15;
    this.resize();
    return true;
  }

  get pixelRatio() {
    return this.renderer.getPixelRatio();
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.max(1, this.q.dpr * this.dprScale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    const bs = this.q.bloomScale * (this.bloomDegraded ? 0.5 : 1);
    this.bloom.resolution.set(w * bs, h * bs);
    this.grade.uniforms.uRes.value.set(w * dpr, h * dpr);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.onResize?.(w, h);
  }

  onResize?: (w: number, h: number) => void;

  render(t: number) {
    this.grade.uniforms.uTime.value = t;
    this.composer.render();
    this.labels.render(this.scene, this.camera);
  }
}
