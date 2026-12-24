// Conditioning and packing: geometry and animation only. Text and figures live in data/packing.json.
// Metres. The cones travel along -X: into the steam vessel, out along the belt, into cartons, on to a pallet.
import * as THREE from 'three';
import {
  arc, barTexture, bolts, box, canvasTexture, CONE, coneTube, coneYarn, Copies, Cover, emergencyStop, Gauge, hose, lathe, mat, motor, plate, rbox, rollerGeometry, screen,
  sensorHead, signalLamp, tag, TAU, yarnMaterial,
} from '../core/parts.js';
import { tr } from '../core/i18n.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const VES = { x0: 2.0, x1: 4.9, y: 1.28, r: 1.05 }, MX = (VES.x0 + VES.x1) / 2, VL = VES.x1 - VES.x0;
const R = 0.105, STEP = 0.36, BELT = { y: 0.8, z: 0.95, from: 1.55, pick: -1.35 };
const CTN = { w: 0.7, h: 0.35, d: 0.47, y: 0.62, x: -2.75, z: 0.95 }, SLOTS = Array.from({ length: 12 }, (_, i) => [((i % 3) - 1) * 0.225, Math.floor(i / 6) * 0.165, (Math.floor(i / 3) % 2 - 0.5) * 0.225]);
const ROB = { x: -2.05, z: -0.25, y: 0.82, a: 0.92, b: 0.86, tool: 0.24 };
const PAL = { x: -4.75, z: -1.0 }, STACK = Array.from({ length: 12 }, (_, i) => [((i % 2) - 0.5) * 0.49, 0.15 + Math.floor(i / 4) * 0.36, (Math.floor(i / 2) % 2 - 0.5) * 0.73]);
// Conditioning cycle, as shares of one turn of the clock
const T = { shut: 0.12, vac1: 0.26, steam1: 0.46, vac2: 0.54, steam2: 0.8, air: 0.88, open: 0.94 };
const phase = (p) => (p < T.shut ? 'load' : p < T.vac1 ? 'vacuum' : p < T.steam1 ? 'steam' : p < T.vac2 ? 'vacuum' : p < T.steam2 ? 'steam' : p < T.air ? 'air' : 'unload');
const cardboard = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(128, 128, (g) => { g.fillStyle = '#c19a69'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 4) { g.fillStyle = i % 8 ? 'rgba(120,85,45,.1)' : 'rgba(255,235,205,.12)'; g.fillRect(0, i, 128, 2); } }) });
const tape = new THREE.MeshStandardMaterial({ color: '#a97c45', roughness: 0.4 });

const cartonLabel = new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTexture(256, 128, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1d262c'; g.font = '700 30px "Segoe UI", sans-serif'; g.fillText(tr('Cotton yarn'), 14, 38); g.font = '600 26px "Segoe UI", sans-serif'; g.fillText(tr('30s Ne  12 cones'), 14, 70);
  for (let i = 0, x = 14; i < 44; i++) { const w = 1 + ((i * 7) % 4); g.fillRect(x, 84, w, 34); x += w + 2 + (i % 2); }
}) });

export function createExterior() {
  const group = new THREE.Group(), covers = [];
  const cover = (shift, ...o) => { const c = new Cover(shift); c.add(...o); covers.push(c); group.add(c); return c; };
  // Steam vessel: insulated drum on saddles, ribs, pipework. The front half comes off.
  const shell = (r, a0, a1, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, VL, 72, 1, true, a0, a1).rotateZ(Math.PI / 2).translate(MX, VES.y, 0), m), skin = new THREE.MeshStandardMaterial({ color: '#dfe5e8', roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide }), lining = new THREE.MeshStandardMaterial({ color: '#8b989f', metalness: 0.6, roughness: 0.38, side: THREE.DoubleSide });
  // Cylinder angle 0 looks along +Z; after turning, 0 to PI is one half of the drum
  const vessel = new THREE.Group(), half = (s, m, r) => { const g = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([...arc(0, 0, r, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2, 40), ...arc(0, 0, r - 0.03, s ? Math.PI * 1.5 : Math.PI / 2, s ? Math.PI / 2 : -Math.PI / 2, 40)].map(([a, b]) => new THREE.Vector2(a, b))), { depth: VL, bevelEnabled: false }), m); g.rotation.y = -Math.PI / 2; g.position.set(VES.x1, VES.y, 0); return g; };
  vessel.add(half(true, skin, VES.r + 0.06), half(true, lining, VES.r));
  const ribs = Array.from({ length: 6 }, (_, i) => VES.x0 + 0.12 + i * ((VL - 0.24) / 5));
  const rib = (s) => ribs.map((x) => { const t = new THREE.Mesh(new THREE.TorusGeometry(VES.r + 0.075, 0.022, 8, 40, Math.PI).rotateZ(s ? Math.PI / 2 : -Math.PI / 2).rotateY(-Math.PI / 2), mat.darkSteel); t.position.set(x, VES.y, 0); return t; });
  vessel.add(...rib(true), ...[VES.x0 + 0.45, VES.x1 - 0.45].flatMap((x) => [rbox(0.22, 0.42, 1.5, mat.paintDark, x, 0.21, 0, 0.02), box(0.3, 0.03, 1.7, mat.darkSteel, x, 0.015, 0)]), bolts([VES.x0 + 0.45, VES.x1 - 0.45].flatMap((x) => [-0.8, 0.8].flatMap((z) => [-0.1, 0.1].map((d) => [x + d, 0.035, z]))), { face: 'y', r: 0.014 }));
  tag('vessel', vessel);
  group.add(vessel);
  cover([0, 0.25, 1.1], tag('vessel', half(false, skin, VES.r + 0.06)), tag('vessel', half(false, lining, VES.r)), ...rib(false), (() => { const s = plate('volt', '', 0.3, 0.15); s.position.set(MX, VES.y, VES.r + 0.068); return s; })());
  // Control cabinet
  group.add(rbox(0.55, 1.75, 0.42, mat.paint, 5.3, 0.875, 1.55, 0.03), rbox(0.45, 0.9, 0.012, mat.paintDark, 5.3, 0.6, 1.765, 0.01), emergencyStop(5.3, 1.2, 1.765), signalLamp(5.42, 1.75, 1.5));
  const panel = screen('Conditioning', 0.34, 0.22);
  panel.position.set(5.3, 1.48, 1.77);
  group.add(panel);
  // Robot cell: fence posts with clear panels, open to the front when cut away
  const post = [[-0.75, -1.9], [-3.55, -1.9], [-5.6, -1.9], [-5.6, 0.1]];
  group.add(new Copies(new THREE.BoxGeometry(0.06, 1.9, 0.06), mat.yellow, post.map(([x, z]) => [x, 0.95, z])), box(4.85, 1.6, 0.01, mat.glass, -3.17, 1.05, -1.9), box(0.01, 1.6, 2.0, mat.glass, -5.6, 1.05, -0.9), ...[0.25, 1.86].map((y) => box(4.85, 0.03, 0.03, mat.darkSteel, -3.17, y, -1.9)));
  cover([0, 0.4, 0.5], box(2.6, 1.0, 0.012, mat.glass, -2.3, 1.55, 1.42), ...[-3.6, -1.0].map((x) => box(0.05, 1.95, 0.05, mat.yellow, x, 1.0, 1.42)), box(2.65, 0.05, 0.05, mat.yellow, -2.3, 2.02, 1.42));
  const desk = screen('Packing', 0.3, 0.2);
  desk.position.set(-0.55, 1.45, 1.5);
  group.add(desk, box(0.04, 1.35, 0.04, mat.darkSteel, -0.55, 0.68, 1.47), emergencyStop(-0.55, 1.22, 1.5), signalLamp(-3.6, 2.03, 1.42));
  // Plain stand-ins for the packing line and vessel doors, shown until the machine is opened
  const still = new THREE.Group(), L = BELT.from - BELT.pick + 0.45, lay = (g, places, m) => new Copies(g, m, places), boxAt = (x, y, z) => [x, y + CTN.h / 2, z];
  const row = Array.from({ length: 7 }, (_, i) => [BELT.pick + i * STEP, BELT.y, BELT.z]), limb = (a, b, w) => { const m = rbox(a.distanceTo(b), w, w, mat.accent, 0, 0, 0, 0.04); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize()); return m; };
  const s1 = V(ROB.x, ROB.y, ROB.z), s2 = V(ROB.x + 0.1, 1.72, ROB.z + 0.25), s3 = V(ROB.x + 0.45, 1.62, BELT.z);
  const cap = lathe([[0, 0.2], [0.4, 0.17], [0.8, 0.08], [1.04, 0], [1.13, 0], [1.13, -0.05]], 48);
  still.add(rbox(L, 0.09, 0.36, mat.paint, (BELT.from + BELT.pick) / 2, BELT.y - 0.05, BELT.z, 0.01), lay(new THREE.BoxGeometry(0.05, 0.72, 0.05), [-1.3, 0.1, 1.5].flatMap((x) => [-0.14, 0.14].map((z) => [x, 0.36, BELT.z + z])), mat.paintDark), lay(coneYarn(R, 24), row, yarnMaterial()),
    box(3.2, 0.09, 0.62, mat.duct, -3.8, CTN.y - 0.05, CTN.z), lay(new THREE.BoxGeometry(0.05, 0.56, 0.05), [-2.4, -3.8, -5.2].flatMap((x) => [-0.3, 0.3].map((z) => [x, 0.28, CTN.z + z])), mat.paintDark),
    lay(new THREE.BoxGeometry(CTN.w, CTN.h, CTN.d), [boxAt(CTN.x, CTN.y, CTN.z), boxAt(-4.75, CTN.y, CTN.z)], cardboard), ...[-0.42, 0.42].map((z) => rbox(0.09, 1.55, 0.09, mat.paint, -3.95, 0.78, CTN.z + z, 0.015)), rbox(0.2, 0.12, 0.95, mat.paint, -3.95, 1.56, CTN.z, 0.02),
    box(1.2, 0.14, 0.95, mat.wood, PAL.x, 0.07, PAL.z), lay(new THREE.BoxGeometry(CTN.d, CTN.h, CTN.w), STACK.slice(0, 8).map(([x, y, z]) => boxAt(PAL.x + x, y, PAL.z + z)), cardboard),
    new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.72, 32).translate(ROB.x, 0.36, ROB.z), mat.accent), limb(s1, s2, 0.14), limb(s2, s3, 0.11),
    ...[[VES.x1 + 0.06, -1], [VES.x0 - 0.06, 1]].map(([x, s]) => { const m = new THREE.Mesh(cap, mat.paint); m.rotation.z = (s * Math.PI) / 2; m.position.set(x, VES.y, 0); return m; }));
  group.add(still);
  return { group, pick: [vessel], setOpen(open) { still.visible = !open; }, setCut(a) { for (const c of covers) c.set(a); } };
}

export const figures = (m) => ({ gain: (1 + m.regainAfter / 100) / (1 + m.regainBefore / 100) - 1, energy: m.kwhPerTonne / 1000 });
export function calculated(m) {
  const f = figures(m);
  return { gain: `${(f.gain * 100).toFixed(1)}%, or ${(f.gain * 1000).toFixed(0)} kg on every tonne`, carton: `${(m.coneKg * 12).toFixed(0)} kg` };
}

export async function createInternals({ data }) {
  const md = data.model, group = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const yarn = yarnMaterial(), full = coneYarn(R, 30), tube = coneTube();
  const pair = (parent, part, places) => { const a = [new Copies(full, yarn, places), new Copies(tube, mat.plastic, places)]; a.forEach((c) => { c.frustumCulled = false; }); add(parent, part, ...a); return a; };

  // ---------- trolley with cones, doors, water bath ----------
  const cart = new THREE.Group(), LV = [0.72, 0.98, 1.24, 1.5, 1.76], load = LV.flatMap((y, l) => Array.from({ length: 9 }, (_, i) => i).flatMap((i) => (l === 4 ? [-0.24, 0, 0.24] : [-0.48, -0.24, 0, 0.24, 0.48]).map((z) => [(i - 4) * 0.27, y, z])));
  pair(cart, 'trolley', load);
  add(cart, 'trolley', ...LV.map((y, l) => rbox(2.5, 0.016, l === 4 ? 0.8 : 1.26, mat.duct, 0, y - 0.022, 0, 0.004)), new Copies(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 14), mat.steel, [-1.23, 1.23].flatMap((x) => [-0.38, 0.38].map((z) => [x, 1.2, z]))), new Copies(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 22).rotateX(Math.PI / 2), mat.black, [-1.0, 1.0].flatMap((x) => [-0.42, 0.42].map((z) => [x, 0.63, z]))));
  group.add(cart);
  add(group, 'trolley', ...[-0.42, 0.42].map((z) => box(6.3, 0.03, 0.05, mat.darkSteel, 3.35, 0.565, z)), ...[1.35, 5.45].flatMap((x) => [-0.42, 0.42].map((z) => box(0.06, 0.55, 0.06, mat.paintDark, x, 0.275, z))));
  const door = (x, s) => { // dished door on a sliding arm
    const g = new THREE.Group(), dish = new THREE.Mesh(lathe([[0, 0.2], [0.4, 0.17], [0.8, 0.08], [1.04, 0], [1.13, 0], [1.13, -0.05], [1.02, -0.05], [0.78, 0.03], [0.4, 0.12], [0, 0.15]], 56).rotateZ(-s * Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dfe5e8', roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }));
    g.add(dish, bolts(Array.from({ length: 16 }, (_, i) => [s * 0.01, Math.cos((i / 16) * TAU) * 1.09, Math.sin((i / 16) * TAU) * 1.09]), { face: 'x', r: 0.018 }), new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 8, 32).rotateY(Math.PI / 2).translate(s * 0.3, 0, 0), mat.darkSteel), rollerGeometryMesh(0.03, 0.12, s * 0.24), rbox(0.05, 0.1, 1.3, mat.accent, s * 0.06, 1.2, -0.5, 0.015));
    g.position.set(x, VES.y, 0);
    return add(group, 'door', g);
  };
  function rollerGeometryMesh(r, l, x) { const m = new THREE.Mesh(rollerGeometry({ r, len: l }), mat.steel); m.position.x = x; return m; }
  const inDoor = door(VES.x1 + 0.06, 1), outDoor = door(VES.x0 - 0.06, -1);
  add(group, 'door', box(4.6, 0.07, 0.07, mat.paintDark, MX, 2.52, -1.15), ...[VES.x0 - 0.1, VES.x1 + 0.1].map((x) => box(0.08, 2.5, 0.08, mat.paintDark, x, 1.25, -1.35)));
  const pool = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(arc(0, 0, VES.r - 0.035, Math.PI * 1.29, Math.PI * 1.71, 24).map(([a, b]) => new THREE.Vector2(a, b))), { depth: VL - 0.06, bevelEnabled: false }).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4aa3c7', transparent: true, opacity: 0.6, roughness: 0.08, metalness: 0.1 }));
  pool.position.set(VES.x1 - 0.03, VES.y, 0);
  const hot = new THREE.MeshStandardMaterial({ color: '#b87345', metalness: 0.6, roughness: 0.4, emissive: '#ff5a1a', emissiveIntensity: 0 });
  add(group, 'bath', pool, new Copies(rollerGeometry({ r: 0.014, len: VL - 0.3 }), hot, [[MX, 0.4, -0.3], [MX, 0.36, -0.1], [MX, 0.36, 0.1], [MX, 0.4, 0.3]]));
  // Vacuum pump, pipe, gauges
  const pump = motor({ r: 0.15, len: 0.42 });
  pump.position.set(3.0, 0.42, -1.6);
  add(group, 'pump', pump, rbox(0.42, 0.42, 0.34, mat.oil, 3.0, 0.42, -1.2, 0.05), box(0.7, 0.06, 1.0, mat.paintDark, 3.0, 0.2, -1.42), hose([[3.0, 0.62, -1.2], [3.0, 1.1, -1.3], [3.1, 2.0, -1.1], [3.2, 2.36, -0.5]], 0.05, mat.duct), bolts([[2.85, 0.56, -1.03], [3.15, 0.56, -1.03], [2.85, 0.28, -1.03], [3.15, 0.28, -1.03]], { r: 0.014 }));
  const pGauge = new Gauge('mbar', 0.11), tGauge = new Gauge('°C', 0.11);
  pGauge.position.set(4.98, 1.55, 1.55);
  tGauge.position.set(4.98, 1.28, 1.55);
  add(group, 'gauges', pGauge, tGauge, box(0.05, 1.7, 0.05, mat.darkSteel, 4.98, 0.85, 1.48));
  // Steam
  const N = 420, cloud = new THREE.BufferGeometry(), puffs = new Float32Array(N * 3), seed = Array.from({ length: N }, () => ({ x: Math.random(), a: Math.random() * TAU, r: Math.sqrt(Math.random()), t: Math.random() }));
  cloud.setAttribute('position', new THREE.BufferAttribute(puffs, 3).setUsage(THREE.DynamicDrawUsage));
  const steamMat = new THREE.PointsMaterial({ size: 0.42, transparent: true, opacity: 0, depthWrite: false, map: canvasTexture(64, 64, (g) => { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,.9)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(0, 0, 64, 64); g.fillStyle = f; g.fillRect(0, 0, 64, 64); }) });
  const steam = new THREE.Points(cloud, steamMat);
  steam.frustumCulled = false; steam.raycast = () => {};
  group.add(steam);

  // ---------- belt, inspection, scale ----------
  const L = BELT.from - BELT.pick + 0.45, bx = (BELT.from + BELT.pick) / 2;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.34, L).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: barTexture('#2f3b43', '#465660'), roughness: 0.9 }));
  top.material.map.repeat.y = 9;
  top.position.set(bx, BELT.y + 0.001, BELT.z);
  add(group, 'belt', top, rbox(L, 0.07, 0.36, mat.paint, bx, BELT.y - 0.037, BELT.z, 0.01), ...[-0.19, 0.19].map((z) => box(L, 0.03, 0.012, mat.steel, bx, BELT.y + 0.03, BELT.z + z)), ...[0, 0.5, 1].flatMap((k) => [-0.14, 0.14].map((z) => box(0.05, BELT.y - 0.07, 0.05, mat.paintDark, bx - L / 2 + 0.12 + k * (L - 0.24), (BELT.y - 0.07) / 2, BELT.z + z))));
  const bm = motor({ r: 0.05, len: 0.15 });
  bm.position.set(BELT.from + 0.05, BELT.y - 0.05, BELT.z - 0.27);
  add(group, 'belt', bm);
  const uv = new THREE.MeshStandardMaterial({ color: '#7f6bff', emissive: '#6a4dff', emissiveIntensity: 2 });
  add(group, 'inspect', rbox(0.5, 0.05, 0.62, mat.black, 0.85, 1.32, BELT.z, 0.01), ...[-1, 1].flatMap((s) => [box(0.5, 0.42, 0.02, mat.film, 0.85, 1.1, BELT.z + s * 0.3), rbox(0.44, 0.02, 0.03, uv, 0.85, 1.285, BELT.z + s * 0.16, 0.005)]), sensorHead(0.85, 1.27, BELT.z, 1.4), ...[-0.24, 0.24].flatMap((x) => [-0.3, 0.3].map((z) => box(0.025, 0.55, 0.025, mat.darkSteel, 0.85 + x, 1.05, BELT.z + z))));
  const scale = screen('Weight', 0.16, 0.1);
  scale.position.set(-0.15, 1.12, BELT.z + 0.24);
  add(group, 'scale', rbox(0.34, 0.03, 0.34, mat.steel, -0.15, BELT.y + 0.006, BELT.z, 0.005), scale, box(0.02, 0.3, 0.02, mat.darkSteel, -0.15, 0.95, BELT.z + 0.24));
  const line = pair(group, 'conebelt', Array.from({ length: 9 }, () => [0, BELT.y, BELT.z]));

  // ---------- carton, sealer, pallet ----------
  const cartonShape = (open) => { // four walls and a floor; flaps up or shut
    const g = new THREE.Group(), { w, h, d } = CTN, t = 0.006;
    g.add(box(w, t, d, cardboard, 0, t / 2, 0), ...[-1, 1].flatMap((s) => [box(w, h, t, cardboard, 0, h / 2, s * d / 2), box(t, h, d, cardboard, s * w / 2, h / 2, 0)]));
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), cartonLabel);
    lab.position.set(0.12, h * 0.55, d / 2 + 0.004);
    g.add(lab);
    if (open) for (const s of [-1, 1]) { const f = box(w, t, d / 2, cardboard, 0, 0, s * d / 4), q = new THREE.Group(); q.add(f); q.position.set(0, h, s * d / 2); q.rotation.x = s * 0.6; g.add(q); const f2 = box(d / 2, t, d, cardboard, s * d / 4, 0, 0), q2 = new THREE.Group(); q2.add(f2); q2.position.set(s * w / 2, h, 0); q2.rotation.z = -s * 0.7; g.add(q2); }
    else g.add(box(w, t, d, cardboard, 0, h, 0), box(w + 0.004, 0.003, 0.06, tape, 0, h + 0.004, 0), ...[-1, 1].map((s) => box(0.003, 0.07, 0.06, tape, s * (w / 2 + 0.004), h - 0.035, 0)));
    return g;
  };
  const filling = add(group, 'carton', cartonShape(true)), inside = pair(filling, 'carton', SLOTS.map(([x, y, z]) => [x, y + 0.01, z]));
  const sealed = [0, 1].map(() => add(group, 'carton', cartonShape(false)));
  const ROLLS = 24, rolls = new Copies(rollerGeometry({ r: 0.024, len: 0.56, axis: 'z' }), mat.duct, Array.from({ length: ROLLS }, (_, i) => [-2.3 - i * 0.13, CTN.y - 0.026, CTN.z]));
  add(group, 'rollers', rolls, ...[-0.3, 0.3].map((z) => box(3.2, 0.08, 0.03, mat.paint, -3.8, CTN.y - 0.03, CTN.z + z)), ...[-2.4, -3.8, -5.2].flatMap((x) => [-0.3, 0.3].map((z) => box(0.05, CTN.y - 0.06, 0.05, mat.paintDark, x, (CTN.y - 0.06) / 2, CTN.z + z))));
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 32).rotateX(Math.PI / 2), tape);
  reel.position.set(-3.95, 1.42, CTN.z);
  add(group, 'sealer', ...[-1, 1].flatMap((s) => [rbox(0.09, 1.55, 0.09, mat.paint, -3.95, 0.78, CTN.z + s * 0.42, 0.015)]), rbox(0.2, 0.12, 0.95, mat.paint, -3.95, 1.56, CTN.z, 0.02), reel, rbox(0.1, 0.2, 0.05, mat.darkSteel, -3.95, 1.12, CTN.z, 0.01), rollerGeometryMeshZ(-3.95, 1.0));
  function rollerGeometryMeshZ(x, y) { const m = new THREE.Mesh(rollerGeometry({ r: 0.024, len: 0.09, axis: 'z' }), mat.rubber); m.position.set(x, y, CTN.z); return m; }
  // Pallet of finished cartons, with straps
  const plank = new THREE.BoxGeometry(1.2, 0.022, 0.1), pal = new THREE.Group();
  pal.position.set(PAL.x, 0, PAL.z);
  pal.add(new Copies(plank, mat.wood, [-0.35, -0.175, 0, 0.175, 0.35].flatMap((z) => [[0, 0.133, z * 1.25]])), new Copies(new THREE.BoxGeometry(0.1, 0.09, 0.1), mat.wood, [-0.55, 0, 0.55].flatMap((x) => [-0.42, 0, 0.42].map((z) => [x, 0.077, z]))), new Copies(plank, mat.wood, [-0.42, 0, 0.42].map((z) => [0, 0.02, z])));
  const stack = STACK.map(([x, y, z]) => { const c = cartonShape(false); c.rotation.y = Math.PI / 2; c.position.set(x, y, z); pal.add(c); return c; });
  add(group, 'pallet', pal);

  // ---------- robot ----------
  const orange = mat.accent, joint = (r, l) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 32).rotateX(Math.PI / 2), mat.black);
  const rob = new THREE.Group(), waist = new THREE.Group(), upper = new THREE.Group(), fore = new THREE.Group(), wrist = new THREE.Group();
  rob.position.set(ROB.x, 0, ROB.z);
  rob.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 40).translate(0, 0.17, 0), orange), new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 40).translate(0, 0.02, 0), mat.darkSteel), bolts(Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * TAU) * 0.31, 0.05, Math.sin((i / 8) * TAU) * 0.31]), { face: 'y', r: 0.014 }), waist);
  waist.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.26, 40).translate(0, 0.47, 0), orange), rbox(0.24, 0.34, 0.2, orange, 0, 0.72, 0, 0.05), joint(0.13, 0.3).translateY(ROB.y), upper);
  const wm = motor({ r: 0.06, len: 0.16, material: mat.black });
  wm.rotation.x = Math.PI / 2; wm.position.set(-0.2, 0.66, 0.08);
  waist.add(wm);
  upper.position.y = ROB.y;
  upper.add(rbox(ROB.a - 0.05, 0.15, 0.13, orange, ROB.a / 2, 0, 0, 0.05), joint(0.1, 0.26).translateX(ROB.a), fore, hose([[0.05, 0.12, 0.09], [0.4, 0.14, 0.1], [ROB.a, 0.15, 0.1], [ROB.a + 0.12, 0.06, 0.1]], 0.016));
  fore.position.x = ROB.a;
  fore.add(rbox(ROB.b - 0.05, 0.11, 0.1, orange, ROB.b / 2, 0, 0, 0.04), rbox(0.2, 0.16, 0.16, orange, 0.06, 0.03, 0, 0.04), joint(0.06, 0.16).translateX(ROB.b), wrist);
  wrist.position.x = ROB.b;
  const jaws = [-1, 1].map((s) => { const j = rbox(0.012, 0.1, 0.035, mat.steel, s * 0.02, -0.2, 0, 0.004); wrist.add(j); return j; });
  wrist.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.12, 24).translate(0, -0.08, 0), mat.darkSteel), rbox(0.11, 0.04, 0.07, mat.black, 0, -0.145, 0, 0.008));
  const held = pair(group, 'conebelt', [[0, 0, 0]]);
  add(group, 'robot', rob);
  const target = V();
  function reach(p) { // bend shoulder and elbow so the hand is at p, pointing down
    const dx = p.x - ROB.x, dz = p.z - ROB.z, h = Math.hypot(dx, dz), y = p.y + ROB.tool - ROB.y, d = Math.min(ROB.a + ROB.b - 0.01, Math.hypot(h, y));
    waist.rotation.y = Math.atan2(-dz, dx);
    const lead = Math.atan2(y, h), s = Math.acos(clamp((ROB.a ** 2 + d * d - ROB.b ** 2) / (2 * ROB.a * d), -1, 1)), e = Math.acos(clamp((ROB.a ** 2 + ROB.b ** 2 - d * d) / (2 * ROB.a * ROB.b), -1, 1));
    upper.rotation.z = lead + s;
    fore.rotation.z = e - Math.PI;
    wrist.rotation.z = -(upper.rotation.z + fore.rotation.z);
  }

  // ---------- motion ----------
  const TAKE = 2.6, CYCLE = 34;
  let clock = 0, p = 0, press = 1000, heat = 25, regain = md.regainBefore, palletised = 5;
  const seat = (i) => V(CTN.x + SLOTS[i][0], CTN.y + SLOTS[i][1] + 0.01, CTN.z + SLOTS[i][2]);
  function update(dt, st) {
    clock += st.running ? dt * st.speed : 0;
    p = st.running ? (clock / CYCLE + 0.2) % 1 : st.scrub % 1;
    // vessel
    const pull = smoothstep(p, T.shut, T.vac1) * (1 - 0.75 * smoothstep(p, T.vac1, T.steam1)) + 0.75 * smoothstep(p, T.steam1, T.vac2) - 0.75 * smoothstep(p, T.vac2, T.steam2);
    press = lerp(1000, 60, clamp(pull, 0, 1));
    if (p > T.steam2) press = lerp(press, 1000, smoothstep(p, T.steam2, T.air));
    const hotNow = smoothstep(p, T.vac1, T.steam1 - 0.05) * (1 - smoothstep(p, T.air, 1));
    heat = lerp(25, md.steamC, hotNow);
    regain = lerp(md.regainBefore, md.regainAfter, 0.4 * smoothstep(p, T.vac1, T.steam1) + 0.6 * smoothstep(p, T.vac2, T.steam2));
    const shut = smoothstep(p, 0.07, T.shut), leave = smoothstep(p, T.open, 0.995), gone = smoothstep(p, T.air, T.open);
    inDoor.position.z = -1.9 * (1 - shut); inDoor.position.x = VES.x1 + 0.06 + 0.1 * (1 - smoothstep(p, 0.1, T.shut));
    outDoor.position.z = -1.9 * gone; outDoor.position.x = VES.x0 - 0.06 - 0.1 * smoothstep(p, T.air, T.air + 0.02);
    cart.position.x = MX + 1.35 * (1 - smoothstep(p, 0, 0.07)) - 0.62 * leave;
    pGauge.set(press / 1100); tGauge.set(heat / 110);
    hot.emissiveIntensity = (p > T.shut && p < T.steam2 ? 1 : 0) * (0.8 + 0.2 * Math.sin(clock * 3));
    const fog = Math.max(smoothstep(p, T.vac1, T.vac1 + 0.05) * (1 - smoothstep(p, T.steam1, T.vac2)), smoothstep(p, T.vac2, T.vac2 + 0.05) * (1 - smoothstep(p, T.steam2, T.air)));
    steamMat.opacity = fog * 0.17;
    seed.forEach((s, i) => { const t = (s.t + clock * 0.12) % 1, r = s.r * (VES.r - 0.12); puffs[i * 3] = VES.x0 + 0.1 + s.x * (VL - 0.2); puffs[i * 3 + 1] = VES.y + Math.max(-0.75, r * Math.sin(s.a + t * 1.5)) ; puffs[i * 3 + 2] = r * Math.cos(s.a + t * 1.5); });
    cloud.attributes.position.needsUpdate = true;

    // cones to the robot, one at a time
    const n = Math.floor(clock / TAKE), u = clock / TAKE - n, slot = n % 12, move = smoothstep(u, 0.35, 0.8);
    line.forEach((c) => { c.at[0][0] = BELT.pick + (u < 0.35 ? 0 : (1 - move) * STEP); c.at.forEach((q, i) => { if (i) q[0] = BELT.pick + (i + (u < 0.35 ? 0 : 1 - move)) * STEP; q[1] = i === 0 && u >= 0.12 && u < 0.35 ? -5 : BELT.y; if (q[0] > BELT.from + 0.12) q[1] = -5; }); c.place(); });
    top.material.map.offset.y = -((n + move) * STEP * 9) / L % 1;
    const over = V(BELT.pick, BELT.y + CONE.h, BELT.z), goal = seat(slot).add(V(0, CONE.h, 0)), high = 1.42;
    const mix = smoothstep(u, 0.28, 0.6), back = smoothstep(u, 0.76, 0.97);
    if (u < 0.12) target.copy(over).setY(lerp(high, over.y, smoothstep(u, 0, 0.1)));
    else if (u < 0.28) target.copy(over).setY(lerp(over.y, high, smoothstep(u, 0.14, 0.28)));
    else if (u < 0.6) target.copy(over).lerp(goal, mix).setY(high);
    else if (u < 0.76) target.copy(goal).setY(u < 0.69 ? lerp(high, goal.y, smoothstep(u, 0.6, 0.68)) : lerp(goal.y, high, smoothstep(u, 0.7, 0.76)));
    else target.copy(goal).lerp(over, back).setY(high);
    reach(target);
    const holds = u >= 0.12 && u < 0.69;
    held.forEach((c) => { c.at[0] = holds ? [target.x, target.y - CONE.h, target.z] : [0, -5, 0]; c.place(); });
    jaws.forEach((j, i) => { j.position.x = (i ? 1 : -1) * (holds ? 0.009 : 0.004); });
    inside.forEach((c) => { c.at.forEach((q, i) => { q[1] = i < slot || (i === slot && u >= 0.69) ? SLOTS[i][1] + 0.01 : -9; }); c.place(); });
    // full carton rolls on through the sealer, a new one slides in
    const swap = slot === 0 ? smoothstep(u, 0, 0.55) : 1, box0 = Math.floor(n / 12);
    filling.position.set(CTN.x, CTN.y - 0.002, CTN.z + (1 - swap) * 0.9);
    sealed.forEach((c, i) => { const age = slot + u + i * 12, x = CTN.x - smoothstep(age, 0, 0.9) * 0.62 - clamp((age - 1.2) / 10, 0, 1.15) * 1.7; c.position.set(x, CTN.y - 0.002, CTN.z); c.visible = x > -5.35 && (box0 > 0 || i > 0); });
    rolls.place(() => clock * 1.4, 0, 'z');
    reel.rotation.z = clock * 0.7;
    palletised = 4 + (box0 % 9);
    stack.forEach((c, i) => { c.visible = i < palletised; });
  }

  const view = (x, y, z, dir, w, h) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h] });
  const views = { section: view(0, 1.15, 0, [-0.1, 0.42, 1], 11.6, 3.2), vessel: view(MX, 1.25, 0, [0.3, 0.25, 1], 4.4, 2.9), gauges: view(4.98, 1.4, 1.5, [-0.25, 0.1, 1], 0.9, 0.62), line: view(0.1, 1.0, BELT.z, [-0.15, 0.45, 1], 3.4, 1.2), robot: view(-2.1, 1.0, 0.45, [0.25, 0.4, 1], 2.9, 2.0), seal: view(-4.3, 0.95, 0.3, [-0.35, 0.45, 1], 2.8, 1.8) };
  const partView = { vessel: 'vessel', trolley: 'vessel', door: 'vessel', bath: 'vessel', pump: 'vessel', gauges: 'gauges', belt: 'line', inspect: 'line', scale: 'line', conebelt: 'line', robot: 'robot', carton: 'robot', rollers: 'seal', sealer: 'seal', pallet: 'seal' };
  const viewParts = { section: ['vessel', 'trolley', 'inspect', 'scale', 'robot', 'carton', 'sealer', 'pallet'], vessel: ['vessel', 'trolley', 'door', 'bath', 'pump', 'gauges'], gauges: ['gauges'], line: ['conebelt', 'inspect', 'scale', 'belt'], robot: ['robot', 'carton', 'conebelt'], seal: ['carton', 'sealer', 'rollers', 'pallet'] };
  const anchors = {
    vessel: (o) => o.set(VES.x0 + 0.7, VES.y + 1.1, -0.1), trolley: (o) => o.set(cart.position.x + 0.3, 1.3, 0.6), door: (o) => o.set(inDoor.position.x + 0.1, VES.y + 0.7, inDoor.position.z + 0.5), bath: (o) => o.set(MX - 0.4, 0.38, 0.35), pump: (o) => o.set(3.0, 0.6, -1.1), gauges: (o) => o.set(4.98, 1.55, 1.6),
    belt: (o) => o.set(0.4, BELT.y - 0.04, BELT.z + 0.18), inspect: (o) => o.set(0.85, 1.33, BELT.z + 0.31), scale: (o) => o.set(-0.15, 1.12, BELT.z + 0.26), conebelt: (o) => o.set(line[0].at[2][0], BELT.y + 0.1, BELT.z + 0.09), robot: (o) => o.set(ROB.x, 0.72, ROB.z + 0.1), carton: (o) => o.set(CTN.x + 0.3, CTN.y + 0.18, CTN.z + 0.24),
    rollers: (o) => o.set(-3.4, CTN.y - 0.03, CTN.z + 0.3), sealer: (o) => o.set(-3.95, 1.56, CTN.z + 0.47), pallet: (o) => o.set(PAL.x + 0.3, 0.45, PAL.z + 0.72),
  };
  const readouts = () => [{ label: 'Pressure in the vessel', real: `${Math.round(press)} mbar*`, shown: '' }, { label: 'Temperature', real: `${Math.round(heat)} °C`, shown: '' }, { label: 'Moisture in the yarn', real: `${regain.toFixed(1)}%*`, shown: '' }, { label: 'Cones in this carton', real: `${Math.floor(clock / TAKE) % 12} of 12`, shown: '' }, { label: 'Cartons on the pallet', real: `${palletised}`, shown: '' }];
  return { group, update, setCut() {}, views, partView, viewParts, anchors, readouts, status: () => data.status[phase(p)], thin: new Set(['gauges', 'scale']) };
}
