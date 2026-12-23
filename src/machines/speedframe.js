// Speed frame (roving frame): geometry and animation only. Text and figures live in data/speedframe.json.
// Metres. X runs along the machine, +Z is the operator's side; the cans stand behind.
import * as THREE from 'three';
import {
  ApronDraft, BeltDrive, bearing, bobbin, bolts, box, can, Copies, Cover, DraftFibres, emergencyStop, fuse, hose, lathe, loadCad, mat, motor, plate, rbox, roller,
  rollerGeometry, screen, sensorHead, signalLamp, sliverMaterial, Strand, tag, TAU, twistTexture, windTexture,
} from '../core/parts.js';

const { lerp, clamp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const N = 36, GAUGE = 0.115, HERO = N - 2;                       // two sections of 18, on the real gauge
const XS = Array.from({ length: N }, (_, i) => (i - (N - 1) / 2) * GAUGE);
const ROW = (i) => (i % 2 ? 1.8 : 2.0);                           // flyers stand in two staggered rows
const NIP = V(0, 1.66, 1.44), TILT = 0.44, RB = 0.0145, RT = 0.0155, MID = 0.052, BACK = 0.112;
const FY = 1.235, REACH = 0.086, FOOT = -0.414;                   // flyer: height of its arms, axis to leg, height of the presser
const TUBE = 0.0245, FULL = 0.076, WIND = [0.022, 0.428];         // bobbin: bare radius, full radius (152 mm across), winding height
const LEN = N * GAUGE, X1 = XS.at(-1) + 0.08;

const tubeMat = new THREE.MeshStandardMaterial({ map: windTexture('#b4553d', '#8f3f2b'), roughness: 0.55 });
const rovMat = new THREE.MeshStandardMaterial({ map: windTexture('#f5eedd', '#d5c6a1'), roughness: 1 });
rovMat.bumpMap = rovMat.map;
const TUBE_SHAPE = [[0.02, 0], [0.027, 0], [0.027, 0.014], [TUBE, 0.018], [TUBE, 0.418], [0.0265, 0.422], [0.0265, 0.43], [0.02, 0.43], [0.02, 0.4]];

function pack(fill) {
  const r = lerp(TUBE + 0.0006, FULL, Math.sqrt(fill)), taper = (r - TUBE) * 0.85;
  return { r, y0: WIND[0] + taper, y1: WIND[1] - taper, profile: [[TUBE, WIND[0]], [r, WIND[0] + taper], [r, WIND[1] - taper], [TUBE, WIND[1]]] };
}

// Cans behind the machine, five rows deep, and the way each sliver takes
const canAt = (i) => [(i % 8 - 3.5) * 0.53 + (Math.floor(i / 8) % 2 ? 0.12 : -0.12), 0.02, -0.17 - Math.floor(i / 8) * 0.525];
function creelPath(i) {
  const [x, , z] = canAt(i), end = XS[i];
  const c = new THREE.CatmullRomCurve3([V(x, 1.1, z), V(lerp(x, end, 0.25), 1.6, z + 0.03), V(lerp(x, end, 0.5), 1.985, z + 0.08), V(lerp(x, end, 0.65), 1.985, z + 0.25), V(lerp(x, end, 0.96), 1.97, 0.8), V(end, 1.85, 1.16), ...[-0.17, -BACK].map((s) => V(end, 0, s).applyAxisAngle(V(1, 0, 0), TILT).add(NIP))], false, 'centripetal');
  return c.getSpacedPoints(35);
}

export function createExterior() {
  const group = new THREE.Group(), covers = [];
  const cover = (shift, ...o) => { const c = new Cover(shift); c.add(...o); covers.push(c); group.add(c); return c; };
  // Creel
  const pots = can({ r: 0.245, h: 1.08 }), at = Array.from({ length: N }, (_, i) => canAt(i));
  const creel = tag('creel', new THREE.Group());
  creel.add(new Copies(pots.body, mat.plastic, at), new Copies(pots.fill, mat.fluff, at));
  const rows = [-0.12, -0.64, -1.17, -1.69, -2.22];
  for (const x of [-2.1, 0, 2.1]) creel.add(rbox(0.05, 0.06, 3.1, mat.paint, x, 1.93, -0.72, 0.012), box(0.05, 1.93, 0.05, mat.paint, x, 0.965, -2.28));
  creel.add(bolts([-2.1, 0, 2.1].flatMap((x) => rows.map((z) => [x, 1.965, z])), { face: 'y', r: 0.009 }));
  tag('creel', creel);
  const lift = tag('powerroll', new Copies(rollerGeometry({ r: 0.02, len: 4.3 }), mat.duct, rows.map((z) => [0, 1.965, z + 0.09])));
  const eyes = tag('powerroll', new Copies(new THREE.TorusGeometry(0.013, 0.003, 8, 18), mat.brass, XS.map((x) => [x, 1.852, 1.165])));
  const slivers = tag('sliver', new THREE.Group()), sliverMat = sliverMaterial(10), all = [];
  for (let i = 0; i < N; i++) { const s = new Strand({ points: 36, sides: 7, material: sliverMat }); s.set(creelPath(i), (k) => (k > 32 ? lerp(0.0075, 0.005, (k - 32) / 3) : 0.0075)); all.push(s); }
  slivers.add(fuse(all));
  tag('sliver', slivers);
  // Frame: back wall, drafting beam, flyer beam, foot
  const beam = tag('flyerrail', new THREE.Group());
  beam.add(rbox(LEN + 0.12, 0.085, 0.37, mat.paint, 0, FY + 0.068, 1.9, 0.02), box(LEN + 0.12, 0.012, 0.38, mat.accent, 0, FY + 0.03, 1.9),
    new Copies(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 24), mat.darkSteel, XS.map((x, i) => [x, FY + 0.118, ROW(i)])), bolts(XS.filter((_, i) => i % 3 === 0).map((x) => [x + GAUGE / 2, FY + 0.075, 2.087])));
  tag('flyerrail', beam);
  group.add(creel, lift, eyes, slivers, beam, box(LEN + 0.2, 1.5, 0.04, mat.liner, 0, 0.85, 1.14), rbox(LEN + 0.2, 0.07, 0.1, mat.paint, 0, 1.52, 1.22, 0.015), box(LEN + 0.3, 0.1, 1.1, mat.paintDark, 0, 0.05, 1.68));
  // Headstocks
  const head = (x, w) => [rbox(w, 1.98, 1.24, mat.paint, x, 1.0, 1.7, 0.05), rbox(w - 0.08, 0.1, 1.26, mat.accent, x, 1.86, 1.7, 0.02), rbox(w * 0.72, 1.2, 0.02, mat.paintDark, x, 0.86, 2.32, 0.02),
    new Copies(new THREE.BoxGeometry(w * 0.5, 0.01, 0.01), mat.darkSteel, Array.from({ length: 10 }, (_, i) => [x, 0.34 + i * 0.03, 2.334]))];
  group.add(...head(-2.62, 0.86));
  const panel = screen('Speed frame', 0.32, 0.22), sign = plate('hand', '', 0.15, 0.075), volt = plate('volt', '', 0.15, 0.075);
  panel.position.set(-2.62, 1.62, 2.335);
  sign.position.set(-2.78, 1.4, 2.332);
  volt.position.set(-2.46, 1.4, 2.332);
  group.add(panel, sign, volt, emergencyStop(-2.34, 1.62, 2.335), signalLamp(-2.4, 1.99, 1.9));
  cover([0.95, 0, 0], ...head(2.46, 0.6));
  // Front guard: clear doors, and the cover over the drafting rollers
  cover([0, 0, 0.55], ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => { const w = LEN / 4 - 0.02, x = k * (LEN / 4); return [box(w, 0.66, 0.008, mat.glass, x, 0.78, 2.16), box(w, 0.03, 0.02, mat.darkSteel, x, 1.11, 2.16), box(w, 0.36, 0.02, mat.paint, x, 0.27, 2.16), rbox(0.14, 0.02, 0.03, mat.black, x, 1.06, 2.18, 0.006)]; }));
  cover([0, 0.5, 0], rbox(LEN + 0.1, 0.03, 0.34, mat.paint, 0, 1.79, 1.4, 0.012), box(LEN + 0.1, 0.02, 0.006, mat.accent, 0, 1.79, 1.572));
  // Standing flyers and bobbins, shown until the machine is opened
  const still = new THREE.Group(), b = bobbin({ tube: TUBE_SHAPE, wound: pack(0.5).profile, segments: 20 }), seat = XS.map((x, i) => [x, 0.52, ROW(i)]);
  still.add(new Copies(b.tube, tubeMat, seat), new Copies(b.wound, rovMat, seat));
  group.add(still);
  return {
    group, pick: [creel, lift, eyes, slivers, beam], still,
    setOpen(open) { still.visible = !open; },
    setCut(a, e = 0) { for (const c of covers) c.set(a); beam.position.y = 0.16 * e; },
    feed(d) { lift.place(() => d / 0.02, 0, 'x'); sliverMat.map.offset.y = -(d * 10) % 1; },
  };
}

export function figures(m) {
  const tex = 590.5 / m.rovingNe, twist = (m.twistMultiplier * Math.sqrt(m.rovingNe)) / 0.0254, out = m.flyerRpm / twist / 60, draft = (m.sliverKtex * 1000) / tex;
  return {
    tex, twist, out, draft, into: out / draft, mid: (out / draft) * m.breakDraft, frontRpm: (out / (TAU * RB)) * 60,
    lead: (r) => (out / (TAU * r)) * 60, // extra turns the bobbin needs, to wind on at radius r
    hours: ((m.bobbinKg * 1e6) / tex) / (out * 3600),
  };
}
export function calculated(m) {
  const f = figures(m), n = (v) => Math.round(v).toLocaleString('en');
  return { tex: `${n(f.tex)} tex`, twist: `${n(f.twist)} turns per metre`, out: `${(f.out * 60).toFixed(1)} m/min`, draft: f.draft.toFixed(1), front: `${n(f.frontRpm)} rpm`, lead: `${n(f.lead(TUBE))} rpm on the bare tube, ${n(f.lead(FULL))} rpm when full`, hours: `about ${f.hours.toFixed(1)} hours` };
}

export async function createInternals({ data, ext }) {
  const cad = await loadCad('flyer'), md = data.model, f = figures(md), group = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const seats = XS.map((x, i) => [x, FY, ROW(i)]), hx = XS[HERO], hz = ROW(HERO);

  // ---------- drafting ----------
  const system = new ApronDraft({ xs: XS, width: LEN + 0.04, rb: RB, rt: RT, mid: MID, back: BACK, noseAt: 0.03 }), draft = system.group;
  draft.rotation.x = TILT;
  draft.position.copy(NIP);
  group.add(draft);
  const guide = new Copies(new THREE.CylinderGeometry(0.011, 0.006, 0.024, 18, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9b931', side: THREE.DoubleSide, roughness: 0.5 }), XS.map((x) => [x, 0, -0.16]));
  add(draft, 'back', guide, box(LEN + 0.04, 0.006, 0.02, mat.steel, 0, -0.012, -0.16));
  const NEAR = 620, FAR = 14, APEX = 0.012, fibres = new DraftFibres({ count: NEAR * 2 + FAR * (N - 2), start: -0.03, end: BACK + APEX, length: 0.029, thick: 0.00022, nips: [{ at: -1, v: f.into }, { at: BACK - MID, v: f.mid }, { at: BACK, v: f.out }] });
  draft.add(fibres);
  const strandOf = (i) => (i < NEAR ? HERO : i < NEAR * 2 ? HERO + 1 : (i - NEAR * 2) % (N - 2));
  const point = (o, s, k) => {
    const x = XS[strandOf(k.i)];
    if (s <= BACK) { const u = clamp(s / BACK, 0, 1); return o.set(x + k.lat * lerp(0.0062, 0.0042, u), k.h * lerp(0.0032, 0.0005, Math.sqrt(u)), s - BACK); }
    const d = s - BACK, u = d / APEX;
    return o.set(x + k.lat * 0.0042 * (1 - u), RB * (Math.cos(d / RB) - 1) + 0.0002, RB * Math.sin(d / RB));
  };
  // Suction under the front rollers, drive at the end
  const pipe = roller({ r: 0.022, len: LEN }, mat.plastic);
  pipe.position.set(0, 1.585, 1.37);
  add(group, 'suction', pipe, new Copies(new THREE.CylinderGeometry(0.006, 0.01, 0.04, 14).rotateX(0.9), mat.plastic, XS.map((x) => [x, 1.606, 1.406])));

  // ---------- flyers ----------
  const flyers = new THREE.Group();
  group.add(flyers);
  const body = new Copies(cad.body, mat.steel, seats), collar = new Copies(cad.collar, mat.darkSteel, seats), turn = (i) => spin + (i % 2) * (Math.PI / 2);
  add(flyers, 'flyer', body);
  const arm = new Copies(new THREE.BufferGeometry(), mat.brass, seats);
  add(flyers, 'presser', collar, arm);
  const rovingMat = new THREE.MeshStandardMaterial({ map: twistTexture('#f8f2e4', '#cdbb8f'), roughness: 1 });
  rovingMat.map.repeat.y = 55;
  const onLeg = new Strand({ points: 46, sides: 8, material: rovingMat }), leg = new Copies(onLeg.geometry, rovingMat, seats);
  add(flyers, 'roving', leg);
  // From the front rollers to the flyer tops: one path for each row
  const down = [0, 1].map((row) => {
    const s = new Strand({ points: 16, sides: 8, material: rovingMat }), zEnd = row ? 1.8 : 2.0, from = V(0, RB * (Math.cos(APEX / RB) - 1), RB * Math.sin(APEX / RB)).applyAxisAngle(V(1, 0, 0), TILT).add(NIP);
    s.userData.from = from;
    s.userData.to = V(0, FY + 0.112, zEnd);
    add(group, 'roving', new Copies(s.geometry, rovingMat, XS.filter((_, i) => i % 2 === row).map((x) => [x, 0, 0])));
    return s;
  });
  for (const m of [leg, ...group.children.filter((c) => c.userData.part === 'roving')]) m.frustumCulled = false;
  add(group, 'sensor', sensorHead(hx - 0.05, FY + 0.19, hz + 0.02, 1.1), box(0.01, 0.07, 0.01, mat.darkSteel, hx - 0.06, FY + 0.15, hz + 0.01));

  // ---------- bobbins on their rail ----------
  const rail = new THREE.Group();
  group.add(rail);
  const rb = bobbin({ tube: TUBE_SHAPE, wound: pack(0.5).profile, segments: 40 }), stand = XS.map((x, i) => [x, 0, ROW(i)]);
  const tubes = new Copies(rb.tube, tubeMat, stand), wound = new Copies(rb.wound, rovMat, stand);
  add(rail, 'bobbin', tubes, wound);
  add(rail, 'crown', new Copies(lathe([[0, 0.03], [0.016, 0.026], [0.019, 0.012], [0.026, 0.006], [0.026, -0.012], [0, -0.012]], 28), mat.brass, stand));
  add(rail, 'bobbinrail', rbox(LEN + 0.1, 0.075, 0.36, mat.paintDark, 0, -0.052, 1.9, 0.015), bolts(XS.filter((_, i) => i % 3 === 1).map((x) => [x + GAUGE / 2, -0.05, 2.083])), box(LEN + 0.1, 0.012, 0.004, mat.accent, 0, -0.026, 2.082));
  const screws = [-1.1, 1.1].map((x) => { const g = lathe(Array.from({ length: 60 }, (_, i) => [0.016 + (i % 2) * 0.0035, 0.1 + i * 0.014]), 20); const m = new THREE.Mesh(g, mat.steel); m.position.set(x, 0, 1.66); return m; });
  add(group, 'bobbinrail', ...screws, ...[-1.1, 1.1].map((x) => { const m = motor({ r: 0.05, len: 0.15 }); m.rotation.x = Math.PI / 2; m.position.set(x, 0.17, 1.52); return m; }));
  add(rail, 'bobbinrail', ...[-1.1, 1.1].map((x) => rbox(0.08, 0.05, 0.08, mat.brass, x, -0.05, 1.66, 0.008)));
  // Flyer and bobbin drives at the open end
  const drive = new BeltDrive({ a: [1.62, 0.62], ra: 0.05, b: [1.9, FY + 0.07], rb: 0.075 });
  drive.rotation.y = -Math.PI / 2;
  drive.position.set(X1 + 0.05, 0, 0);
  const flyMotor = motor({ r: 0.085, len: 0.24 });
  flyMotor.rotation.y = -Math.PI / 2;
  flyMotor.position.set(X1 + 0.22, 0.62, 1.62);
  add(group, 'drive', drive, flyMotor);
  // Doffing store: empty tubes waiting on a belt inside the machine
  add(group, 'doffer', rbox(LEN + 0.1, 0.03, 0.09, mat.black, 0, 0.16, 1.3, 0.008), new Copies(rb.tube, tubeMat, XS.filter((_, i) => i % 2 === 0).map((x) => [x, 0.18, 1.3])), hose([[2.0, 0.12, 1.24], [2.1, 0.2, 1.22], [2.12, 0.6, 1.2]], 0.01));

  // ---------- motion ----------
  let spin = 0, wind = 0, stroke = 0, fed = 0, shown = -1, P = null, railY = 0.6, extra = 0;
  const off = { fly: 0 };
  function shape(fill) {
    P = pack(fill);
    shown = fill;
    wound.geometry.dispose();
    wound.geometry = lathe(P.profile, 48);
    const uv = wound.geometry.attributes.uv, ps = wound.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, ps.getY(i) * 14);
    // Presser: a finger on the hollow leg, long enough to touch the bobbin
    const a = 0.081, beta = Math.acos(clamp((REACH ** 2 + a ** 2 - (P.r + 0.004) ** 2) / (2 * REACH * a), -1, 1)), ex = REACH - a * Math.cos(beta), ez = a * Math.sin(beta);
    const finger = new THREE.ExtrudeGeometry(new THREE.Shape([[0, -0.005], [a - 0.012, -0.0035], [a + 0.004, -0.009], [a + 0.006, 0.009], [a - 0.012, 0.0035], [0, 0.005]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.003, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1 }).translate(0.008, 0, -0.0015);
    finger.rotateY(Math.PI + beta).translate(REACH, FOOT, 0);
    arm.geometry.dispose();
    arm.geometry = finger;
    // Roving: down the hollow neck, out along the arm, down the leg, twice round the finger, on to the bobbin
    const pts = [V(0, 0.108, 0), V(0, 0.03, 0), V(0.016, 0.017, 0), V(0.05, 0.016, 0), V(0.078, 0.003, 0), V(REACH + 0.006, -0.05, 0), V(REACH + 0.0068, -0.2, 0), V(REACH + 0.0068, FOOT + 0.04, 0), V(REACH + 0.003, FOOT + 0.01, 0.007)];
    const dir = V(ex - REACH, 0, ez).normalize(), side = V(0, 1, 0).cross(dir);
    for (let i = 1; i <= 12; i++) { const u = i / 12, t = u * TAU * 2; pts.push(V(REACH, FOOT, 0).addScaledVector(dir, 0.012 + u * (a - 0.018)).addScaledVector(side, 0.006 * Math.cos(t)).add(V(0, 0.007 * Math.sin(t), 0))); }
    const a0 = Math.atan2(ez, ex);
    for (let i = 0; i <= 7; i++) { const t = a0 + i * 0.16; pts.push(V((P.r + 0.0022) * Math.cos(t), FOOT, (P.r + 0.0022) * Math.sin(t))); }
    onLeg.set(new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(45), 0.0023);
  }

  function update(dt, st) {
    const run = st.running ? dt : 0, t = run * st.speed;
    if (Math.abs(st.fill - shown) > 0.003) shape(st.fill);
    const rps = md.flyerRpm / 60;
    extra = f.lead(P.r) / 60;
    spin = (spin - TAU * rps * t) % TAU;                                    // clockwise from above: Z twist
    wind = (wind - TAU * (rps + extra * (st.leadX ? 5 : 1)) * t) % TAU;     // the bobbin runs a little faster
    for (const c of [body, collar, arm, leg]) c.place(turn);
    for (const c of [tubes, wound]) c.place((i) => wind + i);
    // Rail: the finger stays at one height, the bobbins travel past it
    stroke = (stroke + run / (st.reducedMotion ? 40 : 18)) % 1;
    const u = stroke < 0.5 ? stroke * 2 : 2 - stroke * 2;
    railY = FY + FOOT - lerp(P.y0, Math.max(P.y0 + 0.001, P.y1), u);
    rail.position.y = railY;
    for (const s of screws) s.rotation.y = railY * 60;
    system.run(t, { back: f.into, middle: f.mid, front: f.out });
    fibres.advance(t);
    fibres.lay(point, st.process === 'combed' ? 0.25 : 0.5);
    fed = (fed + f.into * t) % 1000;
    ext.feed(fed);
    rovingMat.map.offset.y = (rovingMat.map.offset.y - f.out * t * 55) % 1;
    drive.turn((-spin / 1) * 0.075);
    down.forEach((s) => { const { from, to } = s.userData, a = V(from.x, from.y + draft.position.y - NIP.y, from.z), b = V(to.x, to.y + off.fly, to.z); s.set(Array.from({ length: 16 }, (_, i) => { const k = i / 15; return a.clone().lerp(b, k).add(V(0, -0.014 * Math.sin(Math.PI * k), 0)); }), 0.0022); });
  }

  function setCut(a, e) {
    off.fly = 0.16 * e;
    flyers.position.y = off.fly;
    draft.position.y = NIP.y + 0.2 * e;
    system.pressed.position.y = 0.024 * e;
    system.arms.position.y = 0.06 * e;
  }

  const view = (x, y, z, dir, w, h, track) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [w, h], track });
  const views = {
    section: view(-0.05, 1.05, 0.2, [0.55, 0.55, 1], 7.4, 3.2),
    creel: view(0, 1.5, -0.6, [0.7, 0.75, 1], 5.4, 2.6),
    drafting: () => view(hx + 0.04, NIP.y + 0.02 + draft.position.y - NIP.y, 1.4, [0.95, 0.75, 0.75], 0.42, 0.3)(),
    flyer: view(hx - 0.02, 1.05, hz - 0.02, [0.55, 0.32, 1], 0.72, 0.95),
    presser: () => view(hx + 0.005, FY + FOOT + off.fly, hz, [0.45, 0.6, 1], 0.42, 0.32)(),
    build: view(hx - 0.12, 0.72, hz, [0.5, 0.25, 1], 0.9, 0.95),
    drive: view(X1 + 0.05, 0.95, 1.75, [1, 0.25, 0.75], 1.0, 1.1),
  };
  const partView = { creel: 'creel', powerroll: 'creel', sliver: 'creel', back: 'drafting', middle: 'drafting', front: 'drafting', arm: 'drafting', suction: 'drafting', roving: 'flyer', flyerrail: 'flyer', flyer: 'flyer', sensor: 'flyer', presser: 'presser', bobbin: 'build', crown: 'build', bobbinrail: 'build', drive: 'drive', doffer: 'section' };
  const viewParts = {
    section: ['creel', 'powerroll', 'sliver', 'arm', 'flyerrail', 'flyer', 'bobbin', 'bobbinrail', 'drive'], creel: ['creel', 'powerroll', 'sliver'], drafting: ['back', 'middle', 'front', 'arm', 'suction'],
    flyer: ['roving', 'flyerrail', 'flyer', 'presser', 'bobbin', 'sensor'], presser: ['presser', 'roving', 'bobbin', 'flyer'], build: ['bobbin', 'bobbinrail', 'presser', 'crown', 'flyer'], drive: ['drive', 'flyerrail', 'bobbinrail', 'bobbin'],
  };
  const d = (o, x, y, z) => { draft.updateMatrix(); return o.set(x, y, z).applyMatrix4(draft.matrix); };
  const swing = (o, x, y, z) => { const a = turn(HERO), c = Math.cos(a), s = Math.sin(a); return o.set(hx + x * c + z * s, FY + y + off.fly, hz - x * s + z * c); };
  const anchors = {
    creel: (o) => o.set(...canAt(7)).add(V(0.1, 0.7, 0.2)), powerroll: (o) => o.set(1.7, 1.97, -0.55), sliver: (o) => o.copy(creelPath(HERO)[20]),
    back: (o) => d(o, hx + 0.13, RT + system.pressed.position.y, -BACK), middle: (o) => d(o, hx + 0.13, 0.014 + system.pressed.position.y, -0.036), front: (o) => d(o, hx + 0.13, RT + system.pressed.position.y, 0),
    arm: (o) => d(o, system.armX.at(-1)[0], 0.055 + system.arms.position.y, -0.08), suction: (o) => o.set(hx + 0.16, 1.585, 1.39),
    roving: (o) => o.set(hx, lerp(NIP.y, FY + 0.112 + off.fly, 0.6), lerp(NIP.z, hz, 0.6)), flyerrail: (o) => o.set(hx - 0.12, FY + 0.07 + off.fly, 2.09), flyer: (o) => swing(o, REACH, -0.16, 0), presser: (o) => swing(o, REACH - 0.02, FOOT, 0.03),
    sensor: (o) => o.set(hx - 0.05, FY + 0.19, hz + 0.03), bobbin: (o) => o.set(hx + P.r * 0.7, railY + 0.12, hz + P.r * 0.7), crown: (o) => o.set(hx + 0.026, railY, hz), bobbinrail: (o) => o.set(hx - 0.17, railY - 0.05, 2.085),
    drive: (o) => o.set(X1 + 0.05, 0.95, 1.75), doffer: (o) => o.set(0.3, 0.3, 1.33),
  };
  const homes = { flyer: (o) => o.set(hx + 0.09, FY - 0.16, hz), presser: (o) => o.set(hx + 0.09, FY + FOOT, hz) };
  function readouts(st) {
    const k = st.running ? st.speed : 0, x = st.leadX ? 5 : 1, rpm = (label, v, s = v) => ({ label, real: `${Math.round(v).toLocaleString('en')} rpm`, shown: `${(s * k).toFixed(1)} rpm` });
    return [rpm('Flyer', md.flyerRpm), rpm('Bobbin', md.flyerRpm + extra * 60, md.flyerRpm + extra * 60 * x), rpm('Bobbin ahead by', extra * 60, extra * 60 * x), rpm('Front roller', f.frontRpm), rpm('Back roller', f.frontRpm / f.draft),
      { label: 'Roving made', real: `${(f.out * 60).toFixed(1)} m/min`, shown: `${(f.out * k * 1000).toFixed(1)} mm/s` }, { label: 'Bobbin across', real: `${Math.round(P.r * 2000)} mm`, shown: '' }];
  }
  return { group, update, setCut, views, partView, viewParts, anchors, homes, readouts, thin: new Set(['roving', 'presser', 'sensor', 'crown']) };
}
