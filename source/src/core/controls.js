// Walk and orbit, by mouse, keyboard and touch, plus smooth camera moves.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const EYE = 1.65;
const KEYS = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right',
  ArrowLeft: 'turnL', ArrowRight: 'turnR', Equal: 'in', NumpadAdd: 'in', Minus: 'out', NumpadSubtract: 'out',
};

export function createControls(camera, canvas, mill, settings) {
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.085;
  orbit.maxPolarAngle = Math.PI * 0.495;
  orbit.rotateSpeed = 0.75;

  const held = new Set();
  let mode = 'orbit', yaw = 0, pitch = 0, flight = null, drag = null;
  let wantYaw = 0, wantPitch = 0, zoomLeft = 0; // targets that the camera eases towards
  const go = { f: 0, s: 0, r: 0, z: 0 };        // current speeds, eased from the keys held
  const dir = new THREE.Vector3(), off = new THREE.Vector3(), sph = new THREE.Spherical();
  const solid = [...mill.machines, mill.baleStore];

  // Wheel zoom glides instead of jumping. Pinch stays with OrbitControls.
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (mode !== 'orbit') return;
    flight = null;
    const step = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
    zoomLeft = THREE.MathUtils.clamp(zoomLeft + step * 0.0014, -1.6, 1.6);
  }, { passive: false, capture: true });
  const { width: W, depth: D } = mill.room;

  // ---------- keyboard ----------
  const typing = (e) => /^(INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY)$/.test(e.target.tagName) && e.target.type !== 'button';
  window.addEventListener('keydown', (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || !KEYS[e.code]) return;
    if (e.target.closest?.('.scrolls')) return; // arrows scroll the panel there
    held.add(KEYS[e.code]);
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
  window.addEventListener('blur', () => held.clear());

  // ---------- drag to look (walk mode; mouse or finger) ----------
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'walk' || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    wantYaw += (e.clientX - drag.x) * 0.0042;
    wantPitch = THREE.MathUtils.clamp(wantPitch + (e.clientY - drag.y) * 0.0042, -1.3, 1.3);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const drop = (e) => { if (drag?.id === e.pointerId) drag = null; };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  // Walk pad buttons use the same held set
  const press = (name, on) => (on ? held.add(name) : held.delete(name));

  const blocked = (x, z) =>
    Math.abs(x) > W / 2 - 0.5 || Math.abs(z) > D / 2 - 0.5 ||
    solid.some((m) => Math.abs(x - m.pos[0]) < m.size[0] / 2 + 0.35 && Math.abs(z - m.pos[1]) < m.size[2] / 2 + 0.35);

  function readAngles() {
    camera.getWorldDirection(dir);
    yaw = Math.atan2(-dir.x, -dir.z);
    pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    wantYaw = yaw;
    wantPitch = pitch;
  }

  function setMode(next) {
    mode = next;
    flight = null;
    orbit.enabled = mode === 'orbit';
    Object.assign(orbit, { minDistance: 1, maxDistance: 45, maxPolarAngle: Math.PI * 0.495 });
    if (mode === 'walk') {
      let { x, z } = camera.position;
      x = THREE.MathUtils.clamp(x, -W / 2 + 1, W / 2 - 1);
      z = THREE.MathUtils.clamp(z, -D / 2 + 1, D / 2 - 1);
      if (blocked(x, z)) z = 0.8; // step into the main aisle
      const look = orbit.target.clone();
      camera.position.set(x, EYE, z);
      camera.lookAt(look.x, EYE - 0.3, look.z);
      readAngles();
      pitch = wantPitch = Math.max(pitch, -0.35);
    } else {
      camera.getWorldDirection(dir);
      orbit.target.copy(camera.position).addScaledVector(dir, 5);
      orbit.target.y = Math.max(orbit.target.y, 0.6);
      orbit.update();
    }
  }

  // Fly to a view. near/far limits let the learner get close to small parts.
  function flyTo(pos, target, { min = 1, max = 45, low = false } = {}) {
    if (mode === 'walk') { mode = 'orbit'; orbit.enabled = true; }
    orbit.minDistance = min;
    orbit.maxDistance = max;
    orbit.maxPolarAngle = Math.PI * (low ? 0.92 : 0.495); // low: may look up from underneath
    const to = { pos: pos.clone(), target: target.clone() };
    if (settings.reducedMotion) {
      camera.position.copy(to.pos);
      orbit.target.copy(to.target);
      orbit.update();
      flight = null;
    } else {
      const a = new THREE.Spherical().setFromVector3(off.subVectors(camera.position, orbit.target));
      const b = new THREE.Spherical().setFromVector3(off.subVectors(to.pos, to.target));
      b.theta = a.theta + Math.atan2(Math.sin(b.theta - a.theta), Math.cos(b.theta - a.theta)); // the short way round
      const gap = camera.position.distanceTo(to.pos);
      flight = { t: 0, time: THREE.MathUtils.clamp(0.75 + Math.log2(1 + gap) * 0.24, 0.8, 1.9), a, b, from: orbit.target.clone(), to };
    }
    zoomLeft = 0;
  }

  function update(dt) {
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.time);
      const t = flight.t, k = t * t * t * (t * (t * 6 - 15) + 10), { a, b } = flight;
      orbit.target.lerpVectors(flight.from, flight.to.target, k);
      sph.set(a.radius * (b.radius / a.radius) ** k, a.phi + (b.phi - a.phi) * k, a.theta + (b.theta - a.theta) * k);
      camera.position.copy(orbit.target).add(off.setFromSpherical(sph));
      camera.lookAt(orbit.target);
      if (flight.t >= 1) flight = null;
      return;
    }
    const axis = (plus, minus) => (held.has(plus) ? 1 : 0) - (held.has(minus) ? 1 : 0);
    const soft = 1 - Math.exp(-dt * 9);
    const toward = (key, value) => { go[key] += (value - go[key]) * soft; if (Math.abs(go[key]) < 0.002) go[key] = 0; return go[key]; };
    const f = toward('f', axis('fwd', 'back')), s = toward('s', axis('right', 'left'));
    const r = toward('r', axis('turnL', 'turnR')), zoom = toward('z', axis('in', 'out'));
    if (mode === 'walk') {
      wantYaw += r * dt * 1.6;
      const look = 1 - Math.exp(-dt * 16);
      yaw += (wantYaw - yaw) * look;
      pitch += (wantPitch - pitch) * look;
      const v = 3.4 * dt / Math.max(1, Math.hypot(f, s));
      const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v;
      const dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v;
      const p = camera.position;
      if (!blocked(p.x + dx, p.z)) p.x += dx;
      if (!blocked(p.x, p.z + dz)) p.z += dz;
      p.y = EYE;
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      return;
    }
    const glide = zoomLeft * (1 - Math.exp(-dt * 10));
    zoomLeft = Math.abs(zoomLeft) < 0.0005 ? 0 : zoomLeft - glide;
    if (f || s || r || zoom || glide) {
      off.subVectors(camera.position, orbit.target);
      sph.setFromVector3(off);
      sph.theta += (s - r) * dt * 1.3;
      sph.phi = THREE.MathUtils.clamp(sph.phi - f * dt, 0.05, orbit.maxPolarAngle);
      sph.radius = THREE.MathUtils.clamp(sph.radius * Math.exp(glide - zoom * dt * 1.4), orbit.minDistance, orbit.maxDistance);
      camera.position.copy(orbit.target).add(off.setFromSpherical(sph));
    }
    orbit.update();
    camera.position.y = Math.max(camera.position.y, 0.06); // never under the floor
  }

  canvas.addEventListener('pointerdown', () => { flight = null; });

  return { update, setMode, flyTo, press, orbit, get mode() { return mode; }, get flying() { return !!flight; } };
}
