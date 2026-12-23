// Automatic winder: geometry and animation only. Text and figures live in data/autoconer.json.
// Metres. Winding units stand side by side along X; +Z is the operator's side. The yarn runs upwards.
import * as THREE from 'three';
import {
  bolts, box, CONE, coneTube, coneYarn, Copies, Cover, emergencyStop, hose, lathe, mat, motor, plate, rbox, rollerGeometry, screen, sensorHead, signalLamp,
  Strand, tag, TAU, tuftGeometry, twistTexture, windTexture, yarnMaterial,
} from '../core/parts.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const UNITS = 20, GAUGE = 0.32, X = Array.from({ length: UNITS }, (_, i) => (i - (UNITS - 1) / 2) * GAUGE), HERO = 2, hx = X[HERO];
const YZ = 0.27;                                                        // the yarn runs in this plane
const COP = { y: 0.64, top: 0.84, r: 0.0172 }, BREAK = 0.905, TENS = 1.0, SPL = 1.15, CLEAR = 1.31, WAX = 1.41;
const DRUM = { y: 1.55, z: 0.225, r: 0.05, len: 0.172, cross: 2.5 };   // the yarn crosses the package in 2.5 drum turns
const TILT = -Math.atan(CONE.taper);
const UP = { pivot: V(0, 1.2, 0), rest: 0.6, work: 2.0 }, LOW = { pivot: V(0, 1.06, 0), rest: 1.95, work: 0.75 };
const coneMean = (r) => r - (CONE.h * CONE.taper) / 2;

const copWool = new THREE.MeshStandardMaterial({ map: windTexture('#f4ecda', '#d8c9a4'), roughness: 0.95 });
const copTube = new THREE.MeshStandardMaterial({ color: '#3f7fa6', roughness: 0.5 });
const TUBE = [[0.0095, 0], [0.0125, 0], [0.0125, 0.014], [0.011, 0.016], [0.0082, 0.2], [0.0068, 0.2]];
function copShape(full) { // a cop is used up from the top down
  const top = lerp(0.035, 0.18, full), base = 0.02, h = Math.max(base + 0.012, top - 0.045);
  return [[0.0112, base], [COP.r, base + 0.012], [COP.r, h], [0.0086, Math.max(h + 0.004, top)]];
}
const caddy = () => lathe([[0, -0.03], [0.034, -0.03], [0.036, -0.026], [0.036, -0.012], [0.03, -0.006], [0.014, -0.004], [0.009, 0.004], [0.006, 0.03], [0, 0.031]], 28);
// Suction arm: a bent tube with a flat mouth, swinging about X
function armGeometry(side) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(side * 0.062, 0, 0), V(side * 0.062, 0.12, 0), V(side * 0.056, 0.27, 0.004), V(side * 0.03, 0.375, 0.024), V(0, 0.42, 0.05)]), 40, 0.0125, 14);
}
const mouth = (o, arm, a) => o.set(0, arm.pivot.y + 0.42 * Math.cos(a) - 0.05 * Math.sin(a), arm.pivot.z + 0.42 * Math.sin(a) + 0.05 * Math.cos(a));

export function createExterior() {
  const group = new THREE.Group(), covers = [], len = UNITS * GAUGE;
  const cover = (shift, ...o) => { const c = new Cover(shift); c.add(...o); covers.push(c); group.add(c); return c; };
  const at = (y, z, dx = 0) => X.map((x) => [x + dx, y, z]);
  // Housings of the units, frame, ducts
  const plateX = Array.from({ length: UNITS + 1 }, (_, i) => [-len / 2 + i * GAUGE, 1.16, -0.06]);
  group.add(
    box(len, 1.5, 0.03, mat.liner, 0, 1.1, -0.2), box(len + 0.1, 0.12, 1.1, mat.paintDark, 0, 0.06, -0.05), rbox(len, 0.42, 0.62, mat.paint, 0, 0.33, 0.02, 0.02), box(len, 0.03, 0.006, mat.accent, 0, 0.5, 0.332),
    new Copies(rbox(0.012, 1.18, 0.34, mat.paint, 0, 0, 0, 0.004).geometry, mat.paint, plateX), new Copies(rbox(0.2, 0.86, 0.12, mat.paint, 0, 0, 0, 0.012).geometry, mat.paint, at(1.2, -0.12)),
    new Copies(new THREE.BoxGeometry(0.05, 0.02, 0.004), new THREE.MeshStandardMaterial({ color: '#36d27f', emissive: '#36d27f', emissiveIntensity: 1.5 }), at(1.71, 0.115, -0.115)), bolts(plateX.flatMap(([x]) => [[x, 0.68, 0.112], [x, 1.7, 0.112]]), { r: 0.006 }));
  const duct = tag('suction', rbox(len + 0.3, 0.26, 0.26, mat.duct, 0, 1.98, -0.42, 0.03));
  // Finished packages ride away on a belt at the top
  const belt = tag('packagebelt', rbox(len + 0.4, 0.04, 0.3, mat.black, 0, 2.14, -0.42, 0.01)), away = Array.from({ length: 7 }, (_, i) => [-2.9 + i * 0.83, 2.17, -0.42]);
  const done = [new Copies(coneYarn(0.12, 32), yarnMaterial(), away), new Copies(coneTube(), mat.plastic, away)];
  tag('packagebelt', ...done);
  // Head unit
  const E = len / 2 + 0.44;
  group.add(duct, belt, ...done, rbox(0.84, 2.0, 0.95, mat.paint, E, 1.0, -0.02, 0.05), rbox(0.72, 1.1, 0.02, mat.paintDark, E, 0.8, 0.46, 0.02), rbox(0.3, 1.9, 0.9, mat.paint, -E + 0.26, 0.95, -0.02, 0.04), new Copies(new THREE.BoxGeometry(0.44, 0.01, 0.01), mat.darkSteel, Array.from({ length: 11 }, (_, i) => [E, 0.36 + i * 0.03, 0.474])));
  const panel = screen('Autoconer X6', 0.34, 0.24), sign = plate('volt', '', 0.15, 0.075);
  panel.position.set(E, 1.6, 0.47);
  sign.position.set(E - 0.24, 1.42, 0.466);
  group.add(panel, sign, emergencyStop(E + 0.28, 1.6, 0.47), signalLamp(E + 0.25, 2.0, 0.2));
  // Travelling doffer: lifts full cones off and puts in empty tubes
  const doffer = new THREE.Group();
  doffer.add(rbox(0.34, 0.3, 0.36, mat.paintDark, 0, 2.3, 0.06, 0.03), rbox(0.36, 0.05, 0.38, mat.accent, 0, 2.18, 0.06, 0.01), rbox(0.05, 0.32, 0.05, mat.duct, -0.1, 2.02, 0.2, 0.01), rbox(0.05, 0.32, 0.05, mat.duct, 0.1, 2.02, 0.2, 0.01), rbox(0.26, 0.03, 0.07, mat.steel, 0, 1.87, 0.21, 0.01), hose([[0.12, 2.36, -0.1], [0.2, 2.42, -0.2], [0.3, 2.3, -0.3]], 0.012));
  tag('doffer', doffer);
  group.add(doffer, tag('doffer', box(len + 0.2, 0.04, 0.05, mat.steel, 0, 2.16, 0.2)));
  // Lower fronts
  cover([0, -0.05, 0.4], ...X.map((x) => rbox(GAUGE - 0.012, 0.36, 0.02, mat.paint, x, 0.32, 0.345, 0.01)), ...X.map((x) => rbox(0.09, 0.014, 0.02, mat.black, x, 0.45, 0.36, 0.005)));
  // Standing yarn and packages, until the machine is opened
  const still = new THREE.Group(), thread = new Strand({ points: 8, sides: 5, material: mat.cotton });
  thread.set([V(0, COP.top, YZ), V(0, BREAK, YZ), V(0, TENS, YZ), V(0, SPL, YZ), V(0, CLEAR, YZ), V(0, WAX, YZ), V(0.02, 1.5, 0.272), V(0.03, 1.59, 0.245)], 0.0009);
  const cones = new THREE.InstancedMesh(coneYarn(0.095, 28).translate(0, -CONE.h / 2, 0).rotateZ(-Math.PI / 2), yarnMaterial(), UNITS), m = new THREE.Matrix4();
  X.forEach((x, i) => cones.setMatrixAt(i, m.makeRotationZ(TILT).setPosition(x, DRUM.y + DRUM.r + coneMean(0.095), 0.17)));
  still.add(new Copies(thread.geometry, mat.cotton, X.map((x) => [x, 0, 0])), cones, new Copies(rollerGeometry({ r: DRUM.r, len: DRUM.len }), mat.black, at(DRUM.y, DRUM.z)), new Copies(lathe(TUBE, 14), copTube, at(COP.y, YZ)), new Copies(lathe(copShape(0.7), 14), copWool, at(COP.y, YZ)), new Copies(rbox(0.11, 0.1, 0.08, mat.paintDark, 0, 0, 0, 0.01).geometry, mat.paintDark, at(SPL, 0.2)));
  group.add(still);
  let run = 0;
  return {
    group, doffer, pick: [duct, belt, ...done, doffer],
    setOpen(open) { still.visible = !open; },
    setCut(a) { for (const c of covers) c.set(a); },
    update(dt) { run = (run + dt * 0.25) % 11; doffer.position.x = (run < 5.5 ? run : 11 - run) - 1.6; },
  };
}

export function figures(m) {
  const v = m.speedMpm / 60, tex = 590.5 / m.countNe;
  return { v, tex, drum: v / (TAU * DRUM.r), cone: (r) => v / (TAU * coneMean(r)), copLength: (m.copG * 1000) / tex, off: v / (TAU * 0.0135) };
}
export function calculated(m) {
  const f = figures(m);
  return { copLength: `about ${Math.round(f.copLength / 10) * 10} m`, copTime: `about ${(f.copLength / m.speedMpm).toFixed(1)} minutes`, cops: `about ${Math.round((m.coneKg * 1000) / m.copG)}`, drum: `${Math.round(f.drum * 60).toLocaleString('en')} rpm` };
}

// Splicing, in seconds of viewing time
const STEP = { fault: 1.4, cut: 1.7, stop: 2.4, fetch: 4.0, lay: 4.5, splice: 5.6, back: 6.6, start: 7.4 };
const nameAt = (s) => (s < 0 ? 'run' : s < STEP.fault ? 'fault' : s < STEP.cut ? 'cut' : s < STEP.stop ? 'stop' : s < STEP.lay ? 'fetch' : s < STEP.splice ? 'splice' : s < STEP.start ? 'start' : 'run');

export async function createInternals({ data, ext }) {
  const md = data.model, f = figures(md), group = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const at = (y, z, dx = 0) => X.map((x) => [x + dx, y, z]);

  // ---------- cops, caddies, transport ----------
  const cops = [new Copies(lathe(TUBE, 28), copTube, at(COP.y, YZ)), new Copies(lathe(copShape(0.7), 32), copWool, at(COP.y, YZ))];
  add(group, 'cop', ...cops);
  add(group, 'caddy', new Copies(caddy(), mat.yellow, at(COP.y, YZ)), rbox(UNITS * GAUGE, 0.03, 0.1, mat.darkSteel, 0, 0.592, YZ, 0.006));
  const QUEUE = 34, lane = Array.from({ length: QUEUE }, () => [0, COP.y, 0.41]), queue = [new Copies(caddy(), mat.yellow, lane), new Copies(lathe(TUBE, 16), copTube, lane), new Copies(lathe(copShape(1), 18), copWool, lane)];
  for (const q of queue) q.frustumCulled = false;
  add(group, 'transport', ...queue, rbox(UNITS * GAUGE, 0.025, 0.095, mat.black, 0, 0.594, 0.41, 0.006), ...[0.36, 0.46].map((z) => box(UNITS * GAUGE, 0.03, 0.006, mat.steel, 0, 0.62, z)));

  // ---------- yarn path: balloon breaker, tension, splicer, clearer, wax ----------
  const dark = mat.paintDark, body = (w, h, d, r = 0.006) => rbox(w, h, d, dark, 0, 0, 0, r).geometry;
  add(group, 'breaker', new Copies(new THREE.TorusGeometry(0.021, 0.0025, 8, 28).rotateX(Math.PI / 2), mat.steel, at(BREAK, YZ)), new Copies(new THREE.TorusGeometry(0.0045, 0.0014, 8, 18).rotateX(Math.PI / 2), mat.label, at(BREAK + 0.03, YZ)), new Copies(new THREE.BoxGeometry(0.008, 0.008, 0.2), mat.darkSteel, at(BREAK, 0.15)), new Copies(new THREE.BoxGeometry(0.008, 0.008, 0.24), mat.darkSteel, at(BREAK + 0.03, 0.145)));
  const disc = lathe([[0, 0.002], [0.012, 0.002], [0.016, 0.0055], [0.0165, 0.0045], [0.0125, 0], [0, 0]], 28).rotateZ(Math.PI / 2), pads = [new Copies(disc, mat.steel, at(TENS, YZ, -0.0012)), new Copies(disc.clone().rotateY(Math.PI), mat.steel, at(TENS, YZ, 0.0012))];
  add(group, 'tension', ...pads, new Copies(body(0.06, 0.05, 0.12), dark, at(TENS, 0.17, 0.045)), new Copies(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 12).rotateZ(Math.PI / 2), mat.darkSteel, at(TENS, YZ, 0.022)));
  // Splicer: body with an open channel (the prism), air ports, two shears, and a cover that shuts for the blast
  const sx = X.map((x) => [x, SPL, 0.215]);
  add(group, 'splicer', new Copies(body(0.13, 0.13, 0.075, 0.01), dark, sx), new Copies(rbox(0.05, 0.034, 0.024, mat.brass, 0, 0, 0, 0.003).geometry, mat.brass, at(SPL, 0.262, -0.0135).concat(at(SPL, 0.262, 0.0135)).map(([x, y, z], i) => [x + (i < UNITS ? -0.013 : 0.013), y, z])),
    new Copies(new THREE.CylinderGeometry(0.005, 0.005, 0.012, 14).rotateX(Math.PI / 2), mat.black, [0.045, -0.045].flatMap((d) => at(SPL + d, 0.256))), new Copies(new THREE.CylinderGeometry(0.0055, 0.0055, 0.05, 12).rotateX(Math.PI / 2), mat.plastic, at(SPL - 0.03, 0.15, 0.05)), bolts(sx.flatMap(([x, y]) => [[x - 0.055, y + 0.055, 0.255], [x + 0.055, y + 0.055, 0.255], [x - 0.055, y - 0.055, 0.255], [x + 0.055, y - 0.055, 0.255]]), { r: 0.0045 }));
  const lid = new THREE.Group(), shears = [];
  lid.position.set(hx - 0.045, SPL, 0.262);
  add(lid, 'splicer', rbox(0.062, 0.05, 0.008, mat.accent, 0.034, 0, 0.018, 0.003), new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 12), mat.steel));
  group.add(lid);
  for (const s of [1, -1]) for (const w of [1, -1]) { const b = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[0, -0.002], [0.03, -0.0005], [0.032, 0.001], [0, 0.0035]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.0016, bevelEnabled: false }), mat.steel); b.position.set(hx - 0.024, SPL + s * 0.064, 0.268 + w * 0.0012); b.userData.w = w; shears.push(b); }
  add(group, 'splicer', ...shears);
  const puff = new THREE.InstancedMesh(tuftGeometry(0.004), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), 26);
  puff.frustumCulled = false; puff.raycast = () => {}; puff.userData.noShade = true;
  group.add(puff);
  const beam = new THREE.MeshStandardMaterial({ color: '#58d7ff', emissive: '#2bb8f0', emissiveIntensity: 1.6, transparent: true, opacity: 0.75 });
  add(group, 'clearer', new Copies(body(0.034, 0.05, 0.075), dark, at(CLEAR, 0.255, -0.0215).concat(at(CLEAR, 0.255, 0.0215)).map(([x, y, z]) => [x, y, z])), new Copies(new THREE.BoxGeometry(0.009, 0.004, 0.02), beam, at(CLEAR, YZ)), new Copies(new THREE.SphereGeometry(0.003, 10, 8), new THREE.MeshStandardMaterial({ color: '#36d27f', emissive: '#36d27f', emissiveIntensity: 1.6 }), at(CLEAR + 0.017, 0.294, 0.02)));
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.006, 14, 10), new THREE.MeshStandardMaterial({ color: '#c8372d', emissive: '#ff2a1a', emissiveIntensity: 2 }));
  flash.position.set(hx - 0.02, CLEAR + 0.017, 0.294);
  add(group, 'clearer', flash);
  const waxes = new Copies(lathe([[0.006, -0.014], [0.017, -0.014], [0.018, -0.012], [0.018, 0.012], [0.017, 0.014], [0.006, 0.014]], 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f1e9c9', roughness: 0.35 }), at(WAX, 0.25, 0.018));
  add(group, 'wax', waxes, new Copies(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 12).rotateX(Math.PI / 2), mat.steel, at(WAX, 0.19, 0.018)));

  // ---------- drum, cradle, cone ----------
  const groove = new THREE.CatmullRomCurve3(Array.from({ length: 240 }, (_, i) => { const u = i / 240, a = u * TAU * DRUM.cross * 2, t = u < 0.5 ? u * 2 : 2 - u * 2; return V((t - 0.5) * (DRUM.len - 0.018), (DRUM.r - 0.0008) * Math.cos(a), (DRUM.r - 0.0008) * Math.sin(a)); }), true);
  const drumMat = new THREE.MeshStandardMaterial({ color: '#8f9aa3', metalness: 0.65, roughness: 0.35 }), drums = [new Copies(rollerGeometry({ r: DRUM.r, len: DRUM.len }), drumMat, at(DRUM.y, DRUM.z)), new Copies(new THREE.TubeGeometry(groove, 480, 0.0021, 6, true), mat.black, at(DRUM.y, DRUM.z)), new Copies(rollerGeometry({ r: 0.012, len: 0.22 }), mat.steel, at(DRUM.y, DRUM.z))];
  add(group, 'drum', ...drums);
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4();
  const lying = (g) => g.translate(0, -CONE.h / 2, 0).rotateZ(-Math.PI / 2), coneMat = yarnMaterial(), cones = [new THREE.InstancedMesh(new THREE.BufferGeometry(), coneMat, UNITS), new THREE.InstancedMesh(lying(coneTube()), mat.plastic, UNITS)];
  for (const c of cones) c.frustumCulled = false;
  add(group, 'cone', ...cones);
  const cradle = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.012, -0.012], [0.2, -0.016], [0.215, 0], [0.2, 0.016], [-0.012, 0.012]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.008, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1 }).translate(0, 0, -0.004).rotateY(-Math.PI / 2), mat.accent, UNITS * 2);
  const hubs = new THREE.InstancedMesh(lathe([[0, -0.012], [0.02, -0.012], [0.024, -0.004], [0.016, 0.012], [0, 0.014]], 24).rotateZ(-Math.PI / 2), mat.darkSteel, UNITS * 2);
  for (const c of [cradle, hubs]) c.frustumCulled = false;
  add(group, 'cradle', cradle, hubs);
  const spinner = motor({ r: 0.045, len: 0.13 });
  spinner.rotation.y = Math.PI / 2;
  spinner.position.set(hx - 0.02, 1.5, 0.05);
  add(group, 'drum', spinner);

  // ---------- suction arms ----------
  const arms = [['upperarm', -1, UP, mat.duct], ['lowerarm', 1, LOW, mat.brass]].map(([part, side, arm, m]) => {
    const all = new Copies(armGeometry(side), m, X.map((x) => [x, arm.pivot.y, arm.pivot.z])), tips = new Copies(rbox(0.036, 0.016, 0.024, mat.black, 0, 0, 0, 0.005).geometry.translate(0, 0.424, 0.053), mat.black, X.map((x) => [x, arm.pivot.y, arm.pivot.z]));
    add(group, part, all, tips, new Copies(rollerGeometry({ r: 0.022, len: 0.03 }), mat.darkSteel, X.map((x) => [x + side * 0.062, arm.pivot.y, arm.pivot.z])));
    return { arm, meshes: [all, tips], a: arm.rest };
  });
  for (const m of arms.flatMap((a) => a.meshes)) m.frustumCulled = false;

  // ---------- yarn ----------
  const yarnMat = new THREE.MeshStandardMaterial({ map: twistTexture(), roughness: 0.9 });
  yarnMat.map.repeat.y = 180;
  const PTS = 70, mine = new Strand({ points: PTS, sides: 6, material: yarnMat }), other = new Strand({ points: 30, sides: 6, material: yarnMat }), theirs = new Strand({ points: PTS, sides: 5, material: yarnMat });
  add(group, 'yarn', mine, other, (() => { const c = new Copies(theirs.geometry, yarnMat, X.filter((_, i) => i !== HERO).map((x) => [x, 0, 0])); c.frustumCulled = false; return c; })());
  const slub = add(group, 'yarn', new THREE.Mesh(tuftGeometry(0.0055), new THREE.MeshStandardMaterial({ color: '#e0863a', roughness: 1 })));
  slub.scale.y = 2.4;
  add(group, 'sensor', sensorHead(hx - 0.075, 1.46, 0.23, 0.7));

  // ---------- motion ----------
  let drumTurn = 0, swirl = 0, clock = 0, made = 0, seconds = -1, asked = 0, shownR = -1, shownCop = -1, paceHero = 1, heroDrum = 0, heroSwirl = 0, lift = 0;
  const p = V(), pts = Array.from({ length: PTS }, () => V()), a0 = V(), b0 = V();
  const traverse = (turns) => { const u = ((turns / (DRUM.cross * 2)) % 1 + 1) % 1; return ((u < 0.5 ? u * 2 : 2 - u * 2) - 0.5) * (DRUM.len - 0.022); };
  // Whole path from the cop to the cone, for a unit at x
  function thread(x, turns, sw, copFull, raise) {
    const top = COP.y + lerp(0.04, 0.17, copFull), tx = traverse(turns);
    for (let i = 0; i < 26; i++) { const u = i / 25, y = lerp(top - 0.01, BREAK + 0.03, u), r = (0.013 + 0.014 * Math.sin(Math.PI * Math.min(1, u * 1.05))) * (1 - u) + 0.0006, a = sw + u * 5; pts[i].set(x + r * Math.cos(a), y, YZ - r * Math.sin(a)); }
    const line = [[BREAK + 0.03, 0, YZ], [TENS, 0, YZ], [SPL, 0, YZ], [CLEAR, 0, YZ], [WAX, 0, YZ], [WAX + 0.03, 0, YZ]];
    for (let i = 26; i < 56; i++) { const u = ((i - 26) / 29) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(u)), v = u - k; pts[i].set(x, lerp(line[k][0], line[k + 1][0], v), YZ); }
    for (let i = 56; i < PTS; i++) { const u = (i - 55) / (PTS - 56), a = lerp(0.1, Math.PI / 2 + 0.12, clamp((u - 0.45) / 0.55, 0, 1)); // up to the drum, then round it to the cone
      if (u < 0.45) pts[i].set(x + tx * (u / 0.45), lerp(WAX + 0.03, DRUM.y + (DRUM.r + 0.001) * Math.sin(0.1), u / 0.45), lerp(YZ, DRUM.z + DRUM.r * Math.cos(0.1) + 0.001, u / 0.45));
      else pts[i].set(x + tx, DRUM.y + (DRUM.r + 0.001 + raise * 0.4 * u) * Math.sin(a), DRUM.z + (DRUM.r + 0.001) * Math.cos(a)); }
    return pts;
  }

  function update(dt, st) {
    const run = st.running ? dt : 0, t = run * st.speed;
    clock += run;
    if (st.fault !== asked) { asked = st.fault; if (seconds < 0) seconds = 0; }
    if (seconds >= 0) { seconds += run; if (seconds > STEP.start) seconds = -1; }
    const s = seconds, on = s >= 0;
    paceHero = !on ? 1 : s < STEP.cut ? 1 : s < STEP.stop ? 1 - smoothstep(s, STEP.cut, STEP.stop) : s < STEP.back ? 0 : smoothstep(s, STEP.back, STEP.start);
    drumTurn += f.drum * t; heroDrum += f.drum * t * paceHero;
    swirl -= f.off * TAU * t; heroSwirl -= f.off * TAU * t * paceHero;
    made += f.v * t;
    yarnMat.map.offset.y = (yarnMat.map.offset.y - f.v * t * 180) % 1;
    const R = lerp(0.045, 0.125, Math.sqrt(st.cone)), rm = coneMean(R);
    if (Math.abs(R - shownR) > 0.0006) { shownR = R; cones[0].geometry.dispose(); cones[0].geometry = lying(coneYarn(R)); }
    if (Math.abs(st.cop - shownCop) > 0.004) { shownCop = st.cop; cops[1].geometry.dispose(); cops[1].geometry = lathe(copShape(st.cop), 32); }
    const want = on && s > STEP.cut && s < STEP.back ? 1 : 0;
    lift += (want - lift) * Math.min(1, run * 6);
    drums.forEach((d) => d.place((i) => -(i === HERO ? heroDrum : drumTurn) * TAU, 0, 'x'));
    X.forEach((x, i) => {
      const up = i === HERO ? lift * 0.035 : 0, ang = ((i === HERO ? heroDrum : drumTurn) * TAU * DRUM.r) / rm, y = DRUM.y + DRUM.r + rm / Math.cos(TILT) + up, z = 0.225 - 0.25 * rm;
      M.makeRotationZ(TILT).setPosition(x, y, z).multiply(M2.makeRotationX(ang));
      cones[0].setMatrixAt(i, M);
      cones[1].setMatrixAt(i, M);
      for (const k of [0, 1]) {
        const e = k ? 1 : -1, ex = x + e * 0.093, ey = y + e * 0.093 * Math.sin(TILT), pz = -0.02, py = 1.76, a = Math.atan2(ey - py, z - pz), len = Math.hypot(ey - py, z - pz);
        M3.makeRotationX(-a).setPosition(ex + e * 0.008, py, pz).scale(p.set(1, 1, len / 0.205));
        cradle.setMatrixAt(i * 2 + k, M3);
        M3.makeRotationZ(TILT + (k ? Math.PI : 0)).setPosition(ex, ey, z);
        hubs.setMatrixAt(i * 2 + k, M3);
      }
    });
    for (const c of [...cones, cradle, hubs]) c.instanceMatrix.needsUpdate = true;
    pads.forEach((d, i) => d.place(() => clock * (i ? 0.8 : -0.8), 0, 'x'));
    waxes.place(() => clock * 0.5, 0, 'z');
    lane.forEach((q, i) => { q[0] = (((i / QUEUE) * 6.3 + clock * 0.06) % 6.3) - 3.15; });
    for (const q of queue) q.place();

    // suction arms of this unit: rest, swing with the yarn ends, lay them in the splicer, return
    const out = !on ? 0 : s < STEP.stop ? 0 : s < STEP.fetch ? smoothstep(s, STEP.stop, STEP.fetch) : s < STEP.splice ? 1 : 1 - smoothstep(s, STEP.splice, STEP.back);
    for (const k of arms) { k.a = lerp(k.arm.rest, k.arm.work, out); for (const m of k.meshes) m.place((i) => (i === HERO ? k.a : k.arm.rest), 0, 'x'); }
    const shut = on ? smoothstep(s, STEP.fetch, STEP.lay) * (1 - smoothstep(s, STEP.splice - 0.15, STEP.splice + 0.2)) : 0;
    lid.rotation.y = -1.9 * (1 - shut);
    const snip = on && s > STEP.lay - 0.1 && s < STEP.lay + 0.35 ? Math.abs(Math.sin((s - STEP.lay + 0.1) * 7)) : 0;
    for (const b of shears) b.rotation.z = b.userData.w * (0.35 - 0.33 * snip);
    flash.scale.setScalar(on && s > STEP.fault - 0.25 && s < STEP.splice ? 1 + 0.35 * Math.sin(clock * 14) : 0.001);
    for (let i = 0; i < 26; i++) { const u = (i / 26 + clock * 2.2) % 1, live = on && s > STEP.lay + 0.2 && s < STEP.splice - 0.1, d = i % 2 ? 1 : -1; M.makeScale(1 - u, 1 - u, 1 - u); M.setPosition(hx + Math.sin(i * 7) * 0.012 * u, SPL + d * (0.02 + u * 0.075), 0.272 + Math.cos(i * 5) * 0.01 * u); if (!live) M.makeScale(0, 0, 0); puff.setMatrixAt(i, M); }
    puff.instanceMatrix.needsUpdate = true;

    // yarn: whole while winding; two ends while the unit is joining them
    theirs.set(thread(0, drumTurn, swirl, st.cop, 0), 0.00075);
    const split = on && s > STEP.cut && s < STEP.splice, whole = thread(hx, heroDrum, heroSwirl, st.cop, lift * 0.035);
    slub.visible = on && s < STEP.fault;
    if (!split) {
      mine.set(whole, 0.0008);
      other.visible = false;
      if (slub.visible) slub.position.copy(whole[Math.min(43, Math.floor(18 + (s / STEP.fault) * 25.5))]);
    } else {
      other.visible = true;
      const [upM, lowM] = arms.map(({ arm, a }, i) => mouth(i ? b0 : a0, arm, a).add(p.set(hx, 0, 0)));
      const laid = out > 0.97, nipP = whole[PTS - 1].clone(), top = whole[2].clone();
      const path = (list, n) => new THREE.CatmullRomCurve3(list, false, 'centripetal').getPoints(n);
      // cone end: down past the splicer to the upper arm. cop end: up past it to the lower arm.
      mine.set(path(laid ? [nipP, V(hx + 0.001, WAX, YZ), V(hx + 0.001, SPL + 0.06, YZ), V(hx + 0.001, SPL - 0.06, YZ), upM] : [nipP, nipP.clone().lerp(upM, 0.5).add(V(0, 0, 0.015)), upM], PTS - 1), 0.0008);
      other.set(path(laid ? [top, V(hx, BREAK + 0.03, YZ), V(hx, TENS, YZ), V(hx - 0.001, SPL - 0.06, YZ), V(hx - 0.001, SPL + 0.06, YZ), lowM] : [top, V(hx, BREAK + 0.03, YZ), V(hx, TENS, YZ), V(hx, TENS, YZ).lerp(lowM, 0.5).add(V(0, 0, 0.01)), lowM], 29), 0.0008);
    }
  }

  const view = (x, y, z, dir, w, h) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h] });
  const views = {
    section: view(0, 1.2, 0, [0.12, 0.3, 1], 8.8, 2.8), unit: view(hx, 1.28, 0.2, [0.5, 0.16, 1], 0.95, 1.5), path: view(hx, 1.16, YZ, [0.6, 0.22, 1], 0.45, 0.66), splice: view(hx + 0.01, SPL, YZ, [0.35, 0.22, 1], 0.36, 0.28),
    drum: view(hx, 1.62, 0.2, [0.4, 0.25, 1], 0.5, 0.42), feed: view(hx + 0.35, 0.74, 0.3, [0.35, 0.45, 1], 1.4, 0.7), doffer: view(0, 2.0, 0, [0.2, 0.35, 1], 3.2, 1.1),
  };
  const partView = { cop: 'feed', caddy: 'feed', transport: 'feed', breaker: 'path', tension: 'path', splicer: 'splice', clearer: 'path', wax: 'path', sensor: 'path', drum: 'drum', cradle: 'drum', cone: 'drum', upperarm: 'unit', lowerarm: 'unit', yarn: 'unit', suction: 'doffer', packagebelt: 'doffer', doffer: 'doffer' };
  const viewParts = {
    section: ['transport', 'cone', 'splicer', 'suction', 'packagebelt', 'doffer'], unit: ['cop', 'breaker', 'tension', 'splicer', 'clearer', 'wax', 'drum', 'cone', 'cradle', 'upperarm', 'lowerarm'], path: ['breaker', 'tension', 'splicer', 'clearer', 'wax', 'sensor', 'yarn'],
    splice: ['splicer', 'upperarm', 'lowerarm', 'yarn', 'clearer'], drum: ['drum', 'cone', 'cradle', 'yarn'], feed: ['cop', 'caddy', 'transport', 'breaker', 'yarn'], doffer: ['doffer', 'packagebelt', 'suction', 'cone'],
  };
  const lifted = (o, k) => mouth(o, arms[k].arm, arms[k].a).add(p.set(hx, 0, 0));
  const anchors = {
    cop: (o) => o.set(hx + 0.012, COP.y + 0.05, YZ + 0.012), caddy: (o) => o.set(hx + 0.03, COP.y - 0.02, YZ + 0.02), transport: (o) => o.set(hx + 0.5, 0.61, 0.46), breaker: (o) => o.set(hx + 0.021, BREAK, YZ), tension: (o) => o.set(hx + 0.004, TENS, YZ + 0.016),
    splicer: (o) => o.set(hx + 0.05, SPL + 0.04, 0.255), clearer: (o) => o.set(hx + 0.03, CLEAR, 0.294), wax: (o) => o.set(hx + 0.03, WAX, 0.264), sensor: (o) => o.set(hx - 0.075, 1.46, 0.24), drum: (o) => o.set(hx - 0.06, DRUM.y - 0.01, DRUM.z + DRUM.r),
    cone: (o) => o.set(hx - 0.03, DRUM.y + DRUM.r + shownR * 1.2, 0.225 + shownR * 0.6), cradle: (o) => o.set(hx + 0.1, 1.75, 0.08), upperarm: (o) => lifted(o, 0), lowerarm: (o) => lifted(o, 1), yarn: (o) => o.set(hx, CLEAR - 0.06, YZ),
    suction: (o) => o.set(1.4, 1.95, -0.29), packagebelt: (o) => o.set(-1.24, 2.2, -0.33), doffer: (o) => o.set(ext.doffer.position.x, 2.3, 0.24),
  };
  function readouts(st) {
    const k = st.running ? st.speed : 0, rpm = (label, v) => ({ label, real: `${Math.round(v * 60).toLocaleString('en')} rpm`, shown: `${(v * 60 * k).toFixed(1)} rpm` });
    return [{ label: 'Yarn', real: `${md.speedMpm.toLocaleString('en')} m/min`, shown: `${(f.v * k * 1000).toFixed(0)} mm/s` }, rpm('Drum', f.drum), rpm('Cone, at this size', f.cone(shownR)), rpm('Yarn whirling off the cop', f.off), { label: 'Cone across', real: `${Math.round(shownR * 2000)} mm`, shown: '' }];
  }
  return { group, update, setCut() {}, views, partView, viewParts, anchors, readouts, status: () => data.status[nameAt(seconds)], thin: new Set(['yarn', 'breaker', 'wax', 'clearer', 'upperarm', 'lowerarm', 'sensor', 'tension']) };
}
