// Ring frame: geometry and animation only. Text and figures live in data/ringframe.json.
// Metres. X runs along the machine, +Z is the operator's side.
import * as THREE from 'three';
import {
  ApronDraft, barTexture, bearing, bobbin, bolts, box, Copies, DraftFibres, duct, ductCurve, emergencyStop, lathe, loadCad, markTexture, mat, motor,
  rbox, roller, rollerGeometry, screen, sensorHead, signalLamp, Strand, twistTexture, windTexture,
} from '../core/parts.js';

const PITCH = 0.07, BAY = 6, HERO = BAY - 1, BAY_X = (BAY * PITCH) / 2;
const SPINDLE_Z = 0.3, RAIL_TOP = 0.55, LAPPET_Y = 0.86;
const NIP = new THREE.Vector3(0, 1.0, 0.25), TILT = Math.PI / 4;
const R_BOT = 0.0135, R_TOP = 0.015;
const BACK = 0.103, MID = 0.043; // distances behind the front nip
const FLANGE = 0.0206, FLANGE_H = 0.0092, YARN_R = 0.0186; // ring: flange radius, height, yarn radius at the traveller
const COP = { y0: 0.622, top: 0.785, R: 0.0172, base: 0.018, chase: 0.045, start: 0.1 };
const CREEL_Z = [0.08, 0.26, 0.44];

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const tubeR = (y) => lerp(0.011, 0.0082, clamp((y - 0.602) / 0.2, 0, 1));
const TUBE = [[0.0095, 0.602], [0.0125, 0.602], [0.0125, 0.616], [0.011, 0.618], [0.0082, 0.802], [0.0068, 0.802]];
const ROVING = {
  tube: [[0.02, 1.46], [0.024, 1.46], [0.024, 1.88], [0.02, 1.88]],
  wound: [[0.024, 1.5], [0.062, 1.55], [0.062, 1.79], [0.024, 1.84]],
};

// Cop shape for a build fraction 0..1: base, then a rising body with a cone on top.
function copShape(p) {
  const k = clamp(p / COP.start, 0, 1);
  const shoulder = lerp(tubeR(COP.y0) + 0.0008, COP.R, k);
  const h = lerp(COP.y0 + COP.base, COP.top - COP.chase, clamp((p - COP.start) / (1 - COP.start), 0, 1));
  const tip = h + COP.chase;
  return {
    h, shoulder, tip,
    profile: [[tubeR(COP.y0), COP.y0], [shoulder, COP.y0 + COP.base], [shoulder, h], [tubeR(tip) + 0.0002, tip]],
    radiusAt: (y) => lerp(shoulder, tubeR(tip), clamp((y - h) / COP.chase, 0, 1)),
  };
}

const wool = new THREE.MeshStandardMaterial({ map: windTexture('#f4ecda', '#d8c9a4'), roughness: 0.95 });
const tubeMat = new THREE.MeshStandardMaterial({ map: markTexture('#3f7fa6', '#d6e6ef'), roughness: 0.5 });
const rovingTube = new THREE.MeshStandardMaterial({ color: '#b4553d', roughness: 0.6 });
const sensor = new THREE.MeshStandardMaterial({ color: '#36d27f', emissive: '#36d27f', emissiveIntensity: 1.6 }); // one lamp per spindle

// One length of plain machine, both sides. Used for each half and for the closed middle bay.
function frameSection(x0, n) {
  const g = new THREE.Group();
  const len = n * PITCH, cx = x0 + len / 2;
  const at = (y, z) => Array.from({ length: n * 2 }, (_, i) => [x0 + ((i % n) + 0.5) * PITCH, y, i < n ? z : -z]);
  const cop = bobbin({ tube: TUBE, wound: copShape(0.7).profile, segments: 14 });
  const rov = bobbin({ ...ROVING, segments: 20 });
  const creel = at(0, 0).map(([x, y], i) => [x, y, CREEL_Z[(i % n) % 3] * (i < n ? 1 : -1)]);
  g.add(
    new Copies(cop.tube, tubeMat, at(0, SPINDLE_Z)), new Copies(cop.wound, wool, at(0, SPINDLE_Z)),
    new Copies(rov.tube, rovingTube, creel), new Copies(rov.wound, wool, creel),
    new Copies(new THREE.TorusGeometry(FLANGE, 0.0022, 6, 18).rotateX(Math.PI / 2), mat.steel, at(0.712, SPINDLE_Z)),
    new Copies(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 10), mat.darkSteel, at(0.577, SPINDLE_Z)),
  );
  const arm = new THREE.BoxGeometry(0.026, 0.018, 0.14).translate(0, 0.045, -0.055).rotateX(TILT).translate(0, NIP.y, NIP.z);
  const arms = new Copies(arm, mat.accent, Array.from({ length: n }, (_, i) => [x0 + (Math.floor(i / 2) * 2 + 1) * PITCH, 0, 0]));
  arms.place((i) => (i % 2 ? Math.PI : 0));
  g.add(arms, box(len, 1.5, 0.05, mat.paint, cx, 0.95, 0), box(len, 0.4, 0.5, mat.paintDark, cx, 0.22, 0), box(len, 0.05, 0.05, mat.darkSteel, cx, 2.12, 0));
  g.add(new Copies(new THREE.BoxGeometry(0.012, 0.007, 0.004), sensor, at(0.532, SPINDLE_Z + 0.047)));
  // Doffer: a beam of grippers that lifts all the full cops off at once
  g.add(new Copies(new THREE.CylinderGeometry(0.007, 0.009, 0.05, 8), mat.black, at(0.475, 0.415)));
  const yarn = [];
  for (const s of [1, -1]) {
    g.add(
      box(len, 0.035, 0.05, mat.accent, cx, 0.435, s * 0.415),
      box(len, 0.07, 0.09, mat.paintDark, cx, RAIL_TOP - 0.035, s * SPINDLE_Z),
      box(len, 0.012, 0.06, mat.steel, cx, 0.7, s * SPINDLE_Z),
      box(len, 0.06, 0.13, mat.paint, cx, 1.0, s * 0.1),
      box(len, 0.012, 0.012, mat.steel, cx, LAPPET_Y, s * 0.262),
    );
    const rollers = [[0, -R_BOT, R_BOT, mat.steel], [0, R_TOP, R_TOP, mat.darkSteel], [-MID, R_TOP, R_TOP, mat.darkSteel], [-BACK, R_TOP, R_TOP, mat.darkSteel]];
    for (const [z, y, r, m] of rollers) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12).rotateZ(Math.PI / 2), m);
      const v = new THREE.Vector3(0, y, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT).add(NIP);
      c.position.set(cx, v.y, v.z * s);
      g.add(c);
    }
    for (const z of CREEL_Z) g.add(box(len, 0.02, 0.03, mat.darkSteel, cx, 1.9, s * z));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * PITCH;
      yarn.push(x, NIP.y, s * NIP.z, x, LAPPET_Y, s * SPINDLE_Z, x, LAPPET_Y, s * SPINDLE_Z, x + 0.012, 0.715, s * (SPINDLE_Z + 0.016));
    }
  }
  for (const x of n > 10 ? [x0 + 0.05, cx, x0 + len - 0.05] : []) g.add(box(0.05, 1.0, 0.9, mat.paint, x, 0.5, 0), box(0.04, 0.2, 0.92, mat.paint, x, 1.92, 0), box(0.04, 0.95, 0.06, mat.paint, x, 1.42, 0));
  g.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(yarn, 3)),
    new THREE.LineBasicMaterial({ color: '#fffaf0' })));
  return g;
}

export function createExterior() {
  const group = new THREE.Group();
  const per = 45, len = per * PITCH;
  const left = new THREE.Group(), right = new THREE.Group(), middle = frameSection(-BAY_X, BAY);
  const lx = -BAY_X - len - 0.2, hx = BAY_X + len + 0.35;
  const slats = (x) => new Copies(new THREE.BoxGeometry(0.3, 0.012, 0.012), mat.darkSteel, Array.from({ length: 9 }, (_, i) => [x, 0.28 + i * 0.035, 0.5]));
  left.add(frameSection(-BAY_X - len, per), rbox(0.4, 1.95, 0.95, mat.paint, lx, 0.975, 0), rbox(0.32, 1.6, 0.02, mat.paintDark, lx, 0.95, 0.475), slats(lx));
  const panel = screen('Ring frame');
  panel.position.set(hx, 1.6, 0.515);
  right.add(
    frameSection(BAY_X, per), rbox(0.7, 2.05, 1.0, mat.paint, hx, 1.025, 0), rbox(0.6, 1.15, 0.02, mat.paintDark, hx, 0.75, 0.5),
    panel, emergencyStop(hx + 0.24, 1.6, 0.515), signalLamp(hx + 0.2, 2.05, 0.3), slats(hx).translateZ(0.014));
  // Travelling cleaner: runs along the top and blows fluff off the frame
  const cleaner = new THREE.Group();
  cleaner.add(rbox(0.42, 0.2, 0.36, mat.paintDark, 0, 2.27, 0, 0.04), box(0.2, 0.04, 0.2, mat.accent, 0, 2.385, 0));
  for (const s of [1, -1]) cleaner.add(duct(ductCurve([[0, 2.27, s * 0.15], [0, 2.27, s * 0.64], [0, 0.72, s * 0.64]], 0.18), 0.035, mat.black));
  group.add(left, middle, right, cleaner);
  let run = 0;
  return {
    group,
    setOpen: (open) => { middle.visible = cleaner.visible = !open; },
    setCut: (a) => { left.position.x = -1.6 * a; right.position.x = 1.6 * a; },
    update: (dt) => { run = (run + dt * 0.35) % 13; cleaner.position.x = (run < 6.5 ? run : 13 - run) - 3.25; },
  };
}

// Everything the real speeds follow from. Used for motion and for the figures on screen.
export function figures(m) {
  const tpi = m.twistMultiplier * Math.sqrt(m.countNe);
  const twist = tpi / 0.0254;                       // turns per metre
  const delivery = m.spindleRpm / twist / 60;       // m/s
  const draft = m.countNe / m.rovingNe;
  const rpm = (v) => (v / (Math.PI * m.rollerMm * 0.001)) * 60;
  return {
    tpi, twist, delivery, draft,
    back: delivery / draft, middle: (delivery / draft) * m.breakDraft,
    frontRpm: rpm(delivery), middleRpm: rpm((delivery / draft) * m.breakDraft), backRpm: rpm(delivery / draft),
    travellerSpeed: (Math.PI * m.ringMm * 0.001 * m.spindleRpm) / 60,
    lagAt: (r) => (delivery / (2 * Math.PI * r)) * 60, // rpm needed to wind on at radius r
    tape: (Math.PI * m.wharveMm * 0.001 * m.spindleRpm) / 60,
  };
}

export function calculated(m) {
  const f = figures(m);
  const lag = [f.lagAt(COP.R), f.lagAt(tubeR(0.75))].map((v) => Math.round(v));
  return {
    twist: `${f.tpi.toFixed(1)} turns per inch (${Math.round(f.twist)} per metre)`,
    delivery: `${(f.delivery * 60).toFixed(1)} m/min`,
    travellerSpeed: `${f.travellerSpeed.toFixed(1)} m/s`,
    lag: `about ${lag[0]} to ${lag[1]} rpm`,
    draft: `${f.draft.toFixed(0)}`,
    frontRpm: `${Math.round(f.frontRpm)} rpm`,
  };
}

export async function createInternals({ data }) {
  const [ringCad, travCad, spinCad] = await Promise.all(['ring', 'traveller', 'spindle'].map(loadCad));
  let f = figures(data.model), rpmNow = data.model.spindleRpm, trial = null, finer = 1; // the experiment may change these
  const group = new THREE.Group();
  const xs = Array.from({ length: BAY }, (_, i) => (i - (BAY - 1) / 2) * PITCH);
  const axis = xs.map((x) => [x, 0, SPINDLE_Z]);
  const tag = (part, ...objs) => { for (const o of objs) o.traverse((c) => { c.userData.part = part; }); return objs; };
  const W = BAY * PITCH;
  const add2 = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); };

  // ---------- fixed frame ----------
  const cover = box(W, 0.5, 0.02, new THREE.MeshStandardMaterial({ color: '#3e5a6b', transparent: true }), 0, 0.29, 0.37);
  group.add(box(W, 1.5, 0.05, mat.liner, 0, 0.95, 0), box(W, 0.4, 0.5, mat.paintDark, 0, 0.22, 0), cover);

  // ---------- creel ----------
  const creel = new THREE.Group();
  const rov = bobbin({ ...ROVING, segments: 28 });
  const rovAt = xs.map((x, i) => [x, 0, CREEL_Z[i % 3]]);
  const rovings = [new Copies(rov.tube, rovingTube, rovAt), new Copies(rov.wound, wool, rovAt)];
  creel.add(...rovings);
  for (const z of CREEL_Z) creel.add(box(W, 0.02, 0.03, mat.darkSteel, 0, 1.9, z));
  creel.add(roller({ r: 0.005, len: W }, mat.steel));
  creel.children.at(-1).position.set(0, 1.36, 0.16);
  tag('creel', creel);

  // ---------- drafting (local: +Z with the fibre, +Y out of the strand) ----------
  const system = new ApronDraft({ xs, width: W, rb: R_BOT, rt: R_TOP, mid: MID, back: BACK }), { group: draft, pressed, arms, armX } = system;
  draft.rotation.x = TILT;
  const guide = new THREE.Group();
  guide.add(box(W, 0.008, 0.006, mat.steel, 0, -0.01, -0.15), new Copies(new THREE.TorusGeometry(0.005, 0.0014, 8, 16), mat.brass, xs.map((x) => [x, 0, -0.15])));
  tag('guide', guide);
  draft.add(guide);

  // Fibres. Each one moves with whichever roller pair grips its leading end.
  const HEROES = 900, OTHERS = 110;
  const ROWS = 6, HALF = 0.0036, APEX = 0.0125; // triangle: rows, half width at the nip, length
  const fibres = new DraftFibres({
    count: HEROES + OTHERS * (BAY - 1), start: -0.012, end: BACK + APEX, length: 0.028,
    nips: [{ at: -1, v: f.back }, { at: BACK - MID, v: f.middle }, { at: BACK, v: f.delivery }],
  });
  const strandOf = (i) => (i < HEROES ? HERO : (i - HEROES) % (BAY - 1));
  const webMat = new THREE.MeshStandardMaterial({ color: '#f6f0e2', transparent: true, opacity: 0.72, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
  const webs = new THREE.Mesh(new THREE.BufferGeometry(), webMat);
  webs.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BAY * ROWS * 6), 3));
  webs.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(BAY * ROWS * 6).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  webs.geometry.setIndex(xs.flatMap((_, i) => Array.from({ length: ROWS - 1 }, (_, j) => { const k = (i * ROWS + j) * 2; return [k, k + 1, k + 2, k + 1, k + 3, k + 2]; }).flat()));
  webs.frustumCulled = false;
  tag('triangle', webs);
  draft.add(fibres, webs);

  // ---------- suction ----------
  const suction = new THREE.Group();
  const pipe = roller({ r: 0.017, len: W }, mat.plastic);
  pipe.position.set(0, 0.935, 0.195);
  suction.add(pipe, new Copies(new THREE.CylinderGeometry(0.004, 0.007, 0.034, 12).rotateX(0.95).translate(0, 0.957, 0.221), mat.plastic, xs.map((x) => [x, 0, 0])));
  tag('suction', suction);

  // ---------- lappet, balloon control ring, separators ----------
  const lappet = new THREE.Group();
  lappet.add(
    box(W, 0.012, 0.012, mat.darkSteel, 0, LAPPET_Y, 0.245),
    new Copies(new THREE.TorusGeometry(0.0032, 0.0011, 8, 20, 5.4).rotateX(Math.PI / 2).translate(0, LAPPET_Y, 0), mat.brass, axis),
    new Copies(new THREE.CylinderGeometry(0.0011, 0.0011, 0.045, 6).rotateX(Math.PI / 2).translate(0, LAPPET_Y, -0.027), mat.brass, axis));
  tag('lappet', lappet);
  const bcr = new THREE.Group();
  bcr.add(
    new Copies(new THREE.TorusGeometry(0.0252, 0.0012, 8, 36).rotateX(Math.PI / 2), mat.steel, axis),
    new Copies(new THREE.BoxGeometry(0.004, 0.0025, 0.03).translate(0, 0, -0.041), mat.steel, axis),
    box(W, 0.008, 0.005, mat.steel, 0, 0, SPINDLE_Z - 0.057));
  tag('bcr', bcr);
  const seps = new Copies(new THREE.BoxGeometry(0.0015, 0.2, 0.085), mat.clear, xs.slice(0, -1).map((x) => [x + PITCH / 2, 0.76, SPINDLE_Z]));
  tag('separator', seps);
  seps.userData.minor = true;

  // ---------- ring rail, rings, travellers ----------
  const rail = new THREE.Group();
  const plate = new THREE.Shape([[-W / 2, -0.032], [W / 2, -0.032], [W / 2, 0.032], [-W / 2, 0.032]].map(([a, b]) => new THREE.Vector2(a, b)));
  for (const x of xs) plate.holes.push(new THREE.Path().absarc(x, 0, 0.0205, 0, Math.PI * 2, true));
  const plateMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.005, bevelEnabled: false, curveSegments: 24 }).rotateX(Math.PI / 2), mat.darkSteel);
  plateMesh.position.z = SPINDLE_Z;
  tag('rail', plateMesh);
  // Traveller clearers: small posts that knock fluff off each traveller as it passes
  const clearers = new Copies(new THREE.BoxGeometry(0.0022, 0.011, 0.006), mat.black, xs.map((x) => [x - 0.0265, 0.0055, SPINDLE_Z]));
  tag('traveller', clearers);
  const ringGeo = Object.values(ringCad)[0];
  const rings = new Copies(ringGeo, mat.steel, axis);
  tag('ring', rings);
  const travGeo = Object.values(travCad)[0].clone().translate(FLANGE, FLANGE_H, 0);
  const travellers = new Copies(travGeo, mat.brass, axis);
  const travProxy = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), mat.hidden);
  tag('traveller', travellers, travProxy);
  rail.add(plateMesh, clearers, rings, travellers, travProxy);

  // ---------- spindles, tape, cops ----------
  const spindles = new THREE.Group();
  const seat = axis.map(([x, , z]) => [x, RAIL_TOP, z]);
  const markedSteel = mat.steel.clone();
  const turning = [new Copies(spinCad.blade, markedSteel, seat), new Copies(spinCad.wharve, mat.darkSteel, seat)];
  const still = new Copies(spinCad.bolster, mat.paintDark, seat);
  tag('spindle', ...turning, still);
  const rung = box(W, 0.012, 0.09, mat.paintDark, 0, RAIL_TOP - 0.009, SPINDLE_Z);
  const tapeTex = barTexture('#2f3b43', '#e58a3c');
  tapeTex.repeat.y = 22;
  const tapeGeo = new THREE.PlaneGeometry(0.011, W + 0.3).rotateZ(Math.PI / 2);
  const uv = tapeGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (W + 0.3));
  const tape = new THREE.Mesh(tapeGeo, new THREE.MeshStandardMaterial({ map: tapeTex, side: THREE.DoubleSide, roughness: 0.8 }));
  tape.position.set(0, RAIL_TOP + 0.0355, SPINDLE_Z - data.model.wharveMm * 0.0005 - 0.0004);
  tag('tape', tape);
  const brakes = new Copies(rbox(0.016, 0.055, 0.007, mat.red, 0, 0, 0, 0.003).geometry, mat.red, xs.map((x) => [x, RAIL_TOP - 0.03, SPINDLE_Z + 0.05]));
  tag('brake', brakes);
  const lampMat = sensor.clone(); // green, or red when the yarn cannot be spun
  const lamps = new Copies(new THREE.BoxGeometry(0.012, 0.006, 0.004), lampMat, xs.map((x) => [x + 0.022, RAIL_TOP - 0.009, SPINDLE_Z + 0.046]));
  tag('sensor', lamps);
  spindles.add(...turning, still, rung, tape, brakes, lamps);
  const tubes = new Copies(lathe(TUBE), tubeMat, axis);
  const cops = new Copies(lathe(copShape(0.5).profile, 36), wool, axis);
  tag('cop', tubes, cops);

  // ---------- hangers, screws, nuts, sensors ----------
  add2(creel, 'creel', new Copies(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 12), mat.steel, xs.map((x, i) => [x, 1.888, CREEL_Z[i % 3]])), new Copies(new THREE.CylinderGeometry(0.017, 0.014, 0.03, 18), mat.black, xs.map((x, i) => [x, 1.862, CREEL_Z[i % 3]])), new Copies(new THREE.TorusGeometry(0.034, 0.0022, 8, 28).rotateX(Math.PI / 2), mat.steel, xs.map((x, i) => [x, 1.452, CREEL_Z[i % 3]])));
  add2(rail, 'ring', bolts(xs.flatMap((x) => [-0.0275, 0.0275].map((d) => [x + d, 0.002, SPINDLE_Z + 0.013])), { face: 'y', r: 0.0026 }));
  add2(spindles, 'spindle', new Copies(new THREE.CylinderGeometry(0.0175, 0.0175, 0.008, 6), mat.darkSteel, xs.map((x) => [x, RAIL_TOP - 0.02, SPINDLE_Z])), new Copies(new THREE.CylinderGeometry(0.0035, 0.0035, 0.014, 10).rotateX(Math.PI / 2), mat.brass, xs.map((x) => [x - 0.02, RAIL_TOP - 0.03, SPINDLE_Z + 0.05])));
  add2(spindles, 'tape', new Copies(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 20), mat.black, xs.slice(0, -1).map((x) => [x + PITCH / 2, RAIL_TOP + 0.0355, SPINDLE_Z - 0.0205])));
  add2(suction, 'suction', bolts(xs.slice(0, -1).map((x) => [x + PITCH / 2, 0.935, 0.2125]), { r: 0.003 }));

  // ---------- strands ----------
  const rovingMat = new THREE.MeshStandardMaterial({ map: twistTexture('#f7f1e3', '#dccfae'), roughness: 1 });
  rovingMat.map.repeat.y = 60;
  const yarnMat = new THREE.MeshStandardMaterial({ map: twistTexture(), roughness: 0.9 });
  const BANDS = 260, normalTwist = f.twist;
  yarnMat.map.repeat.y = BANDS;
  const ROV_PTS = 28, STRAIGHT = 8, BALLOON = 34, WIND = 8;
  const rovStrands = xs.map(() => new Strand({ points: ROV_PTS, material: rovingMat }));
  const yarns = xs.map(() => new Strand({ points: STRAIGHT + BALLOON + WIND, sides: 6, material: yarnMat }));
  tag('creel', ...rovStrands);
  tag('yarn', ...yarns);

  group.add(creel, draft, suction, lappet, bcr, seps, rail, spindles, tubes, cops, ...rovStrands, ...yarns);

  // ---------- state ----------
  const phase = xs.map((_, i) => (i * 2.399) % (Math.PI * 2));
  const off = { creel: 0, draft: 0, lappet: 0, bcr: 0, spindle: 0 };
  let spin = 0, trav = 0, stroke = 0, wander = 0, copP = -1, shape = null, windR = COP.R, railY = 0.65, lagShown = 1, spread = 1;
  const roll = { front: 0, middle: 0, back: 0 };

  const v = Array.from({ length: 6 }, () => new THREE.Vector3());
  const inv = new THREE.Matrix4(), apexL = new THREE.Vector3(), apexW = new THREE.Vector3();
  const path = Array.from({ length: STRAIGHT + BALLOON + WIND }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map(() => new THREE.Vector3()), false, 'centripetal');

  // Point on the strand, s metres past the back nip, in drafting coordinates
  function fibrePoint(out, x, s, lat, h) {
    if (s <= BACK) {
      const k = clamp(s / BACK, 0, 1);
      return out.set(x + lat * lerp(0.0028, HALF, k), h * lerp(0.0012, 0.00015, Math.sqrt(k)), s - BACK);
    }
    const d = Math.min(APEX, s - BACK);
    past(out, d);
    out.x = x + lat * HALF * (1 - d / APEX);
    return out;
  }

  // d metres past the nip: over the bottom front roller, then straight to the lappet
  let wrap = 0;
  function past(out, d) {
    const a = Math.min(wrap, d / R_BOT), rest = d - a * R_BOT;
    return out.set(0, R_BOT * (Math.cos(a) - 1) - rest * Math.sin(a) + 0.0002, R_BOT * Math.sin(a) + rest * Math.cos(a));
  }

  // Run at the experiment's count, twist and speed, or at the normal ones (null)
  function setTrial(next) {
    trial = next;
    const m = { ...data.model, ...next }, broken = !!next?.broken;
    f = figures(m);
    rpmNow = m.spindleRpm;
    finer = Math.sqrt(data.model.countNe / m.countNe); // yarn width goes with the root of its weight
    [f.back, f.middle, f.delivery].forEach((v, i) => { fibres.nips[i].v = v; });
    yarnMat.map.repeat.y = BANDS * (f.twist / normalTwist);
    for (const y of yarns) y.visible = !broken;
    webs.visible = !broken;
    for (const c of [lampMat.color, lampMat.emissive]) c.set(broken ? '#ff4a3a' : '#36d27f');
  }

  function update(dt, st) {
    if ((st.trial ?? null) !== trial) setTrial(st.trial ?? null);
    const t = st.running ? dt * st.speed : 0;
    const TAU = Math.PI * 2, rps = rpmNow / 60;

    // cop and ring rail
    if (Math.abs(st.cop - copP) > 0.004 || !shape) {
      copP = st.cop;
      shape = copShape(copP);
      cops.geometry.dispose();
      cops.geometry = lathe(shape.profile, 48);
      const uvs = cops.geometry.attributes.uv, ps = cops.geometry.attributes.position;
      for (let i = 0; i < uvs.count; i++) uvs.setY(i, ps.getY(i) * 60);
    }
    if (st.running) stroke = (stroke + dt / (st.reducedMotion ? 24 : 10)) % 1;
    const u = stroke < 0.7 ? stroke / 0.7 : (1 - stroke) / 0.3; // slow up, fast down
    const travY = shape.h + 0.001 + u * (COP.chase - 0.002);
    windR = shape.radiusAt(travY);
    railY = travY - FLANGE_H;
    rail.position.y = railY;

    // rotation: clockwise seen from above is negative about +Y; this gives Z twist
    lagShown = st.lagX ? 20 : 1;
    spin = (spin - TAU * rps * t) % TAU;
    trav = (trav - TAU * (rps - (f.lagAt(windR) / 60) * lagShown) * t) % TAU;
    const sp = (i) => spin + phase[i], tr = (i) => trav + phase[i];
    for (const c of turning) c.place(sp);
    tubes.place(sp);
    cops.place(sp);
    travellers.place(tr);
    travProxy.position.set(xs[HERO] + FLANGE * Math.cos(tr(HERO)), FLANGE_H, SPINDLE_Z - FLANGE * Math.sin(tr(HERO)));
    tapeTex.offset.y = (tapeTex.offset.y + f.tape * t * tapeTex.repeat.y) % 1;

    system.run(t, { back: f.back, middle: f.middle, front: f.delivery });
    roll.back += t;
    const turnRov = -(roll.back * f.back) / 0.062;
    for (const r of rovings) r.place((i) => turnRov + i);
    rovingMat.map.offset.y = (rovingMat.map.offset.y - f.back * t * 60) % 1;
    yarnMat.map.offset.y = (yarnMat.map.offset.y - f.delivery * t * yarnMat.map.repeat.y) % 1;
    wander += t * 0.4;
    const tx = 0.002 * Math.sin(wander);
    guide.position.x = tx;

    // layout after the explode slider
    draft.position.copy(NIP).y += off.draft;
    draft.updateMatrix();
    inv.copy(draft.matrix).invert();
    const ly = LAPPET_Y + off.lappet;
    v[0].set(0, ly, SPINDLE_Z).applyMatrix4(inv);
    wrap = Math.max(0, Math.atan2(v[0].z, v[0].y + R_BOT) - Math.acos(R_BOT / Math.hypot(v[0].z, v[0].y + R_BOT)));
    past(apexL, APEX);
    apexW.copy(apexL).applyMatrix4(draft.matrix);

    // fibres and spinning triangle
    fibres.advance(t);
    fibres.lay((o, s, seed) => fibrePoint(o, xs[strandOf(seed.i)] + tx, s, seed.lat, seed.h), st.process === 'combed' ? 0.2 : 0.55);
    const wp = webs.geometry.attributes.position;
    xs.forEach((x, i) => {
      for (let j = 0; j < ROWS; j++) {
        const k = j / (ROWS - 1), w = HALF * (1 - k) + 0.0002;
        past(v[0], APEX * k);
        wp.setXYZ((i * ROWS + j) * 2, x + tx - w, v[0].y, v[0].z);
        wp.setXYZ((i * ROWS + j) * 2 + 1, x + tx + w, v[0].y, v[0].z);
      }
    });
    wp.needsUpdate = true;

    // roving: bobbin, rod, guide, back nip
    xs.forEach((x, i) => {
      const [p0, p1, p2, p3, p4] = curve.points, cz = CREEL_Z[i % 3];
      p0.set(x + 0.02, 1.6 + off.creel, cz - 0.0585);
      p1.set(x + 0.006, 1.47 + off.creel, lerp(cz - 0.058, 0.166, 0.45));
      p2.set(x, 1.36 + off.creel, 0.1665);
      p3.set(x + tx, 0, -0.15).applyMatrix4(draft.matrix);
      p4.set(x + tx, 0, -BACK).applyMatrix4(draft.matrix);
      curve.updateArcLengths();
      const pts = path.slice(0, ROV_PTS);
      pts.forEach((p, k) => curve.getPoint(k / (ROV_PTS - 1), p));
      rovStrands[i].set(pts, 0.0022);
    });

    // yarn: triangle, lappet, control ring, traveller, cop
    const ringY = travY + 0.0014;
    const by = lerp(ringY, ly, 0.45);
    bcr.position.y = by + off.bcr;
    const bcrY = bcr.position.y;
    const yarnR = 0.00055 * finer;
    xs.forEach((x, i) => {
      let k = 0;
      for (let j = 0; j < STRAIGHT; j++, k++) path[k].lerpVectors(v[0].set(x + tx, apexW.y, apexW.z), v[1].set(x, ly, SPINDLE_Z), j / STRAIGHT);
      const a0 = tr(i);
      for (let j = 0; j < BALLOON; j++, k++) {
        const w = j / (BALLOON - 1), y = lerp(ly, ringY, w);
        const up = y > bcrY, seg = up ? (ly - y) / (ly - bcrY) : (bcrY - y) / (bcrY - ringY);
        const lobe = Math.min(0.0075, (up ? ly - bcrY : bcrY - ringY) * 0.09) * Math.sin(Math.PI * seg);
        const r = (up ? lerp(0.0012, 0.0236, seg) : lerp(0.0236, YARN_R, seg)) + lobe;
        const a = a0 + 0.25 * Math.sin(Math.PI * w); // air drag holds the middle back
        path[k].set(x + r * Math.cos(a), y, SPINDLE_Z - r * Math.sin(a));
      }
      // The cop leads the traveller, so the yarn meets it further round, along a tangent
      const reach = Math.acos(Math.min(1, windR / YARN_R));
      const r1 = windR + yarnR * 0.6;
      v[0].copy(path[k - 1]);
      v[1].set(x + r1 * Math.cos(a0 - reach), travY, SPINDLE_Z - r1 * Math.sin(a0 - reach));
      for (let j = 1; j <= WIND; j++, k++) {
        if (j <= 4) path[k].lerpVectors(v[0], v[1], j / 4);
        else { const a = a0 - reach - (j - 4) * 0.22; path[k].set(x + r1 * Math.cos(a), travY, SPINDLE_Z - r1 * Math.sin(a)); }
      }
      yarns[i].set(path, yarnR);
    });
  }

  // a: open the machine. e: spread the parts, top to bottom.
  function setCut(a, e) {
    spread = e;
    Object.assign(off, { creel: 0.26 * e, draft: 0.12 * e, lappet: 0.05 * e, bcr: 0.012 * e, spindle: -0.11 * e });
    cover.material.opacity = 1 - a;
    cover.visible = a < 0.98;
    cover.position.z = 0.37 + a * 0.2;
    creel.position.y = off.creel;
    suction.position.y = 0.07 * e;
    lappet.position.y = off.lappet;
    seps.position.z = -0.1 * e;
    spindles.position.y = off.spindle;
    pressed.position.y = 0.024 * e;
    arms.position.y = 0.06 * e;
  }
  setCut(0, 0);

  const hx = xs[HERO];
  const view = (dx, py, pz, ty, tz, track = false) => ({ pos: new THREE.Vector3(hx + dx, py, pz), target: new THREE.Vector3(hx, ty, tz), track });
  const views = {
    section: () => { const w = view(0.95, 1.35, 2.0, 1.18 + 0.08 * spread, 0.2); w.target.x -= 0.12; w.wide = 0.6; return w; },
    drafting: () => view(0.19, 1.1 + off.draft, 0.33, 1.032 + off.draft, 0.212),
    // From below: the top roller hides it otherwise
    triangle: () => view(0.012, 0.95 + off.draft, 0.299, 0.996 + off.draft, 0.253),
    balloon: () => view(0.2, 0.83, 0.68, 0.765, SPINDLE_Z),
    ring: () => view(0.045, railY + 0.055, SPINDLE_Z + 0.085, railY + 0.008, SPINDLE_Z, true),
    cop: () => view(0.16, 0.8, 0.62, 0.71, SPINDLE_Z),
    drive: () => view(0.2, 0.68 + off.spindle, 0.12, 0.585 + off.spindle, SPINDLE_Z),
  };
  const partView = {
    creel: 'section', guide: 'drafting', back: 'drafting', middle: 'drafting', front: 'drafting', arm: 'drafting', suction: 'drafting',
    triangle: 'triangle', lappet: 'balloon', yarn: 'balloon', bcr: 'balloon', separator: 'balloon', ring: 'ring', traveller: 'ring',
    rail: 'ring', spindle: 'cop', tape: 'drive', cop: 'cop', brake: 'cop', sensor: 'cop',
  };

  // Where each part's name points. d: a point in drafting coordinates.
  const d = (o, x, y, z) => o.set(x, y, z).applyMatrix4(draft.matrix);
  const anchors = {
    creel: (o) => o.set(hx, 1.66 + off.creel, 0.5),
    guide: (o) => d(o, hx + guide.position.x, 0.004, -0.15),
    back: (o) => d(o, hx + 0.014, R_TOP + pressed.position.y, -BACK),
    middle: (o) => d(o, hx + 0.016, 0.014 + pressed.position.y, -0.03),
    front: (o) => d(o, hx + 0.014, R_TOP + pressed.position.y, 0),
    arm: (o) => d(o, armX[2][0], 0.052 + arms.position.y, -0.08),
    suction: (o) => o.set(hx, 0.953 + suction.position.y, 0.226),
    triangle: (o) => o.copy(apexL).multiplyScalar(0.55).setX(hx).applyMatrix4(draft.matrix),
    lappet: (o) => o.set(hx, LAPPET_Y + off.lappet, SPINDLE_Z),
    yarn: (o) => o.set(hx, lerp(LAPPET_Y + off.lappet, railY, 0.2), SPINDLE_Z),
    bcr: (o) => o.set(hx + 0.0252, bcr.position.y, SPINDLE_Z),
    separator: (o) => o.set(armX[2][0], 0.79, SPINDLE_Z + seps.position.z + 0.035),
    ring: (o) => o.set(hx + 0.0235, railY + 0.002, SPINDLE_Z),
    traveller: (o) => o.copy(travProxy.position).setY(railY + FLANGE_H),
    rail: (o) => o.set(hx + 0.031, railY - 0.002, SPINDLE_Z + 0.03),
    spindle: (o) => o.set(hx + 0.008, RAIL_TOP + 0.014 + off.spindle, SPINDLE_Z),
    tape: (o) => o.set(hx + 0.07, RAIL_TOP + 0.0355 + off.spindle, tape.position.z),
    cop: (o) => o.set(hx + 0.014, COP.y0 + 0.024, SPINDLE_Z),
    brake: (o) => o.set(hx, RAIL_TOP - 0.03 + off.spindle, SPINDLE_Z + 0.054),
    sensor: (o) => o.set(hx + 0.022, RAIL_TOP - 0.009 + off.spindle, SPINDLE_Z + 0.048),
  };
  const viewParts = {
    section: ['creel', 'guide', 'arm', 'front', 'suction', 'lappet', 'yarn', 'ring', 'cop', 'spindle'],
    drafting: ['guide', 'back', 'middle', 'front', 'arm', 'suction'],
    triangle: ['front', 'triangle'],
    balloon: ['lappet', 'yarn', 'bcr', 'separator', 'ring', 'cop'],
    ring: ['ring', 'traveller', 'rail'],
    cop: ['cop', 'bcr', 'rail', 'spindle', 'brake', 'sensor'],
    drive: ['tape', 'spindle', 'rail'],
  };
  // The traveller circles the ring; its name keeps still
  const homes = { traveller: (o) => o.set(hx - 0.01, railY + FLANGE_H, SPINDLE_Z + FLANGE) };

  // Real speed now, and the speed as shown on screen
  function readouts(st) {
    const lag = f.lagAt(windR), s = rpmNow;
    const k = st.running ? st.speed : 0;
    const rpm = (label, real, shown = real) => ({ label, real: `${real < 100 ? real.toFixed(1) : Math.round(real).toLocaleString('en')} rpm`, shown: `${(shown * k).toFixed(shown * k < 1 ? 2 : 1)} rpm` });
    return [
      rpm('Spindle and cop', s),
      rpm('Traveller', s - lag, s - lag * lagShown),
      rpm('Traveller lag', lag, lag * lagShown),
      rpm('Front rollers', f.frontRpm),
      rpm('Middle rollers', f.middleRpm),
      rpm('Back rollers', f.backRpm),
      { label: 'Yarn delivery', real: `${(f.delivery * 60).toFixed(1)} m/min`, shown: `${(f.delivery * k * 1000).toFixed(1)} mm/s` },
    ];
  }

  return {
    group, update, setCut, views, partView, viewParts, anchors, homes, readouts, trackY: () => railY,
    thin: new Set(['traveller', 'yarn', 'triangle', 'lappet', 'bcr', 'sensor', 'brake']),
  };
}
