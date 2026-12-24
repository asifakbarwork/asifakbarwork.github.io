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

// Colour grade, film grain, vignette, chromatic fringe, the synaptic white flash and the
// fade to black. uMemory turns on the warm "flashback" look.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uMemory: { value: 0 },
    uFade: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uFlash, uMemory, uFade;
    uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - 0.5;
      float ca = 0.0012 + 0.0045 * uMemory + 0.01 * uFlash;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + d * ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - d * ca).b;

      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 warm = vec3(lum) * vec3(1.25, 0.92, 0.66);
      col = mix(col, warm * 0.5, uMemory * 0.85);

      float r = length(d * vec2(uRes.x / uRes.y, 1.0));
      float vig = smoothstep(1.05, 0.25, r);
      col *= mix(0.78 + 0.22 * vig, vig * 0.9, uMemory);

      float g = hash(vUv * uRes + fract(uTime * 13.0) * 100.0) - 0.5;
      col += g * (0.018 + 0.05 * uMemory);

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

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.5, 0.16);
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

  /** Called by the frame monitor when the device struggles. */
  degrade() {
    if (this.dprScale <= 0.6) return false;
    this.dprScale -= 0.2;
    this.resize();
    return true;
  }

  get pixelRatio() {
    return this.renderer.getPixelRatio();
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.max(0.75, this.q.dpr * this.dprScale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w * this.q.bloomScale, h * this.q.bloomScale);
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
