// Comber: geometry and animation only. Text and figures live in data/comber.json.
// Metres. Eight heads stand side by side along X. In each head the cotton moves from the back to the front (+Z);
// the combed slivers then run along +X to the drafting system and the can.
import * as THREE from 'three';
import {
  airCylinder, arc, bearing, BeltDrive, bolts, box, can, Coiler, coilerHousing, coilSpring, Copies, Cover, emergencyStop, FourOverThree, fuse, hose, lapMeshes,
  loadCad, mat, motor, rbox, Ribbon, rollerGeometry, screen, sensorHead, signalLamp, sliverMaterial, Strand, tag, TAU, toothedGeometry, toothedSector,
  trumpet, tuftGeometry, Web,
} from '../core/parts.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils, DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const step = (a, b, x) => smoothstep(x, a, b);

// One head is drawn as a cross-section: x forward, y up. The section group is turned so its x is the machine's z.
const HEADS = 8, PITCH = 0.49, LAP_W = 0.3;
const Z = Array.from({ length: HEADS }, (_, i) => 3.55 - i * PITCH);   // along the section's z; the machine's x is minus this
const FACE = Z[0] + LAP_W / 2;                                         // open end of the first head
const COMB = { x: -0.05, y: 0.95, r: 0.0635 }, HALF = 56;               // the needles cover this many degrees each side
const BRUSH = { x: -0.05, y: COMB.y - COMB.r - 0.046, r: 0.05 };
const NIP_Y = 1.03, DET = [{ x: 0.033 }, { x: 0.062 }], DR = 0.0125, DT = 0.0115;
const BACKPOS = { x: COMB.x, y: COMB.y + COMB.r + 0.0062 }, FWD = { x: 0.007, y: 1.0305 };
const PIVOT = { x: -0.05, y: 0.042 };                                   // where the upper nipper swings, as in cad/nippers.py
const LAPPOS = { x: -0.42, y0: 0.985, d: 0.1, r: 0.04 }, FULL = 0.27, BARE = 0.075;
const TABLE = { y: 0.885, x: 0.44, lane: 0.021 };
const DRAFT = { x: 1.55, y: 1.1, z: 0.3 }, COIL = { x: 3.35, head: 1.28 };
const lapY = (R) => LAPPOS.y0 + Math.sqrt((R + LAPPOS.r) ** 2 - LAPPOS.d ** 2);

function section() { const g = new THREE.Group(); g.rotation.y = -Math.PI / 2; return g; }

export function createExterior() {
  const group = new THREE.Group(), covers = [], S = section();
  const cover = (shift, ...o) => { const c = new Cover(shift); c.add(...o); covers.push(c); group.add(c); return c; };
  const mx = -1.62, len = 4.85;
  // Frame under and behind the heads
  group.add(
    box(len, 0.09, 1.15, mat.paintDark, mx, 0.045, -0.08), box(len, 0.72, 0.03, mat.paintDark, mx, 0.44, -0.62), box(len, 0.3, 0.012, mat.liner, mx, 0.62, -0.6),
    rbox(len, 0.025, 0.24, mat.steel, mx, TABLE.y - 0.022, TABLE.x + 0.09, 0.006), rbox(len, 0.12, 0.03, mat.paint, mx, TABLE.y - 0.08, TABLE.x + 0.2, 0.01), rbox(len, 0.05, 0.05, mat.accent, mx, 0.8, -0.66, 0.01));
  cover([0, -0.05, 0.6], rbox(len, 0.64, 0.03, mat.paint, mx, 0.42, TABLE.x + 0.1, 0.02), box(len, 0.03, 0.006, mat.accent, mx, 0.7, TABLE.x + 0.117),
    ...Array.from({ length: 9 }, (_, i) => box(0.006, 0.6, 0.006, mat.darkSteel, mx - len / 2 + 0.3 + i * 0.53, 0.42, TABLE.x + 0.117)));
  // Hood over the combing heads, one flap each
  cover([0, 0.45, 0.1], ...Z.map((z) => rbox(PITCH - 0.02, 0.15, 0.36, mat.paint, -z, 1.13, 0.05, 0.05)), ...Z.map((z) => rbox(0.16, 0.016, 0.02, mat.black, -z, 1.1, 0.235, 0.006)));
  cover([-0.7, 0, 0], rbox(0.05, 1.0, 1.15, mat.paint, -FACE - 0.16, 0.62, -0.05, 0.03), rbox(0.02, 0.05, 0.9, mat.accent, -FACE - 0.19, 0.95, -0.05, 0.006));
  // Lap stands with side plates
  const plate = new THREE.CylinderGeometry(0.3, 0.3, 0.008, 40).rotateX(Math.PI / 2);
  const ends = Z.slice(1).flatMap((z) => [z - LAP_W / 2 - 0.02, z + LAP_W / 2 + 0.02]).concat(Z[0] - LAP_W / 2 - 0.02);
  S.add(tag('lap', new Copies(plate, mat.clear, ends.map((z) => [LAPPOS.x, lapY(FULL), z]))));
  // Full laps, shown while the machine is closed
  const laps = new THREE.Group();
  for (const z of Z) { const { roll, core } = lapMeshes(); roll.scale.set(FULL, FULL, 1); for (const m of [roll, core]) { m.position.set(LAPPOS.x, lapY(FULL), z); laps.add(m); } }
  S.add(laps);
  // Drafting head, control panel, coiler and spare can
  group.add(rbox(1.72, 0.9, 0.04, mat.liner, 1.85, 1.0, -0.42, 0.01), rbox(1.72, 0.06, 1.1, mat.paintDark, 1.85, 0.03, 0.05, 0.02), rbox(1.72, 0.82, 0.78, mat.paint, 1.85, 0.46, -0.02, 0.03), rbox(1.74, 0.03, 0.86, mat.paintDark, 1.85, 0.885, 0.04, 0.01));
  cover([0, 0.5, 0], rbox(1.72, 0.44, 0.9, mat.paint, 1.85, 1.16, 0.04, 0.05), box(1.4, 0.03, 0.01, mat.accent, 1.85, 1.3, 0.49), rbox(0.62, 0.2, 0.012, mat.black, 1.6, 1.13, 0.49, 0.01));
  const panel = screen('Comber E 90', 0.3, 0.2), desk = new THREE.Group();
  panel.position.set(2.5, 1.62, 0.32);
  desk.add(panel, box(0.03, 0.34, 0.03, mat.darkSteel, 2.5, 1.42, 0.3), emergencyStop(2.5, 1.42, 0.33), signalLamp(2.62, 1.38, -0.3));
  const house = coilerHousing({ x: COIL.x, head: COIL.head });
  group.add(S, desk, house);
  return {
    group, pick: [house],
    setOpen(open) { laps.visible = !open; },
    setCut(a) { for (const c of covers) c.set(a); },
  };
}

export function figures(m, noil = 0.165) {
  const perNip = m.feedMm * 0.001 * m.battGm * (1 - noil);                   // grams of combed cotton, each head
  const out = (perNip * HEADS * m.nipsPerMin) / m.sliverKtex / 60;           // sliver, metres per second
  const web = (m.netMm * 0.001 * m.nipsPerMin) / 60, headKtex = (perNip / (m.netMm * 0.001));
  return { perNip, out, web, draft: (headKtex * HEADS) / m.sliverKtex, kg: (perNip * HEADS * m.nipsPerMin * 60) / 1000, surface: Math.PI * 2 * COMB.r * (m.nipsPerMin / 60) };
}
export function calculated(m) {
  const f = figures(m, 0.165);
  return { kg: `about ${Math.round(f.kg)} kg/h`, out: `${Math.round(f.out * 60)} m/min`, draft: f.draft.toFixed(1), cycle: `${(60 / m.nipsPerMin).toFixed(2)} seconds`, perNip: `${f.perNip.toFixed(2)} g`, surface: `${f.surface.toFixed(1)} m/s` };
}

// ---------- the combing cycle, as shares of one turn ----------
const T = { comb0: 0.05, comb1: 0.38, rev0: 0.5, rev1: 0.61, det1: 0.88 };
const swing = (p) => 0.5 - 0.5 * Math.cos(TAU * (p - 0.22));                                       // 0 back, 1 forward
const opening = (p) => step(0.41, 0.54, p) * (1 - step(0.87, 0.98, p));
const REV = 0.042, NET = 0.027;                                                                    // detaching rollers: back, then forward, net per cycle
const detach = (p) => -REV * step(T.rev0, T.rev1, p) + (REV + NET) * step(T.rev1, T.det1, p);
const phaseName = (p) => (p < 0.03 || p >= 0.9 ? 'close' : p < 0.4 ? 'comb' : p < 0.5 ? 'swing' : p < 0.62 ? 'back' : 'detach');

export async function createInternals({ data }) {
  const cad = await loadCad('nippers');
  const md = data.model, group = new THREE.Group(), S = section();
  group.add(S);
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const END = Z.at(-1) - 0.2, shaft = (r, x, y, m, flutes = 0, over = 0.014) => { const len = FACE + over - END, o = new THREE.Mesh(rollerGeometry({ r, len, flutes, axis: 'z' }), m); o.position.set(x, y, END + len / 2); return o; };
  const heads = Z.map((z) => [0, 0, z]);
  const forward = (n) => cad[n].clone().rotateY(Math.PI / 2); // the CAD part points along +Z, the section along +X

  // A plain screen behind the first head, for the close views only
  const screenPlate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2).translate(-0.1, 1.2, 0), new THREE.MeshBasicMaterial({ color: '#667883', side: THREE.DoubleSide }));
  screenPlate.position.z = Z[0] - LAP_W / 2 - 0.012;
  screenPlate.userData.noShade = true;
  S.add(screenPlate);
  const CLOSE = new Set(['head', 'combing', 'detaching', 'noil']);

  // ---------- lap and its driving rollers ----------
  const lapG = new THREE.Group(), lapR = Z.map((z) => { const { roll, core } = lapMeshes(), g = new THREE.Group(); g.add(roll, core); g.position.z = z; lapG.add(g); return { g, roll }; });
  add(S, 'lap', lapG);
  const lapRolls = [-1, 1].map((s) => add(S, 'laproll', shaft(LAPPOS.r, LAPPOS.x + s * LAPPOS.d, LAPPOS.y0, mat.flute, 30)));
  add(S, 'laproll', new Copies(new THREE.BoxGeometry(0.34, 0.24, 0.014), mat.paint, Z.map((z) => [LAPPOS.x, 0.86, z - PITCH / 2])));

  // ---------- circular comb: a plain part and a part with teeth, one turn per nip ----------
  const comb = new THREE.Group();
  comb.position.set(COMB.x, COMB.y, 0);
  const sector = toothedSector({ r: COMB.r, inner: 0.03, len: LAP_W + 0.006, teeth: 30, depth: 0.0075, lean: -1, from: (90 - HALF) * DEG, to: (90 + HALF) * DEG });
  add(comb, 'comb', new Copies(rollerGeometry({ r: 0.043, len: LAP_W + 0.004, axis: 'z' }), mat.duct, heads), new Copies(sector, mat.steel, heads));
  const core = shaft(0.017, 0, 0, mat.darkSteel);
  add(comb, 'comb', core);
  S.add(comb);
  // ---------- brush and noil duct ----------
  const brush = new THREE.Group();
  brush.position.set(BRUSH.x, BRUSH.y, 0);
  add(brush, 'brush', new Copies(toothedGeometry({ r: BRUSH.r, len: LAP_W, teeth: 46, depth: 0.014, lean: 0, bore: 0.012 }), mat.accent, heads), shaft(0.012, 0, 0, mat.darkSteel));
  S.add(brush);
  const run = HEADS * PITCH + 0.1, midZ = (Z[0] + Z.at(-1)) / 2;
  add(S, 'duct', new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([...arc(BRUSH.x, BRUSH.y, 0.062, -20 * DEG, -160 * DEG, 18), [-0.2, 0.72], [-0.2, 0.5], [0.09, 0.5], [0.09, 0.72]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.012, bevelEnabled: false }).translate(0, 0, Z.at(-1) - 0.2), mat.paintDark),
    box(0.012, 0.3, run, mat.mesh, -0.2, 0.64, midZ), box(0.012, 0.3, run, mat.clear, 0.09, 0.64, midZ), box(0.3, 0.012, run, mat.mesh, -0.055, 0.5, midZ));

  // ---------- nipper frame: lower nipper, feed roller, upper nipper, top comb ----------
  const nip = new THREE.Group(), upper = new THREE.Group(), topComb = new THREE.Group();
  add(nip, 'lowernip', new Copies(forward('lower'), mat.steel, heads));
  const feed = add(nip, 'feedroll', new Copies(rollerGeometry({ r: 0.0125, len: LAP_W, flutes: 16, axis: 'z' }), mat.flute, Z.map((z) => [-0.042, 0.0145, z])));
  upper.position.set(PIVOT.x, PIVOT.y, 0);
  add(upper, 'uppernip', new Copies(forward('upper').translate(-PIVOT.x, -PIVOT.y, 0), mat.accent, heads), shaft(0.0033, 0, 0, mat.steel));
  add(nip, 'uppernip', new Copies(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 10).rotateZ(0.5).translate(-0.066, 0.03, 0), mat.darkSteel, Z.flatMap((z) => [[0, 0, z - 0.13], [0, 0, z + 0.13]])));
  nip.add(upper, topComb);
  add(topComb, 'topcomb', new Copies(rbox(0.0045, 0.022, LAP_W + 0.004, mat.paintDark, 0, 0, 0, 0.001).geometry.translate(0, 0.02, 0), mat.paintDark, heads));
  const NEEDLES = 74, pins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.0009, 0.017, 5).rotateX(Math.PI).translate(0, 0.0025, 0), mat.steel, NEEDLES * HEADS), m4 = new THREE.Matrix4();
  Z.forEach((z, h) => { for (let i = 0; i < NEEDLES; i++) pins.setMatrixAt(h * NEEDLES + i, m4.makeTranslation(0, 0, z + ((i + 0.5) / NEEDLES - 0.5) * LAP_W)); });
  add(topComb, 'topcomb', pins);
  topComb.rotation.z = -0.16;
  S.add(nip);

  // ---------- detaching rollers: two pairs that turn forward and back ----------
  const topDet = new THREE.Group();
  const detLow = DET.map(({ x }) => add(S, 'detach', shaft(DR, x, NIP_Y - DR, mat.flute, 18)));
  const detTop = DET.map(({ x }) => add(topDet, 'detach', new Copies(rollerGeometry({ r: DT, len: LAP_W, axis: 'z' }), mat.rubber, Z.map((z) => [x, NIP_Y + DT, z]))));
  add(topDet, 'detach', ...DET.map(({ x }) => shaft(0.004, x, NIP_Y + DT, mat.steel)));
  S.add(topDet);

  // ---------- web plate, trumpet, slivers on the table ----------
  const web = new Web({ wide: LAP_W - 0.02, tip: 0.016, nx: 16, nz: 30 }), webs = new Copies(web.geometry, web.material, heads);
  webs.frustumCulled = false;
  add(S, 'web', webs);
  const plate = new Copies(new THREE.BoxGeometry(0.2, 0.006, LAP_W + 0.01), mat.mesh, heads);
  const PX = 0.185, slope = Math.atan2(0.93 - 1.012, 0.31 - 0.08);
  plate.geometry.rotateZ(slope).translate(PX, 0.965, 0);
  add(S, 'web', plate);
  add(S, 'trumpet', new Copies(trumpet(0.62).geometry.rotateZ(-0.4), mat.brass, Z.map((z) => [0.3, 0.936, z])));
  const pullers = [0.028, -0.028].map((dy) => add(S, 'trumpet', new Copies(rollerGeometry({ r: 0.026, len: 0.016, axis: 'z' }), mat.steel, Z.map((z) => [0.372, 0.905 + dy, z]))));
  const tableMat = sliverMaterial(12), lanes = Z.map((z, i) => {
    const s = new Strand({ points: 40, sides: 8, material: tableMat }), x = TABLE.x + i * TABLE.lane;
    const c = new THREE.CatmullRomCurve3([V(0.345, 0.916, z), V(0.4, 0.903, z), V(x - 0.012, TABLE.y + 0.006, z - 0.02), V(x, TABLE.y, z - 0.07), V(x, TABLE.y, lerp(z, -0.9, 0.5)), V(x, TABLE.y, -0.95)], false, 'centripetal');
    s.set(c.getSpacedPoints(39), 0.0075);
    return s;
  });
  add(S, 'table', fuse(lanes), new Copies(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 16), mat.brass, Z.map((z, i) => [TABLE.x + i * TABLE.lane - 0.012, TABLE.y, z - 0.03])));

  // ---------- drafting system, coiler ----------
  const D = new THREE.Group(), funnel = { x: 0.176, y: -0.14 };
  D.position.set(DRAFT.x, DRAFT.y, DRAFT.z);
  const f0 = figures(md), outMat = sliverMaterial(9);
  const system = new FourOverThree({ parts: { back: 'draft', middle: 'draft', front: 'draft', tops: 'draft', bar: 'draft', arm: 'draft' }, speeds: { into: f0.out / f0.draft, mid: (f0.out / f0.draft) * 1.3, out: f0.out }, funnel, count: 1200 });
  D.add(system.base, system.top);
  group.add(D);
  // From the table, the slivers rise side by side into the drafting system
  const risers = lanes.map((_, i) => {
    const s = new Strand({ points: 26, sides: 7, material: tableMat }), z = TABLE.x + i * TABLE.lane, zi = DRAFT.z + (i / 7 - 0.5) * 0.17;
    s.set(new THREE.CatmullRomCurve3([V(0.95, TABLE.y, z), V(1.1, TABLE.y + 0.004, z), V(1.3, lerp(TABLE.y, DRAFT.y, 0.6), lerp(z, zi, 0.6)), V(1.46, DRAFT.y, zi), V(DRAFT.x - 0.06, DRAFT.y, zi)], false, 'centripetal').getSpacedPoints(25), 0.0072);
    return s;
  });
  add(group, 'table', fuse(risers));
  const dweb = new Web({ wide: 0.16, tip: 0.012, nx: 12, nz: 20 });
  add(D, 'draft', dweb);
  const cone = trumpet(0.7); cone.geometry.rotateZ(-0.95); cone.position.set(funnel.x - 0.012, funnel.y + 0.03, 0);
  add(D, 'draft', cone);
  const coiler = new Coiler({ x: COIL.x, r: 0.46, h: 1.05, head: COIL.head, lay: 0.2, material: outMat });
  group.add(coiler);
  const rise = add(group, 'sliver', new Strand({ points: 50, sides: 9, material: outMat }));
  const gates = [V(2.35, 1.52, 0.2), V(COIL.x - 0.02, COIL.head + 0.42, 0)];
  add(group, 'sliver', ...gates.map((g) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 20).rotateY(Math.PI / 2), mat.brass); t.position.copy(g); return t; }), box(0.018, 0.62, 0.018, mat.darkSteel, 2.35, 1.2, 0.165), box(0.018, 0.1, 0.018, mat.darkSteel, COIL.x - 0.02, COIL.head + 0.38, -0.036));

  // ---------- springs, bearings, drives, sensors ----------
  const spring = coilSpring(0.0072, 0.03, 7, 0.0011).rotateZ(0.5).translate(-0.071, 0.02, 0);
  add(nip, 'uppernip', new Copies(spring, mat.steel, Z.flatMap((z) => [[0, 0, z - 0.13], [0, 0, z + 0.13]])));
  add(nip, 'feedroll', new Copies(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6).rotateX(Math.PI / 2), mat.brass, Z.map((z) => [-0.042, 0.0145, z + LAP_W / 2 + 0.006])));
  add(S, 'comb', ...[1, 2, 3, 4, 5, 6, 7].map((i) => { const b = bearing(0.02, COMB.x, COMB.y, Z[i] + PITCH / 2 - 0.02); return b; }));
  add(topDet, 'detach', ...DET.flatMap(({ x }) => [airCylinder([x + 0.004, NIP_Y + 0.13, FACE + 0.006], [x, NIP_Y + DT + 0.006, FACE + 0.006], 0.007)]));
  add(S, 'trumpet', ...Z.slice(0, 3).map((z) => sensorHead(0.335, 0.965, z + 0.03, 0.55)), bolts(Z.flatMap((z) => [-0.12, 0.12].map((d) => [0.26, 0.951, z + d])), { face: 'y', r: 0.004 }));
  const box1 = rbox(0.42, 0.62, 0.34, mat.oil, 0.52, 0.72, -0.3, 0.03), gear = motor({ r: 0.1, len: 0.28 }), pull = new BeltDrive({ a: [0.52, 0.86], ra: 0.075, b: [0.86, 0.26], rb: 0.05, z: -0.1 });
  gear.position.set(0.86, 0.26, -0.28);
  add(group, 'brush', box1, gear, pull, bolts([0.36, 0.68].flatMap((x) => [0.48, 0.72, 0.96].map((y) => [x, y, -0.126])), { r: 0.009 }));

  // ---------- fibres of the fringe: three pieces each, so they can bend round the comb ----------
  const GEN = 3, SEG = 3, near = 230, far = 24, FIB = near + far * (HEADS - 1);
  const fringe = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat.cotton, FIB * GEN * SEG);
  fringe.frustumCulled = false;
  fringe.raycast = () => {};
  fringe.userData.noShade = true;
  S.add(fringe);
  const hairs = Array.from({ length: FIB }, (_, i) => ({ z: Z[i < near ? 0 : 1 + ((i - near) % (HEADS - 1))] + (i % 3 ? Math.random() - 0.5 : 0.5 - Math.random() * 0.1) * (LAP_W - 0.012), l: 0.02 + Math.random() * 0.015, h: Math.random(), k: Math.random() * 2 - 1, w: Math.random() * 6 }));
  // Short fibre, neps and dirt held by the comb until the brush takes it
  const DUST = 150, held = new THREE.InstancedMesh(tuftGeometry(0.0034), mat.cotton, DUST), dust = Array.from({ length: DUST }, (_, i) => ({ a: 90 - HALF + Math.random() * HALF * 2, z: Z[i < 90 ? 0 : i % HEADS] + (Math.random() - 0.5) * 0.29, r: Math.random() }));
  const NOIL = 260, noil = new THREE.InstancedMesh(tuftGeometry(0.0065), mat.cotton, NOIL), flock = Array.from({ length: NOIL }, (_, i) => ({ t: Math.random(), z: Z[i % 2 ? 0 : i % HEADS] + (Math.random() - 0.5) * 0.28, a: Math.random() * 2 - 1, r: Math.random() }));
  for (const m of [held, noil]) { m.frustumCulled = false; m.raycast = () => {}; m.userData.noShade = true; S.add(m); }

  // ---------- batt from the lap to the nippers ----------
  const battMat = mat.fluff.clone();
  battMat.map = mat.fluff.map.clone();
  battMat.map.repeat.set(0.6, 2.2);
  battMat.side = THREE.DoubleSide;
  const N = 34, sheet = new Ribbon({ points: N, width: LAP_W - 0.006, material: battMat, thick: 0.004 }), sheets = new Copies(sheet.geometry, battMat, heads);
  sheets.frustumCulled = false;
  add(S, 'batt', sheets);

  // ---------- motion ----------
  let turns = 0, clock = 0, phase = 0, fedTotal = 0, spun = 0, noilNow = 0.165, detachedAt = 0;
  const q = new THREE.Quaternion(), P = V(), W = V(), sc = V(), Zax = V(0, 0, 1), Xax = V(1, 0, 0), knots = Array.from({ length: SEG + 1 }, () => V()), eu = new THREE.Euler();
  const route = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5, 6].map(() => V()), false, 'centripetal'), line = Array.from({ length: 50 }, () => V());
  const off = { top: 0, comb: 0, draft: 0 };
  let nose = { x: BACKPOS.x, y: BACKPOS.y }, reach = FWD.x;
  const noseAt = (p) => { const s = swing(p); return { x: lerp(BACKPOS.x, reach, s), y: lerp(BACKPOS.y, FWD.y, s) + 0.004 * Math.sin(Math.PI * s) }; };

  // A point u metres in front of the nose: hanging free, or bent down round the circular comb
  function hang(o, u, lie, n) {
    const fx = n.x + u, fy = n.y - 0.0002 - 11 * u * u * (1 - 0.35 * lie);
    const lead = Math.min(u, 0.007), a = (90 - 7) * DEG - Math.max(0, u - 0.007) / COMB.r;
    const bx = u < 0.007 ? n.x + lead : COMB.x + (COMB.r + 0.0012) * Math.cos(a), by = u < 0.007 ? lerp(n.y - 0.0003, COMB.y + (COMB.r + 0.0012) * Math.sin(83 * DEG), u / 0.007) : COMB.y + (COMB.r + 0.0012) * Math.sin(a);
    return o.set(lerp(fx, bx, lie), lerp(fy, by, lie), 0);
  }

  function update(dt, st) {
    const t = st.running ? dt * st.speed : 0, rate = md.nipsPerMin / 60;
    noilNow = lerp(0.08, 0.25, st.noil);
    reach = FWD.x - (st.noil - 0.5) * 0.006;                 // more noil: the nippers stop further from the detaching rollers
    const f = figures(md, noilNow);
    turns += t * rate;
    clock += st.running ? dt : 0;
    phase = st.running ? turns % 1 : st.scrub % 1;
    if (!st.running) turns = Math.floor(turns) + phase;
    const p = phase, cycles = Math.floor(turns);
    screenPlate.visible = CLOSE.has(st.view);

    // nippers and top comb
    nose = noseAt(p);
    nip.position.set(nose.x, nose.y + off.top * 0, 0);
    nip.rotation.z = lerp(0.03, -0.05, swing(p));
    upper.rotation.z = opening(p) * 0.4 + off.top * 5;
    const down = step(0.58, 0.64, p) * (1 - step(0.86, 0.92, p));
    topComb.position.set(0.0125, lerp(0.021, -0.0015, down) + off.top, 0);
    // circular comb: middle of the teeth is at the top in the middle of combing
    const turnDeg = -360 * (p - (T.comb0 + T.comb1) / 2);
    comb.rotation.z = turnDeg * DEG;
    brush.rotation.z = (brush.rotation.z + (md.brushRpm / 60) * TAU * t) % TAU;
    // feed roller: one short step while the nippers swing forward
    const fed = (cycles + step(0.4, 0.6, p)) * md.feedMm * 0.001;
    feed.place(() => fed / 0.0125, 0, 'z');
    battMat.map.offset.y = -(fed * 2.2) % 1;
    fedTotal = fed;
    // detaching rollers
    pull.turn(turns * 0.47);
    const D0 = detach(p), total = cycles * NET + D0;
    detLow.forEach((r) => { r.rotation.z = -(total / DR) % TAU; });
    detTop.forEach((r) => r.place(() => (total / DT) % TAU, 0, 'z'));

    // lap
    const R = lerp(BARE, FULL, Math.sqrt(st.lap)), ly = lapY(R);
    lapR.forEach(({ g, roll }) => { g.position.set(LAPPOS.x, ly, g.position.z); g.rotation.z = (fed / R) % TAU; roll.scale.set(R, R, 1); });
    lapRolls.forEach((r) => { r.rotation.z = -(fed / LAPPOS.r) % TAU; });
    // batt: over the front lap roller, a loose loop, under the feed roller, to the nose
    const rx = LAPPOS.x + LAPPOS.d, meet = Math.atan2(ly - LAPPOS.y0, LAPPOS.x - rx), c = Math.cos(nip.rotation.z), s = Math.sin(nip.rotation.z);
    const on = (x, y) => [nose.x + x * c - y * s, nose.y + x * s + y * c + 0.0015];
    const a = [...arc(rx, LAPPOS.y0, LAPPOS.r + 0.002, meet, -0.15, 12)], e = a.at(-1), g0 = on(-0.075, 0.004), pts = [...a];
    for (let i = 1; i <= 12; i++) { const u = i / 12, k = u * u * (3 - 2 * u); pts.push([lerp(e[0], g0[0], u), lerp(e[1], g0[1], k) - 0.03 * Math.sin(Math.PI * u) * (1 - 0.5 * swing(p))]); }
    for (let i = 1; i <= N - 25; i++) { const u = i / (N - 25); pts.push(on(lerp(-0.075, -0.001, u), lerp(0.004, 0.0012, u))); }
    sheet.set(pts);

    // fringe: this cycle's fibres, and those of the cycles before, already on their way
    const lie = step(0.02, 0.07, p) * (1 - step(0.36, 0.44, p)), combed = p < T.comb1 ? step(0.1, 0.34, p) : 1, atGrip = noseAt(T.rev1), low = detach(T.rev1);
    for (let j = 0, k = 0; j < GEN; j++) for (const h of hairs) {
      const moved = j === 0 ? Math.max(0, p > T.rev1 ? D0 - low : 0) : j * NET + D0 - low, going = j > 0 || p > T.rev1;
      const tidy = j ? 1 : combed, wild = (1 - tidy) * h.k;
      for (let i = 0; i <= SEG; i++) {
        const o = knots[i], u = (h.l * i) / SEG;
        if (!going) {
          hang(o, u * (p > 0.9 ? step(0.88, 1, p) : 1), lie, nose);
          o.y += (h.h - 0.5) * 0.004 * (1 - 0.7 * tidy);
          o.z = h.z + wild * 0.012 * Math.sin(h.w + i * 2.1);
        } else {
          const lead = atGrip.x + h.l + moved, x = lead - (h.l + 0.006) * (1 - i / SEG);
          const past = clamp((x - 0.075) / 0.23, 0, 1);
          o.set(x, x < 0.075 ? lerp(NIP_Y + 0.0006, NIP_Y + 0.0006 - 6 * (DET[0].x - x) ** 2, x < DET[0].x ? 1 : 0) + (h.h - 0.5) * 0.0015 : lerp(NIP_Y, 0.94, past), h.z);
        }
      }
      for (let i = 0; i < SEG; i++, k++) {
        W.subVectors(knots[i + 1], knots[i]);
        const l = Math.max(W.length(), 1e-6), show = going && knots[SEG].x > 0.16 ? 0 : 1;
        fringe.setMatrixAt(k, m4.compose(P.addVectors(knots[i], knots[i + 1]).multiplyScalar(0.5), q.setFromUnitVectors(Zax, W.divideScalar(l)), sc.set(0.00034 * show, 0.00034 * show, l * 1.06)));
      }
    }
    fringe.instanceMatrix.needsUpdate = true;
    web.shape({ x: 0.076, y: NIP_Y - 0.001 }, { x: 0.302, y: 0.939 }, clock * 0.2, { sag: 0.004, ripple: 0.0015, go: D0 - detachedAt });
    detachedAt = D0;

    // what the comb holds, and the noil on its way out
    dust.forEach((d, i) => {
      const world = ((d.a + turnDeg + 540) % 360) - 180, on1 = world < 78 && world > -97 && p > T.comb0 && d.r < 0.35 + st.noil * 0.65;
      held.setMatrixAt(i, m4.compose(P.set(COMB.x + (COMB.r + 0.001) * Math.cos(world * DEG), COMB.y + (COMB.r + 0.001) * Math.sin(world * DEG), d.z), q.setFromAxisAngle(Zax, d.r * 6), sc.setScalar(on1 ? 0.7 + d.r * 0.6 : 0)));
    });
    held.instanceMatrix.needsUpdate = true;
    flock.forEach((n, i) => {
      const u = (n.t + clock * 0.22) % 1, go = clamp((u - 0.45) / 0.55, 0, 1), fall = Math.min(1, u / 0.45);
      P.set(lerp(BRUSH.x - 0.06, -0.06 + n.a * 0.1, fall), lerp(BRUSH.y - 0.02, 0.545 + n.r * 0.05, fall * fall), n.z - go * go * 1.6);
      noil.setMatrixAt(i, m4.compose(P, q.setFromEuler(eu.set(u * 9, n.r * 6, u * 7)), sc.setScalar(n.r < 0.25 + st.noil * 0.75 ? 0.6 + n.r * 0.7 : 0)));
    });
    noil.instanceMatrix.needsUpdate = true;

    // slivers, drafting and coiler at their steady speeds
    const into = f.out / f.draft;
    spun += into * t;
    tableMat.map.offset.y = (tableMat.map.offset.y - into * t * 12) % 1;
    outMat.map.offset.y = (outMat.map.offset.y - f.out * t * 9) % 1;
    pullers.forEach((r, i) => r.place(() => ((i ? 1 : -1) * spun) / 0.026, 0, 'z'));
    system.run(t, { into, mid: into * 1.3, out: f.out });
    dweb.shape(system.exit, { x: funnel.x, y: funnel.y }, clock, { sag: 0.012, ripple: 0.002, go: f.out * t });
    coiler.advance(f.out * t, 0.45);
    const r = route.points;
    r[0].set(DRAFT.x + funnel.x, DRAFT.y + funnel.y, DRAFT.z);
    r[1].set(DRAFT.x + funnel.x + 0.1, DRAFT.y + funnel.y - 0.012, DRAFT.z);
    r[2].set(2.12, 1.12, 0.26);
    r[3].copy(gates[0]);
    r[4].copy(gates[1]);
    r[5].set(COIL.x, COIL.head + 0.12, 0);
    coiler.mouth(r[6]);
    route.updateArcLengths();
    line.forEach((o, i) => route.getPoint(i / 49, o));
    rise.set(line, 0.0095);
  }

  function setCut(a, e) {
    off.top = 0.03 * e;
    topDet.position.y = 0.035 * e;
    comb.position.y = COMB.y - 0.02 * e;
    brush.position.y = BRUSH.y - 0.05 * e;
    system.top.position.y = 0.08 * e;
  }

  // ---------- views, names, figures. m: a point in the section, as a point in the machine ----------
  const m = (o, x, y, z) => o.set(-z, y, x);
  const cut = (x, y, dir, w, h) => () => { const target = m(V(), x, y, FACE - 0.02); return { target, pos: target.clone().add(V(-dir[2], dir[1], dir[0])), fit: [w, h] }; };
  const wide = (x, y, z, dir, w, h) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h] });
  const views = {
    section: wide(0.0, 0.95, 0, [-0.12, 0.42, 1], 8.4, 2.4),
    head: cut(-0.13, 1.04, [0.1, 0.1, 1], 1.12, 0.95),
    combing: cut(-0.025, 1.005, [0.07, 0.09, 1], 0.27, 0.2),
    detaching: cut(0.022, 1.034, [0.07, 0.1, 1], 0.17, 0.11),
    noil: cut(-0.05, 0.79, [0.08, 0.1, 1], 0.55, 0.5),
    table: wide(-2.6, 0.95, 0.35, [-0.25, 0.75, 1], 2.4, 1.0),
    drafting: wide(1.72, 1.0, DRAFT.z, [0.2, 0.4, 1], 0.95, 0.55),
    coiler: wide(3.2, 0.95, 0, [0.3, 0.3, 1], 2.2, 2.0),
  };
  const partView = {
    lap: 'head', laproll: 'head', batt: 'head', feedroll: 'combing', lowernip: 'combing', uppernip: 'combing', comb: 'combing', topcomb: 'detaching', detach: 'detaching', brush: 'noil', duct: 'noil',
    web: 'head', trumpet: 'table', table: 'table', draft: 'drafting', sliver: 'coiler', coiler: 'coiler', can: 'coiler',
  };
  const viewParts = {
    section: ['lap', 'comb', 'detach', 'table', 'draft', 'sliver', 'coiler', 'can'], head: ['lap', 'laproll', 'batt', 'uppernip', 'comb', 'brush', 'detach', 'web', 'trumpet', 'duct'],
    combing: ['uppernip', 'lowernip', 'feedroll', 'comb', 'topcomb', 'detach'], detaching: ['uppernip', 'lowernip', 'topcomb', 'detach', 'comb'], noil: ['comb', 'brush', 'duct', 'lowernip'],
    table: ['web', 'trumpet', 'table', 'lap'], drafting: ['table', 'draft', 'sliver'], coiler: ['sliver', 'coiler', 'can'],
  };
  // A point given in the moving nipper frame
  const inNip = (o, x, y) => { const c = Math.cos(nip.rotation.z), s = Math.sin(nip.rotation.z); return m(o, nose.x + x * c - y * s, nose.y + x * s + y * c, FACE + 0.003); };
  const anchors = {
    lap: (o) => m(o, LAPPOS.x - 0.03, lapR[0].g.position.y + 0.04, FACE),
    laproll: (o) => m(o, LAPPOS.x - LAPPOS.d, LAPPOS.y0, FACE),
    batt: (o) => m(o, -0.24, 0.985, FACE),
    feedroll: (o) => inNip(o, -0.042, 0.0145),
    lowernip: (o) => inNip(o, -0.06, -0.006),
    uppernip: (o) => inNip(o, -0.03 + opening(phase) * 0.01, 0.034 + opening(phase) * 0.008),
    comb: (o) => m(o, COMB.x + 0.012, comb.position.y - 0.028, FACE),
    topcomb: (o) => inNip(o, 0.0145, topComb.position.y + 0.024),
    detach: (o) => m(o, DET[1].x, NIP_Y + DT + topDet.position.y, FACE),
    brush: (o) => m(o, BRUSH.x + 0.015, brush.position.y - 0.02, FACE),
    duct: (o) => m(o, 0.0, 0.54, FACE),
    web: (o) => m(o, 0.17, 0.985, FACE - 0.06),
    trumpet: (o) => m(o, 0.33, 0.93, Z[0] + 0.01),
    table: (o) => o.set(-1.9, TABLE.y + 0.005, TABLE.x + 0.06),
    draft: (o) => o.set(DRAFT.x + 0.09, DRAFT.y + 0.05, DRAFT.z + 0.11),
    sliver: (o) => o.copy(gates[0]),
    coiler: (o) => o.set(COIL.x + 0.3, COIL.head + 0.02, 0.32),
    can: (o) => o.set(COIL.x + 0.2, 0.55, 0.42),
  };

  function readouts(st) {
    const k = st.running ? st.speed : 0, f = figures(md, noilNow), row = (label, v, unit, d = 1) => ({ label, real: `${v.toLocaleString('en', { maximumFractionDigits: d })} ${unit}`, shown: `${(v * k).toFixed(d)} ${unit}` });
    return [
      row('Cycles (nips)', md.nipsPerMin, '/min'), row('Circular comb', md.nipsPerMin, 'rpm'), { label: 'Brush', real: `${md.brushRpm} rpm*`, shown: `${(md.brushRpm * k).toFixed(1)} rpm` },
      row('Feed', (md.nipsPerMin * md.feedMm) / 1000, 'm/min', 2), row('Sliver out', Math.round(f.out * 60), 'm/min', 1),
      { label: 'Noil taken out', real: `${(noilNow * 100).toFixed(1)}%`, shown: '' }, { label: 'Combed sliver', real: `${Math.round(f.kg)} kg/h`, shown: '' },
    ];
  }
  const status = () => data.status[phaseName(phase)];
  return { group, update, setCut, views, partView, viewParts, anchors, readouts, status, thin: new Set(['topcomb', 'batt', 'sliver', 'feedroll', 'detach']) };
}
