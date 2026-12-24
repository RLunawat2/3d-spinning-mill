// Ties the core to the machines. A new machine needs one line in MACHINES.
import * as THREE from 'three';
import mill from './data/mill.json';
import { createScene } from './core/scene.js';
import { createControls } from './core/controls.js';
import { createUI, loadSettings } from './core/ui.js';
import { createTour } from './core/tour.js';
import { describeCompare } from './core/compare.js';
import { lab } from './core/experiment.js';
import { loadLanguage, tr } from './core/i18n.js';

const MACHINES = {
  blowroom: { code: () => import('./machines/blowroom.js'), data: () => import('./data/blowroom.json') },
  card: { code: () => import('./machines/card.js'), data: () => import('./data/card.json') },
  lapformer: { code: () => import('./machines/lapformer.js'), data: () => import('./data/lapformer.json') },
  comber: { code: () => import('./machines/comber.js'), data: () => import('./data/comber.json') },
  drawframe: { code: () => import('./machines/drawframe.js'), data: () => import('./data/drawframe.json') },
  speedframe: { code: () => import('./machines/speedframe.js'), data: () => import('./data/speedframe.json') },
  autoconer: { code: () => import('./machines/autoconer.js'), data: () => import('./data/autoconer.json') },
  packing: { code: () => import('./machines/packing.js'), data: () => import('./data/packing.json') },
  ringframe: { code: () => import('./machines/ringframe.js'), data: () => import('./data/ringframe.json') },
};

const canvas = document.getElementById('view');
const settings = loadSettings();
await loadLanguage(settings.lang); // first: signs and labels are drawn once
document.title = tr(mill.title);
const world = createScene(canvas, mill);
const { scene, camera, slots } = world;
const controls = createControls(camera, canvas, mill, settings);
const info = Object.fromEntries(mill.machines.map((m) => [m.id, m]));
const built = {};   // id -> { mod, data, ext, inner }
const ready = {};   // id -> promise, done when the outside is built
const tour = createTour(mill);
let tourAsk = 0;
let comparing = null; // 'machine' or 'mill' while the before and after view is up
let open = null;    // the opened machine
let request = 0;
let notice = '';     // loading or error message, kept until something else is opened
let seen = false;    // a machine has been opened, so the first hint is no longer needed
const V = () => new THREE.Vector3();

// ---------- opening and closing ----------
// The slider sets a target; the covers and parts glide to it. a: covers off, e: parts spread.
function applyCut(cut) {
  const ease = (x) => x * x * (3 - 2 * x);
  const a = ease(Math.min(1, cut * 2)), e = ease(Math.max(0, cut * 2 - 1));
  open.cut = cut;
  open.ext.setCut(a, e);
  open.inner.setCut(a, e);
  world.redrawShadows();
}
function glideCut(dt) {
  const gap = open.state.cut - open.cut;
  if (!gap) return;
  applyCut(settings.reducedMotion || Math.abs(gap) < 0.002 ? open.state.cut : open.cut + gap * (1 - Math.exp(-dt * 7)));
}

async function openMachine(id, byTour = false) {
  if (!byTour) leaveTour();
  if (open?.id === id) return;
  const mine = ++request;
  closeMachine(false, byTour);
  const b = built[id];
  if (!b) return approach(id);
  try {
    if (!b.inner) {
      notice = 'Loading the inside of the machine…';
      b.loading ??= b.mod.createInternals({ data: b.data, ext: b.ext }).then((inner) => { world.shade(inner.group); b.inner = inner; }); // once, even if asked twice
      await b.loading;
    }
  } catch (err) {
    console.error(err);
    b.loading = null;
    notice = 'The inside of this machine could not be loaded. Reload the page to try again.';
    return;
  }
  notice = '';
  if (mine !== request) return;
  slots[id].add(b.inner.group);
  b.inner.group.visible = true;
  b.ext.setOpen(true);
  seen = true;
  const pace = b.data.slowMotion;
  const state = { running: true, speed: 1 / (settings.reducedMotion ? pace.slowest : pace.start), cut: 0.5 };
  for (const c of b.data.controls) state[c.id] = c.start;
  open = { id, ...b, state, view: 'section', lastY: 0 };
  applyCut(settings.reducedMotion ? 0.5 : 0);
  b.inner.update(0, { ...state, process: settings.process });
  controls.setMode('orbit');
  world.focus(info[id]);
  ui.openMachine({ id, data: b.data, calc: b.mod.calculated(b.data.model), state, views: Object.keys(b.inner.views), viewParts: b.inner.viewParts, figures: b.mod.figures });
  ui.setMode('orbit');
  world.setFree(ui.free());
  showTags(false);
  goView('section');
}

const showTags = (on) => { for (const s of Object.values(slots)) s.userData.tag.visible = on; };

function closeMachine(fly = true, byTour = false) {
  if (!byTour) leaveTour();
  if (!open) return;
  compare(null);
  select(null);
  open.inner.group.visible = false;
  open.ext.setOpen(false);
  open.ext.setCut(0, 0);
  showTags(true);
  world.focus(null);
  const id = open.id;
  open = null;
  ui.closeMachine();
  world.setFree(null);
  ui.setMode(controls.mode);
  if (fly) approach(id);
}

// ---------- before and after ----------
async function compare(what) {
  if (!what && !comparing) return;
  comparing = what;
  if (what) {
    setAuto(false);
    const id = open.id;
    await Promise.all(Object.values(ready)); // weights come from the machines before this one
    if (comparing !== what || open?.id !== id) return;
  }
  ui.setCompare(what && describeCompare(what, open.id, settings.process, built));
  ui.setView(what ? 'compare' : open.view);
}

// ---------- experiment ----------
async function openLab() {
  if (open && ui.inLab) return ui.closeLab();
  setAuto(false);
  if (open?.id !== lab.machine) { await ready[lab.machine]; await openMachine(lab.machine); }
  if (open?.id !== lab.machine) return;
  select(null, false, true);
  goView(lab.view);
  ui.openLab();
}

function goView(name) {
  compare(null);
  const v = open.inner.views[name](), base = slots[open.id].position;
  // Stand further back when the panels leave little room
  const f = ui.free(), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 0.466;
  const wide = v.wide ?? 0.9; // width of the subject as a share of its height
  let back = Math.min(3.2, Math.max(innerHeight / f.h, (innerHeight / f.w) * wide) / tan * 0.8);
  if (v.fit) { // or the exact size to fit, in metres
    const perMetre = innerHeight / (2 * tan * 0.466);
    back = (Math.max(v.fit[0] / f.w, v.fit[1] / f.h) * perMetre) / v.pos.distanceTo(v.target);
  }
  const target = v.target.add(base), pos = v.pos.add(base).sub(target).multiplyScalar(back).add(target);
  open.view = open.state.view = name;
  open.track = v.track;
  open.lastY = open.inner.trackY?.() ?? 0;
  controls.flyTo(pos, target, { min: 0.02, max: Math.max(8, info[open.id].size[0] * 2), low: true });
  ui.setView(name);
}

function approach(id) {
  const m = info[id], s = Math.max(m.size[0], 5);
  const t = V().set(m.pos[0], m.size[1] * 0.5, m.pos[1]);
  const d = (s * 0.62 + 1.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(camera.aspect, 1.7);
  controls.flyTo(V().set(m.pos[0] + d * 0.3, m.size[1] * 0.6 + d * 0.38, m.pos[1] + d * 0.88), t, { max: 90 });
  ui.setMode('orbit');
  ui.at(id);
}
// Far enough back to fit the room's width on this screen
function wholeMill() {
  const d = Math.max(26, 40 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.aspect);
  return [V().set(0, d * 0.62, d * 0.78), V().set(0, 0, 0.5), { max: 130 }];
}
const overview = () => { ++request; closeMachine(false); controls.flyTo(...wholeMill()); ui.setMode('orbit'); ui.at(''); };

// ---------- fibre tour ----------
// Each stop opens a machine at one of its own views and lights one of its own parts.
async function tourTo(stop) {
  const mine = ++tourAsk;
  tour.on = true;
  tour.at = stop;
  tour.waited = 0;
  await ready[stop.machine];
  if (mine !== tourAsk) return;
  await openMachine(stop.machine, true);
  if (mine !== tourAsk) return;
  if (open?.id !== stop.machine) return leaveTour(); // it could not be loaded
  if (stop.press) open.state[stop.press]++;
  select(stop.part);
  goView(stop.view);
  ui.setTour(tour.describe(settings.process, built), tour.auto);
}
function leaveTour() {
  if (!tour.on) return;
  tour.on = false;
  ++tourAsk;
  ++request; // a machine still loading for the tour must not open now
  setAuto(false);
  ui.setTour(null);
}
function setAuto(on) { if (tour.auto === on) return; tour.auto = on; tour.waited = 0; ui.setAuto(on); }
function tourStep(d) {
  if (!tour.on) return;
  const next = tour.step(settings.process, d);
  if (next) tourTo(next);
  else if (d > 0) { tour.restart(); overview(); }
}
// Going to another machine during the tour stays on the tour, if the tour stops there
function jumpTo(id) {
  const stop = tour.on && tour.first(settings.process, id);
  if (stop) tourTo(stop); else openMachine(id);
}

// ---------- choosing parts ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let lit = [];
// Parts of the opened machine: its inside, and any part of the outside that is named too
const roots = () => [open.inner.group, ...(open.ext.pick ?? [])];
const eachRoot = (fn) => { for (const r of roots()) r.traverse(fn); };
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function select(part, fly = false, stay = false) {
  for (const [mesh, old] of lit) { mesh.material.dispose(); mesh.material = old; }
  lit = [];
  if (!open) return;
  if (part) {
    eachRoot((o) => {
      if (o.userData.part !== part || !o.material?.emissive) return;
      const glow = o.material.clone();
      glow.emissive.set('#ff7a1a');
      glow.emissiveIntensity = 0.38;
      lit.push([o, o.material]);
      o.material = glow;
    });
    if (fly) goView(open.inner.partView[part]);
  }
  ui.setPart(part, stay);
}

function hits(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(roots(), true);
}
// With no machine open, test simple boxes and the name tags: quick enough to run on hover
const crate = new THREE.Box3(), spot = V();
function machineAt(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const m of mill.machines) if (ray.intersectObject(slots[m.id].userData.tag).length) return m;
  let best = null, d = Infinity;
  for (const m of mill.machines) {
    crate.setFromCenterAndSize(spot.set(m.pos[0], m.size[1] / 2, m.pos[1]), V().set(m.size[0], m.size[1], m.size[2]));
    const hit = ray.ray.intersectBox(crate, spot);
    if (hit && hit.distanceTo(camera.position) < d) { d = hit.distanceTo(camera.position); best = m; }
  }
  return best;
}
function partAt(x, y) {
  // Moving parts change their bounds every frame, so refresh them only now
  eachRoot((o) => {
    if (o.isInstancedMesh) o.computeBoundingSphere();
    else if (o.isMesh && !o.frustumCulled) o.geometry.computeBoundingSphere();
  });
  // Look close by as well, so thin things like yarn are easy to hit
  const thin = open.inner.thin;
  let best = null;
  for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [9, 9], [-9, 9], [9, -9], [-9, -9]]) {
    const found = hits(x + dx, y + dy).filter((i) => i.object.userData.part && shown(i.object));
    const p = (found.find((i) => !i.object.userData.minor) ?? found[0])?.object.userData.part;
    if (!p) continue;
    if (thin.has(p)) { best = p; break; }
    if (!best) best = p;
  }
  return best;
}
function pick(x, y) {
  if (open) {
    const p = partAt(x, y);
    if (p) { if (ui.finding) ui.foundPart(p); else select(p); }
    return;
  }
  const m = machineAt(x, y);
  if (m) openMachine(m.id);
}

// Name of whatever is under the mouse
let mouse = null, down = null;
canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; });
canvas.addEventListener('pointerleave', () => { mouse = null; });
function hover() {
  let name = '';
  if (mouse && !controls.flying) {
    if (open) { const p = partAt(mouse.x, mouse.y); name = !p ? '' : tr(ui.finding ? 'Is it this part?' : open.data.parts[p].name); }
    else { const m = machineAt(mouse.x, mouse.y); name = m ? tr(built[m.id] ? 'Open: #' : '#: not built yet', m.name) : ''; }
  }
  canvas.style.cursor = name ? 'pointer' : '';
  ui.tip(name, mouse?.x, mouse?.y);
}
canvas.addEventListener('pointerdown', (e) => { setAuto(false); down = { x: e.clientX, y: e.clientY, t: performance.now() }; canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointerup', (e) => {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 500) pick(e.clientX, e.clientY);
  down = null;
});

function nearest() {
  let best = null, d = 4;
  for (const m of mill.machines) {
    const dx = Math.max(0, Math.abs(camera.position.x - m.pos[0]) - m.size[0] / 2);
    const dz = Math.max(0, Math.abs(camera.position.z - m.pos[1]) - m.size[2] / 2);
    const k = Math.hypot(dx, dz);
    if (k < d) { d = k; best = m; }
  }
  return best;
}
window.addEventListener('keydown', (e) => {
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && open) { if (comparing) compare(null); else closeMachine(); }
  if (e.code === 'KeyX') openLab();
  if (e.code === 'KeyC' && open) compare(comparing ? null : 'machine');
  if (e.code === 'KeyE' && !open) { const m = nearest(); if (m && built[m.id]) openMachine(m.id); }
  if (e.code === 'KeyL') ui.toggleNames();
  if (e.code === 'KeyN') tourStep(1);
  if (e.code === 'KeyB') tourStep(-1);
  if (e.code === 'Space' && open && e.target.tagName !== 'BUTTON') { e.preventDefault(); ui.togglePlay(); }
});

// ---------- screen controls ----------
const ui = createUI({
  root: document.getElementById('ui'), mill, settings,
  on: {
    jump: jumpTo,
    process: (p) => {
      world.setProcess(p);
      ui.refresh();
      if (comparing && open) compare(comparing);
      if (!tour.on) return;
      const stop = tour.fit(p);
      if (stop !== tour.at) tourTo(stop); else if (open) ui.setTour(tour.describe(p, built), tour.auto);
    },
    tour: () => { if (tour.on) return leaveTour(); if (!tour.step(settings.process, 1)) tour.restart(); tourTo(tour.fit(settings.process)); },
    tourStep,
    auto: () => setAuto(!tour.auto),
    compare,
    lab: openLab,
    trial: (t) => { if (open) open.state.trial = t; },
    quizView: (view) => { setAuto(false); select(null, false, true); if (view) goView(view); },
    quizShow: (part, view) => { setAuto(false); select(part, false, true); goView(view ?? open.inner.partView[part]); },
    quizNext: async (id) => { await openMachine(id); if (open?.id === id) ui.openQuiz(); },
    mode: (m) => { closeMachine(false); controls.setMode(m); ui.setMode(m); },
    overview,
    settings: () => world.setTheme(settings.theme),
    map: (x, z) => {
      const m = mill.machines.find((k) => Math.abs(x - k.pos[0]) < k.size[0] / 2 + 0.4 && Math.abs(z - k.pos[1]) < k.size[2] / 2 + 0.8);
      if (m) jumpTo(m.id);
      else { closeMachine(false); controls.flyTo(V().set(x, 5, z + 6), V().set(x, 0.8, z)); ui.setMode('orbit'); }
    },
    press: controls.press,
    close: () => closeMachine(),
    view: (v) => { setAuto(false); goView(v); },
    part: (id, fly) => { setAuto(false); select(id, fly); },
  },
});
ui.apply();
world.setProcess(settings.process);

// ---------- start ----------
camera.position.copy(wholeMill()[0]);
controls.flyTo(...wholeMill());

for (const [id, src] of Object.entries(MACHINES)) {
  ready[id] = Promise.all([src.code(), src.data()]).then(([mod, data]) => {
    const ext = mod.createExterior();
    slots[id].add(ext.group);
    world.shade(ext.group);
    world.redrawShadows();
    built[id] = { mod, data: data.default, ext, inner: null };
  }).catch((err) => { console.error(err); notice = tr('# could not be loaded.', info[id].name); });
}

// Where each named part is on screen, for the labels
const at = V();
function pinned() {
  const { inner, view } = open, w = canvas.clientWidth, h = canvas.clientHeight;
  const ids = new Set(inner.viewParts[view]);
  if (ui.part) ids.add(ui.part);
  const out = [];
  for (const id of ids) {
    inner.anchors[id](at).add(slots[open.id].position).project(camera);
    if (at.z >= 1) continue;
    const p = { id, x: ((at.x + 1) / 2) * w, y: ((1 - at.y) / 2) * h };
    p.hx = p.x;
    p.hy = p.y;
    if (inner.homes?.[id]) { // a circling part: the name stays put, the line follows
      inner.homes[id](at).add(slots[open.id].position).project(camera);
      p.hx = ((at.x + 1) / 2) * w;
      p.hy = ((1 - at.y) / 2) * h;
    }
    out.push(p);
  }
  return out;
}

const look = V();
let last = performance.now(), slowTick = 0, hoverTick = 0, pace = 1 / 60;
function frame(now) {
  const raw = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Even out small differences between frames; follow real slowdowns at once
  pace += (raw - pace) * (Math.abs(raw - pace) > 0.012 ? 1 : 0.15);
  const dt = pace;
  controls.update(dt);
  for (const b of Object.values(built)) b.ext.update?.(settings.reducedMotion ? 0 : dt, open?.id);
  if (open) {
    open.state.process = settings.process;
    open.state.reducedMotion = settings.reducedMotion;
    glideCut(dt);
    open.inner.update(dt, open.state);
    if (open.track) { // ride with a part that moves up and down
      const y = open.inner.trackY();
      if (!controls.flying) { camera.position.y += y - open.lastY; controls.orbit.target.y += y - open.lastY; }
      open.lastY = y;
    }
  }
  if (tour.auto && open && !controls.flying && (tour.waited += dt) > tour.stay) { // plays by itself, and stops at the end
    if (tour.step(settings.process, 1)) tourStep(1); else setAuto(false);
  }
  world.render(raw,!settings.reducedMotion, controls.orbit.target);
  if (open) ui.callouts(pinned(), dt);
  hoverTick += dt;
  if (hoverTick > 0.09) { hoverTick = 0; hover(); }
  slowTick += dt;
  if (slowTick > 0.12) {
    slowTick = 0;
    ui.drawMap(camera.position, camera.getWorldDirection(look), open?.id);
    if (open) world.setFree(ui.free());
    if (open) { ui.speeds(open.inner.readouts(open.state)); ui.now(open.inner.status?.(open.state) ?? ''); }
    else {
      const m = controls.mode === 'walk' && nearest();
      const near = m ? [`${m.name}.`, m.job, built[m.id] ? 'Click it or press E to open it.' : 'Not built yet.'].map((t) => tr(t)).join(' ') : '';
      ui.setHint(notice || near || (seen ? '' : 'Click a machine to see inside it. Drag to look round, scroll to zoom.'));
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.mill = { THREE, world, scene, camera, controls, renderer: world.renderer, openMachine, goView: (v) => goView(v), select, tour, tourTo, compare, partAt, built, slots, pinned: () => pinned(), get open() { return open; } };
