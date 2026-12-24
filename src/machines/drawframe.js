// Autoleveller draw frame: geometry and animation only. Text and figures live in data/drawframe.json.
// Metres. The slivers travel along +X. Seen from the front (+Z), a positive turn is anticlockwise.
import * as THREE from 'three';
import {
  airCylinder, bearing, BeltDrive, bolts, box, can, canvasTexture, Coiler, Copies, Cover, emergencyStop, FourOverThree, fuse, hose, mat, motor, rbox, ringOf,
  rollerGeometry, screen, sensorHead, signalLamp, sliverMaterial, Strand, tag, TAU, trumpet, Web,
} from '../core/parts.js';
import { tr } from '../core/i18n.js';

const lerp = THREE.MathUtils.lerp;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const COLS = [-3.72, -2.66, -1.6, -0.54], ROWS = [0.55, -0.55], CAN = { r: 0.46, h: 1.12 };
const RAIL_Y = 1.98;
const SCAN = { x: 1.02, y: 1.62, r: 0.045 };
const Y = 1.62;                                          // nip line of the drafting system
const X0 = 1.514, place = ({ x, r }) => ({ x: X0 + x, r }); // back roller of the drafting system
const BACK = place(FourOverThree.BACK), MID = place(FourOverThree.MID), FRONT = place(FourOverThree.FRONT);
const FUNNEL = { x: 1.69, y: 1.47 }, DISC = { x: 1.706, y: 1.425, r: 0.03 };
const COIL = { x: 1.86, head: 1.3 };

// Where sliver i runs, from its can to the measuring rollers
function creelPath(i, points = 60) {
  const x = COLS[i % 4], z = ROWS[i < 4 ? 0 : 1], lane = (i < 4 ? 1 : -1) * (0.05 + (i % 4) * 0.05);
  const c = new THREE.CatmullRomCurve3([
    V(x + 0.12, 1.16, z), V(x + 0.05, 1.6, lerp(z, lane, 0.45)), V(x + 0.09, RAIL_Y + 0.005, lane), V(x + 0.3, RAIL_Y + 0.01, lane), V(0.25, RAIL_Y, lane),
    V(0.62, 1.78, lane * 0.7), V(0.86, SCAN.y + 0.02, lane * 0.22), V(SCAN.x, SCAN.y, lane * 0.03),
  ], false, 'centripetal');
  return c.getSpacedPoints(points - 1);
}

export function createExterior() {
  const group = new THREE.Group();
  // Creel: cans, driven rollers and beams
  const creel = new THREE.Group(), pots = can(CAN), at = ROWS.flatMap((z) => COLS.map((x) => [x, 0.02, z]));
  creel.add(new Copies(pots.body, mat.plastic, at), new Copies(pots.fill, mat.fluff, at));
  for (const z of [0.27, -0.27]) creel.add(rbox(4.75, 0.06, 0.05, mat.paint, -1.9, RAIL_Y - 0.03, z, 0.012));
  creel.add(...[-4.2, -2.1, 0.3].map((x) => box(0.07, RAIL_Y, 0.07, mat.paint, x, RAIL_Y / 2, 0)), ...[-4.2, -2.1, 0.3].map((x) => box(0.05, 0.05, 0.56, mat.paint, x, RAIL_Y - 0.06, 0)));
  tag('creel', creel);
  const lift = new THREE.Group();
  const over = COLS.map((x) => [x + 0.09, RAIL_Y - 0.022, 0]);
  lift.add(new Copies(rollerGeometry({ r: 0.026, len: 0.5, axis: 'z' }), mat.steel, over), new Copies(rollerGeometry({ r: 0.014, len: 0.46, axis: 'z' }), mat.black, over.map(([x, y]) => [x, y + 0.05, 0])));
  tag('powerroll', lift);
  // Main machine: control cabinet, drafting head with a lift-up cover, coiler, can deck
  const cover = new Cover([0, 0.55, 0]), side = new Cover([0, 0, 0.45]);
  const body = new THREE.Group();
  body.add(
    rbox(0.52, 1.5, 0.9, mat.paint, 0.98, 0.75, -0.12, 0.03), box(0.53, 0.1, 0.91, mat.paintDark, 0.98, 0.05, -0.12),
    rbox(1.35, 0.7, 0.06, mat.liner, 1.72, 1.62, -0.42, 0.01), rbox(1.3, 0.05, 0.86, mat.paintDark, 1.75, COIL.head + 0.035, 0, 0.01),
    rbox(2.0, 0.07, 1.5, mat.paintDark, 2.28, 0.035, 0, 0.02), rbox(0.12, 1.3, 0.12, mat.paint, 2.42, 0.65, -0.52, 0.02), rbox(0.12, 1.3, 0.12, mat.paint, 1.3, 0.65, -0.52, 0.02));
  cover.add(rbox(1.36, 0.08, 0.92, mat.paint, 1.72, 1.98, 0, 0.03), box(1.36, 0.03, 0.93, mat.accent, 1.72, 1.925, 0));
  side.add(rbox(1.36, 0.6, 0.03, mat.paint, 1.72, 1.64, 0.45, 0.02), box(0.8, 0.26, 0.01, mat.black, 1.6, 1.68, 0.467), box(0.8, 0.26, 0.004, mat.glass, 1.6, 1.68, 0.475));
  // 10-inch display on an arm, status lights and the next empty can
  const panel = screen('RSB draw frame', 0.24, 0.16);
  panel.position.set(2.28, 1.68, 0.5);
  const spare = new Copies(can(CAN).body, mat.plastic, [[2.86, 0.08, 0]]);
  tag('changer', spare);
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.014, 0.012), new THREE.MeshStandardMaterial({ color: '#36d27f', emissive: '#36d27f', emissiveIntensity: 1.5 }));
  led.position.set(1.72, 1.955, 0.468);
  cover.add(led);
  const strands = new THREE.Group(), still = sliverMaterial(9), all = [];
  for (let i = 0; i < 8; i++) { const s = new Strand({ points: 60, sides: 7, material: still }); s.set(creelPath(i), 0.0095); all.push(s); }
  strands.add(fuse(all));
  tag('sliver', strands);
  group.add(creel, lift, body, cover, side, panel, emergencyStop(0.98, 1.3, 0.35), signalLamp(2.3, 2.02, -0.3), spare, strands);
  return {
    group, pick: [creel, lift, spare],
    setOpen(open) { strands.visible = !open; },
    setCut(a) { cover.set(a); side.set(a); panel.position.x = 2.28 + a * 0.25; },
    turn(d) { lift.children.forEach((o, i) => o.place(() => (i ? d / 0.014 : -d / 0.026), 0, 'z')); },
  };
}

export function figures(m) {
  const feed = m.doublings * m.feedKtex, draft = feed / m.sliverKtex, out = m.deliveryMpm / 60, rpm = (v, r) => (v / (TAU * r)) * 60;
  const into = out / draft;
  return { feed, draft, out, into, mid: into * m.breakDraft, mainDraft: draft / m.breakDraft, front: rpm(out, FRONT.r), middle: rpm(into * m.breakDraft, MID.r), back: rpm(into, BACK.r), scan: rpm(into, SCAN.r), kg: m.deliveryMpm * m.sliverKtex * 60 / 1000 };
}
export function calculated(m) {
  const f = figures(m), n = (v) => Math.round(v).toLocaleString('en');
  return {
    feed: `${f.feed} ktex`, draft: `${f.draft.toFixed(1)}`, main: f.mainDraft.toFixed(1), into: `${(f.into * 60).toFixed(0)} m/min`, front: `${n(f.front)} rpm`, kg: `about ${n(f.kg)} kg/h`,
    even: `about ${(100 / Math.sqrt(m.doublings)).toFixed(0)}% of the unevenness is left`,
  };
}

export async function createInternals({ data, ext }) {
  const f = figures(data.model), group = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const roll = (r, len, x, y, m, flutes = 0) => { const o = new THREE.Mesh(rollerGeometry({ r, len, flutes, axis: 'z' }), m); o.position.set(x, y, 0); return o; };
  const gScan = new THREE.Group(), gTop = new THREE.Group(), gDraft = new THREE.Group(), gOut = new THREE.Group();
  group.add(gScan, gDraft, gTop, gOut);

  // ---------- slivers in the creel ----------
  const paths = Array.from({ length: 8 }, (_, i) => creelPath(i));
  const runs = paths.map((p) => { let s = 0; return p.map((q, i) => (i ? (s += q.distanceTo(p[i - 1])) : 0)); });
  const feedMat = sliverMaterial(9), outMat = sliverMaterial(9);
  const slivers = paths.map(() => new Strand({ points: 60, sides: 9, material: feedMat }));
  add(group, 'sliver', ...slivers);
  // Between measuring and drafting the bundle opens out again
  const fan = Array.from({ length: 8 }, (_, i) => new THREE.CatmullRomCurve3([V(SCAN.x, SCAN.y, 0), V(SCAN.x + 0.07, Y, (i / 7 - 0.5) * 0.02), V(1.22, Y, (i / 7 - 0.5) * 0.085), V(1.36, Y, (i / 7 - 0.5) * 0.15), V(X0 - 0.045, Y, (i / 7 - 0.5) * 0.165)], false, 'centripetal').getSpacedPoints(27));
  const spread = fan.map(() => new Strand({ points: 28, sides: 7, material: feedMat }));
  add(group, 'sliver', ...spread);
  // Each sliver has its own thick and thin places
  const WAVES = Array.from({ length: 8 }, (_, i) => ({ l: 0.15 + ((i * 0.37) % 1) * 0.16, p: i * 2.4 }));
  const wave = (i, s) => Math.sin((s / WAVES[i].l) * TAU + WAVES[i].p);

  // ---------- tongue-and-groove measuring rollers ----------
  const groove = add(gScan, 'scan', roll(SCAN.r, 0.012, SCAN.x, SCAN.y - SCAN.r, mat.steel));
  for (const z of [-0.0105, 0.0105]) { const c = roll(SCAN.r + 0.014, 0.009, 0, 0, mat.darkSteel); c.position.z = z; groove.add(c); }
  const tongue = add(gScan, 'scan', roll(SCAN.r, 0.0105, SCAN.x, SCAN.y + SCAN.r, mat.brass));
  for (const o of [groove, tongue]) o.add(...[0, 1, 2].map((k) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.032, 14).rotateX(Math.PI / 2), mat.black); h.position.set(Math.cos((k * TAU) / 3) * 0.026, Math.sin((k * TAU) / 3) * 0.026, 0); return h; }));
  groove.traverse((c) => { c.userData.part = 'scan'; });
  tongue.traverse((c) => { c.userData.part = 'scan'; });
  const arm = add(gScan, 'scan', rbox(0.17, 0.018, 0.02, mat.accent, SCAN.x - 0.07, SCAN.y + SCAN.r, -0.03, 0.004));
  add(gScan, 'scan', rbox(0.05, 0.14, 0.05, mat.paintDark, SCAN.x - 0.15, SCAN.y + 0.03, -0.04, 0.008),
    trumpet().translateX(SCAN.x - 0.125).translateY(SCAN.y));
  add(gScan, 'sliver', box(0.34, 0.01, 0.3, mat.mesh, 1.29, Y - 0.018, 0));
  // Spreader: opens the bundle to a flat sheet before drafting
  add(gScan, 'sliver', ...[-1, 1].map((s) => { const b = rbox(0.3, 0.02, 0.012, mat.steel, 1.3, Y, s * 0.075, 0.004); b.rotation.y = -s * 0.24; return b; }));

  // ---------- 4-over-3 drafting ----------
  const system = new FourOverThree({ parts: { back: 'back', middle: 'middle', front: 'front', tops: 'toprolls', bar: 'bar', arm: 'arm' }, speeds: f, funnel: { x: FUNNEL.x - X0, y: FUNNEL.y + 0.01 - Y } });
  system.base.position.set(X0, Y, 0);
  system.top.position.set(X0, Y, 0);
  gDraft.add(system.base);
  gTop.add(system.top);
  const lean = { x: X0 + system.lean.x, y: Y + system.lean.y };
  // Suction hood with cleaning lips
  add(gTop, 'suction', rbox(0.2, 0.035, 0.24, mat.plastic, 1.565, Y + 0.118, 0, 0.012), ...[BACK.x + 0.021, MID.x + 0.021].map((x) => box(0.004, 0.055, 0.22, mat.black, x, Y + 0.072, 0)));
  const elbow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(1.565, Y + 0.13, -0.05), V(1.565, Y + 0.24, -0.16), V(1.565, Y + 0.22, -0.4)]), 24, 0.034, 14), mat.plastic);
  add(gTop, 'suction', elbow);
  // Two servo motors: one for delivery, one that changes speed for the feed side
  const servo = (x, y, m) => { const g = motor({ r: 0.052, len: 0.18, material: m }); g.position.set(x, y, -0.29); return g; };
  add(gDraft, 'servo', servo(1.4, Y - 0.13, mat.accent), servo(1.68, Y - 0.13, mat.paintDark));
  const pulls = [[1.4, BACK, 0.02], [1.68, FRONT, 0.024]].map(([x, to, r]) => add(gDraft, 'servo', new BeltDrive({ a: [x, Y - 0.13], ra: 0.026, b: [to.x, Y - to.r], rb: r, z: -0.17, w: 0.018 })));

  // ---------- delivery ----------
  const exit = { x: X0 + system.exit.x, y: Y + system.exit.y };
  const web = add(gOut, 'web', new Web({ wide: 0.16, tip: 0.012, nx: 14, nz: 24 }));
  add(gOut, 'funnel', new THREE.Mesh(new THREE.LatheGeometry([[0.036, 0.034], [0.018, 0.012], [0.006, -0.012], [0.008, -0.02], [0.022, -0.012], [0.04, 0.032], [0.036, 0.034]].map(([r, y]) => new THREE.Vector2(r, y)), 32).translate(FUNNEL.x, FUNNEL.y, 0), mat.brass));
  const inlet = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 10, 28).rotateX(Math.PI / 2), mat.brass);
  inlet.position.set(COIL.x, COIL.head + 0.064, 0);
  add(group, 'coiler', inlet);
  const discs = [-1, 1].map((s) => add(gOut, 'calender', roll(DISC.r, 0.012, DISC.x + s * (DISC.r + 0.003), DISC.y, mat.steel)));
  for (const d of discs) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.016, 12).rotateX(Math.PI / 2).translate(0.018, 0, 0), mat.black); h.userData.part = 'calender'; d.add(h); }
  const out = add(gOut, 'sliver', new Strand({ points: 30, sides: 10, material: outMat }));
  const coiler = new Coiler({ x: COIL.x, r: CAN.r, h: CAN.h, head: COIL.head, lay: 0.2, material: outMat });
  group.add(coiler);

  // ---------- bearings, fittings, sensors ----------
  add(gDraft, 'front', ...[-1, 1].map((s) => rbox(0.15, 0.05, 0.012, mat.paintDark, X0 + 0.045, Y - 0.032, s * 0.148, 0.004)), bolts([-1, 1].flatMap((s) => [0, 0.044, 0.09].map((x) => [X0 + x, Y - 0.047, s * 0.157])), { r: 0.0045 }));
  add(gTop, 'arm', ...[-1, 1].map((s) => airCylinder([X0 + 0.125, Y + 0.16, s * 0.15], [X0 + 0.1, Y + 0.09, s * 0.15], 0.009)));
  add(gScan, 'scan', sensorHead(SCAN.x - 0.02, SCAN.y + SCAN.r * 2 + 0.035, -0.03, 0.8), bolts(ringOf(4, 0.012, SCAN.x, SCAN.y - SCAN.r, 0.0165), { r: 0.0022 }), hose([[SCAN.x - 0.15, SCAN.y + 0.1, -0.05], [SCAN.x - 0.12, SCAN.y + 0.2, -0.1], [SCAN.x, SCAN.y + 0.22, -0.3]], 0.005));
  add(gOut, 'calender', sensorHead(DISC.x - 0.1, DISC.y - 0.005, 0.012, 0.7), new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 18).translate(DISC.x, DISC.y - 0.075, 0), mat.duct));

  // ---------- live trace: thickness in and out ----------
  const trace = { in: [], out: [] };
  const plot = canvasTexture(512, 300, () => {});
  const board = new THREE.Group();
  board.add(rbox(0.36, 0.225, 0.02, mat.black, 0, 0, 0, 0.008), new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2).translate(0, 0, 0.0115), new THREE.MeshBasicMaterial({ map: plot, toneMapped: false })), box(0.012, 0.16, 0.012, mat.darkSteel, 0, -0.18, 0));
  board.position.set(1.2, Y + 0.3, -0.16);
  add(group, 'trace', board);
  const { trace: words } = data;
  function draw(on) {
    const c = plot.image, g = c.getContext('2d');
    g.fillStyle = '#0d1d27';
    g.fillRect(0, 0, 512, 300);
    [['in', words.in, 100, '#f0a35e'], ['out', words.out, 240, on ? '#5fd39b' : '#ff7a6b']].forEach(([k, name, y, color]) => {
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
      g.fillStyle = '#dbe7ec';
      g.font = '600 24px "Segoe UI", system-ui, sans-serif';
      g.fillText(tr(name), 14, y - 66);
      g.strokeStyle = color;
      g.lineWidth = 5;
      g.beginPath();
      trace[k].forEach((v, i) => g.lineTo((i / 149) * 512, y - (v - 1) * 105));
      g.stroke();
    });
    plot.needsUpdate = true;
  }

  // ---------- motion ----------
  const off = { top: 0, scan: 0, out: 0 };
  let travel = 0, clock = 0, sample = 0, ratio = 1, seen = 1, sent = 1, creepIn = 0;
  const turn = { scan: 0, disc: 0 };
  const route = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map(() => V()), false, 'centripetal'), line = Array.from({ length: 30 }, () => V());
  // Eight slivers side by side: thick places in one partly cover thin places in another
  const bundle = (s, size) => { let sum = 0; for (let i = 0; i < 8; i++) sum += wave(i, s + i * 0.31); return 1 + size * 0.42 * (sum / Math.sqrt(8)) * 0.8; };

  // Start with a full screen of curve, as if the machine had been running
  for (let i = 0; i < 150; i++) { trace.in.push(bundle(SCAN.x + (150 - i) * 0.0007, 0.6)); trace.out.push(1); }

  function update(dt, st) {
    const run = st.running ? dt : 0, t = run * st.speed;
    clock += run;
    const size = st.uneven;
    seen = bundle(SCAN.x - travel, size);                          // at the measuring rollers now
    const arriving = bundle((MID.x + FRONT.x) / 2 - travel, size); // the same place, once it reaches the main draft
    // Levelling: thick material is fed more slowly, thin material faster. Delivery speed never changes.
    const want = st.level ? 1 / arriving : 1;
    ratio += (want - ratio) * Math.min(1, st.level ? 1 : run * 6);
    sent = arriving * ratio;
    const vin = f.into * ratio;
    travel += vin * t;
    creepIn = (creepIn + vin * t) % 1000;
    pulls[0].turn((creepIn * 0.02) / BACK.r);
    pulls[1].turn(((turn.disc * DISC.r) / FRONT.r) * 0.024);
    system.thick = lerp(1, arriving, 0.9);
    system.run(t, { into: vin, mid: vin * data.model.breakDraft, out: f.out });

    turn.scan += (vin / SCAN.r) * t; turn.disc += (f.out / DISC.r) * t;
    groove.rotation.z = -turn.scan % TAU;
    tongue.rotation.z = turn.scan % TAU;
    tongue.position.y = SCAN.y + SCAN.r + 0.004 + (seen - 1) * 0.03; // movement drawn larger than life
    arm.position.y = tongue.position.y;
    arm.rotation.z = (seen - 1) * 0.12;
    discs[0].rotation.z = -turn.disc % TAU;
    discs[1].rotation.z = turn.disc % TAU;
    ext.turn(creepIn);

    feedMat.map.offset.y = (feedMat.map.offset.y - vin * t * 9) % 1;
    outMat.map.offset.y = (outMat.map.offset.y - f.out * t * 9) % 1;
    slivers.forEach((s, i) => s.set(paths[i], (k) => (k > 53 ? lerp(0.0095, 0.004, (k - 53) / 6) : 0.0095) * (1 + 0.42 * size * wave(i, runs[i][k] - travel))));
    spread.forEach((s, i) => s.set(fan[i], (k) => lerp(0.004, 0.0075, Math.min(1, k / 9)) * (1 + 0.3 * (bundle(fan[i][k].x - travel, size) - 1))));
    web.shape({ x: exit.x, y: exit.y }, { x: FUNNEL.x, y: FUNNEL.y + 0.012 }, clock, { sag: 0.012, ripple: 0.002, go: f.out * t });
    coiler.advance(f.out * t, st.can);
    const [a, b, c, d, e] = route.points;
    a.set(FUNNEL.x, FUNNEL.y, 0);
    b.set(DISC.x, DISC.y, 0);
    c.set(lerp(DISC.x, COIL.x, 0.55), COIL.head + 0.08, 0);
    d.set(COIL.x, COIL.head + 0.03, 0);
    coiler.mouth(e);
    route.updateArcLengths();
    line.forEach((p, i) => route.getPoint(i / 29, p));
    out.set(line, 0.0095 * (1 + (sent - 1) * 0.9));

    sample += run;
    if (sample > 0.07) {
      sample = 0;
      trace.in.push(seen); trace.in.shift();
      trace.out.push(sent); trace.out.shift();
      draw(st.level);
    }
  }

  function setCut(a, e) {
    Object.assign(off, { top: 0.09 * e, scan: -0.12 * e, out: -0.03 * e });
    gTop.position.y = off.top;
    gScan.position.x = off.scan * 0.4;
    gOut.position.y = off.out;
  }

  // ---------- views, names, figures ----------
  const view = (x, y, z, dir, w, h) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h] });
  const views = {
    section: view(-0.45, 1.05, 0, [0.16, 0.34, 1], 8.2, 2.9),
    creel: view(-2.0, 1.45, 0, [0.25, 0.42, 1], 5.0, 2.2),
    leveller: view(1.24, Y + 0.13, 0, [0.05, 0.22, 1], 0.86, 0.6),
    drafting: view(1.565, Y + 0.012, 0.08, [0.22, 0.26, 1], 0.36, 0.22),
    delivery: view(1.68, Y - 0.12, 0.02, [0.5, 0.18, 1], 0.42, 0.42),
    coiler: view(2.05, 0.95, 0, [0.35, 0.3, 1], 2.3, 2.0),
  };
  const partView = {
    creel: 'creel', powerroll: 'creel', sliver: 'creel', scan: 'leveller', trace: 'leveller', servo: 'leveller', back: 'drafting', middle: 'drafting', front: 'drafting', toprolls: 'drafting', bar: 'drafting',
    arm: 'drafting', suction: 'drafting', web: 'delivery', funnel: 'delivery', calender: 'delivery', coiler: 'coiler', can: 'coiler', changer: 'coiler',
  };
  const viewParts = {
    section: ['creel', 'powerroll', 'sliver', 'scan', 'toprolls', 'coiler', 'can', 'changer'], creel: ['creel', 'powerroll', 'sliver'], leveller: ['scan', 'trace', 'servo', 'toprolls', 'front'],
    drafting: ['back', 'middle', 'front', 'toprolls', 'bar', 'arm'], delivery: ['front', 'web', 'funnel', 'calender', 'suction'], coiler: ['coiler', 'can', 'changer', 'calender'],
  };
  const anchors = {
    creel: (o) => o.set(COLS[1], 0.7, 1.0),
    powerroll: (o) => o.set(COLS[2] + 0.09, RAIL_Y, 0.25),
    sliver: (o) => o.copy(paths[1][24]),
    scan: (o) => o.set(SCAN.x + gScan.position.x, SCAN.y - 0.02, 0.012),
    trace: (o) => o.set(1.2, Y + 0.34, -0.14),
    servo: (o) => o.set(1.4, Y - 0.13, -0.2),
    back: (o) => o.set(BACK.x, Y - BACK.r, 0.18),
    middle: (o) => o.set(MID.x, Y - MID.r, 0.18),
    front: (o) => o.set(FRONT.x, Y - FRONT.r, 0.18),
    toprolls: (o) => o.set(lean.x, lean.y + off.top, 0.115),
    bar: (o) => o.set(1.5785, Y + 0.04 + off.top, 0.121),
    arm: (o) => o.set(1.5, Y + 0.085 + off.top, 0.163),
    suction: (o) => o.set(1.565, Y + 0.125 + off.top, 0.12),
    web: (o) => o.set(lerp(exit.x, FUNNEL.x, 0.35), lerp(exit.y, FUNNEL.y, 0.35) + off.out, 0.04),
    funnel: (o) => o.set(FUNNEL.x + 0.03, FUNNEL.y + 0.01 + off.out, 0.02),
    calender: (o) => o.set(DISC.x + DISC.r, DISC.y + off.out, 0.008),
    coiler: (o) => o.set(COIL.x + 0.3, COIL.head, 0.28),
    can: (o) => o.set(COIL.x + 0.2, 0.6, 0.42),
    changer: (o) => o.set(2.86, 0.7, 0.46),
  };

  const pct = (v) => `${v >= 1 ? '+' : '−'}${Math.abs((v - 1) * 100).toFixed(0)}%`;
  function readouts(st) {
    const k = st.running ? st.speed : 0, n = (v) => Math.round(v).toLocaleString('en');
    const rpm = (label, v) => ({ label, real: `${n(v)} rpm`, shown: `${(v * k).toFixed(1)} rpm` });
    return [
      rpm('Front roller', f.front), rpm('Middle roller, now', f.middle * ratio), rpm('Back roller, now', f.back * ratio), rpm('Measuring rollers, now', f.scan * ratio),
      { label: 'Sliver out', real: `${data.model.deliveryMpm} m/min`, shown: `${(f.out * k * 1000).toFixed(0)} mm/s` },
      { label: 'Thickness coming in', real: pct(seen), shown: '' }, { label: 'Thickness going out', real: pct(sent), shown: '' },
    ];
  }
  const status = (st) => (!st.running ? '' : !st.level ? data.status.off : ratio < 0.97 ? data.status.thick : ratio > 1.03 ? data.status.thin : data.status.even);

  return { group, update, setCut, views, partView, viewParts, anchors, readouts, status, thin: new Set(['sliver', 'bar', 'web', 'funnel', 'calender']) };
}
