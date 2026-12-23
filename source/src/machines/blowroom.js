// Blowroom line: geometry and animation only. Text and figures live in data/blowroom.json.
// Metres. The cotton travels along +X. Machine sizes follow the drawings in the Rieter VARIOline brochure.
import * as THREE from 'three';
import {
  arc, bale, BALE, barTexture, bearing, BeltDrive, beltGeometry, bolts, box, casing, Copies, Cover, duct, ductCurve, emergencyStop, Gauge, hose, mat,
  motor, plate, rbox, rollerGeometry, rough, screen, sensorHead, signalLamp, tag, TAU, toothedGeometry, track, tuftGeometry,
} from '../core/parts.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Where each machine stands along the line: middle x, width, height, depth
const A49 = { x: -3.05, w: 0.9, h: 1.95, d: 0.8 };
const B12 = { x: -1.19, w: 2.227, h: 2.02, d: 1.04, y: 1.24, r: 0.375 };   // pin roller Ø 750
const FAN = { x: 0.62, y: 0.62 };
const MIX = { x: 5.7, w: 8.895, h: 4.1, d: 2.114, z: 1.8 };                // working width 1.8
const A79 = { x: 11.22, w: 1.548, h: 4.5, d: 1.514, r: 0.16, y: 1.12 };    // opening roller Ø 320
const RMOD = { x: 8.5, y: 0.98, r: 0.2 };
const RAIL = { from: -12, to: -3.55, left: -11.3, right: -4.45 };

// Mixer: eight shafts, each turning through 90° into one layer on the belt
const SHAFT = { x0: 1.55, pitch: 0.52, w: 0.48, y0: 0.42, layer: 0.17 };
const LAT = { x0: 6.75, y0: 0.55, x1: 7.35, y1: 3.2, r: 0.12 };
const latX = (y) => LAT.x0 + ((y - LAT.y0) * (LAT.x1 - LAT.x0)) / (LAT.y1 - LAT.y0);
const TINTS = ['#fffaf0', '#f1dfb8', '#ffffff', '#e2d2ac', '#faefd8', '#dcdad2', '#fbe7bd', '#eee9dc'];

// Air ducts between the machines
const PIPE = {
  lift: ductCurve([[-3.55, 0.2, 0], [-3.25, 0.2, 0], [-3.25, 1.15, 0], [-2.88, 1.5, 0], [-2.88, 2.35, 0], [-2.06, 2.35, 0], [-2.06, 1.75, 0]], 0.22),
  toFan: ductCurve([[-0.32, 1.7, 0], [-0.32, 2.45, 0], [0.12, 2.45, 0], [0.12, FAN.y, 0], [FAN.x, FAN.y, 0]], 0.22),
  toMixer: ductCurve([[FAN.x, FAN.y + 0.25, 0], [1.02, FAN.y + 0.25, 0], [1.02, 3.86, 0], [1.6, 3.86, 0]], 0.25),
  toStore: ductCurve([[8.75, 0.95, 0], [9.5, 0.95, 0], [9.5, 4.42, 0], [10.85, 4.42, 0]], 0.28),
  toCard: ductCurve([[11.45, 0.98, 0], [12.12, 0.98, 0], [12.12, 4.95, 0], [14.75, 4.95, 0], [14.75, 3.7, 0]], 0.3),
  waste: ductCurve([[-1.19, 0.2, -0.75], [-1.19, 0.2, -1.35], [12.5, 0.2, -1.35], [12.5, 4.9, -1.35], [12.5, 4.9, -7.3]], 0.25),
};
const PIPE_R = 0.15;

let opener = null; // the bale opener belongs to the exterior, and keeps moving when the line is opened

function createOpener() {
  const g = new THREE.Group(), tower = new THREE.Group(), arm = new THREE.Group(), hood = new Cover([0, 0.75, 0]);
  const len = RAIL.to - RAIL.from, mx = (RAIL.from + RAIL.to) / 2;
  g.add(tag('channel', rbox(len, 0.3, 0.46, mat.paintDark, mx, 0.17, 0)), box(len, 0.012, 0.36, mat.black, mx, 0.326, 0));
  for (const z of [-0.42, 0.42]) g.add(box(len, 0.06, 0.05, mat.steel, mx, 0.05, z), box(len, 0.05, 0.03, mat.steel, mx, 0.1, z));
  // Bales: the front lay-down is being worked, the back one is waiting with its straps on
  const b = bale(), front = [], back = [];
  for (let i = 0; i < 13; i++) for (const z of [1.02, 1.79]) { front.push([-11.36 + i * 0.585, 0, z]); back.push([-11.36 + i * 0.585, 0, -z]); }
  const work = new Copies(b.body, mat.fluff, front), wait = new Copies(b.body, mat.fluff, back), c = new THREE.Color();
  for (const m of [work, wait]) front.forEach((_, i) => m.setColorAt(i, c.set(TINTS[(i * 5 + (m === wait ? 3 : 0)) % 8])));
  const straps = new Copies(b.strap, mat.plastic, back.flatMap(([x, y, z]) => [0.22, 0.54, 0.86, 1.18].map((h) => [x, y + h, z])));
  tag('bales', work, wait, straps);
  g.add(work, wait, straps, rbox(8, 0.03, 1.62, mat.darkSteel, -7.85, 0.012, 1.4), rbox(8, 0.03, 1.62, mat.darkSteel, -7.85, 0.012, -1.4));

  // Tower with control strip, rail wheels and the safety scanner at its foot
  tower.add(
    rbox(1.25, 0.2, 1.05, mat.paintDark, 0, 0.45, 0), rbox(0.92, 2.36, 0.78, mat.paint, 0, 1.73, 0, 0.05), box(0.36, 2.0, 0.012, mat.black, 0, 1.78, 0.394),
    box(0.93, 0.09, 0.79, mat.accent, 0, 2.72, 0), rbox(0.14, 0.12, 0.1, mat.yellow, 0.5, 0.63, 0.45), rbox(0.14, 0.12, 0.1, mat.yellow, -0.5, 0.63, 0.45),
    signalLamp(0.3, 2.91, 0));
  const wheel = new THREE.CylinderGeometry(0.085, 0.085, 0.05, 20).rotateX(Math.PI / 2);
  const wheels = new Copies(wheel, mat.darkSteel, [[-0.48, 0.21, 0.42], [0.48, 0.21, 0.42], [-0.48, 0.21, -0.42], [0.48, 0.21, -0.42]]);
  tower.add(wheels);
  tag('tower', tower);
  // Arm: a hood over the take-off roller. Its underside is open.
  hood.add(rbox(0.8, 0.44, 1.78, mat.paint, 0, 0.42, 1.36, 0.05), rbox(0.82, 0.06, 1.8, mat.accent, 0, 0.23, 1.36, 0.02), emergencyStop(0.2, 0.44, 2.26));
  arm.add(hood, box(0.34, 0.3, 0.2, mat.darkSteel, 0, 0.42, 0.44));
  tag('takeoff', arm);
  tower.add(arm);
  // Cable chain beside the channel, bolts, arm hose, warning sign
  g.add(new Copies(new THREE.BoxGeometry(0.05, 0.045, 0.07), mat.black, Array.from({ length: 118 }, (_, i) => [RAIL.from + 0.2 + i * 0.07, 0.36, -0.29])), bolts([-1, 1].flatMap((s) => Array.from({ length: 17 }, (_, i) => [RAIL.from + 0.25 + i * 0.5, 0.075, s * 0.46])), { r: 0.012 }));
  const sign = plate('hand', '', 0.22, 0.11);
  sign.position.set(-0.32, 2.2, 0.396);
  tower.add(sign, bolts([-0.43, 0.43].flatMap((x) => [0.75, 1.4, 2.05, 2.6].map((y) => [x, y, 0.394])), { r: 0.011 }));
  arm.add(hose([[0.3, 0.62, 0.36], [0.34, 0.85, 0.5], [0.3, 0.7, 0.9]], 0.02));
  const desk = screen('UNIfloc');
  desk.position.set(-12.05, 1.2, 0.62);
  g.add(tower, rbox(0.34, 1.1, 0.24, mat.paintDark, -12.05, 0.55, 0.5), desk);

  const o = { group: g, tower, arm, hood, work, x: -8, dir: 1, level: 0.75, armY: 1 };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), s = V();
  o.move = (dt, level) => {
    o.x += o.dir * dt;
    if (o.x > RAIL.right) { o.x = RAIL.right; o.dir = -1; }
    if (o.x < RAIL.left) { o.x = RAIL.left; o.dir = 1; }
    o.level += (level - o.level) * 0.12;
    tower.position.x = o.x;
    wheels.place((i) => -o.x / 0.085 + i, 0, 'z');
    // Bales already passed on this run stand one bite lower
    const h = lerp(0.12, BALE.h - 0.03, o.level);
    o.armY = h - 0.03;
    arm.position.y = o.armY;
    front.forEach(([x, , z], i) => {
      const done = (o.x - x) * o.dir > 0 ? 0 : 0.035;
      work.setMatrixAt(i, m.compose(p.set(x, 0, z), q, s.set(1, (h + done) / BALE.h, 1)));
    });
    work.instanceMatrix.needsUpdate = true;
  };
  o.move(0, 0.75);
  return o;
}

export function createExterior() {
  const group = new THREE.Group(), covers = [];
  opener = createOpener();
  const add = (o) => { const c = casing(o); group.add(c.shell, c.front); covers.push(c.front); return c; };
  add({ ...A49, doors: 1 });
  add({ ...B12, y: 0, doors: 3, window: true });
  add({ ...MIX, z: 0, doors: 9, window: true, fill: [0.5, 0.75, 0.35, 0.9, 0.6, 0, 0, 0, 0] });
  add({ ...A79, y: 0, doors: 1, window: true, fill: [0.7] });
  // Transport fan
  const fan = new THREE.Group(), lid = new Cover([0, 0, 0.45]);
  fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 40, 1, true).rotateX(Math.PI / 2), mat.mesh), new THREE.Mesh(new THREE.CircleGeometry(0.4, 40).translate(0, 0, -0.15), mat.mesh),
    new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 24).rotateX(Math.PI / 2).translate(0, 0, -0.34), mat.paintDark), box(0.5, 0.24, 0.5, mat.paintDark, 0, -0.5, -0.05));
  lid.add(new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.03, 40).rotateX(Math.PI / 2).translate(0, 0, 0.16), mat.paint), new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 32).translate(0, 0, 0.18), mat.darkSteel));
  covers.push(lid);
  fan.position.set(FAN.x, FAN.y, 0);
  fan.add(lid);
  tag('fan', fan);
  // Ducts turn to glass when the line is opened, so the tufts can be seen
  const air = mat.duct.clone();
  const pipes = ['lift', 'toFan', 'toMixer', 'toStore', 'toCard'].map((k) => duct(PIPE[k], PIPE_R, air));
  tag('duct', ...pipes);
  const waste = tag('waste', duct(PIPE.waste, 0.1, mat.darkSteel));
  const desk = screen('UNIcontrol', 0.4, 0.25);
  desk.position.set(9.62, 1.55, MIX.d / 2 + 0.04);
  group.add(opener.group, fan, ...pipes, waste, desk, emergencyStop(9.62, 1.25, MIX.d / 2 + 0.04), signalLamp(9.9, MIX.h + 0.02, 0.8), signalLamp(-0.4, B12.h, 0.35));
  return {
    group, pick: [opener.group, fan, ...pipes, waste],
    setOpen() {},
    setCut(a) {
      for (const c of covers) c.set(a);
      opener.hood.set(a);
      air.transparent = a > 0.01;
      air.opacity = 1 - 0.76 * a;
      air.depthWrite = a < 0.5;
      air.needsUpdate = true;
      desk.visible = a < 0.5;
    },
    update(dt, openId) { if (openId !== 'blowroom') opener.move(opener.dir ? dt * 0.35 : 0, 0.75); },
  };
}

export function figures(m) {
  const rps = (rpm) => (rpm / 60) * TAU;
  return {
    drum: rps(m.clearerRpm), mix: rps(m.mixingRpm), strip: rps(m.takeoffRpm), lattice: m.latticeMpm / 60, belt: m.beltMpm / 60,
    fine: rps(m.assumedCleanerRpm), take: rps(m.assumedOpenerRpm), drumSpeed: (m.clearerRpm / 60) * Math.PI * m.clearerMm * 0.001,
  };
}
export const calculated = (m) => ({ drumSpeed: `${figures(m).drumSpeed.toFixed(1)} m/s`, fillTime: `about ${Math.round((m.storeKg / m.lineKgH) * 60 * 60)} seconds` });

export async function createInternals({ data }) {
  const f = figures(data.model);
  const group = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const cyl = (r, len, m, axis = 'z') => new THREE.Mesh(rollerGeometry({ r, len, axis }), m);

  // ---------- UNIfloc: take-off roller, 13 tilted discs of 24 double teeth ----------
  const take = new THREE.Group(), DISC = 13, takeR = 0.15;
  const disc = toothedGeometry({ r: takeR, len: 0.012, teeth: 24, depth: 0.035, lean: 0, bore: 0.03 });
  const discs = new THREE.InstancedMesh(disc, mat.steel, DISC);
  discs.frustumCulled = false;
  const discAt = Array.from({ length: DISC }, (_, i) => 0.62 + (i * 1.5) / (DISC - 1));
  add(take, 'takeoff', discs, cyl(0.032, 1.72, mat.darkSteel).translateZ(1.37));
  const press = new Copies(rollerGeometry({ r: 0.055, len: 1.6, axis: 'z' }), mat.darkSteel, [[-0.29, 0.04, 1.37], [0.29, 0.04, 1.37]]);
  const combs = new Copies(new THREE.BoxGeometry(0.5, 0.025, 0.02), mat.steel, discAt.slice(1).map((z) => [0, 0.17, z - 0.0625]));
  add(take, 'takeoff', press, combs);
  take.position.y = 0.07;

  // ---------- A 49: sharp bend, magnets, box for heavy pieces ----------
  const heavy = new THREE.Group();
  heavy.add(
    rbox(0.5, 0.34, 0.55, mat.paintDark, A49.x - 0.1, 0.28, 0.02), box(0.44, 0.02, 0.5, mat.black, A49.x - 0.1, 0.455, 0.02),
    ...[0.72, 0.92, 1.12].map((y) => rbox(0.05, 0.13, 0.34, mat.red, A49.x - 0.02, y, 0, 0.01)));
  const junk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 6), mat.darkSteel, 7);
  heavy.add(junk);
  tag('heavy', heavy);

  // ---------- UNIclean B 12: pin roller over an adjustable grid ----------
  const drum = new THREE.Group(), base = new THREE.Group();
  drum.position.set(B12.x, B12.y, 0);
  const pins = [];
  for (let i = 0; i < 17; i++) for (let j = 0; j < 8; j++) pins.push([(i / 16 - 0.5) * 1.92, (j / 8) * TAU + (i % 2) * (TAU / 16)]);
  const hook = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0065, 0.011, 0.185, 7).translate(0, 0.285, 0), mat.steel, pins.length * 2);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = V(1, 0, 0), one = V(1, 1, 1);
    pins.forEach(([x, a], i) => [-0.02, 0.02].forEach((dx, k) => hook.setMatrixAt(i * 2 + k, m.compose(V(x + dx, 0, 0), q.setFromAxisAngle(ax, a), one)))); // double hooks
  }
  add(drum, 'drum', cyl(0.2, 2.02, mat.paint, 'x'), cyl(0.045, 2.16, mat.darkSteel, 'x'), hook, new Copies(rollerGeometry({ r: 0.215, len: 0.02 }), mat.darkSteel, [[-1.0, 0, 0], [1.0, 0, 0]]));
  const BARS = 23, barAngle = (i) => (198 + (i * 144) / (BARS - 1)) * DEG; // measured from +Z towards +Y
  const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.019, 0.019, 2.04, 3).rotateZ(Math.PI / 2), mat.steel, BARS);
  const sheet = (w, h, x, y, z, rx, m = mat.mesh) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); s.position.set(x, y, z); s.rotation.x = rx; return s; };
  const vanes = new Copies(new THREE.TorusGeometry(0.425, 0.007, 6, 28, Math.PI).rotateY(Math.PI / 2 - 0.22), mat.darkSteel, [0, 1, 2, 3, 4].map((i) => [B12.x - 0.68 + i * 0.36, B12.y, 0]));
  add(base, 'grid', bars);
  add(base, 'drum', vanes);
  const lock = new Copies(toothedGeometry({ r: 0.1, len: 1.9, teeth: 6, depth: 0.072 }).rotateY(Math.PI / 2), mat.darkSteel, [[B12.x, 0.24, 0]]);
  add(base, 'airlock', lock, sheet(2.1, 0.55, B12.x, 0.52, 0.27, 0.62, mat.glass), sheet(2.1, 0.55, B12.x, 0.52, -0.27, -0.62));
  group.add(base, drum);

  // ---------- transport fan ----------
  const impeller = new THREE.Group();
  impeller.position.set(FAN.x, FAN.y, 0);
  impeller.add(new THREE.Mesh(toothedGeometry({ r: 0.34, len: 0.2, teeth: 10, depth: 0.22, lean: -1 }), mat.steel), cyl(0.09, 0.24, mat.darkSteel));
  tag('fan', impeller);
  group.add(impeller);

  // ---------- UNImix B 76 ----------
  const mixer = new THREE.Group();
  const tops = [2.55, 3.0, 2.2, 2.85, 1.95, 2.7, 3.15, 2.4];
  const heaps = [];
  for (let i = 0; i < 8; i++) {
    const a = SHAFT.x0 + SHAFT.pitch * i, b = a + SHAFT.w, y = SHAFT.y0 + SHAFT.layer * i, t = SHAFT.layer - 0.014, end = latX(y + t / 2) - LAT.r - 0.05;
    const s = new THREE.Shape([
      [a, tops[i]], ...arc(a + 0.34, y + 0.34, 0.34, Math.PI, Math.PI * 1.5, 8), [end, y], [end + 0.03, y + t], ...arc(b + 0.14, y + t + 0.14, 0.14, Math.PI * 1.5, Math.PI, 6), [b, tops[i]],
    ].map(([x, h]) => new THREE.Vector2(x, h)));
    const m = mat.fluff.clone();
    m.color.set(TINTS[i]);
    add(mixer, 'shafts', new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: MIX.z, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -MIX.z / 2), m));
    for (let k = 0; k < 26; k++) heaps.push([a + 0.03 + Math.random() * (SHAFT.w - 0.06), tops[i] + Math.random() * 0.05, (k / 25 - 0.5) * (MIX.z - 0.1), i]);
    if (i) add(mixer, 'shafts', box(0.012, 3.55 - (y + 0.4), MIX.z + 0.06, mat.steel, a - 0.02, (3.55 + y + 0.4) / 2, 0));
    // Flap over each shaft; the open one is being filled
    add(mixer, 'shafts', box(SHAFT.w * 0.9, 0.014, MIX.z, mat.darkSteel, a + SHAFT.w / 2, 3.58, 0));
  }
  const flaps = mixer.children.filter((o) => o.geometry.type === 'BoxGeometry' && o.position.y > 3.57);
  const heap = new THREE.InstancedMesh(tuftGeometry(0.075), mat.cotton, heaps.length), col = new THREE.Color(), hm = new THREE.Matrix4();
  heaps.forEach(([x, y, z, i], k) => { heap.setMatrixAt(k, hm.makeRotationY(k).setPosition(x, y, z)); heap.setColorAt(k, col.set(TINTS[i])); });
  add(mixer, 'shafts', heap);
  const beltMat = new THREE.MeshStandardMaterial({ map: barTexture('#39444b', '#5d6b74'), roughness: 0.9, side: THREE.DoubleSide });
  beltMat.map.repeat.y = 6;
  add(mixer, 'belt', new THREE.Mesh(beltGeometry({ c1: [0.32, 1.65], r1: 0.075, c2: [0.32, 6.42], r2: 0.075, width: MIX.z }).rotateY(Math.PI / 2), beltMat),
    new Copies(rollerGeometry({ r: 0.07, len: MIX.z, axis: 'z' }), mat.steel, [[1.65, 0.32, 0], [6.42, 0.32, 0]]));
  // Spiked lattice
  const lattice = new THREE.Group();
  const latMat = beltMat.clone();
  latMat.map = barTexture('#8a6a45', '#5f4629');
  latMat.map.repeat.y = 9;
  const slope = Math.atan2(LAT.y1 - LAT.y0, LAT.x1 - LAT.x0);
  const loop = track([...arc(LAT.x0, LAT.y0, LAT.r, slope - Math.PI / 2, slope - Math.PI * 1.5, 14), ...arc(LAT.x1, LAT.y1, LAT.r, slope + Math.PI / 2, slope - Math.PI / 2, 14)]);
  const ROWS = 44, ACROSS = 13;
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.007, 0.06, 6).translate(0, 0.03, 0), mat.steel, ROWS * ACROSS);
  spikes.frustumCulled = false;
  add(lattice, 'lattice', new THREE.Mesh(beltGeometry({ c1: [LAT.y0, LAT.x0], r1: LAT.r, c2: [LAT.y1, LAT.x1], r2: LAT.r, width: MIX.z }).rotateY(Math.PI / 2), latMat),
    spikes, new Copies(rollerGeometry({ r: LAT.r - 0.006, len: MIX.z, axis: 'z' }), mat.darkSteel, [[LAT.x0, LAT.y0, 0], [LAT.x1, LAT.y1, 0]]));
  // Mixing roller throws the excess back; take-off roller clears the far side
  const rolls = new THREE.Group();
  const spiked = (r, teeth, lean, len = MIX.z) => new THREE.Mesh(toothedGeometry({ r, len, teeth, depth: r * 0.32, lean, bore: 0.03 }), mat.darkSteel);
  const mixRoll = add(rolls, 'mixroll', spiked(0.17, 12, -1)), stripRoll = add(rolls, 'striproll', spiked(0.2, 14, 1));
  mixRoll.position.set(latX(2.85) - 0.32, 2.88, 0);
  stripRoll.position.set(latX(2.85) + 0.35, 2.85, 0);
  // Cleaning module: feed rollers, saw-tooth roller, mote knives
  const mod = new THREE.Group();
  const feedR = 0.06;
  const feedPair = (x, y, w, m) => [-1, 1].map((s) => { const r = new THREE.Mesh(rollerGeometry({ r: feedR, len: w, flutes: 14, axis: 'z' }), mat.flute); r.position.set(x + s * (feedR + 0.006), y, 0); m.push(r); return r; });
  const feeds = [];
  add(mod, 'module', ...feedPair(RMOD.x - 0.1, RMOD.y + RMOD.r + 0.09, MIX.z * 0.66, feeds));
  const modRoll = add(mod, 'module', new THREE.Mesh(toothedGeometry({ r: RMOD.r, len: MIX.z * 0.66, teeth: 40, depth: 0.018, lean: 1, holes: 6, bore: 0.03 }), mat.steel));
  modRoll.position.set(RMOD.x, RMOD.y, 0);
  const knives = (x, y, r, len, n, from, to) => { // blades set round the lower side of a roller
    const k = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.007, len), mat.steel, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = V(0, 0, 1);
    for (let i = 0; i < n; i++) {
      const a = (from + ((to - from) * i) / (n - 1)) * DEG;
      k.setMatrixAt(i, m.compose(V(x + Math.cos(a) * (r + 0.034), y + Math.sin(a) * (r + 0.034), 0), q.setFromAxisAngle(z, a + 0.5), V(1, 1, 1)));
    }
    return k;
  };
  add(mod, 'module', knives(RMOD.x, RMOD.y, RMOD.r, MIX.z * 0.66, 9, 195, 318));
  const flat = (w, h, x, y, rz, d) => { const s = box(w, 0.008, d, mat.mesh, x, y, 0); s.rotation.z = rz; return s; };
  add(mixer, 'module', flat(1.0, 0, 8.18, 2.02, -1.25, MIX.z * 0.7), flat(1.35, 0, 7.72, 1.95, -1.42, MIX.z * 0.7), flat(0.52, 0, 8.24, 0.5, -0.8, MIX.z * 0.7), flat(0.52, 0, 8.78, 0.5, 0.8, MIX.z * 0.7));
  const lock2 = add(mixer, 'airlock', new Copies(toothedGeometry({ r: 0.09, len: MIX.z * 0.68, teeth: 6, depth: 0.064 }), mat.darkSteel, [[RMOD.x, 0.25, 0]]));
  const cabinet = tag('module', rbox(0.4, 3.2, 1.3, mat.paintDark, 9.88, 1.7, -0.2));
  group.add(mixer, lattice, rolls, mod, cabinet);

  // ---------- UNIstore A 79 ----------
  const store = new THREE.Group(), fine = new THREE.Group(), sw = 1.2, cx = A79.x;
  const sieve = new THREE.Group();
  sieve.position.set(cx - 0.12, 3.92, 0);
  sieve.add(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, sw, 36, 14, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cdd5da', metalness: 0.6, roughness: 0.4, wireframe: true })), cyl(0.255, sw, mat.duct), cyl(0.04, sw + 0.16, mat.darkSteel));
  add(store, 'dust', sieve);
  add(store, 'store', box(0.02, 2.0, sw, mat.steel, cx - 0.3, 2.5, 0), box(0.02, 2.0, sw, mat.steel, cx + 0.3, 2.5, 0),
    new THREE.Mesh(rough(new THREE.BoxGeometry(0.56, 1.55, sw - 0.02, 10, 24, 18).translate(cx, 2.3, 0), 0.016, 18), mat.fluff));
  const fineFeeds = [], fy = A79.y + A79.r + 0.1;
  add(fine, 'feedrolls', ...feedPair(cx - 0.06, fy, sw, fineFeeds));
  const fineRoll = add(fine, 'finecleaner', new THREE.Mesh(toothedGeometry({ r: A79.r, len: sw, teeth: 44, depth: 0.012, lean: 1, holes: 5, bore: 0.025 }), mat.steel));
  fineRoll.position.set(cx, A79.y, 0);
  add(fine, 'finecleaner', knives(cx, A79.y, A79.r, sw, 7, 190, 300));
  const chute = (s) => { const p = box(0.34, 0.012, sw, mat.mesh, cx - 0.06 + s * 0.17, fy + 0.2, 0); p.rotation.z = s * 1.0; return p; };
  add(store, 'store', chute(1), chute(-1));
  add(store, 'airlock', flat(0.5, 0, cx - 0.3, 0.62, -0.85, sw), flat(0.5, 0, cx + 0.22, 0.62, 0.85, sw));
  const lock3 = add(store, 'airlock', new Copies(toothedGeometry({ r: 0.085, len: sw, teeth: 6, depth: 0.06 }), mat.darkSteel, [[cx - 0.04, 0.32, 0]]));
  group.add(store, fine, heavy, take);

  // ---------- drives, bearings, sensors ----------
  const drumBelt = new BeltDrive({ a: [0, B12.y], ra: 0.12, b: [-0.3, 0.5], rb: 0.05 });
  drumBelt.rotation.y = -Math.PI / 2;
  drumBelt.position.set(B12.x - 1.07, 0, 0);
  const drumMotor = motor({ r: 0.085, len: 0.24 });
  drumMotor.rotation.y = Math.PI / 2;
  drumMotor.position.set(B12.x - 0.93, 0.5, -0.3);
  add(base, 'drum', drumBelt, drumMotor);
  for (const s of [-1, 1]) { const b = bearing(0.045); b.rotation.y = (s * Math.PI) / 2; b.position.x = s * 1.03; add(drum, 'drum', b); }
  const face = MIX.z / 2 + 0.005;
  add(lattice, 'lattice', bearing(0.034, LAT.x0, LAT.y0, face), bearing(0.034, LAT.x1, LAT.y1, face));
  add(rolls, 'mixroll', bearing(0.028, mixRoll.position.x, mixRoll.position.y, face));
  add(rolls, 'striproll', bearing(0.028, stripRoll.position.x, stripRoll.position.y, face));
  add(mod, 'module', bearing(0.032, RMOD.x, RMOD.y, MIX.z * 0.33 + 0.004));
  const modMotor = motor({ r: 0.1, len: 0.28 });
  modMotor.position.set(9.15, 0.45, 0.35);
  add(mixer, 'module', modMotor);
  // One eye over each shaft tells the machine how full it is
  add(mixer, 'shafts', ...tops.map((_, i) => sensorHead(SHAFT.x0 + SHAFT.pitch * i + 0.05, 3.42, MIX.z / 2 - 0.06, 1.5)));
  add(fine, 'finecleaner', bearing(0.028, cx, A79.y, sw / 2 + 0.004));
  const fineMotor = motor({ r: 0.075, len: 0.2 }), dial = new Gauge('Pa', 0.075);
  fineMotor.position.set(cx + 0.42, 0.42, 0.3);
  dial.position.set(cx + 0.48, 1.75, 0.5);
  dial.set(0.42);
  add(store, 'finecleaner', fineMotor);
  add(store, 'dust', dial, sensorHead(cx - 0.36, 3.1, 0.35, 1.6), hose([[cx + 0.48, 1.84, 0.46], [cx + 0.5, 2.6, 0.4], [cx + 0.2, 3.9, 0.4]], 0.008));

  // ---------- tufts ----------
  const tuftG = tuftGeometry(1);
  const stream = (n, tint) => {
    const mesh = new THREE.InstancedMesh(tuftG, mat.cotton, n), seeds = [];
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.userData.noShade = true;
    for (let i = 0; i < n; i++) {
      seeds.push({ t: (i + Math.random()) / n, a: Math.random() * 2 - 1, b: Math.random() * 2 - 1, c: Math.random() * 2 - 1, s: 0.7 + Math.random() * 0.6, k: i % 8, turn: Math.random() * 6 });
      mesh.setColorAt(i, col.set(TINTS[tint(i)]));
    }
    group.add(mesh);
    return { mesh, seeds };
  };
  const first = stream(520, (i) => i % 8);                              // bale to mixer: one tint per shaft
  const second = stream(330, () => Math.floor(Math.random() * 8));      // lattice onwards: tints now mixed
  const third = stream(200, () => Math.floor(Math.random() * 8));       // store to card
  const TRASH = [110, 60, 45], dirt = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.016), mat.trash, 215);
  dirt.frustumCulled = false;
  dirt.raycast = () => {};
  dirt.userData.noShade = true;
  const grit = Array.from({ length: 215 }, () => ({ t: Math.random(), u: Math.random(), v: Math.random() * 2 - 1, r: Math.random() }));
  group.add(dirt);

  // A route is a list of legs: [share of the time, position at u, spread, size]
  const route = (legs) => {
    const sum = legs.reduce((s, l) => s + l[0], 0);
    let run = 0;
    const ends = legs.map((l) => (run += l[0] / sum));
    return (t, s, p) => {
      let i = 0;
      while (i < legs.length - 1 && t > ends[i]) i++;
      const from = i ? ends[i - 1] : 0;
      legs[i][1]((t - from) / (ends[i] - from), s, p);
      const sp = legs[i][2];
      p.x += s.a * sp; p.y += s.b * sp; p.z += s.c * sp;
      return legs[i][3] * s.s;
    };
  };
  const off = { drum: 0, lattice: 0, rolls: 0, mod: 0, fine: 0 };
  const pipe = (c) => (u, s, p) => p.copy(c.getPointAt(clamp(u, 0, 1)));
  const around = (cx0, cy0, r, a0, a1, key) => (u, s, p) => { const a = lerp(a0, a1, u) * DEG; p.set(cx0 + r * Math.cos(a), cy0 + r * Math.sin(a), s.c * 0.5 + off[key]); };
  const shaftX = (k) => SHAFT.x0 + SHAFT.pitch * k + SHAFT.w / 2;
  const routeA = route([
    [1.0, (u, s, p) => p.set(opener.x + s.a * 0.05 * (1 - u), opener.armY + 0.1 + 0.34 * Math.sin(u * 1.5), lerp(1.4 + s.c * 0.72, 0.3, u * u)), 0.02, 0.03],
    [0.8, (u, s, p) => p.set(opener.x, lerp(opener.armY + 0.4, 0.2, u), lerp(0.3, 0, u)), 0.05, 0.028],
    [1.8, (u, s, p) => p.set(lerp(opener.x, -3.55, u), 0.2, 0), 0.06, 0.028],
    [1.5, pipe(PIPE.lift), 0.06, 0.028],
    [4.6, (u, s, p) => { // five turns over the grid, moving along the roller
      const a = (90 + u * 5 * 360) * DEG, r = B12.r - 0.02 + 0.025 * s.b;
      p.set(-2.06 + u * 1.74 + s.a * 0.07, B12.y + r * Math.sin(a), r * Math.cos(a) + off.drum);
    }, 0, 0.024],
    [1.5, pipe(PIPE.toFan), 0.055, 0.021],
    [1.6, pipe(PIPE.toMixer), 0.055, 0.021],
    [0.9, (u, s, p) => p.set(lerp(1.6, shaftX(s.k), u), 3.82, s.c * 0.6 * u), 0.05, 0.021],
    [1.1, (u, s, p) => p.set(shaftX(s.k) + s.a * 0.16, lerp(3.75, tops[s.k] + 0.05, u * u), s.c * 0.8), 0, 0.021],
  ]);
  const along = { x: 0, y: 0, a: 0 }, half = loop.length;
  const upStart = LAT.r * Math.PI, side = Math.hypot(LAT.x1 - LAT.x0, LAT.y1 - LAT.y0);
  const routeB = route([
    [3.6, (u, s, p) => { // carried up on the spikes, over the top, to the take-off roller
      const start = upStart + ((s.k + 0.5) / 8) * 0.5 * side;
      loop.at(lerp(start, upStart + side + LAT.r * Math.PI + 0.22, u), along);
      p.set(along.x - Math.sin(along.a) * 0.035, along.y + Math.cos(along.a) * 0.035, s.c * 0.86 + off.lattice);
    }, 0.012, 0.024],
    [0.9, (u, s, p) => p.set(lerp(stripRoll.position.x, RMOD.x - 0.1, u), lerp(2.62, RMOD.y + RMOD.r + 0.14, u * u), s.c * lerp(0.86, 0.52, u)), 0.04, 0.021],
    [0.7, around(RMOD.x, RMOD.y, RMOD.r + 0.012, 110, 345, 'mod'), 0.012, 0.016],
    [1.8, pipe(PIPE.toStore), 0.05, 0.016],
    [0.9, (u, s, p) => p.set(lerp(10.85, cx + s.a * 0.2, u), lerp(4.3, 3.1, u * u), s.c * 0.5), 0.02, 0.016],
  ]);
  const routeC = route([
    [0.8, around(cx, A79.y, A79.r + 0.012, 110, 350, 'fine'), 0.01, 0.013],
    [3.4, pipe(PIPE.toCard), 0.05, 0.013],
  ]);

  // ---------- motion ----------
  let clock = 0, spinTake = 0, travel = 0, filling = 0;
  const roll = { drum: 0, mix: 0, strip: 0, fine: 0, lock: 0 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = V(), sc = V(), eu = new THREE.Euler(), zAxis = V(0, 0, 1);
  const one = V(1, 1, 1), xAxis = V(1, 0, 0), dummy = V();
  let gridAt = -1;
  const flow = ({ mesh, seeds }, path, rate) => {
    seeds.forEach((s, i) => {
      const t = (s.t + clock * rate) % 1, size = path(t, s, p);
      mesh.setMatrixAt(i, m4.compose(p, q.setFromEuler(eu.set(s.turn + t * 30, s.turn * 2 + t * 22, 0)), sc.setScalar(size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  function update(dt, st) {
    const run = st.running ? dt : 0, t = run * st.speed, pace = clamp(st.speed * data.slowMotion.start, 0.12, 2.5);
    clock += run * pace;
    // Bale opener: the roller turns the other way on the way back
    opener.move(run * pace * 0.32, st.bales);
    spinTake -= opener.dir * f.take * t;
    take.position.x = opener.x;
    take.position.y = opener.armY + 0.05;
    for (let i = 0; i < DISC; i++) {
      q.setFromAxisAngle(zAxis, spinTake);
      q2.setFromEuler(eu.set(i % 2 ? 0.2 : -0.2, 0, 0)); // the tilt that gives the wobble
      discs.setMatrixAt(i, m4.compose(p.set(0, 0, discAt[i]), q.multiply(q2), one));
    }
    discs.instanceMatrix.needsUpdate = true;
    travel += opener.dir * run * pace * 0.32;
    press.place(() => -travel / 0.055, 0, 'z');

    // Rollers. About +Z, a positive turn is anticlockwise seen from the front.
    roll.drum -= f.drum * t;
    drum.rotation.x = roll.drum % TAU;
    impeller.rotation.z = -clock * 5;
    roll.mix -= f.mix * t;
    roll.strip += f.strip * t;
    roll.fine += f.fine * t;
    mixRoll.rotation.z = roll.mix % TAU;
    stripRoll.rotation.z = roll.strip % TAU;
    modRoll.rotation.z = fineRoll.rotation.z = roll.fine % TAU;
    for (const [i, r] of [...feeds, ...fineFeeds].entries()) r.rotation.z = (i % 2 ? 1 : -1) * clock * 0.35;
    sieve.rotation.z = -clock * 0.25;
    roll.lock += run * pace * 0.5;
    lock.place(() => roll.lock, 0, 'x');
    lock2.place(() => roll.lock, 0, 'z');
    lock3.place(() => roll.lock, 0, 'z');
    beltMat.map.offset.y = (beltMat.map.offset.y + f.belt * t * 6) % 1;

    // Lattice climbs on the mixer side and comes down on the take-off side
    travelLat += f.lattice * t;
    latMat.map.offset.y = (travelLat * 9) % 1;
    for (let r = 0, k = 0; r < ROWS; r++) {
      loop.at((r / ROWS) * half + travelLat, along);
      q.setFromAxisAngle(zAxis, along.a - 0.55); // spikes lean the way they travel
      for (let c = 0; c < ACROSS; c++, k++) spikes.setMatrixAt(k, m4.compose(p.set(along.x, along.y, ((c + (r % 2) * 0.5) / ACROSS - 0.48) * MIX.z), q, one));
    }
    spikes.instanceMatrix.needsUpdate = true;

    // Grid bars turn to open the gaps when more cleaning is asked for
    if (gridAt !== st.clean) {
      gridAt = st.clean;
      for (let i = 0; i < BARS; i++) {
        const a = barAngle(i), r = B12.r + 0.035;
        bars.setMatrixAt(i, m4.compose(p.set(B12.x, B12.y + r * Math.sin(a), r * Math.cos(a)), q.setFromAxisAngle(xAxis, -a + 0.5 + st.clean * 0.9), one));
      }
      bars.instanceMatrix.needsUpdate = true;
    }
    flow(first, routeA, 1 / 22);
    flow(second, routeB, 1 / 14);
    flow(third, routeC, 1 / 8);
    filling = Math.floor(clock / 4) % 8;
    flaps.forEach((o, i) => { const want = i === filling ? -1.15 : 0; o.rotation.z += (want - o.rotation.z) * Math.min(1, run * 4); });

    // Trash drops through the grids; more of it when cleaning harder
    grit.forEach((s, i) => {
      const zone = i < TRASH[0] ? 0 : i < TRASH[0] + TRASH[1] ? 1 : 2;
      const u = (s.t + clock * 0.35) % 1, fall = u * u;
      if (zone === 0) {
        const a = barAngle(s.u * (BARS - 1)), r = B12.r + 0.06, y = B12.y + r * Math.sin(a);
        p.set(B12.x + s.v * 0.95, lerp(y, 0.36, fall), lerp(r * Math.cos(a), r * Math.cos(a) * 0.2, fall));
      } else {
        const [ox, oy, r, w] = zone === 1 ? [RMOD.x, RMOD.y, RMOD.r, 0.55] : [cx, A79.y, A79.r, 0.55], a = lerp(200, 310, s.u) * DEG;
        p.set(lerp(ox + (r + 0.05) * Math.cos(a), ox, fall), lerp(oy + (r + 0.05) * Math.sin(a), 0.36, fall), s.v * w);
      }
      const show = s.r < 0.2 + st.clean * 0.8 ? 0.6 + s.v * 0.3 : 0;
      dirt.setMatrixAt(i, m4.compose(p, q.setFromEuler(eu.set(s.u * 9 + u * 9, s.r * 9, 0)), sc.setScalar(show)));
    });
    dirt.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 7; i++) { // now and then a heavy piece flies straight on and drops
      const u = (i / 7 + clock * 0.05) % 1, k = clamp(u * 7, 0, 1);
      junk.setMatrixAt(i, m4.compose(p.set(-3.25 + 0.1 * k + (i % 3) * 0.06, lerp(1.25, 0.47 + (i % 2) * 0.02, k * k), ((i * 0.37) % 0.3) - 0.15), q.setFromEuler(eu.set(i, k * 6 + i, i * 2)), one));
    }
    junk.instanceMatrix.needsUpdate = true;
  }
  let travelLat = 0;

  function setCut(a, e) {
    off.drum = 1.0 * e; off.lattice = 0.5 * e; off.rolls = 1.1 * e; off.mod = 1.25 * e; off.fine = 1.1 * e;
    drum.position.z = off.drum;
    lattice.position.z = off.lattice;
    rolls.position.z = off.rolls;
    mod.position.z = off.mod;
    fine.position.z = off.fine;
    take.position.z = 1.2 * e;
  }

  // ---------- views, names, figures ----------
  const view = (x, y, z, dir, w, h) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h] });
  const views = {
    section: view(0.4, 2.1, 0, [-0.12, 0.42, 1], 25.5, 5),
    opener: view(-7.8, 1.3, 0.7, [-0.3, 0.5, 1], 8.6, 3.6),
    precleaner: view(-1.35, 1.25, 0, [0.2, 0.2, 1], 5.0, 2.7),
    mixer: view(MIX.x - 0.2, 2.1, 0, [0.08, 0.12, 1], 9.3, 4.4),
    lattice: view(7.35, 2.2, 0.3, [0.16, 0.16, 1], 2.6, 2.5),
    fine: view(A79.x, 2.4, 0, [0.35, 0.12, 1], 2.4, 4.8),
    grid: view(A79.x, 1.05, 0.5, [0.3, 0.12, 1], 1.3, 1.2),
  };
  const partView = {
    bales: 'opener', takeoff: 'opener', tower: 'opener', channel: 'opener', heavy: 'precleaner', drum: 'precleaner', grid: 'precleaner', airlock: 'precleaner', fan: 'precleaner', duct: 'section',
    shafts: 'mixer', belt: 'mixer', lattice: 'lattice', mixroll: 'lattice', striproll: 'lattice', module: 'mixer', dust: 'fine', store: 'fine', feedrolls: 'grid', finecleaner: 'grid', waste: 'section',
  };
  const viewParts = {
    section: ['bales', 'tower', 'heavy', 'drum', 'fan', 'shafts', 'lattice', 'module', 'store', 'duct'],
    opener: ['bales', 'takeoff', 'tower', 'channel'],
    precleaner: ['heavy', 'drum', 'grid', 'airlock', 'fan'],
    mixer: ['shafts', 'belt', 'lattice', 'mixroll', 'striproll', 'module'],
    lattice: ['lattice', 'mixroll', 'striproll', 'shafts'],
    fine: ['dust', 'store', 'feedrolls', 'finecleaner', 'airlock'],
    grid: ['feedrolls', 'finecleaner', 'store'],
  };
  const anchors = {
    bales: (o) => o.set(-10.2, lerp(0.12, 1.37, opener.level) * 0.55, 2.16),
    takeoff: (o) => o.set(opener.x, opener.armY + 0.12, 2.15 + take.position.z),
    tower: (o) => o.set(opener.x, 2.5, 0.4),
    channel: (o) => o.set(-4.0, 0.3, 0.23),
    heavy: (o) => o.set(A49.x - 0.02, 0.95, 0.17),
    drum: (o) => o.set(B12.x + 0.3, B12.y + 0.15, 0.3 + off.drum),
    grid: (o) => o.set(B12.x + 0.7, B12.y - 0.3, 0.28),
    airlock: (o) => o.set(B12.x + 0.2, 0.26, 0.1),
    fan: (o) => o.set(FAN.x + 0.2, FAN.y, 0.12),
    duct: (o) => o.set(1.02, 2.6, 0.15),
    shafts: (o) => o.set(shaftX(3), 1.9, 0.92),
    belt: (o) => o.set(3.4, 0.36, 0.9),
    lattice: (o) => o.set(latX(1.9) - 0.13, 1.9, 0.9 + off.lattice),
    mixroll: (o) => o.copy(mixRoll.position).add(dummy.set(0, 0, 0.9 + off.rolls)),
    striproll: (o) => o.copy(stripRoll.position).add(dummy.set(0, 0, 0.9 + off.rolls)),
    module: (o) => o.set(RMOD.x, RMOD.y, 0.6 + off.mod),
    dust: (o) => o.set(cx - 0.12, 3.92, 0.62),
    store: (o) => o.set(cx, 2.5, 0.62),
    feedrolls: (o) => o.set(cx - 0.12, fy, 0.62 + off.fine),
    finecleaner: (o) => o.set(cx + 0.06, A79.y - 0.05, 0.62 + off.fine),
    waste: (o) => o.set(4, 0.25, -1.3),
  };

  function readouts(st) {
    const k = st.running ? st.speed : 0, md = data.model;
    const row = (label, v, unit, d = 1) => ({ label, real: `${v.toLocaleString('en')} ${unit}`, shown: `${(v * k).toFixed(d)} ${unit}` });
    return [
      row('Pin roller, UNIclean', md.clearerRpm, 'rpm'),
      row('Mixing roller, UNImix', md.mixingRpm, 'rpm'),
      row('Take-off roller, UNImix', md.takeoffRpm, 'rpm'),
      row('Spiked lattice', md.latticeMpm, 'm/min', 2),
      row('Feed belt', md.beltMpm, 'm/min', 3),
      { label: 'Cleaning rollers, bale roller', real: 'not published', shown: 'illustrative' },
    ];
  }

  return { group, update, setCut, views, partView, viewParts, anchors, readouts, thin: new Set(['grid', 'heavy']) };
}
