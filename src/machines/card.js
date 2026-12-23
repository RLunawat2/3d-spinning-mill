// Card: geometry and animation only. Text and figures live in data/card.json.
// Metres. The cotton travels along +X. Seen from the front (+Z), a positive turn is anticlockwise.
import * as THREE from 'three';
import {
  airCylinder, arc, bearing, BeltDrive, bolts, box, casing, Coiler, coilerHousing, Copies, Cover, emergencyStop, hose, markTexture, mat, motor, rbox,
  ringOf, rollerGeometry, rough, screen, sensorHead, signalLamp, sliverMaterial, Strand, tag, TAU, toothedGeometry, track, tuftGeometry, Web,
} from '../core/parts.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const polar = (c, r, deg) => [c.x + r * Math.cos(deg * DEG), c.y + r * Math.sin(deg * DEG)];
const beside = (c, d, deg, r) => { const [x, y] = polar(c, d, deg); return { x, y, r }; };

const WIDE = 1.5; // working width
const CYL = { x: -0.35, y: 1.02, r: 0.59 };
const LICK = beside(CYL, CYL.r + 0.1265 + 0.003, 200, 0.1265);
const FEED = beside(LICK, LICK.r + 0.05 + 0.005, 158, 0.05);
const DOFF = beside(CYL, CYL.r + 0.34 + 0.003, -22, 0.34);
const TAKE = beside(DOFF, DOFF.r + 0.055 + 0.003, 8, 0.055);
const NIP = { x: 1.07, y: 0.775, r: 0.045 };           // squeezing rollers
const TRUMPET = { x: 1.47, y: 0.775 };
const CHUTE = { x: -2.25, w: 0.8, h: 3.65, d: 1.78 };
const COIL = { x: 2.62, r: 0.45, h: 1.12, head: 1.42 };
const ACTIVE = [22, 158];                               // flats at work over this part of the cylinder

const HULL = [[-1.72, 0.12], [-1.72, 1.42], [-1.36, 1.8], [-0.98, 2.06], [0.3, 2.06], [0.78, 1.78], [1.22, 1.22], [1.74, 1.08], [1.74, 0.12]];

export function createExterior() {
  const group = new THREE.Group();
  const chute = casing({ x: CHUTE.x, w: CHUTE.w, h: CHUTE.h, d: CHUTE.d, doors: 1, window: true, fill: [0.8] });
  // Body: side walls cut to the outline, and a skin of panels over the top
  const outline = () => new THREE.Shape(HULL.map(([x, y]) => new THREE.Vector2(x, y)));
  const wall = new THREE.ExtrudeGeometry(outline(), { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  const back = new THREE.Mesh(wall, mat.liner), side = new Cover([0, 0, 0.55]), skin = new Cover([0, 0.55, 0]);
  back.position.z = -0.96;
  side.add(new THREE.Mesh(wall, mat.paint));
  side.children[0].position.z = 0.92;
  // Doors, kick panel and drive cover on the operator's side
  for (const [x, w, h, y] of [[-1.13, 0.96, 1.0, 0.72], [-0.12, 0.98, 1.36, 0.9], [0.92, 0.98, 0.78, 0.62]])
    side.add(rbox(w, h, 0.02, mat.paint, x, y, 0.968, 0.02), rbox(0.02, 0.22, 0.03, mat.black, x + w * 0.42, y, 0.984, 0.008));
  side.add(box(3.4, 0.1, 0.012, mat.paintDark, 0, 0.17, 0.962), rbox(1.9, 0.07, 0.014, mat.accent, -0.35, 1.74, 0.962, 0.005));
  for (let i = 1; i < HULL.length - 2; i++) {
    const [ax, ay] = HULL[i], [bx, by] = HULL[i + 1], p = rbox(Math.hypot(bx - ax, by - ay) + 0.02, 0.028, 1.88, i === 3 ? mat.paintDark : mat.paint, (ax + bx) / 2, (ay + by) / 2, 0, 0.012);
    p.rotation.z = Math.atan2(by - ay, bx - ax);
    skin.add(p);
  }
  // Coiler: head, posts and can plate
  const coiler = coilerHousing({ x: COIL.x, head: COIL.head });
  const panel = screen('Card', 0.34, 0.24);
  panel.position.set(COIL.x - 0.2, COIL.head + 0.17, 0.605);
  group.add(chute.shell, chute.front, back, side, skin, coiler, panel, emergencyStop(COIL.x + 0.2, COIL.head + 0.17, 0.605), signalLamp(COIL.x + 0.42, COIL.head + 0.35, -0.4),
    box(3.44, 0.1, 1.7, mat.paintDark, 0, 0.06, 0));
  // Suction pipe for waste, at the back
  const pipe = tag('strips', new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.2, 24).rotateZ(Math.PI / 2).translate(0, 0.5, -1.12), mat.duct));
  group.add(pipe);
  return {
    group, pick: [coiler, pipe],
    setOpen() {},
    setCut(a) { for (const c of [side, skin, chute.front]) c.set(a); },
  };
}

export function figures(m) {
  const wall = (mm, rpm) => (Math.PI * mm * 0.001 * rpm) / 60; // surface speed, m/s
  const turn = (v, mm) => (v / (Math.PI * mm * 0.001)) * 60;
  const cylinder = wall(m.cylinderMm, m.cylinderRpm), licker = cylinder * m.lickerRatio;
  const delivery = (m.kgPerHour * 1000) / 60 / m.sliverKtex / 60; // m/s
  const draft = m.battGm / m.sliverKtex, feed = delivery / draft;
  return {
    cylinder, licker, delivery, draft, feed, flat: m.flatMmMin / 60000,
    lickerRpm: turn(licker, m.lickerMm), dofferRpm: turn(delivery, m.dofferMm), feedRpm: turn(feed, m.feedMm),
    count: 590.5 / (m.sliverKtex * 1000),
  };
}
export function calculated(m) {
  const f = figures(m);
  return {
    cylinder: `${f.cylinder.toFixed(1)} m/s`, licker: `${Math.round(f.lickerRpm).toLocaleString('en')} rpm`, delivery: `${Math.round(f.delivery * 60)} m/min`, draft: `${Math.round(f.draft)}`,
    doffer: `${Math.round(f.dofferRpm)} rpm`, feed: `${(f.feed * 60).toFixed(1)} m/min`, count: `${f.count.toFixed(2)} Ne`, ratio: `about ${Math.round(f.cylinder / f.delivery * 10) / 10} to 1`,
  };
}

export async function createInternals({ data }) {
  const f = figures(data.model), rps = (rpm) => (rpm / 60) * TAU;
  const w = { cyl: rps(data.model.cylinderRpm), lick: rps(f.lickerRpm), doff: rps(f.dofferRpm), feed: rps(f.feedRpm) };
  const group = new THREE.Group();
  const gLick = new THREE.Group(), gDoff = new THREE.Group(), gFlat = new THREE.Group(), gFeed = new THREE.Group();
  const add = (parent, part, ...objs) => { tag(part, ...objs); parent.add(...objs); return objs[0]; };
  const at = (o, c, z = 0) => { o.position.set(c.x, c.y, z); return o; };
  const cyl = (r, len, m) => new THREE.Mesh(rollerGeometry({ r, len, axis: 'z' }), m);
  const wire = (c, opts) => at(new THREE.Mesh(toothedGeometry({ r: c.r, len: WIDE, bore: Math.min(0.035, c.r * 0.35), ...opts }), opts.metal ?? clothing), c);

  // Wire clothing is darker than bare steel, so the fibres on it stand out
  const clothing = new THREE.MeshStandardMaterial({ color: '#67727b', metalness: 0.7, roughness: 0.42 });
  const polished = new THREE.MeshStandardMaterial({ map: markTexture('#c2cad1', '#7d8891'), metalness: 0.75, roughness: 0.3 });
  // ---------- rollers. The lean of the teeth shows which way each wire works ----------
  const cylinder = add(group, 'cylinder', wire(CYL, { teeth: 210, depth: 0.011, lean: -1, holes: 8 }));
  const licker = add(gLick, 'licker', wire(LICK, { teeth: 44, depth: 0.014, lean: 1, holes: 5 }));
  const doffer = add(gDoff, 'doffer', wire(DOFF, { teeth: 150, depth: 0.01, lean: -1, holes: 6 })); // points face the cylinder's
  const take = add(gDoff, 'takeoff', wire(TAKE, { teeth: 26, depth: 0.006, lean: -1, metal: mat.darkSteel }));
  const feed = add(gFeed, 'feed', at(new THREE.Mesh(rollerGeometry({ r: FEED.r, len: WIDE, flutes: 22, axis: 'z' }), mat.flute), FEED));
  const nips = [1, -1].map((s) => add(gDoff, 'squeeze', at(new THREE.Mesh(rollerGeometry({ r: NIP.r, len: WIDE, axis: 'z' }), polished), { x: NIP.x, y: NIP.y + s * (NIP.r + 0.0015) })));
  for (const [g, c, r, part] of [[group, CYL, 0.075, 'cylinder'], [gLick, LICK, 0.034, 'licker'], [gDoff, DOFF, 0.05, 'doffer'], [gDoff, TAKE, 0.017, 'takeoff'], [gFeed, FEED, 0.018, 'feed']])
    add(g, part, at(cyl(r * 0.8, WIDE + 0.22, mat.darkSteel), c), at(cyl(r * 1.5, 0.05, mat.paintDark), c, WIDE / 2 + 0.07), at(cyl(r * 1.5, 0.05, mat.paintDark), c, -WIDE / 2 - 0.07));

  // Curved sheet following a roller, thin and slightly longer than the working width
  const sheet = (c, r, from, to, thick, m, len = WIDE + 0.04) => {
    const pts = [...arc(c.x, c.y, r, from * DEG, to * DEG, 30), ...arc(c.x, c.y, r + thick, to * DEG, from * DEG, 30)];
    return new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2), m);
  };
  // Bars set round a roller: fixed flats and mote knives
  const bars = (c, r, angles, [bw, bh], m, tilt = 0) => {
    const k = new THREE.InstancedMesh(new THREE.BoxGeometry(bw, bh, WIDE), m, angles.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    angles.forEach((a, i) => { const [x, y] = polar(c, r, a); k.setMatrixAt(i, M.compose(V(x, y), Q.setFromAxisAngle(V(0, 0, 1), a * DEG + tilt), V(1, 1, 1))); });
    return k;
  };

  // ---------- feed: plate over the roller, so roller and licker-in move the same way where they meet ----------
  const dish = new THREE.Shape([...arc(FEED.x, FEED.y, FEED.r + 0.012, 150 * DEG, 28 * DEG, 14), [FEED.x + 0.075, FEED.y + 0.14], [FEED.x - 0.16, FEED.y + 0.14], [FEED.x - 0.16, FEED.y + 0.075]].map(([x, y]) => new THREE.Vector2(x, y)));
  add(gFeed, 'plate', new THREE.Mesh(new THREE.ExtrudeGeometry(dish, { depth: WIDE, bevelEnabled: false }).translate(0, 0, -WIDE / 2), mat.paintDark));
  add(gLick, 'knives', bars(LICK, LICK.r + 0.03, [238, 292], [0.045, 0.008], mat.steel, 0.5), sheet(LICK, LICK.r + 0.012, 246, 286, 0.008, mat.mesh), sheet(LICK, LICK.r + 0.012, 300, 336, 0.008, mat.mesh));
  const duct1 = at(cyl(0.05, WIDE + 0.3, mat.plastic), { x: LICK.x - 0.12, y: LICK.y - 0.2 }), duct2 = at(cyl(0.05, WIDE + 0.3, mat.plastic), { x: LICK.x + 0.09, y: LICK.y - 0.23 });
  add(gLick, 'knives', duct1, duct2);

  // ---------- fixed carding zones and covers round the cylinder ----------
  add(group, 'fixed', bars(CYL, CYL.r + 0.026, [163, 168, 173, 182], [0.036, 0.044], mat.darkSteel), bars(CYL, CYL.r + 0.026, [16, 11, 6, -3], [0.036, 0.044], mat.darkSteel));
  add(group, 'fixed', bars(CYL, CYL.r + 0.02, [177.5, 1.5], [0.05, 0.007], mat.steel, 0.5), at(cyl(0.04, WIDE + 0.3, mat.plastic), beside(CYL, CYL.r + 0.09, 178)), at(cyl(0.04, WIDE + 0.3, mat.plastic), beside(CYL, CYL.r + 0.09, 1)));
  add(group, 'casing', sheet(CYL, CYL.r + 0.012, 212, 324, 0.01, mat.mesh));

  // ---------- flats on their endless belt ----------
  const mid = CYL.r + 0.013 + 0.024 + 0.0875, rs = 0.0875;
  const L = { ...beside(CYL, mid, ACTIVE[1]) }, R = { ...beside(CYL, mid, ACTIVE[0]) };
  // Over the cylinder from the doffer side to the licker-in side (against the cylinder), then back over the top
  const loop = track([
    ...arc(CYL.x, CYL.y, mid - rs, ACTIVE[0] * DEG, ACTIVE[1] * DEG, 60), ...arc(L.x, L.y, rs, (ACTIVE[1] + 180) * DEG, ACTIVE[1] * DEG, 14).slice(1),
    ...arc(CYL.x, CYL.y, mid + rs, ACTIVE[1] * DEG, ACTIVE[0] * DEG, 60).slice(1), ...arc(R.x, R.y, rs, ACTIVE[0] * DEG, (ACTIVE[0] - 180) * DEG, 14).slice(1, -1),
  ], true, 900);
  const span = (ACTIVE[1] - ACTIVE[0]) * DEG * (mid - rs), FLATS = Math.round((loop.length / span) * data.model.activeFlats);
  const barG = rbox(0.031, 0.016, WIDE + 0.1, mat.steel, 0, 0, 0, 0.004).geometry.translate(0, 0.002, 0), feltG = new THREE.BoxGeometry(0.026, 0.009, WIDE).translate(0, 0.0145, 0);
  const flatBars = new THREE.InstancedMesh(barG, mat.duct, FLATS), flatWire = new THREE.InstancedMesh(feltG, new THREE.MeshStandardMaterial({ color: '#59646c', metalness: 0.5, roughness: 0.75 }), FLATS);
  add(gFlat, 'flats', flatBars, flatWire);
  for (const z of [-1, 1]) add(gFlat, 'flats', at(cyl(rs - 0.02, 0.035, mat.paintDark), L, z * (WIDE / 2 + 0.03)), at(cyl(rs - 0.02, 0.035, mat.paintDark), R, z * (WIDE / 2 + 0.03)));
  // Brush and suction hood take the strips off the flats as they leave the licker-in side
  const BRUSH = beside(CYL, mid + rs + 0.075, 146, 0.052);
  const brush = add(gFlat, 'strips', at(new THREE.Mesh(toothedGeometry({ r: BRUSH.r, len: WIDE, teeth: 30, depth: 0.024, lean: 1 }), mat.accent), BRUSH));
  add(gFlat, 'strips', sheet(BRUSH, BRUSH.r + 0.02, 20, 200, 0.008, mat.paintDark), at(cyl(0.045, WIDE + 0.3, mat.plastic), { x: BRUSH.x - 0.02, y: BRUSH.y + 0.12 }));

  // ---------- chute ----------
  const chute = new THREE.Group(), cd = 1.52;
  const cx = CHUTE.x;
  add(chute, 'chute', box(0.015, 1.05, cd, mat.steel, cx - 0.14, 2.95, 0), box(0.015, 1.05, cd, mat.steel, cx + 0.14, 2.95, 0), box(0.015, 0.95, cd, mat.steel, cx - 0.085, 1.62, 0), box(0.015, 0.95, cd, mat.steel, cx + 0.085, 1.62, 0),
    new THREE.Mesh(rough(new THREE.BoxGeometry(0.255, 0.72, cd - 0.02, 6, 14, 24).translate(cx, 2.8, 0), 0.012, 20), mat.fluff),
    new THREE.Mesh(rough(new THREE.BoxGeometry(0.15, 0.78, cd - 0.02, 5, 14, 24).translate(cx, 1.55, 0), 0.007, 24), mat.fluff));
  const chuteFeed = add(chute, 'chute', at(new THREE.Mesh(rollerGeometry({ r: 0.065, len: cd, flutes: 16, axis: 'z' }), mat.flute), { x: cx - 0.055, y: 2.36 }));
  const chuteBeat = add(chute, 'chute', at(new THREE.Mesh(toothedGeometry({ r: 0.12, len: cd, teeth: 16, depth: 0.045, lean: -1, bore: 0.02 }), mat.darkSteel), { x: cx + 0.03, y: 2.18 }));
  const outs = [-1, 1].map((s) => add(chute, 'chute', at(new THREE.Mesh(rollerGeometry({ r: 0.055, len: cd, flutes: 16, axis: 'z' }), mat.flute), { x: cx + s * 0.075, y: 1.1 })));
  // Batt: an even sheet from the chute to the feed roller
  const battLine = new THREE.CatmullRomCurve3([V(cx, 1.12), V(cx + 0.02, 0.98), V(cx + 0.28, 0.915), V(FEED.x - 0.25, 0.905), V(FEED.x - 0.06, FEED.y + FEED.r + 0.018), V(FEED.x + 0.005, FEED.y + FEED.r + 0.006)]);
  const battPts = battLine.getSpacedPoints(40), upper = [], lower = [];
  battPts.forEach((p, i) => {
    const t = battLine.getTangentAt(i / 40), h = lerp(0.036, 0.006, clamp((i - 28) / 12, 0, 1) ** 0.7) / 2;
    upper.push(new THREE.Vector2(p.x - t.y * h, p.y + t.x * h));
    lower.unshift(new THREE.Vector2(p.x + t.y * h, p.y - t.x * h));
  });
  const battMat = mat.fluff.clone();
  battMat.map = mat.fluff.map.clone();
  add(gFeed, 'batt', new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([...upper, ...lower]), { depth: WIDE - 0.04, steps: 1, bevelEnabled: false }).translate(0, 0, -(WIDE - 0.04) / 2), battMat),
    box(FEED.x - cx - 0.3, 0.012, WIDE, mat.mesh, (FEED.x + cx) / 2 + 0.06, 0.876, 0));
  group.add(gLick, gDoff, gFlat, gFeed, chute);

  // ---------- bearings, drives, setting screws, sensors ----------
  const near = WIDE / 2 + 0.03;
  add(group, 'cylinder', bearing(0.075, CYL.x, CYL.y, near + 0.045));
  add(gLick, 'licker', bearing(0.032, LICK.x, LICK.y, near + 0.045));
  add(gDoff, 'doffer', bearing(0.05, DOFF.x, DOFF.y, near + 0.045));
  // Curved rails at both ends carry the flats; the screws set the gap, point by point
  for (const s of [-1, 1]) {
    const rail = sheet(CYL, CYL.r + 0.001, ACTIVE[0] - 6, ACTIVE[1] + 6, 0.011, mat.brass, 0.014);
    rail.position.z = s * (WIDE / 2 + 0.036);
    const under = sheet(CYL, CYL.r - 0.075, ACTIVE[0] - 6, ACTIVE[1] + 6, 0.045, mat.paintDark, 0.016);
    under.position.z = rail.position.z;
    const screws = Array.from({ length: 7 }, (_, i) => polar(CYL, CYL.r - 0.05, 28 + i * 20.7));
    add(group, 'flats', rail, under, bolts(screws.map(([x, y]) => [x, y, rail.position.z + s * 0.012]), { r: 0.011 }));
    add(group, 'fixed', bolts([163, 168, 173, 16, 11, 6].map((a) => [...polar(CYL, CYL.r + 0.026, a), s * (WIDE / 2 + 0.004)]), { r: 0.006 }));
  }
  const main = new BeltDrive({ a: [CYL.x, CYL.y], ra: 0.23, b: [0.2, 0.34], rb: 0.07, z: -near - 0.09, w: 0.05 }), mainMotor = motor({ r: 0.12, len: 0.32 });
  mainMotor.position.set(0.2, 0.34, -near + 0.13);
  add(group, 'cylinder', main, mainMotor);
  const doffMotor = motor({ r: 0.075, len: 0.2 });
  doffMotor.position.set(DOFF.x + 0.42, 0.3, near - 0.05);
  add(gDoff, 'doffer', doffMotor);
  add(gDoff, 'trumpet', sensorHead(TRUMPET.x + 0.07, TRUMPET.y + 0.1, 0.05, 0.9), airCylinder([NIP.x, NIP.y + 0.3, near - 0.02], [NIP.x, NIP.y + 0.07, near - 0.02], 0.018), airCylinder([NIP.x, NIP.y + 0.3, -near + 0.02], [NIP.x, NIP.y + 0.07, -near + 0.02], 0.018));
  add(gFlat, 'flats', bearing(0.022, L.x, L.y, near + 0.03), bearing(0.022, R.x, R.y, near + 0.03));
  add(chute, 'chute', bearing(0.02, chuteBeat.position.x, chuteBeat.position.y, cd / 2 + 0.004), bearing(0.02, chuteFeed.position.x, chuteFeed.position.y, cd / 2 + 0.004), sensorHead(cx - 0.17, 3.2, 0.6, 1.4), sensorHead(cx - 0.12, 1.95, 0.6, 1.4));

  // ---------- fibres. Each lot rides on its own roller, so it moves at that roller's true speed ----------
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(), ONE = V(1, 1, 1), Z = V(0, 0, 1), E = new THREE.Euler();
  const thread = new THREE.BoxGeometry(1, 1, 1);
  const lot = (parent, n, size) => {
    const mesh = new THREE.InstancedMesh(thread, mat.cotton, n);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.userData.noShade = true;
    parent.add(mesh);
    // More of them near the open side, where they can be seen
    return { mesh, size, seeds: Array.from({ length: n }, (_, i) => ({ a: ((i + Math.random()) / n) * 360, z: (i % 5 < 2 ? 0.75 - Math.random() * 0.12 : Math.random() * 1.48 - 0.74), r: Math.random(), k: Math.random() * 2 - 1, l: 0.6 + Math.random() * 0.8 })) };
  };
  // from: where fibres join, sweep: how far they ride, sense: 1 anticlockwise, messy: how far they lie off straight
  const ride = ({ mesh, seeds, size }, c, turned, from, sweep, sense, messy, stay) => {
    const deg = turned / DEG;
    seeds.forEach((s, i) => {
      const run = (((s.a + deg * sense) % 360) + 360) % 360;
      const show = run < sweep || s.r < stay;
      const a = (from + run * sense) * DEG, r = c.r + 0.0035 + s.r * 0.003;
      P.set(c.x + r * Math.cos(a), c.y + r * Math.sin(a), s.z);
      Q.setFromEuler(E.set(0, s.k * messy, a + Math.PI / 2, 'ZYX'));
      mesh.setMatrixAt(i, M4.compose(P, Q, S.set(size * s.l, 0.0019, 0.0019).multiplyScalar(show ? 1 : 0)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const onLick = lot(gLick, 620, 0.026), onCyl = lot(group, 1100, 0.032), onDoff = lot(gDoff, 1500, 0.034), onTake = lot(gDoff, 320, 0.03);
  // Short fibre, neps and dirt stuck in the flats
  const LINT = 260, lint = new THREE.InstancedMesh(tuftGeometry(0.0085), mat.cotton, LINT), specks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.0045), mat.trash, 150);
  const lintAt = Array.from({ length: LINT }, () => ({ n: Math.floor(Math.random() * FLATS), z: Math.random() * 1.46 - 0.73, r: Math.random(), d: Math.random() * 0.02 - 0.01 }));
  const speckAt = Array.from({ length: 150 }, (_, i) => ({ t: Math.random(), z: Math.random() * 1.4 - 0.7, r: Math.random(), k: i % 2 }));
  for (const m of [lint, specks]) { m.frustumCulled = false; m.raycast = () => {}; m.userData.noShade = true; }
  gFlat.add(lint);
  gLick.add(specks);

  // Web: full width at the squeezing rollers, gathered to a point at the trumpet
  const web = add(gDoff, 'web', new Web({ wide: WIDE - 0.05 })), webMat = web.material;
  const film = add(gDoff, 'web', new THREE.Mesh(new THREE.PlaneGeometry(1, WIDE - 0.03, 1, 1), webMat)); // doffer to squeezing rollers
  {
    const [ax, ay] = polar(TAKE, TAKE.r + 0.002, 95), dx = NIP.x - ax, dy = NIP.y - ay;
    film.geometry.scale(Math.hypot(dx, dy), 1, 1).rotateX(Math.PI / 2);
    film.position.set((ax + NIP.x) / 2, (ay + NIP.y) / 2, 0);
    film.rotation.z = Math.atan2(dy, dx);
  }

  // Trumpet, measuring discs and the sliver up to the coiler
  add(gDoff, 'trumpet', new THREE.Mesh(new THREE.LatheGeometry([[0.05, 0], [0.03, 0.03], [0.012, 0.07], [0.014, 0.085], [0.04, 0.06], [0.056, 0.01], [0.05, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateZ(-Math.PI / 2).translate(TRUMPET.x - 0.03, TRUMPET.y, 0), mat.brass),
    box(0.03, 0.16, 0.2, mat.paintDark, TRUMPET.x + 0.02, TRUMPET.y - 0.1, 0));
  const discs = [1, -1].map((s) => add(gDoff, 'trumpet', at(cyl(0.05, 0.018, mat.steel), { x: TRUMPET.x + 0.115, y: TRUMPET.y + s * 0.053 })));
  const sliverMat = sliverMaterial(9);
  const sliver = add(group, 'sliver', new Strand({ points: 44, sides: 10, material: sliverMat }));
  const guides = [V(1.9, 1.86), V(COIL.x - 0.02, COIL.head + 0.42)];
  add(group, 'sliver', ...guides.map((g) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 20).rotateY(Math.PI / 2), mat.brass); t.position.copy(g); return t; }),
    box(0.02, 0.9, 0.02, mat.darkSteel, 1.9, 1.4, -0.04), box(0.02, 0.1, 0.02, mat.darkSteel, COIL.x - 0.02, COIL.head + 0.38, -0.04));
  const coiler = new Coiler({ x: COIL.x, r: COIL.r, h: COIL.h, head: COIL.head, material: sliverMat });
  group.add(coiler);
  const fall = tuftGeometry(0.02), drops = new THREE.InstancedMesh(fall, mat.cotton, 90), dropAt = Array.from({ length: 90 }, () => ({ t: Math.random(), x: Math.random() - 0.5, z: Math.random() * 1.44 - 0.72, r: Math.random() * 6 }));
  drops.frustumCulled = false;
  drops.raycast = () => {};
  drops.userData.noShade = true;
  chute.add(drops);

  // ---------- motion ----------
  const off = { lick: 0, doff: 0, flat: 0, feed: 0 };
  const turned = { cyl: 0, lick: 0, doff: 0, feed: 0, take: 0, nip: 0, chute: 0 };
  let flatS = 0, clock = 0;
  const q = { x: 0, y: 0, a: 0 }, line = Array.from({ length: 44 }, () => V());
  const route = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5].map(() => V()), false, 'centripetal');

  function update(dt, st) {
    const run = st.running ? dt : 0, t = run * st.speed, pace = clamp(st.speed * data.slowMotion.start, 0.1, 2.5);
    clock += run * pace;
    turned.cyl += w.cyl * t; turned.lick += w.lick * t; turned.doff += w.doff * t; turned.feed += w.feed * t;
    turned.take += (f.delivery / TAKE.r) * t; turned.nip += (f.delivery / NIP.r) * t;
    cylinder.rotation.z = -turned.cyl % TAU;
    licker.rotation.z = turned.lick % TAU;
    doffer.rotation.z = turned.doff % TAU;
    feed.rotation.z = -turned.feed % TAU;
    take.rotation.z = -turned.take % TAU;
    nips[0].rotation.z = turned.nip % TAU;
    nips[1].rotation.z = -turned.nip % TAU;
    discs[0].rotation.z = ((turned.nip * NIP.r) / 0.05) % TAU;
    discs[1].rotation.z = -discs[0].rotation.z;
    chuteFeed.rotation.z = clock * 0.2;
    chuteBeat.rotation.z = -clock * 2.2;
    outs[0].rotation.z = -clock * 0.12;
    outs[1].rotation.z = clock * 0.12;
    brush.rotation.z = clock * 1.4;
    battMat.map.offset.x = (battMat.map.offset.x - f.feed * t * 1.6) % 1;

    main.turn(turned.cyl * 0.23);
    const loose = st.process === 'combed' ? 0.55 : 0.65; // the card itself runs the same way on both routes
    ride(onLick, LICK, turned.lick, 158, 222, 1, 0.5, 0);
    ride(onCyl, CYL, turned.cyl, 200, 222, -1, 0.28, st.recycle * 0.6);
    ride(onDoff, DOFF, turned.doff, 158, 210, 1, loose, 0);
    ride(onTake, TAKE, turned.take, 188, 93, -1, loose, 0);

    // Flats creep against the cylinder
    flatS += f.flat * t;
    for (let i = 0; i < FLATS; i++) {
      loop.at((i / FLATS) * loop.length + flatS, q);
      M4.compose(P.set(q.x, q.y, 0), Q.setFromAxisAngle(Z, q.a), ONE);
      flatBars.setMatrixAt(i, M4);
      flatWire.setMatrixAt(i, M4);
    }
    flatBars.instanceMatrix.needsUpdate = flatWire.instanceMatrix.needsUpdate = true;
    lintAt.forEach((s, i) => {
      const at0 = (((s.n / FLATS) * loop.length + flatS) % loop.length) / span; // 0 to 1 over the cylinder
      loop.at((s.n / FLATS) * loop.length + flatS + s.d, q);
      const full = at0 < 1 ? at0 : at0 < 1.16 ? 1 : 0; // picks up as it goes, then is brushed clean
      lint.setMatrixAt(i, M4.compose(P.set(q.x - Math.sin(q.a) * 0.021, q.y + Math.cos(q.a) * 0.021, s.z), Q.setFromAxisAngle(Z, s.r * 6), S.setScalar(s.r < full ? 0.7 + s.r * 0.5 : 0)));
    });
    lint.instanceMatrix.needsUpdate = true;
    speckAt.forEach((s, i) => { // trash thrown off at the mote knives and drawn into the suction pipes
      const u = (s.t + clock * 0.5) % 1, a = (s.k ? 294 : 240) + s.r * 6, [x, y] = polar(LICK, LICK.r + 0.02, a), to = s.k ? duct2 : duct1;
      specks.setMatrixAt(i, M4.compose(P.set(lerp(x, to.position.x, u), lerp(y, to.position.y + 0.04, u * u), s.z), Q.setFromAxisAngle(Z, u * 9), S.setScalar(0.6 + s.r * 0.8)));
    });
    specks.instanceMatrix.needsUpdate = true;
    dropAt.forEach((s, i) => {
      const u = (s.t + clock * 0.3) % 1, low = i % 3 === 0;
      drops.setMatrixAt(i, M4.compose(low ? P.set(cx + s.x * 0.13, lerp(2.08, 1.94, u), s.z) : P.set(cx + s.x * 0.24, lerp(3.62, 3.14, u * u), s.z), Q.setFromAxisAngle(Z, s.r + u * 3), ONE));
    });
    drops.instanceMatrix.needsUpdate = true;

    // Web, sliver and coiler all run at delivery speed
    const go = f.delivery * t;
    sliverMat.map.offset.y = (sliverMat.map.offset.y - go * 9) % 1;
    web.shape({ x: NIP.x + 0.01, y: NIP.y }, { x: TRUMPET.x - 0.02, y: TRUMPET.y }, clock, { go });
    coiler.advance(go, st.can);
    const [a, b, c, d, e2, g2] = route.points;
    a.set(TRUMPET.x + 0.05 + off.doff, TRUMPET.y, 0);
    b.set(TRUMPET.x + 0.24 + off.doff * 0.8, TRUMPET.y + 0.05, 0);
    c.copy(guides[0]).setY(guides[0].y - 0.02);
    d.copy(guides[1]);
    e2.set(COIL.x, COIL.head + 0.16, 0);
    coiler.mouth(g2);
    route.updateArcLengths();
    line.forEach((p, i) => route.getPoint(i / 43, p));
    sliver.set(line, 0.0115);

  }

  function setCut(a, e) {
    Object.assign(off, { lick: -0.16 * e, doff: 0.3 * e, flat: 0.34 * e, feed: -0.26 * e });
    gLick.position.set(off.lick, -0.1 * e, 0);
    gFeed.position.set(off.feed, 0, 0);
    gDoff.position.x = off.doff;
    gFlat.position.y = off.flat;
  }

  // ---------- views, names, figures ----------
  const view = (x, y, z, dir, vw, vh) => () => ({ target: V(x, y, z), pos: V(x, y, z).add(V(...dir)), fit: [vw, vh] });
  const F = WIDE / 2;
  const views = {
    section: view(0.15, 1.8, 0.3, [0.1, 0.2, 1], 7.3, 3.9),
    feed: view(LICK.x - 0.12, LICK.y, F, [-0.14, 0.14, 1], 0.95, 0.62),
    carding: view(CYL.x, 1.5, F, [0.06, 0.2, 1], 1.8, 1.05),
    doffing: view(DOFF.x - 0.02, 0.78, F, [0.14, 0.12, 1], 1.25, 0.9),
    web: view(1.2, 0.8, 0.12, [0.75, 0.85, 1], 1.7, 1.25),
    coiler: view(2.4, 1.0, 0, [0.35, 0.3, 1], 1.9, 2.1),
    chute: view(cx + 0.35, 1.85, 0.2, [0.12, 0.08, 1], 2.0, 3.6),
  };
  const partView = {
    chute: 'chute', batt: 'feed', feed: 'feed', plate: 'feed', licker: 'feed', knives: 'feed', cylinder: 'section', fixed: 'carding', flats: 'carding', strips: 'carding', casing: 'doffing', doffer: 'doffing',
    takeoff: 'doffing', squeeze: 'web', web: 'web', trumpet: 'web', sliver: 'coiler', coiler: 'coiler', can: 'coiler',
  };
  const viewParts = {
    section: ['chute', 'batt', 'licker', 'flats', 'cylinder', 'doffer', 'web', 'sliver', 'coiler', 'can'],
    feed: ['batt', 'feed', 'plate', 'licker', 'knives', 'fixed'],
    carding: ['flats', 'cylinder', 'fixed', 'strips'],
    doffing: ['cylinder', 'doffer', 'takeoff', 'squeeze', 'casing'],
    web: ['takeoff', 'squeeze', 'web', 'trumpet', 'doffer'],
    coiler: ['sliver', 'coiler', 'can', 'trumpet'],
    chute: ['chute', 'batt', 'feed'],
  };
  const pin = (o, c, r, deg, dx = 0, dy = 0) => { const [x, y] = polar(c, r, deg); return o.set(x + dx, y + dy, F); };
  const anchors = {
    chute: (o) => o.set(cx, 2.8, 0.77),
    batt: (o) => o.set(cx + 0.45 + off.feed, 0.925, F),
    feed: (o) => o.set(FEED.x + off.feed, FEED.y, F),
    plate: (o) => o.set(FEED.x - 0.05 + off.feed, FEED.y + 0.11, F),
    licker: (o) => pin(o, LICK, 0.06, 300, off.lick, gLick.position.y),
    knives: (o) => pin(o, LICK, LICK.r + 0.03, 238, off.lick, gLick.position.y),
    cylinder: (o) => pin(o, CYL, 0.42, 60),
    fixed: (o) => pin(o, CYL, CYL.r + 0.03, 168),
    flats: (o) => pin(o, CYL, mid + rs, 90, 0, off.flat),
    strips: (o) => o.set(BRUSH.x, BRUSH.y + off.flat, F),
    casing: (o) => pin(o, CYL, CYL.r + 0.016, 300),
    doffer: (o) => pin(o, DOFF, 0.2, 300, off.doff),
    takeoff: (o) => o.set(TAKE.x + off.doff, TAKE.y, F),
    squeeze: (o) => o.set(NIP.x + off.doff, NIP.y + NIP.r, F),
    web: (o) => o.set(lerp(NIP.x, TRUMPET.x, 0.4) + off.doff, NIP.y, 0.22),
    trumpet: (o) => o.set(TRUMPET.x + off.doff, TRUMPET.y + 0.03, 0.03),
    sliver: (o) => o.copy(line[17]),
    coiler: (o) => o.set(COIL.x + 0.3, COIL.head + 0.02, 0.32),
    can: (o) => o.set(COIL.x + 0.2, 0.6, 0.42),
  };

  function readouts(st) {
    const k = st.running ? st.speed : 0, n = (v) => (v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString('en'));
    const rpm = (label, v) => ({ label, real: `${n(v)} rpm`, shown: `${(v * k).toFixed(v * k < 1 ? 2 : 1)} rpm` });
    return [
      rpm('Cylinder', data.model.cylinderRpm), rpm('Licker-in', f.lickerRpm), rpm('Doffer', f.dofferRpm), rpm('Feed roller', f.feedRpm),
      { label: 'Flats', real: `${data.model.flatMmMin} mm/min`, shown: `${(data.model.flatMmMin * k).toFixed(1)} mm/min` },
      { label: 'Sliver', real: `${Math.round(f.delivery * 60)} m/min`, shown: `${(f.delivery * k * 1000).toFixed(0)} mm/s` },
    ];
  }

  return { group, update, setCut, views, partView, viewParts, anchors, readouts, thin: new Set(['sliver', 'knives', 'batt', 'strips', 'trumpet']) };
}
