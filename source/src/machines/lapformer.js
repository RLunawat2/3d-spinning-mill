// Lap former: geometry and animation only. Text and figures live in data/lapformer.json.
// Metres. The slivers travel along +X. Seen from the front (+Z), a positive turn is anticlockwise.
import * as THREE from 'three';
import {
  airCylinder, arc, barTexture, bearing, bolts, box, can, canvasTexture, casing, Copies, Cover, DraftFibres, emergencyStop, fuse, hose, lapMeshes, mat, motor,
  rbox, Ribbon, ringOf, rollerGeometry, screen, sensorHead, signalLamp, sliverMaterial, Strand, tag, TAU, track,
} from '../core/parts.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const COUNT = 28, COL = 7, COLS = Array.from({ length: COL }, (_, i) => -3.5 + i * 0.62), ROWS = [0.55, -0.55, 1.2, -1.2];
const RAIL_Y = 1.86, Y = 1.3, LAP_W = 0.3;
const BACK = 1.12, MID = 1.168, FRONT = 1.216, R_BOT = 0.0175, R_TOP = 0.0195;
const CAL = { x: 1.62, r: 0.07, y: [1.23, 1.09, 0.95, 0.81] };          // four calender rollers, one above the other
const LAP = { x: 2.62, y: 1.12, tube: 0.1, full: 0.29 };
const G1 = { x: 2.26, y: 0.965 }, G2 = { x: 2.26, y: 1.275 }, GR = 0.034;  // belt guide rollers either side of the gap
const FRAME = { x0: 2.226, x1: 3.12, y0: 0.6, y1: 1.64 };                 // path of the belt behind the lap

function creelPath(i) {
  const x = COLS[i % COL], row = Math.floor(i / COL), z = ROWS[row];
  const lane = (row % 2 ? -1 : 1) * (0.06 + (row > 1 ? 0.14 : 0) + (i % COL) * 0.02), sheet = ((i + 0.5) / COUNT - 0.5) * (LAP_W - 0.012);
  const c = new THREE.CatmullRomCurve3([
    V(x + 0.05, 1.16, z), V(x + 0.03, 1.55, lerp(z, lane, 0.5)), V(x + 0.07, RAIL_Y + 0.004, lane), V(x + 0.26, RAIL_Y + 0.008, lane), V(0.5, RAIL_Y, lane),
    V(0.78, 1.62, lerp(lane, sheet, 0.6)), V(0.98, Y + 0.02, sheet), V(BACK - 0.02, Y, sheet),
  ], false, 'centripetal');
  return c.getSpacedPoints(43);
}

export function createExterior() {
  const group = new THREE.Group(), pots = can({ r: 0.28, h: 1.12 });
  const at = ROWS.flatMap((z) => COLS.map((x) => [x, 0.02, z]));
  const creel = tag('creel', new THREE.Group());
  creel.add(new Copies(pots.body, mat.plastic, at), new Copies(pots.fill, mat.fluff, at));
  for (const z of [0.37, 0.03, -0.37]) creel.add(rbox(4.5, 0.05, 0.04, mat.paint, -1.5, RAIL_Y - 0.03, z, 0.01));
  creel.add(...[-3.7, -1.55, 0.62].flatMap((x) => [box(0.07, RAIL_Y, 0.07, mat.paint, x, RAIL_Y / 2, 0), box(0.05, 0.05, 0.8, mat.paint, x, RAIL_Y - 0.06, 0)]));
  tag('creel', creel);
  const over = COLS.map((x) => [x + 0.07, RAIL_Y - 0.018, 0]);
  const lift = tag('powerroll', new Copies(rollerGeometry({ r: 0.022, len: 0.76, axis: 'z' }), mat.steel, over));
  // Machine: drafting and calender section, then the winding head
  const covers = [], shells = new THREE.Group();
  for (const o of [{ x: 1.4, w: 0.98, h: 1.72, d: 1.1, z: -0.12, doors: 1, window: true }, { x: 2.67, w: 1.24, h: 1.92, d: 1.1, z: -0.12, doors: 2, window: true }]) { const c = casing(o); shells.add(c.shell, c.front); covers.push(c.front); }
  // The drafting section has no wall where the slivers come in, nor between it and the winder
  for (const s of shells.children) if (!(s instanceof Cover)) s.children.filter((c) => c.geometry.type === 'BoxGeometry' && Math.abs(c.geometry.parameters.width - 0.035) < 1e-6).forEach((c) => { c.scale.y = 0.42; c.position.y *= 0.42; });
  const panel = screen('OMEGAlap', 0.32, 0.22);
  panel.position.set(1.4, 1.45, 0.5);
  const desk = new Cover([0, 0, 0.5]);
  desk.add(panel);
  covers.push(desk);
  // Finished laps leave on a trolley
  const doff = new THREE.Group();
  doff.add(rbox(0.56, 0.06, 0.9, mat.paintDark, 3.56, 0.52, 0, 0.02), rbox(0.5, 0.4, 0.7, mat.paint, 3.56, 0.3, 0, 0.03), ...[-0.2, 0.2].map((x) => rbox(0.05, 0.1, 0.86, mat.accent, 3.56 + x, 0.59, 0, 0.015)),
    new Copies(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20).rotateX(Math.PI / 2), mat.black, [[3.38, 0.06, 0.3], [3.74, 0.06, 0.3], [3.38, 0.06, -0.3], [3.74, 0.06, -0.3]]));
  for (const z of [0.21, -0.21]) { const { roll, core } = lapMeshes(); roll.scale.set(0.27, 0.27, 1); for (const m of [roll, core]) { m.position.set(3.56, 0.83, z); doff.add(m); } }
  tag('doff', doff);
  const strands = new THREE.Group(), still = sliverMaterial(9), all = [];
  for (let i = 0; i < COUNT; i++) { const s = new Strand({ points: 44, sides: 6, material: still }); s.set(creelPath(i), 0.0065); all.push(s); }
  strands.add(fuse(all));
  tag('sliver', strands);
  const pipe = tag('suction', new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.85, 24).translate(1.4, 2.12, -0.3), mat.duct));
  group.add(creel, lift, shells, desk, doff, strands, pipe, emergencyStop(3.18, 1.35, 0.46), signalLamp(3.1, 1.92, 0.1));
  return {
    group, pick: [creel, lift, doff, strands, pipe],
    setOpen() {},
    setCut(a) { for (const c of covers) c.set(a); },
    feed(d) { lift.place(() => -d / 0.022, 0, 'z'); still.map.offset.y = -(d * 9) % 1; },
  };
}

export function figures(m) {
  const infeed = m.doublings * m.sliverKtex, draft = infeed / m.battGm, out = m.deliveryMpm / 60;
  return { infeed, draft, out, into: out / draft, kg: (m.deliveryMpm * m.battGm * 60) / 1000, minutes: (m.lapKg * 1000) / m.battGm / m.deliveryMpm, length: (m.lapKg * 1000) / m.battGm, rpm: (v, r) => (v / (TAU * r)) * 60 };
}
export function calculated(m) {
  const f = figures(m);
  return { infeed: `${f.infeed} ktex`, draft: f.draft.toFixed(2), kg: `about ${Math.round(f.kg)} kg/h`, into: `${Math.round(f.into * 60)} m/min`, length: `about ${Math.round(f.length)} m`, minutes: `about ${f.minutes.toFixed(1)} minutes` };
}

export async function createInternals({ data, ext }) {
  const f = figures(data.model), group = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const roll = (r, len, x, y, m, flutes = 0) => { const o = new THREE.Mesh(rollerGeometry({ r, len, flutes, axis: 'z' }), m); o.position.set(x, y, 0); return o; };
  const gTop = new THREE.Group(), gCal = new THREE.Group(), gBelt = new THREE.Group(), gLap = new THREE.Group();
  group.add(gTop, gCal, gBelt, gLap);

  // ---------- 3-over-3 drafting ----------
  const LEN = 0.4, XS = { back: BACK, middle: MID, front: FRONT };
  const bottoms = {}, tops = {};
  for (const [k, x] of Object.entries(XS)) {
    bottoms[k] = add(group, 'drafting', roll(R_BOT, LEN, x, Y - R_BOT, mat.flute, 28));
    tops[k] = add(gTop, 'toprolls', roll(R_TOP, LAP_W + 0.03, x, Y + R_TOP, mat.rubber));
    for (const o of [bottoms[k], tops[k]]) { const a = new THREE.Mesh(rollerGeometry({ r: 0.008, len: LEN + 0.1, axis: 'z' }), mat.steel); a.userData.part = o.userData.part; o.add(a); }
  }
  add(gTop, 'toprolls', ...[-1, 1].map((s) => rbox(0.19, 0.024, 0.03, mat.accent, MID, Y + 0.078, s * 0.2, 0.006)));
  add(group, 'sliver', box(0.16, 0.01, 0.36, mat.mesh, BACK - 0.12, Y - 0.016, 0));
  add(group, 'batt', box(CAL.x - FRONT - 0.08, 0.008, 0.36, mat.mesh, (CAL.x + FRONT) / 2 - 0.02, Y - 0.014, 0));

  // ---------- calender rollers: they press the sheet so its layers do not stick to each other ----------
  const cals = CAL.y.map((y, i) => add(gCal, 'calender', roll(CAL.r, 0.36, CAL.x, y, i % 2 ? mat.duct : mat.steel)));
  for (const c of cals) {
    const dots = [0, 1, 2].map((k) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.366, 14).rotateX(Math.PI / 2), mat.black); h.position.set(Math.cos((k * TAU) / 3) * 0.044, Math.sin((k * TAU) / 3) * 0.044, 0); h.userData.part = 'calender'; return h; });
    c.add(...dots);
  }
  add(gCal, 'calender', ...[-1, 1].map((s) => rbox(0.1, 0.62, 0.04, mat.paintDark, CAL.x, 1.02, -0.23 + (s < 0 ? 0 : 0.0), 0.01)));

  // ---------- batt: drafted sheet, through the calender to the lap ----------
  const battMat = mat.fluff.clone();
  battMat.map = mat.fluff.map.clone();
  battMat.map.repeat.set(0.6, 1.6);
  battMat.side = THREE.DoubleSide;
  const N_BATT = 200, batt = add(group, 'batt', new Ribbon({ points: N_BATT, width: LAP_W, material: battMat, thick: 0.007 }));

  // ---------- winding: belt, guide rollers, side discs, lap ----------
  const beltMat = new THREE.MeshStandardMaterial({ map: barTexture('#3a474f', '#5e7079'), roughness: 0.85, side: THREE.DoubleSide });
  beltMat.map.repeat.y = 9;
  const N_BELT = 260, belt = add(gBelt, 'belt', new Ribbon({ points: N_BELT + 1, width: LAP_W + 0.012, material: beltMat, thick: 0.012 }));
  const corners = [[FRAME.x0 + 0.044, FRAME.y1 - 0.044], [FRAME.x1 - 0.044, FRAME.y1 - 0.044], [FRAME.x1 - 0.044, FRAME.y0 + 0.044], [FRAME.x0 + 0.044, FRAME.y0 + 0.044]];
  const guides = [...corners.map(([x, y]) => [0.041, x, y]), [GR, G1.x, G1.y], [GR, G2.x, G2.y]].map(([r, x, y]) => add(gBelt, 'guides', roll(r, LAP_W + 0.05, x, y, mat.rubber)));
  const dial = new THREE.MeshStandardMaterial({ color: '#8fb0c0', metalness: 0.1, roughness: 0.3, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  add(gLap, 'discs', ...[-1, 1].map((s) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.008, 56).rotateX(Math.PI / 2), s > 0 ? dial : mat.duct); d.position.set(LAP.x, LAP.y, s * (LAP_W / 2 + 0.012)); return d; }));
  const lap = lapMeshes(), spin = new THREE.Group();
  spin.position.set(LAP.x, LAP.y, 0);
  spin.add(lap.roll, lap.core);
  add(gLap, 'lap', spin);
  add(gLap, 'lap', roll(0.03, 0.62, LAP.x, LAP.y, mat.darkSteel));

  // Tangent point on the lap for a line from a guide roller. side 1: anticlockwise of it, -1: clockwise
  const touch = (g, r, side) => { const dx = g.x - LAP.x, dy = g.y - LAP.y, d = Math.hypot(dx, dy); return Math.atan2(dy, dx) + side * Math.acos(clamp(r / d, -1, 1)); };
  let shownR = -1, battPath = null;
  const p2 = { x: 0, y: 0, a: 0 };
  function shape(R) {
    const rb = R + 0.0125, a1 = touch(G1, rb, 1), a2 = touch(G2, rb, -1), sweep = ((a2 - a1) % TAU + TAU) % TAU, k = 0.044;
    // Angle at which the belt leaves or meets a guide roller, for a straight run between the roller and the lap
    const run = (a, g, way) => Math.atan2(way * (LAP.y + rb * Math.sin(a) - g.y), way * (LAP.x + rb * Math.cos(a) - g.x)) + Math.PI / 2;
    const on = run(a1, G1, 1), off = run(a2, G2, -1);
    const pts = [
      [FRAME.x0, G1.y - 0.01], ...arc(G1.x, G1.y, GR, Math.PI, on, 8), ...arc(LAP.x, LAP.y, rb, a1, a1 + sweep, 90),
      ...arc(G2.x, G2.y, GR, off > 0 ? off - TAU : off, -Math.PI, 8), [FRAME.x0, FRAME.y1 - k],
      ...arc(FRAME.x0 + k, FRAME.y1 - k, k, Math.PI, Math.PI / 2, 8), ...arc(FRAME.x1 - k, FRAME.y1 - k, k, Math.PI / 2, 0, 8),
      ...arc(FRAME.x1 - k, FRAME.y0 + k, k, 0, -Math.PI / 2, 8), ...arc(FRAME.x0 + k, FRAME.y0 + k, k, -Math.PI / 2, -Math.PI, 8),
    ];
    const path = track(pts, true, 900), out = [];
    for (let i = 0; i <= N_BELT; i++) { path.at((i / N_BELT) * path.length * 0.99999, p2); out.push([p2.x, p2.y]); }
    belt.set(out);
    // Sheet: out of the drafting rollers, zigzag through the calender, over the guide roller, once round the lap
    const c = CAL.x, r = CAL.r + 0.003, way = [
      [FRONT, Y], [c - 0.1, Y + 0.002], ...arc(c, CAL.y[0], r, Math.PI / 2, -Math.PI / 2, 14), ...arc(c, CAL.y[1], r, Math.PI / 2, Math.PI * 1.5, 14),
      ...arc(c, CAL.y[2], r, Math.PI / 2, -Math.PI / 2, 14), ...arc(c, CAL.y[3], r, Math.PI / 2, Math.PI * 1.5, 14), [c + 0.22, 0.78], [2.02, 0.9], [2.17, 0.99], [G1.x, G1.y + GR + 0.005],
      ...arc(LAP.x, LAP.y, R + 0.002, a1 + 0.02, a1 + sweep * 0.97, 60),
    ];
    battPath = track(way, false, 900);
    const line = [];
    for (let i = 0; i < N_BATT; i++) { battPath.at((i / (N_BATT - 1)) * battPath.length, p2); line.push([p2.x, p2.y]); }
    batt.set(line);
    lap.roll.scale.set(R, R, 1);
    shownR = R;
  }

  // ---------- bearings, drives, air cylinders, sensors ----------
  add(gCal, 'calender', ...CAL.y.map((y) => bearing(0.0145, CAL.x, y, 0.184)), airCylinder([CAL.x - 0.17, 1.66, 0.15], [CAL.x, CAL.y[0] + 0.075, 0.15], 0.022), airCylinder([CAL.x - 0.17, 1.66, -0.15], [CAL.x, CAL.y[0] + 0.075, -0.15], 0.022));
  const calMotor = motor({ r: 0.1, len: 0.28 }), beltMotor = motor({ r: 0.09, len: 0.26 });
  calMotor.position.set(CAL.x - 0.24, 0.42, -0.1);
  beltMotor.position.set(FRAME.x1 - 0.044, FRAME.y1 - 0.044, -0.4);
  add(gCal, 'calender', calMotor);
  add(gBelt, 'guides', beltMotor, ...corners.map(([x, y]) => bearing(0.018, x, y, LAP_W / 2 + 0.028)), bearing(0.014, G1.x, G1.y, LAP_W / 2 + 0.028), bearing(0.014, G2.x, G2.y, LAP_W / 2 + 0.028), airCylinder([FRAME.x1 + 0.09, 0.42, 0], [FRAME.x1 - 0.03, FRAME.y0 + 0.02, 0], 0.02));
  add(gLap, 'discs', bolts(ringOf(8, 0.075, LAP.x, LAP.y, LAP_W / 2 + 0.018), { r: 0.007 }), sensorHead(LAP.x + 0.36, LAP.y + 0.3, 0.16, 1.1));
  add(gTop, 'toprolls', ...[-1, 1].map((s) => airCylinder([MID, Y + 0.24, s * 0.2], [MID, Y + 0.09, s * 0.2], 0.015)), hose([[MID, Y + 0.23, 0.2], [MID + 0.1, Y + 0.3, 0.1], [MID + 0.2, Y + 0.28, -0.3]], 0.006));

  // ---------- fibres ----------
  const S1 = MID - BACK, S2 = FRONT - BACK, step = Math.sqrt(f.draft);
  const fibres = new DraftFibres({ count: 1500, start: -0.05, end: S2 + 0.14, length: 0.03, thick: 0.0003, nips: [{ at: -1, v: f.into }, { at: S1, v: f.into * step }, { at: S2, v: f.out }] });
  group.add(fibres);
  const point = (o, s, k) => o.set(BACK + s, Y + k.h * lerp(0.004, 0.0012, clamp(s / S2, 0, 1)), k.lat * LAP_W * 0.49);

  // ---------- motion ----------
  let fed = 0, made = 0, angle = 0;
  const speeds = { back: f.into, middle: f.into * step, front: f.out }, turned = { back: 0, middle: 0, front: 0 };
  function update(dt, st) {
    const t = st.running ? dt * st.speed : 0, go = f.out * t;
    const R = lerp(LAP.tube, LAP.full, Math.sqrt(st.lap)); // the same length of sheet adds less and less to the radius
    if (Math.abs(R - shownR) > 0.0008) shape(R);
    fed = (fed + f.into * t) % 1000;
    made += go;
    ext.feed(fed);
    for (const k in turned) {
      turned[k] += speeds[k] * t;
      bottoms[k].rotation.z = -(turned[k] / R_BOT) % TAU;
      tops[k].rotation.z = (turned[k] / R_TOP) % TAU;
    }
    cals.forEach((c, i) => { c.rotation.z = ((i % 2 ? 1 : -1) * (made / CAL.r)) % TAU; });
    battMat.map.offset.y = (battMat.map.offset.y - go * 1.6) % 1;
    beltMat.map.offset.y = (beltMat.map.offset.y - go * 9) % 1;
    guides.forEach((g, i) => { g.rotation.z = (-made / (i < 4 ? 0.041 : GR)) % TAU; });
    angle = (angle + go / R) % TAU;
    spin.rotation.z = angle;
    fibres.advance(t);
    fibres.lay(point, 0.35);
  }

  function setCut(a, e) {
    gTop.position.y = 0.1 * e;
    gLap.position.z = 0.55 * e;
    gBelt.position.z = 0;
  }

  // ---------- views, names, figures ----------
  const view = (x, y, z, dir, w, h) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h] });
  const views = {
    section: view(0.0, 1.05, 0.3, [0.12, 0.34, 1], 8.5, 2.9),
    creel: view(-1.5, 1.35, 0, [0.35, 0.5, 1], 5.2, 2.4),
    drafting: view(1.2, Y - 0.005, 0.16, [0.12, 0.3, 1], 0.62, 0.34),
    calender: view(1.6, 1.04, 0.1, [0.2, 0.2, 1], 1.1, 0.86),
    winding: view(2.66, 1.13, 0.1, [0.16, 0.12, 1], 1.35, 1.2),
    doff: view(3.2, 0.95, 0, [0.4, 0.3, 1], 1.9, 1.5),
  };
  const partView = {
    creel: 'creel', powerroll: 'creel', sliver: 'creel', drafting: 'drafting', toprolls: 'drafting', batt: 'calender', calender: 'calender', belt: 'winding', guides: 'winding', discs: 'winding', lap: 'winding', doff: 'doff', suction: 'section',
  };
  const viewParts = {
    section: ['creel', 'powerroll', 'sliver', 'drafting', 'calender', 'belt', 'lap', 'doff', 'suction'], creel: ['creel', 'powerroll', 'sliver'], drafting: ['sliver', 'drafting', 'toprolls', 'batt'],
    calender: ['calender', 'batt', 'drafting'], winding: ['batt', 'belt', 'guides', 'discs', 'lap'], doff: ['doff', 'lap', 'belt'],
  };
  const anchors = {
    creel: (o) => o.set(COLS[1], 0.7, 1.47),
    powerroll: (o) => o.set(COLS[3] + 0.07, RAIL_Y - 0.01, 0.37),
    sliver: (o) => o.set(0.97, Y + 0.03, 0.1),
    drafting: (o) => o.set(FRONT, Y - R_BOT, 0.21),
    toprolls: (o) => o.set(MID, Y + R_TOP + gTop.position.y, 0.17),
    batt: (o) => o.set(1.38, Y + 0.004, 0.1),
    calender: (o) => o.set(CAL.x, CAL.y[1], 0.19),
    belt: (o) => o.set(FRAME.x1, 1.2, 0.15),
    guides: (o) => o.set(G2.x, G2.y, 0.18),
    discs: (o) => o.set(LAP.x + 0.25, LAP.y + 0.18, LAP_W / 2 + 0.016 + gLap.position.z),
    lap: (o) => o.set(LAP.x, LAP.y - lerp(0.05, shownR, 0.6), LAP_W / 2 + gLap.position.z),
    doff: (o) => o.set(3.56, 0.9, 0.36),
    suction: (o) => o.set(1.4, 2.3, -0.17),
  };

  function readouts(st) {
    const k = st.running ? st.speed : 0, R = Math.max(shownR, LAP.tube), rpm = (label, v) => ({ label, real: `${Math.round(v).toLocaleString('en')} rpm`, shown: `${(v * k).toFixed(1)} rpm` });
    const flow = (label, v) => ({ label, real: `${Math.round(v * 60)} m/min`, shown: `${(v * k * 1000).toFixed(0)} mm/s` });
    return [flow('Slivers in', f.into), flow('Sheet and belt', f.out), rpm('Back roller', f.rpm(f.into, R_BOT)), rpm('Front roller', f.rpm(f.out, R_BOT)), rpm('Calender rollers', f.rpm(f.out, CAL.r)), rpm('Lap, at this size', f.rpm(f.out, R)), { label: 'Lap across', real: `${Math.round(R * 2000)} mm`, shown: '' }];
  }
  return { group, update, setCut, views, partView, viewParts, anchors, readouts, thin: new Set(['belt', 'batt']) };
}
