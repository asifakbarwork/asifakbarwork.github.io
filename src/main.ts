import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './styles/base.css';
import './styles/hud.css';
import './styles/flashback.css';
import './styles/classic.css';

import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { byId, memories } from './data/memories';
import { Stage, pickQuality } from './scene/renderer';
import { Brain } from './scene/brain';
import { Interior } from './scene/interior';
import { Flashback } from './ui/flashback';
import { Readouts, buildIndex, highlightIndex, setupContact } from './ui/hud';

type State = 'intro' | 'diving' | 'mind' | 'flashback' | 'surfacing';

const html = document.documentElement;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const noWebGL = html.classList.contains('no-webgl');
const reduced = html.classList.contains('reduced-motion');
const speed = reduced ? 0.45 : 1; // shorter transitions for reduced motion

setupContact();
// transitions run in real time even when a frame is slow
gsap.ticker.lagSmoothing(0);

// Start in the classic view when the head script chose it (no WebGL, or reduced motion).
if (html.classList.contains('classic-mode') && !location.hash.startsWith('#/classic') && !location.hash.startsWith('#/memory')) {
  history.replaceState(null, '', '#/classic');
}

// ───────────────────────── 3D world (created on first need) ─────────────────────────
let world: ReturnType<typeof createWorld> | null = null;

function createWorld() {
  const q = pickQuality();
  const stage = new Stage($<HTMLCanvasElement>('gl'), $('labels'), q);
  const { scene, camera } = stage;
  const brain = new Brain(q.brainDetail);
  const interior = new Interior(q);
  scene.add(brain.group, interior.group);
  interior.group.visible = false;
  const grade = stage.grade.uniforms;
  const fog = new THREE.FogExp2(0x05070d, 0.024);

  const controls = new OrbitControls(camera, stage.renderer.domElement);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.7;
  controls.enablePan = false;
  controls.minDistance = 2.5;
  controls.maxDistance = 46;
  controls.autoRotateSpeed = 0.35;
  let idleTimer = 0;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    clearTimeout(idleTimer);
    $('mind-hint').classList.add('faded');
  });
  controls.addEventListener('end', () => {
    clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => (controls.autoRotate = state === 'mind'), 7000);
  });

  const lookY = () => (camera.aspect < 0.8 ? -0.08 : -0.22);
  const look = new THREE.Vector3(0, lookY(), 0);
  const landingPos = () => new THREE.Vector3(0, 0.05, camera.aspect < 0.8 ? 6.6 : camera.aspect < 1.2 ? 5.4 : 4.5);
  camera.position.copy(landingPos());
  camera.lookAt(look);

  const setPx = () => {
    brain.setPixelRatio(stage.pixelRatio);
    interior.setPixelRatio(stage.pixelRatio * (innerHeight / 900));
  };
  stage.onResize = () => {
    setPx();
    if (state === 'intro') {
      camera.position.copy(landingPos());
      look.y = lookY();
    }
  };
  setPx();

  const readouts = new Readouts();
  const flash = new Flashback($('flashback'), $('fb-inner'));

  return { stage, scene, camera, brain, interior, grade, fog, controls, look, lookY, landingPos, readouts, flash };
}

let state: State = 'intro';
let current: string | null = null; // memory id in the flashback
let paused = true;
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();

function ensureWorld() {
  if (world || noWebGL) return world;
  world = createWorld();
  wireInput();
  buildIndex(
    (i) => world!.interior.setHover(i),
    (id) => go(`#/memory/${id}`),
  );
  world.interior.onSelect = (id) => go(`#/memory/${id}`);
  world.interior.onHover = (i) => highlightIndex(i);
  world.flash.onWake = () => go('#/mind');
  world.flash.onJump = (id) => go(`#/memory/${id}`);
  paused = false;
  requestAnimationFrame(loop);
  return world;
}

const go = (hash: string) => {
  if (location.hash !== hash) location.hash = hash;
  else route();
};

// ───────────────────────── transitions ─────────────────────────
function showHud(which: 'landing' | 'mind' | 'none') {
  const landing = $('hud-landing');
  const mind = $('hud-mind');
  landing.classList.toggle('out', which !== 'landing');
  document.body.dataset.view = which;
  if (which === 'mind') {
    mind.hidden = false;
    requestAnimationFrame(() => mind.classList.remove('out'));
  } else {
    mind.classList.add('out');
  }
}

const mindPos = () => {
  const a = innerWidth / innerHeight;
  return new THREE.Vector3(5, 2.5, a < 0.8 ? 40 : a < 1.2 ? 31 : 24);
};

function toInteriorScene() {
  const w = world!;
  w.brain.group.visible = false;
  w.interior.group.visible = true;
  w.scene.fog = w.fog;
  w.camera.fov = 55;
  w.camera.updateProjectionMatrix();
  w.controls.target.set(0, 0.5, 0);
}

function enterMind(instant = false): Promise<void> {
  const w = ensureWorld()!;
  return new Promise((done) => {
    const finish = () => {
      state = 'mind';
      showHud('mind');
      w.controls.enabled = true;
      w.controls.autoRotate = true;
      w.controls.update();
      done();
      route();
    };
    if (instant) {
      toInteriorScene();
      w.camera.position.copy(mindPos());
      w.camera.lookAt(w.controls.target);
      finish();
      return;
    }
    state = 'diving';
    showHud('none');
    const cam = w.camera;
    const tl = gsap.timeline({ defaults: { ease: 'power2.in' }, onComplete: finish });
    tl.timeScale(1 / speed);
    tl.to(cam.position, { x: 0, y: 0.02, z: 0.15, duration: 1.7 }, 0)
      .to(w.look, { x: 0, y: 0, z: 0, duration: 1.2 }, 0)
      .to(cam, { fov: 105, duration: 1.7, onUpdate: () => cam.updateProjectionMatrix() }, 0)
      .to(w.brain, { streak: 1, duration: 1.6 }, 0)
      .to(w.grade.uFade, { value: 1, duration: 0.45 }, 1.35)
      .call(() => {
        toInteriorScene();
        cam.position.set(9, 5, 48);
        cam.lookAt(w.controls.target);
        w.brain.streak = 0;
      }, [], 1.82)
      .to(cam.position, { ...mindPos(), duration: 2, ease: 'power3.out', onUpdate: () => cam.lookAt(w.controls.target) }, 1.85)
      .to(w.grade.uFade, { value: 0, duration: 1.1, ease: 'power1.out' }, 1.85);
    const skip = () => tl.progress(1);
    addEventListener('pointerdown', skip, { once: true });
    tl.eventCallback('onComplete', () => {
      removeEventListener('pointerdown', skip);
      finish();
    });
  });
}

function surface(): Promise<void> {
  const w = world!;
  state = 'surfacing';
  showHud('none');
  w.controls.enabled = false;
  w.interior.setHover(-1);
  return new Promise((done) => {
    const cam = w.camera;
    const tl = gsap.timeline({
      onComplete: () => {
        state = 'intro';
        showHud('landing');
        done();
        route();
      },
    });
    tl.timeScale(1 / speed);
    tl.to(w.grade.uFade, { value: 1, duration: 0.5 })
      .call(() => {
        w.interior.group.visible = false;
        w.brain.group.visible = true;
        w.scene.fog = null;
        cam.position.set(0, 0.02, 0.15);
        cam.fov = 105;
        cam.updateProjectionMatrix();
        w.look.set(0, 0, 0);
        w.brain.streak = 1;
      })
      .to(cam.position, { ...w.landingPos(), duration: 1.8, ease: 'power3.out' }, 0.55)
      .to(w.look, { x: 0, y: w.lookY(), z: 0, duration: 1.8, ease: 'power3.out' }, 0.55)
      .to(cam, { fov: 40, duration: 1.8, ease: 'power3.out', onUpdate: () => cam.updateProjectionMatrix() }, 0.55)
      .to(w.brain, { streak: 0, duration: 1.4 }, 0.55)
      .to(w.grade.uFade, { value: 0, duration: 0.9 }, 0.6);
  });
}

function fly(pos: THREE.Vector3, target: THREE.Vector3, duration: number, ease = 'power3.inOut'): Promise<void> {
  const w = world!;
  return new Promise((done) => {
    gsap.to(w.camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: duration * speed, ease });
    gsap.to(w.controls.target, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration: duration * speed,
      ease,
      onUpdate: () => w.camera.lookAt(w.controls.target),
      onComplete: () => done(),
    });
  });
}

async function openMemory(id: string) {
  const w = world!;
  const m = byId.get(id)!;
  const node = w.interior.nodes[memories.indexOf(m)];
  const switching = state === 'flashback';
  state = 'flashback';
  current = id;
  w.controls.enabled = false;
  w.controls.autoRotate = false;
  w.interior.setHover(node.index);
  if (switching) {
    w.flash.close();
    gsap.to(w.grade.uMemory, { value: 0.4, duration: 0.3 });
  } else {
    showHud('none');
  }
  const dir = w.camera.position.clone().sub(node.pos).normalize();
  if (dir.lengthSq() < 0.01) dir.set(0.3, 0.25, 1).normalize();
  await fly(node.pos.clone().addScaledVector(dir, 4.2), node.pos, switching ? 1 : 1.25);
  if (current !== id) return;
  gsap.to(w.camera.position, {
    x: node.pos.x + dir.x * 2.3,
    y: node.pos.y + dir.y * 2.3,
    z: node.pos.z + dir.z * 2.3,
    duration: 0.45 * speed,
    ease: 'power2.in',
  });
  await new Promise((r) => setTimeout(r, 300 * speed));
  if (current !== id) return;
  gsap.timeline()
    .to(w.grade.uFlash, { value: reduced ? 0.4 : 1, duration: 0.14, ease: 'power2.out' })
    .call(() => {
      w.grade.uMemory.value = 1;
      w.interior.dim = 0.45;
      w.interior.setHover(-1);
      w.flash.open(m);
    })
    .to(w.grade.uFlash, { value: 0, duration: 1.1, ease: 'power2.out' });
}

async function closeMemory(): Promise<void> {
  const w = world!;
  const id = current!;
  current = null;
  state = 'mind';
  const node = w.interior.nodes[memories.findIndex((m) => m.id === id)];
  w.flash.close();
  gsap.timeline()
    .to(w.grade.uFlash, { value: reduced ? 0.2 : 0.55, duration: 0.12 })
    .to(w.grade.uFlash, { value: 0, duration: 0.7 })
    .to(w.grade.uMemory, { value: 0, duration: 0.9 }, 0);
  w.interior.dim = 1;
  showHud('mind');
  const dir = w.camera.position.clone().sub(node.pos).normalize();
  await fly(node.pos.clone().addScaledVector(dir, 10), node.pos, 1.3, 'power2.out');
  if (state === 'mind') {
    w.controls.enabled = true;
    w.controls.update();
  }
}

// ───────────────────────── routing ─────────────────────────
function showClassic(scrollTo?: string) {
  html.classList.add('classic-mode');
  paused = true;
  if (world?.flash.isOpen) world.flash.close();
  const el = scrollTo && document.getElementById(scrollTo);
  if (el) el.scrollIntoView();
  else window.scrollTo(0, 0);
}

function leaveClassic() {
  sessionStorage.setItem('force3d', '1');
  html.classList.remove('classic-mode');
  window.scrollTo(0, 0);
  ensureWorld();
  if (paused) {
    paused = false;
    requestAnimationFrame(loop);
  }
}

let routing = false;
async function route() {
  if (routing || state === 'diving' || state === 'surfacing') return;
  const h = location.hash;
  const memId = h.startsWith('#/memory/') ? decodeURIComponent(h.slice(9)) : null;

  if (h.startsWith('#/classic') || (noWebGL && !memId)) return showClassic();
  if (noWebGL && memId) return showClassic(`c-${memId}`);
  if (html.classList.contains('classic-mode')) leaveClassic();
  ensureWorld();

  routing = true;
  try {
    if (memId) {
      if (!byId.has(memId)) return go('#/mind');
      if (state === 'intro') await enterMind(true);
      if (current !== memId) await openMemory(memId);
    } else if (h === '#/mind') {
      if (state === 'flashback') await closeMemory();
      else if (state === 'intro') {
        routing = false;
        return enterMind();
      }
    } else {
      if (state === 'flashback') await closeMemory();
      if (state === 'mind') {
        routing = false;
        return surface();
      }
    }
  } finally {
    routing = false;
  }
}

addEventListener('hashchange', () => route());

// ───────────────────────── input ─────────────────────────
function wireInput() {
  const w = world!;
  const canvas = w.stage.renderer.domElement;
  let down: { x: number; y: number } | null = null;

  const setPointer = (e: PointerEvent) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  };

  addEventListener('pointermove', (e) => {
    setPointer(e);
    if (e.pointerType === 'touch') return;
    ray.setFromCamera(pointer, w.camera);
    if (state === 'intro') {
      const over = ray.intersectObject(w.brain.hit, false).length > 0;
      w.brain.hover = over ? 1 : 0;
      canvas.style.cursor = over ? 'pointer' : '';
      $('hud-landing').classList.toggle('brain-hover', over);
    } else if (state === 'mind' && e.target === canvas) {
      const i = w.interior.pick(ray);
      w.interior.setHover(i);
      canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    down = null;
    setPointer(e);
    ray.setFromCamera(pointer, w.camera);
    if (state === 'intro') {
      if (ray.intersectObject(w.brain.hit, false).length) go('#/mind');
    } else if (state === 'mind') {
      const i = w.interior.pick(ray);
      if (i >= 0) go(`#/memory/${memories[i].id}`);
    }
  });

  $('enter-btn').addEventListener('click', () => go('#/mind'));
  $('surface-btn').addEventListener('click', () => go('#/'));

  addEventListener('keydown', (e) => {
    if (($('contact') as HTMLDialogElement).open) return;
    if (state === 'flashback') {
      if (e.key === 'Escape') go('#/mind');
      else if (e.key === 'ArrowRight') w.flash.next();
      else if (e.key === 'ArrowLeft') w.flash.prev();
    } else if (state === 'mind' && e.key === 'Escape') {
      go('#/');
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !paused) last = performance.now();
  });
}

// ───────────────────────── frame loop ─────────────────────────
let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
let degraded = 0;
const clockStart = performance.now();

function loop(now: number) {
  if (paused || !world) return;
  requestAnimationFrame(loop);
  const w = world;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = (now - clockStart) / 1000;

  if (w.brain.group.visible) {
    const spin = state === 'diving' ? 0.5 : 0.11;
    w.brain.update(t, dt, state === 'intro' ? pointer : new THREE.Vector2(), spin);
    if (state === 'intro' || state === 'diving') w.camera.lookAt(w.look);
    if (state === 'intro') w.readouts.update(t, w.brain.rotationDeg, w.brain.tiltDeg, w.brain.scanY);
  }
  if (w.interior.group.visible) {
    w.interior.update(t, dt, w.camera, state === 'mind');
    if (state === 'mind' && w.controls.enabled) w.controls.update(dt);
    if (state === 'flashback' && current) {
      // a slow drift around the remembered neuron
      const n = w.interior.nodes[memories.findIndex((m) => m.id === current)];
      const off = w.camera.position.clone().sub(n.pos);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.06);
      w.camera.position.copy(n.pos).add(off);
      w.camera.lookAt(n.pos);
    }
  }
  w.stage.render(t);

  // frame-rate guard: lower the resolution on devices that struggle
  fpsFrames++;
  fpsTime += dt;
  if (fpsTime > 2.5) {
    const fps = fpsFrames / fpsTime;
    if (fps < 40 && degraded < 3 && w.stage.degrade()) {
      degraded++;
      w.interior.setPixelRatio(w.stage.pixelRatio * (innerHeight / 900));
      w.brain.setPixelRatio(w.stage.pixelRatio);
    }
    fpsFrames = 0;
    fpsTime = 0;
  }
}

// ───────────────────────── boot ─────────────────────────
document.querySelectorAll<HTMLAnchorElement>('[data-enter-3d]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    sessionStorage.setItem('force3d', '1');
    go('#/');
  }),
);

if (!html.classList.contains('classic-mode')) ensureWorld();
route();
document.body.classList.add('ready');
