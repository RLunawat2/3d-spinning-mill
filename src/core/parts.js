// Shared parts. Every machine builds from these. Units are metres, +Y up.
import * as THREE from 'three';
import { tr } from './i18n.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;

const std = (color, metalness = 0, roughness = 0.7, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

// ---------- textures ----------
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Diagonal "/" bands: the lean of Z twist, whichever way up the strand is.
export const twistTexture = (base = '#f4ecd8', band = '#a08a5c') =>
  canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = band;
    g.lineWidth = 11;
    for (const o of [-w, 0, w]) {
      g.beginPath();
      g.moveTo(o - 8, h + 8);
      g.lineTo(o + w + 8, -8);
      g.stroke();
    }
  });

// One pale line, so a smooth roller can be seen to turn.
export const markTexture = (base, line) =>
  canvasTexture(128, 16, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = line;
    g.fillRect(0, 0, 7, h);
    g.fillRect(w / 2, 0, 7, h);
  });

// Bars across a belt or apron, so its travel can be seen.
export const barTexture = (base, line) =>
  canvasTexture(16, 64, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = line;
    g.fillRect(0, 0, w, 14);
  });

// Fine lines round a wound package.
export const windTexture = (base, line) =>
  canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = line;
    g.lineWidth = 2;
    for (let y = 4; y < h; y += 8) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = line;
    g.fillRect(0, 0, 2, h);
  });

// ---------- materials ----------
export const mat = {
  steel: std('#c3cad2', 0.85, 0.32),
  darkSteel: std('#6c7783', 0.7, 0.42),
  flute: std('#cfd5db', 0.8, 0.34, { flatShading: true }),
  paint: std('#dfe5e8', 0.1, 0.55),
  paintDark: std('#3e5a6b', 0.15, 0.55),
  accent: std('#d9772b', 0.1, 0.5),
  brass: std('#e3a53a', 0.75, 0.3),
  cotton: std('#f6f0e2', 0, 0.95),
  plastic: std('#4f86a8', 0.05, 0.5),
  clear: std('#bcd3de', 0, 0.2, { transparent: true, opacity: 0.22, depthWrite: false }),
  duct: std('#c9d3d9', 0.65, 0.38),
  glass: std('#a9cbdc', 0.1, 0.12, { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
  black: std('#23292e', 0.2, 0.6),
  yellow: std('#e9b931', 0.05, 0.55),
  red: std('#c8372d', 0.05, 0.45),
  liner: std('#74838d', 0.05, 0.8),
  trash: std('#5b4227', 0, 1),
  mesh: std('#8d99a2', 0.6, 0.5, { side: THREE.DoubleSide }),
  rubber: std('#ffffff', 0, 0.8, { map: markTexture('#3b3f45', '#c9ced4') }),
  hidden: new THREE.MeshBasicMaterial({ visible: false }),
};

// Loose cotton: soft blotches, repeated about twice a metre
mat.fluff = std('#ffffff', 0, 1, {
  map: canvasTexture(256, 256, (g) => {
    g.fillStyle = '#efe7d6';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      const x = (i * 97.3) % 256, y = (i * 57.9 + ((i * i) % 131)) % 256, r = 5 + ((i * 13) % 14);
      const light = i % 3 !== 0;
      for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
        const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        f.addColorStop(0, light ? 'rgba(255,252,244,.55)' : 'rgba(170,155,125,.32)');
        f.addColorStop(1, 'rgba(240,232,214,0)');
        g.fillStyle = f;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }),
});
mat.fluff.map.repeat.set(1.6, 1.6);

// Surface texture. Brushed lines for metal, fibre relief for cotton. These carry no colour.
const grain = (w, h, draw) => { const t = canvasTexture(w, h, draw); t.colorSpace = THREE.NoColorSpace; return t; };
const brushed = grain(64, 256, (g) => {
  g.fillStyle = '#d0d0d0';
  g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 256; i++) { const v = 170 + ((i * 73 + ((i * i) % 57)) % 85); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, i, 64, 1); }
});
for (const [k, r] of [['steel', 0.4], ['darkSteel', 0.52], ['flute', 0.42], ['brass', 0.38], ['duct', 0.47]]) { mat[k].roughnessMap = brushed; mat[k].roughness = r; }
const relief = grain(256, 256, (g) => {
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 61.7) % 256, y = (i * 97.1 + ((i * i) % 89)) % 256, a = i * 1.3, l = 8 + ((i * 7) % 20), v = i % 2 ? 235 : 40;
    g.strokeStyle = `rgba(${v},${v},${v},.35)`;
    g.lineWidth = 1 + (i % 3);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 1) * l * 1.6, y + Math.sin(a + 1) * l * 1.6); g.stroke();
  }
});
relief.repeat.set(1.6, 1.6);
mat.fluff.bumpMap = relief;
mat.fluff.bumpScale = 2.2;
Object.assign(mat, { oil: std('#2c5f4b', 0.25, 0.45), copper: std('#b87345', 0.8, 0.35), board: std('#b98e5d', 0, 0.9), wood: std('#c9a46b', 0, 0.85), label: std('#f4f6f7', 0, 0.6), film: std('#dfeef5', 0, 0.15, { transparent: true, opacity: 0.28, depthWrite: false }) });

// Mark an object, and everything in it, as one named part
export const tag = (part, ...objs) => { for (const o of objs) o.traverse((c) => { c.userData.part = part; }); return objs[0]; };

// ---------- solids ----------
export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

// Same, with softened edges
export function rbox(w, h, d, material, x = 0, y = 0, z = 0, r = 0.02) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.45, h * 0.45, d * 0.45)), material);
  m.position.set(x, y, z);
  return m;
}

// Roller lying along X, or along Z. flutes > 0 cuts grooves along its length.
export function rollerGeometry({ r, len, flutes = 0, axis = 'x' }) {
  const g = new THREE.CylinderGeometry(r, r, len, flutes ? flutes * 4 : 40, 1);
  if (flutes) {
    const p = g.attributes.position;
    const step = (Math.PI * 2) / (flutes * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      if (Math.hypot(x, z) < r * 0.5) continue;
      const k = Math.round((Math.atan2(z, x) + Math.PI * 2) / step) % 4;
      if (k >= 2) { p.setX(i, x * 0.92); p.setZ(i, z * 0.92); }
    }
    g.computeVertexNormals();
  }
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else g.rotateX(Math.PI / 2);
  return g;
}

// Roller covered in saw teeth, lying along Z. lean 1: teeth point anticlockwise
// seen from +Z, -1: clockwise. holes: openings in the end wall, so turning shows.
export function toothedGeometry({ r, len, teeth, depth, lean = 1, holes = 0, bore = 0 }) {
  const s = new THREE.Shape();
  const put = (a, q, first) => s[first ? 'moveTo' : 'lineTo'](q * Math.cos(a), q * Math.sin(a));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, w = TAU / teeth;
    put(a, r - depth, i === 0);
    put(a + w * (lean > 0 ? 0.82 : lean < 0 ? 0.18 : 0.5), r);
  }
  s.closePath();
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * TAU;
    s.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * Math.min(0.2, 1.1 / holes), 0, TAU, true));
  }
  if (bore) s.holes.push(new THREE.Path().absarc(0, 0, bore, 0, TAU, true));
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -len / 2);
}

// Part of a saw-tooth roller, between two angles (radians), lying along Z
export function toothedSector({ r, inner, len, teeth, depth, lean = 1, from, to }) {
  const w = (to - from) / teeth, at = (a, q) => new THREE.Vector2(q * Math.cos(a), q * Math.sin(a)), pts = [];
  for (let i = 0; i < teeth; i++) pts.push(at(from + i * w, r - depth), at(from + (i + (lean > 0 ? 0.82 : 0.18)) * w, r));
  pts.push(at(to, r - depth));
  for (let i = 0; i <= 24; i++) pts.push(at(to + ((from - to) * i) / 24, inner));
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
}

// ---------- machine elements ----------
// Hexagon bolt heads. face: the way the surface they sit on looks.
export function bolts(points, { r = 0.008, face = 'z' } = {}) {
  const g = new THREE.CylinderGeometry(r, r, r * 0.8, 6);
  if (face === 'z') g.rotateX(Math.PI / 2); else if (face === 'x') g.rotateZ(Math.PI / 2);
  return new Copies(g, mat.darkSteel, points);
}
export const ringOf = (n, r, x, y, z, start = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(start + (i / n) * TAU), y + r * Math.sin(start + (i / n) * TAU), z]);

// Electric motor lying along Z: ribbed body, end shields, fan cover, terminal box, foot
export function motor({ r = 0.07, len = 0.2, material = mat.paintDark } = {}) {
  const g = new THREE.Group(), z = (geo) => geo.rotateX(Math.PI / 2), ribs = [];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; ribs.push([Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04, 0]); }
  const rib = new Copies(new THREE.BoxGeometry(r * 0.16, r * 0.05, len * 0.72), material, ribs);
  rib.place((i) => (i / 18) * TAU, 0, 'z');
  g.add(new THREE.Mesh(z(new THREE.CylinderGeometry(r, r, len * 0.74, 32)), material), rib);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(z(new THREE.CylinderGeometry(r * 1.06, r * 0.98, len * 0.09, 32)), mat.darkSteel); m.position.z = s * len * 0.4; g.add(m); }
  const fan = new THREE.Mesh(z(new THREE.CylinderGeometry(r * 0.96, r * 0.96, len * 0.12, 32)), mat.black);
  fan.position.z = -len * 0.5;
  const shaft = new THREE.Mesh(z(new THREE.CylinderGeometry(r * 0.2, r * 0.2, len * 0.3, 18)), mat.steel);
  shaft.position.z = len * 0.56;
  g.add(fan, shaft, rbox(r * 0.9, r * 0.5, len * 0.3, material, 0, r * 1.2, 0, r * 0.08), box(r * 1.7, r * 0.12, len * 0.6, mat.darkSteel, 0, -r * 1.1, 0), bolts(ringOf(6, r * 0.82, 0, 0, len * 0.45), { r: r * 0.07 }));
  return g;
}

// Flanged bearing on a surface that looks along Z
export function bearing(r, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 2, r * 2.1, r * 0.5, 32).rotateX(Math.PI / 2), mat.paintDark), new THREE.Mesh(new THREE.CylinderGeometry(r * 1.4, r * 1.55, r * 0.6, 32).rotateX(Math.PI / 2).translate(0, 0, r * 0.4), mat.steel),
    new THREE.Mesh(new THREE.TorusGeometry(r * 1.08, r * 0.09, 8, 28).translate(0, 0, r * 0.7), mat.black), bolts(ringOf(4, r * 1.72, 0, 0, r * 0.3, Math.PI / 4), { r: r * 0.2 }),
    new THREE.Mesh(new THREE.SphereGeometry(r * 0.14, 10, 8).translate(0, r * 1.5, r * 0.62), mat.brass)); // grease nipple
  g.position.set(x, y, z);
  return g;
}

// Toothed belt round two pulleys in the XY plane. turn(d): metres the belt has run
export class BeltDrive extends THREE.Group {
  constructor({ a, ra, b, rb, z = 0, w = 0.024 }) {
    super();
    const m = new THREE.MeshStandardMaterial({ map: barTexture('#1f262b', '#39444b'), roughness: 0.85, side: THREE.DoubleSide });
    m.map.repeat.y = 70;
    this.map = m.map;
    this.add(new THREE.Mesh(beltGeometry({ c1: [a[1], a[0]], r1: ra + 0.002, c2: [b[1], b[0]], r2: rb + 0.002, width: w }).rotateY(Math.PI / 2), m));
    this.wheels = [[a, ra], [b, rb]].map(([c, r]) => {
      const p = new THREE.Mesh(toothedGeometry({ r, len: w * 0.96, teeth: Math.max(12, Math.round(r * 420)), depth: r * 0.05, lean: 0, holes: r > 0.045 ? 5 : 0, bore: r * 0.18 }), mat.steel);
      p.position.set(c[0], c[1], 0);
      p.userData.r = r;
      this.add(p);
      return p;
    });
    this.position.z = z;
  }
  turn(d) { this.map.offset.y = (d * 70) % 1; for (const p of this.wheels) p.rotation.z = (-d / p.userData.r) % TAU; }
}

export const hose = (points, r = 0.012, m = mat.black) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), points.length * 10, r, 10), m);

// Air cylinder between two points, with rod, end caps and fittings
export function airCylinder(p, q, r = 0.016) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), l = a.distanceTo(b), g = new THREE.Group(), c = (r0, len, y, m) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r0, len, 20).translate(0, y, 0), m);
  g.add(c(r, l * 0.55, l * 0.3, mat.duct), c(r * 1.15, r, l * 0.03, mat.darkSteel), c(r * 1.15, r, l * 0.57, mat.darkSteel), c(r * 0.36, l * 0.46, l * 0.77, mat.steel), c(r * 0.6, r * 0.8, l, mat.darkSteel),
    ...[0.08, 0.52].map((y) => new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 1.2, 10).rotateX(Math.PI / 2).translate(0, l * y, r * 1.3), mat.plastic)));
  g.position.copy(a);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return g;
}

export function coilSpring(r, h, turns = 6, wire = 0.0012) {
  const pts = Array.from({ length: turns * 14 + 1 }, (_, i) => { const a = (i / 14) * TAU; return new THREE.Vector3(Math.cos(a) * r, (i / (turns * 14)) * h, Math.sin(a) * r); });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, wire, 5);
}

// Small sensor head with cable and lamp, looking along +X
export function sensorHead(x, y, z, s = 1) {
  const g = new THREE.Group();
  g.add(rbox(0.04 * s, 0.026 * s, 0.026 * s, mat.black, 0, 0, 0, 0.004 * s), new THREE.Mesh(new THREE.CylinderGeometry(0.008 * s, 0.008 * s, 0.012 * s, 16).rotateZ(Math.PI / 2).translate(0.025 * s, 0, 0), mat.brass),
    new THREE.Mesh(new THREE.SphereGeometry(0.0035 * s, 10, 8).translate(-0.01 * s, 0.014 * s, 0), new THREE.MeshStandardMaterial({ color: '#36d27f', emissive: '#36d27f', emissiveIntensity: 1.6 })), hose([[-0.02 * s, 0, 0], [-0.05 * s, 0, 0], [-0.07 * s, -0.04 * s, 0]], 0.003 * s));
  g.position.set(x, y, z);
  return g;
}

// Round dial. set(0..1) moves the hand.
export class Gauge extends THREE.Group {
  constructor(text, r = 0.07) {
    super();
    const face = canvasTexture(256, 256, (g) => {
      g.fillStyle = '#fbfcfc'; g.fillRect(0, 0, 256, 256);
      g.translate(128, 128);
      for (let i = 0; i <= 20; i++) { const a = (-225 + i * 13.5) * (Math.PI / 180), l = i % 5 ? 100 : 90; g.strokeStyle = i > 16 ? '#c8372d' : '#25333b'; g.lineWidth = i % 5 ? 3 : 6; g.beginPath(); g.moveTo(Math.cos(a) * 112, Math.sin(a) * 112); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }
      g.fillStyle = '#25333b'; g.font = '600 34px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText(text, 0, 74);
    });
    this.hand = new THREE.Mesh(new THREE.BoxGeometry(r * 0.78, r * 0.06, r * 0.03).translate(r * 0.3, 0, 0), mat.red);
    this.hand.position.z = r * 0.16;
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.12, r * 0.24, 36).rotateX(Math.PI / 2), mat.darkSteel), new THREE.Mesh(new THREE.CircleGeometry(r, 36).translate(0, 0, r * 0.125), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 })), this.hand,
      new THREE.Mesh(new THREE.CylinderGeometry(r * 0.09, r * 0.09, r * 0.1, 14).rotateX(Math.PI / 2).translate(0, 0, r * 0.18), mat.black));
    this.set(0);
  }
  set(v) { this.hand.rotation.z = (225 - Math.max(0, Math.min(1, v)) * 270) * (Math.PI / 180); }
}

// Printed plate: machine name plate or safety sign. kind: 'name', 'hand' or 'volt'
const plates = {};
export function plate(kind, text = '', w = 0.16, h = 0.08) {
  const key = kind + text;
  plates[key] ??= new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTexture(256, 128, (g) => {
    const warn = kind !== 'name';
    g.fillStyle = warn ? '#f0c02c' : '#e8edef'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#1d262c'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 118);
    g.fillStyle = '#1d262c';
    if (warn) {
      g.beginPath(); g.moveTo(64, 20); g.lineTo(112, 104); g.lineTo(16, 104); g.closePath(); g.lineWidth = 9; g.lineJoin = 'round'; g.stroke();
      if (kind === 'volt') { g.beginPath(); g.moveTo(70, 42); g.lineTo(50, 74); g.lineTo(64, 74); g.lineTo(56, 98); g.lineTo(80, 64); g.lineTo(66, 64); g.closePath(); g.fill(); }
      else { g.beginPath(); g.arc(52, 82, 13, 0, TAU); g.arc(76, 82, 13, 0, TAU); g.fill(); g.fillRect(60, 44, 8, 26); }
      g.font = '700 25px "Segoe UI", sans-serif'; (kind === 'volt' ? ['High', 'voltage'] : ['Moving', 'rollers']).forEach((t, i) => g.fillText(tr(t), 126, 58 + i * 32));
    } else { g.font = '700 32px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 58); g.fillRect(28, 76, 200, 5); g.fillRect(28, 90, 140, 5); g.fillRect(28, 104, 170, 5); }
  }) });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), plates[key]);
}

// ---------- 3-over-3 drafting with aprons (speed frame and ring frame) ----------
// Origin: the front nip. Fibre runs along +Z, rollers lie along X, +Y is up out of the strand.
export class ApronDraft {
  constructor({ xs, width, rb, rt, mid, back, noseAt = 0.024, flutes = 36 }) {
    Object.assign(this, { rb, rt, ran: { back: 0, middle: 0, front: 0 }, group: new THREE.Group(), pressed: new THREE.Group(), arms: new THREE.Group() });
    const k = rt / 0.015, wide = 0.03 * k, flat = xs.map((x) => [x, 0, 0]), nose = -mid + noseAt, zs = { front: 0, middle: -mid, back: -back }; // k: size against the ring frame's
    const line = (r, z, part) => { const m = roller({ r, len: width, flutes }); m.position.set(0, -rb, z); this.group.add(tag(part, m)); return m; };
    this.bottom = { front: line(rb, 0, 'front'), middle: line(rb - 0.001, -mid, 'middle'), back: line(rb, -back, 'back') };
    const cot = (r, z, part) => {
      const g = new THREE.Group();
      g.position.set(0, rt, z);
      const ends = flat.flatMap(([x]) => [[x - 0.0165 * k, 0, 0], [x + 0.0165 * k, 0, 0]]);
      g.add(new Copies(rollerGeometry({ r, len: 0.027 * k }), mat.rubber, flat), roller({ r: 0.004 * k, len: width * 0.98 }, mat.steel), new Copies(rollerGeometry({ r: r * 0.62, len: 0.004 * k }), mat.darkSteel, ends));
      this.pressed.add(tag(part, g));
      return g;
    };
    this.top = { front: cot(rt, 0, 'front'), middle: cot(rt - 0.001, -mid, 'middle'), back: cot(rt, -back, 'back') };
    const leather = (c) => { const m = new THREE.MeshStandardMaterial({ map: barTexture(c, '#f0d9b8'), side: THREE.DoubleSide, roughness: 0.8 }); m.map.repeat.y = 90 / k; return m; };
    this.belts = [leather('#7a3d2c'), leather('#9a4f38')];
    this.bars = 90 / k;
    const low = new Copies(beltGeometry({ c1: [-rb, -mid], r1: rb, c2: [-0.0045 * k, nose], r2: 0.004 * k, width: wide }), this.belts[0], flat), high = new Copies(beltGeometry({ c1: [rt, -mid], r1: rt, c2: [0.0045 * k, nose], r2: 0.004 * k, width: wide }), this.belts[1], flat);
    // Cradle that holds the top apron, and the clip that sets the gap at its nose
    const cradle = flat.flatMap(([x]) => [[x - 0.0172 * k, 0, 0], [x + 0.0172 * k, 0, 0]]);
    this.pressed.add(...[high, new Copies(new THREE.BoxGeometry(0.002, 0.011 * k, 0.032 * k), mat.black, cradle.map(([x]) => [x, 0.0135 * k, -mid + 0.012 * k])), new Copies(rbox(0.034 * k, 0.004 * k, 0.007 * k, mat.yellow, 0, 0, 0, 0.0015).geometry, mat.yellow, flat.map(([x]) => [x, 0.0112 * k, nose]))].map((o) => tag('middle', o)));
    // One weighting arm for each pair of spindles: beam, handle, saddles, springs, rear pivot
    const mids = Array.from({ length: Math.floor(xs.length / 2) }, (_, i) => (xs[i * 2] + xs[i * 2 + 1]) / 2);
    this.armX = mids.map((x) => [x, 0, 0]);
    const reach = back + 0.047 * k, on = (y, z) => mids.map((x) => [x, y * k, z]), spring = coilSpring(0.0042 * k, 0.016 * k, 5, 0.0007 * k);
    this.arms.add(new Copies(rbox(0.024 * k, 0.014 * k, reach, mat.accent, 0, 0, 0, 0.005 * k).geometry, mat.accent, on(0.046, -reach / 2 + 0.013 * k)), new Copies(rbox(0.018 * k, 0.008 * k, 0.05 * k, mat.black, 0, 0, 0, 0.004 * k).geometry.rotateX(-0.35), mat.black, on(0.058, 0.022 * k)),
      new Copies(rollerGeometry({ r: 0.006 * k, len: 0.034 * k }), mat.darkSteel, on(0.046, -reach + 0.018 * k)));
    for (const z of Object.values(zs)) this.arms.add(new Copies(new THREE.BoxGeometry(0.012 * k, 0.012 * k, 0.011 * k), mat.darkSteel, on(0.02, z)), new Copies(spring, mat.steel, on(0.0255, z)));
    tag('arm', this.arms);
    // Bearing stand under the bottom rollers, at the far end so the near end stays open to view
    this.group.add(tag('back', box(0.006, 0.03 * k, back + 0.05 * k, mat.paintDark, -width / 2 - 0.004, -rb - 0.012 * k, -back / 2)), tag('middle', low), this.pressed, this.arms);
  }
  // t: seconds of machine time; speeds in metres per second
  run(t, speeds) {
    for (const k in this.ran) {
      this.ran[k] = (this.ran[k] + speeds[k] * t) % (TAU * 1000 * this.rb * this.rt * 1000);
      this.bottom[k].rotation.x = (this.ran[k] / this.rb) % TAU;
      this.top[k].rotation.x = -(this.ran[k] / this.rt) % TAU;
    }
    const d = speeds.middle * t * this.bars;
    this.belts[0].map.offset.y = (this.belts[0].map.offset.y + d) % 1;
    this.belts[1].map.offset.y = (this.belts[1].map.offset.y - d) % 1;
  }
}

// ---------- paths ----------
export function arc(cx, cy, r, a0, a1, n = 24) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

// Path in the XY plane, sampled evenly. at(s, out) gives x, y and the heading a.
export function track(points, closed = true, samples = 600) {
  const pts = closed ? [...points, points[0]] : points;
  const run = [0];
  for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = run.at(-1), table = new Float32Array((samples + 1) * 3);
  for (let i = 0, k = 1; i <= samples; i++) {
    const s = (i / samples) * length;
    while (k < run.length - 1 && run[k] < s) k++;
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k], u = (s - run[k - 1]) / (run[k] - run[k - 1] || 1);
    table.set([ax + (bx - ax) * u, ay + (by - ay) * u, Math.atan2(by - ay, bx - ax)], i * 3);
  }
  return {
    length,
    at(s, out) {
      const q = closed ? (((s % length) + length) % length) : Math.max(0, Math.min(length, s));
      const f = (q / length) * samples, i = Math.min(samples - 1, Math.floor(f)), u = f - i, k = i * 3;
      out.x = table[k] + (table[k + 3] - table[k]) * u;
      out.y = table[k + 1] + (table[k + 4] - table[k + 1]) * u;
      out.a = table[k + 2];
      return out;
    },
  };
}

// Flat strip along XY points, its width along Z: belts, batt and web that move or change shape
export class Ribbon extends THREE.Mesh {
  constructor({ points, width, material, thick = 0 }) {
    // Faces across the strip: [offset, side] at each edge, and the way the face looks [out, sideways]
    const h = thick / 2, faces = thick ? [[[h, -1], [h, 1], [1, 0]], [[h, 1], [-h, 1], [0, 1]], [[-h, 1], [-h, -1], [-1, 0]], [[-h, -1], [h, -1], [0, -1]]] : [[[0, -1], [0, 1], [1, 0]]];
    const g = new THREE.BufferGeometry(), idx = [], n = faces.length * 2;
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(points * n * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let i = 1; i < points; i++) for (let f = 0; f < faces.length; f++) { const a = (i - 1) * n + f * 2, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setIndex(idx);
    super(g, material);
    this.width = width;
    this.faces = faces;
    this.frustumCulled = false;
  }
  // pts: [x, y][]; width: number, or a function of the share of the way along
  set(pts, width = this.width) {
    const { position: p, normal: nn, uv } = this.geometry.attributes, last = pts.length - 1;
    let run = 0, k = 0;
    pts.forEach(([x, y], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      if (i) run += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
      const w = (typeof width === 'function' ? width(i / last) : width) / 2;
      for (const [e0, e1, look] of this.faces) for (const [off, side] of [e0, e1]) {
        p.setXYZ(k, x + nx * off, y + ny * off, side * w);
        nn.setXYZ(k, nx * look[0], ny * look[0], look[1]);
        uv.setXY(k++, (side + 1) / 2, run);
      }
    });
    p.needsUpdate = nn.needsUpdate = uv.needsUpdate = true;
  }
}

// ---------- air ducts ----------
export function ductCurve(points, bend = 0.3) {
  const v = points.map((p) => new THREE.Vector3(...p)), c = new THREE.CurvePath();
  let from = v[0];
  for (let i = 1; i < v.length - 1; i++) {
    const cut = (o) => v[i].clone().lerp(o, Math.min(bend, v[i].distanceTo(o) * 0.45) / v[i].distanceTo(o));
    const a = cut(v[i - 1]), b = cut(v[i + 1]);
    c.add(new THREE.LineCurve3(from, a));
    c.add(new THREE.QuadraticBezierCurve3(a, v[i], b));
    from = b;
  }
  c.add(new THREE.LineCurve3(from, v.at(-1)));
  return c;
}

// Round duct with joint collars
export function duct(curve, r, material = mat.duct) {
  const g = new THREE.Group(), len = curve.getLength();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.ceil(len * 9), r, 20), material));
  const n = Math.max(2, Math.round(len / 1.4)), ring = new THREE.InstancedMesh(new THREE.TorusGeometry(r * 1.03, r * 0.07, 6, 24), mat.darkSteel, n + 1);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), fwd = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i <= n; i++) ring.setMatrixAt(i, m.compose(curve.getPointAt(i / n), q.setFromUnitVectors(fwd, curve.getTangentAt(i / n)), one));
  g.add(ring);
  return g;
}

// ---------- machine casings ----------
// Hollow cabinet, open at the bottom. The front is a Cover, so it can be taken off.
export class Cover extends THREE.Group {
  constructor(shift = [0, 0, 0.5]) {
    super();
    this.shift = shift;
  }
  // k 0: closed, 1: gone
  set(k) {
    this.position.set(this.shift[0] * k, this.shift[1] * k, this.shift[2] * k);
    this.visible = k < 0.985;
    this.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.own) { o.material = o.material.clone(); o.material.transparent = true; o.userData.own = o.material.opacity; }
      o.material.opacity = o.userData.own * (1 - k);
      o.castShadow = k < 0.5;
    });
  }
}

export function casing({ w, h, d, x = 0, y = 0, z = 0, material = mat.paint, trim = mat.paintDark, doors = 1, window: win = false, fill = [], top = true }) {
  const shell = new THREE.Group(), front = new Cover(), t = 0.035;
  shell.add(box(w, h, t, material, 0, h / 2, -d / 2 + t / 2), box(w - 0.08, h - 0.12, 0.008, mat.liner, 0, h / 2, -d / 2 + t + 0.005));
  for (const s of [-1, 1]) shell.add(box(t, h, d - t, material, s * (w / 2 - t / 2), h / 2, 0));
  if (top) shell.add(rbox(w + 0.02, 0.05, d + 0.02, trim, 0, h - 0.01, 0, 0.012));
  shell.add(box(w, 0.09, d - 0.04, trim, 0, 0.045, 0));
  const dw = w / doors, pane = win ? mat.glass : material;
  for (let i = 0; i < doors; i++) {
    const cx = -w / 2 + dw * (i + 0.5);
    front.add(rbox(dw - 0.02, h - 0.15, 0.03, material, cx, h / 2 + 0.02, d / 2, 0.012));
    if (win && fill[i]) front.add(box(dw * 0.6, h * 0.34 * fill[i], 0.006, mat.fluff, cx, h * 0.45 + h * 0.17 * fill[i], d / 2 + 0.021));
    front.add(new Copies(new THREE.BoxGeometry(dw * 0.5, 0.01, 0.006), mat.darkSteel, [0, 1, 2, 3, 4].map((k) => [cx, 0.2 + k * 0.03, d / 2 + 0.017])));
    if (win) front.add(box(dw * 0.62, h * 0.34, 0.012, mat.black, cx, h * 0.62, d / 2 + 0.014), box(dw * 0.62, h * 0.34, 0.004, pane, cx, h * 0.62, d / 2 + 0.024));
    // Window frame, hinges, lock
    if (win) for (const s of [-1, 1]) front.add(box(dw * 0.66, 0.014, 0.012, mat.darkSteel, cx, h * 0.62 + s * h * 0.176, d / 2 + 0.02), box(0.014, h * 0.36, 0.012, mat.darkSteel, cx + s * dw * 0.325, h * 0.62, d / 2 + 0.02));
    front.add(new Copies(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 12), mat.darkSteel, [0.16, 0.5, 0.88].map((v) => [cx - dw / 2 + 0.02, h * v, d / 2 + 0.022])), new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 16).rotateX(Math.PI / 2).translate(cx + dw * 0.4, Math.min(1.1, h * 0.5) - 0.14, d / 2 + 0.018), mat.steel));
    front.add(rbox(0.025, 0.2, 0.03, mat.black, cx + dw * 0.4, Math.min(1.1, h * 0.5), d / 2 + 0.026, 0.01));
  }
  front.add(box(w - 0.02, 0.03, 0.006, mat.accent, 0, h - 0.17, d / 2 + 0.017));
  const sign = plate('hand');
  sign.position.set(-w / 2 + Math.min(0.16, w * 0.3), h - 0.28, d / 2 + 0.018);
  front.add(sign);
  // Bolts along the edges, feet, stiffening ribs inside
  shell.add(bolts([-1, 1].flatMap((s) => [0.14, 0.4, 0.66, 0.92].map((v) => [s * (w / 2 - 0.018), h * v, d / 2 - 0.012])), { r: 0.007 }),
    new Copies(new THREE.CylinderGeometry(0.028, 0.034, 0.03, 18), mat.darkSteel, [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => [a * (w / 2 - 0.05), 0.012, b * (d / 2 - 0.05)])),
    new Copies(new THREE.BoxGeometry(0.03, h - 0.16, 0.02), mat.paint, Array.from({ length: doors + 1 }, (_, i) => [-w / 2 + 0.05 + (i * (w - 0.1)) / doors, h / 2, -d / 2 + 0.05])));
  for (const g of [shell, front]) for (const o of g.children) { o.position.x += x; o.position.y += y; o.position.z += z; }
  return { shell, front };
}

// Touch panel with a live-looking picture
const screens = {};
export function screen(title, w = 0.34, h = 0.22) {
  screens[title] ??= new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 160, (g) => {
      g.fillStyle = '#0d2230'; g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#e58a3c'; g.fillRect(0, 0, 256, 26);
      g.fillStyle = '#fff'; g.font = '600 16px system-ui, sans-serif'; g.fillText(tr(title), 10, 19);
      g.fillStyle = '#3fb27f'; g.beginPath(); g.arc(238, 13, 6, 0, TAU); g.fill();
      [0.8, 0.62, 0.9, 0.7, 0.84, 0.55].forEach((v, i) => { g.fillStyle = i % 2 ? '#4f9cc4' : '#7cc3e6'; g.fillRect(14 + i * 22, 140 - v * 90, 14, v * 90); });
      g.strokeStyle = '#bfe3f5'; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= 10; i++) g.lineTo(156 + i * 9, 92 + Math.sin(i * 1.3) * 12);
      g.stroke();
      g.fillStyle = '#25485c'; g.fillRect(156, 118, 90, 22);
    }),
  });
  const m = new THREE.Group();
  m.add(rbox(w + 0.04, h + 0.04, 0.03, mat.black, 0, 0, 0, 0.01));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screens[title]);
  p.position.z = 0.0165;
  m.add(p);
  return m;
}

// Signal lamp: green lit when running
const lampOn = new THREE.MeshStandardMaterial({ color: '#2fbf71', emissive: '#2fbf71', emissiveIntensity: 1.4 });
export function signalLamp(x, y, z) {
  const g = new THREE.Group(), seg = new THREE.CylinderGeometry(0.03, 0.03, 0.06, 16);
  [lampOn, mat.yellow, mat.red].forEach((m, i) => { const c = new THREE.Mesh(seg, m); c.position.y = 0.16 + i * 0.065; g.add(c); });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 10).translate(0, 0.065, 0), mat.darkSteel));
  g.position.set(x, y, z);
  return g;
}

export const emergencyStop = (x, y, z) => {
  const g = new THREE.Group();
  g.add(rbox(0.09, 0.09, 0.03, mat.yellow, 0, 0, 0, 0.008), new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 18).rotateX(Math.PI / 2).translate(0, 0, 0.028), mat.red));
  g.position.set(x, y, z);
  return g;
};

// ---------- cotton ----------
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// Push a surface in and out a little, so cotton does not look machined
export function rough(g, amount, scale = 14) {
  const p = g.attributes.position, q = (v) => Math.round(v * scale), k = (a, b, c) => (hash(q(a), q(b), q(c)) - 0.5) * 2 * amount;
  for (let i = 0; i < p.count; i++) { // same shift for points in the same place, so edges stay closed
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, x + k(x, y, z), y + k(y, z, x), z + k(z, x, y));
  }
  g.computeVertexNormals();
  return g;
}

export const tuftGeometry = (r = 1) => {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.72 + 0.5 * hash(Math.round(p.getX(i) * 50 / r), Math.round(p.getY(i) * 50 / r), Math.round(p.getZ(i) * 50 / r));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};

// A pressed cotton bale standing on its end. Origin at the middle of its foot.
export const BALE = { w: 0.55, h: 1.4, d: 0.74 };
export function bale() {
  const { w, h, d } = BALE;
  const body = rough(new THREE.BoxGeometry(w, h, d, 7, 16, 9).translate(0, h / 2, 0), 0.014, 16);
  const strap = new THREE.BoxGeometry(w + 0.03, 0.02, d + 0.03);
  return { body, strap };
}

export const roller = (opts, material = opts.flutes ? mat.flute : mat.rubber) =>
  new THREE.Mesh(rollerGeometry(opts), material);

// Turned shape from [radius, y] pairs: tubes, cops, roving bobbins, cones.
export const lathe = (pts, segments = 28) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), segments);

// Cone of yarn for a 6-inch traverse, standing on its large end. r: largest radius. taper: 5°57'
export const CONE = { h: 0.152, taper: Math.tan((5.95 * Math.PI) / 180), tube: 0.0345 };
export const coneYarn = (r, segments = 48) => lathe([[CONE.tube, 0], [r - 0.004, 0], [r, 0.004], [r - CONE.h * CONE.taper, CONE.h - 0.004], [r - CONE.h * CONE.taper - 0.004, CONE.h], [CONE.tube - CONE.h * CONE.taper, CONE.h]], segments);
export const coneTube = () => lathe([[0.031, -0.01], [CONE.tube, -0.01], [CONE.tube - 0.172 * CONE.taper, 0.162], [0.0145, 0.162], [0.0145, 0.158], [0.031, -0.006]], 32);
export const yarnMaterial = (lines = 26) => { const m = new THREE.MeshStandardMaterial({ map: windTexture('#f7f1e2', '#ddd0b2'), roughness: 0.9 }); m.map.repeat.y = lines; m.bumpMap = m.map; m.bumpScale = 0.8; return m; };

// Bobbin = bare tube + wound package. Returns both geometries.
export const bobbin = ({ tube, wound, segments }) => ({
  tube: lathe(tube, segments),
  wound: wound && lathe(wound, segments),
});

// Sliver can, open at the top, with coiled sliver just below the rim.
export function can({ r = 0.25, h = 1.0 } = {}) {
  return {
    // Beaded wall, rolled rim and a castor ring
    body: lathe([[0, 0.02], [r * 0.93, 0.02], [r * 0.93, 0.05], [r, 0.055], [r, h * 0.24], [r * 1.012, h * 0.25], [r, h * 0.26], [r, h * 0.72], [r * 1.012, h * 0.73], [r, h * 0.74], [r, h - 0.03], [r * 1.022, h - 0.024], [r * 1.022, h], [r * 0.965, h], [r * 0.965, h - 0.08]], 36),
    fill: lathe([[r * 0.95, h - 0.08], [r * 0.6, h - 0.04], [r * 0.2, h - 0.06], [0, h - 0.06]], 24),
  };
}

// Belt round two circles in the YZ plane: aprons and drive tapes.
export function beltGeometry({ c1, r1, c2, r2, width, segs = 14 }) {
  const dz = c2[1] - c1[1], dy = c2[0] - c1[0]; // centres are [y, z]
  const beta = Math.acos((r1 - r2) / Math.hypot(dz, dy));
  const base = Math.atan2(dy, dz);
  const loop = [];
  const arc = (c, r, a, b) => {
    for (let i = 0; i <= segs; i++) {
      const t = a + ((b - a) * i) / segs;
      loop.push([c[0] + r * Math.sin(t), c[1] + r * Math.cos(t), Math.sin(t), Math.cos(t)]);
    }
  };
  arc(c1, r1, base + beta, base + Math.PI * 2 - beta);
  arc(c2, r2, base - beta, base + beta);
  loop.push(loop[0]);
  const pos = [], nor = [], uv = [], idx = [];
  let len = 0;
  loop.forEach((p, i) => {
    if (i) len += Math.hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]);
    for (const s of [-0.5, 0.5]) {
      pos.push(s * width, p[0], p[1]);
      nor.push(0, p[2], p[3]);
      uv.push(s + 0.5, len);
    }
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Join strands that never change shape into one mesh, so they cost a single draw
export function fuse(strands, material = strands[0].material) {
  const m = new THREE.Mesh(mergeGeometries(strands.map((s) => s.geometry)), material);
  for (const s of strands) s.geometry.dispose();
  return m;
}

// ---------- lap: rolled-up sheet, between lap former and comber ----------
// Wound to radius 1, lying along Z: scale x and y to size. The ends show the rolled layers.
let lapParts = null;
export function lapMeshes(width = 0.3) {
  if (!lapParts) {
    const rings = canvasTexture(512, 512, (g) => {
      g.fillStyle = '#efe6d2';
      g.fillRect(0, 0, 512, 512);
      g.lineWidth = 2.4;
      g.strokeStyle = 'rgba(150,132,96,.6)';
      g.beginPath();
      for (let a = 0; a < TAU * 26; a += 0.06) { const r = (a / (TAU * 26)) * 250; g.lineTo(256 + r * Math.cos(a), 256 + r * Math.sin(a)); }
      g.stroke();
      g.strokeStyle = 'rgba(217,119,43,.75)'; // one mark, so turning shows
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(256, 256); g.lineTo(500, 256); g.stroke();
    });
    const end = new THREE.MeshStandardMaterial({ map: rings, roughness: 1 });
    lapParts = { roll: new THREE.CylinderGeometry(1, 1, width, 64, 1).rotateX(Math.PI / 2), materials: [mat.fluff, end, end], tube: new THREE.CylinderGeometry(0.062, 0.062, width + 0.04, 28).rotateX(Math.PI / 2) };
  }
  return { roll: new THREE.Mesh(lapParts.roll, lapParts.materials), core: new THREE.Mesh(lapParts.tube, mat.plastic) };
}

// ---------- strand: sliver, roving or yarn along a moving path ----------
const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
export class Strand extends THREE.Mesh {
  constructor({ points, sides = 7, material }) {
    const g = new THREE.BufferGeometry();
    const ring = sides + 1;
    const n = points * ring;
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    const idx = [];
    for (let i = 1; i < points; i++)
      for (let j = 0; j < sides; j++) {
        const a = (i - 1) * ring + j, b = a + ring;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    g.setIndex(idx);
    super(g, material);
    this.sides = sides;
    this.frustumCulled = false;
  }

  // path: Vector3[]; radius: number or function of index
  set(path, radius) {
    const { position: p, normal: nn, uv } = this.geometry.attributes;
    const ring = this.sides + 1;
    let len = 0;
    N.set(0.3, 0.2, 1);
    for (let i = 0; i < path.length; i++) {
      T.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
      N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N);
      if (i) len += path[i].distanceTo(path[i - 1]);
      const r = typeof radius === 'function' ? radius(i) : radius;
      for (let j = 0; j < ring; j++) {
        const a = (j / this.sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * ring + j;
        const x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s;
        nn.setXYZ(k, x, y, z);
        p.setXYZ(k, path[i].x + x * r, path[i].y + y * r, path[i].z + z * r);
        uv.setXY(k, j / this.sides, len);
      }
    }
    p.needsUpdate = nn.needsUpdate = uv.needsUpdate = true;
  }
}

// Sliver has no twist: fibres run along it, with small marks so its travel shows. bars: marks per metre
export function sliverMaterial(bars = 9, base = '#fbf6ea') {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(64, 256, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 90; i++) {
      const x = (i * 23.7) % 64, y = (i * 71.3) % 256, l = 30 + ((i * 17) % 60);
      g.strokeStyle = i % 3 ? 'rgba(184,166,128,.42)' : 'rgba(255,255,255,.8)';
      g.lineWidth = 1 + (i % 3) * 0.6;
      for (const o of [0, -256]) { g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo(x + 5, y + o + l / 2, x + (i % 5) - 2, y + o + l); g.stroke(); }
    }
  }) });
  m.map.repeat.y = bars;
  return m;
}

// ---------- a web of fibres gathered from full width to a point ----------
export class Web extends THREE.Mesh {
  constructor({ wide, tip = 0.03, nx = 18, nz = 40 }) {
    const m = new THREE.MeshStandardMaterial({ map: mat.fluff.map.clone(), color: '#fffaf0', transparent: true, opacity: 0.78, side: THREE.DoubleSide, roughness: 1 });
    m.map.repeat.set(1.5, wide * 1.7);
    super(new THREE.PlaneGeometry(1, 1, nx, nz), m);
    Object.assign(this, { wide, tip, nx, nz });
    this.frustumCulled = false;
  }
  // from, to: { x, y }. aside: how far off centre it gathers. go: metres travelled since last time
  shape(from, to, time, { sag = 0.05, aside = 0, ripple = 0.006, go = 0 } = {}) {
    const p = this.geometry.attributes.position, { nx, nz } = this;
    for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) {
      const u = i / nx, side = j / nz - 0.5, pull = u ** 1.35, bow = Math.sin(Math.PI * u);
      const dip = -sag * bow * (1 - 2 * Math.abs(side)) + ripple * Math.sin(side * 34 + time * 1.5) * bow;
      p.setXYZ(k, from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u + dip, aside * pull + side * (this.wide + (this.tip - this.wide) * pull));
    }
    p.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.material.map.offset.x = (this.material.map.offset.x - go * 1.5) % 1;
  }
}

// ---------- coiler and can ----------
// Fixed head and posts: part of a machine's outside
export function coilerHousing({ x, head = 1.42, w = 1.18 }) {
  const g = new THREE.Group(), p = w / 2 - 0.06;
  g.add(
    rbox(w, 0.3, w, mat.paint, x, head + 0.17, 0, 0.05), rbox(w + 0.02, 0.05, w + 0.02, mat.paintDark, x, head + 0.33, 0, 0.02), rbox(w, 0.07, w, mat.paintDark, x, 0.035, 0, 0.02),
    ...[[1, 1], [1, -1], [-1, -1]].map(([a, b]) => rbox(0.1, head, 0.1, mat.paint, x + a * p, head / 2, b * p, 0.02)),
    bolts([[1, 1], [1, -1], [-1, -1]].flatMap(([a, b]) => [0.12, head - 0.08].map((y) => [x + a * p, y, b * p + 0.052])), { r: 0.009 }), sensorHead(x - p + 0.02, head - 0.05, p - 0.02));
  const m = motor({ r: 0.06, len: 0.17 });
  m.position.set(x + p - 0.12, head + 0.43, -p + 0.16);
  m.rotation.x = Math.PI / 2;
  g.add(m, new Copies(new THREE.BoxGeometry(0.01, 0.12, 0.004), mat.darkSteel, Array.from({ length: 12 }, (_, i) => [x + 0.08 + i * 0.022, head + 0.17, w / 2 + 0.001])));
  return tag('coiler', g);
}
// Moving part: the tube wheel lays loops off centre while the can turns slowly beneath
export class Coiler extends THREE.Group {
  constructor({ x, r = 0.45, h = 1.12, head = 1.42, lay = 0.2, thick = 0.0125, material }) {
    super();
    const shell = can({ r, h }), path = [], pack = r * 0.92, drift = pack - lay - thick;
    Object.assign(this, { x, r, h, head, lay, turn: 0, pot: new THREE.Group(), wheel: new THREE.Group() });
    for (let i = 0; i <= 1300; i++) {
      const a = (i / 26) * TAU, b = (i / 1300) * TAU * 2;
      path.push(new THREE.Vector3(Math.cos(b) * drift + Math.cos(a) * lay, (i / 1300) * 0.05, Math.sin(b) * drift + Math.sin(a) * lay));
    }
    this.coils = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 1300, thick, 5), material);
    this.bulk = new THREE.Mesh(new THREE.CylinderGeometry(pack, pack, 1, 40, 1).translate(0, 0.5, 0), mat.fluff);
    this.pot.add(new THREE.Mesh(shell.body, new THREE.MeshStandardMaterial({ color: '#4f86a8', roughness: 0.45, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })), this.coils, this.bulk);
    this.pot.position.set(x, 0.08, 0);
    const plate = r * 0.89;
    this.wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(plate, plate, 0.03, 48), mat.steel), new THREE.Mesh(new THREE.TorusGeometry(plate, 0.012, 8, 48).rotateX(Math.PI / 2), mat.accent),
      new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.06, 16).translate(lay, -0.03, 0), mat.brass));
    this.wheel.position.set(x, head, 0);
    tag('can', this.pot);
    tag('coiler', this.wheel);
    this.add(this.pot, this.wheel);
  }
  // go: metres of sliver laid. fill: 0 empty, 1 full
  advance(go, fill) {
    this.turn = (this.turn - go / this.lay) % (TAU * 260);
    this.wheel.rotation.y = this.turn % TAU;
    this.pot.rotation.y = -this.turn / 26;
    const level = 0.04 + (this.h - 0.18) * fill;
    this.bulk.scale.y = Math.max(0.01, level - 0.03);
    this.bulk.position.y = 0.025;
    this.coils.position.y = 0.01 + level;
  }
  // Mouth of the tube, for the last point of the sliver
  mouth(out) { return out.set(this.x + this.lay * Math.cos(this.turn), this.head - 0.05, -this.lay * Math.sin(this.turn)); }
}

// ---------- fibres in a drafting system ----------
// nips: [{ at, v }] from back to front. A fibre takes the speed of the last nip its leading end has passed,
// so the strand thins out just as it does in the real machine. Speeds may be changed while running.
export class DraftFibres extends THREE.InstancedMesh {
  constructor({ count, start, end, nips, length, thick = 0.00014, material = mat.cotton }) {
    super(new THREE.BoxGeometry(1, 1, 1), material, count);
    Object.assign(this, { start, end, nips, fibre: length, thick });
    this.frustumCulled = false;
    this.raycast = () => {};
    this.userData.noShade = true;
    // Fill it as in steady running: crowded where it is slow, sparse where it is fast
    let total = 0;
    for (let s = start; s < end + length;) { const [v, to] = this.zone(s); total += (to - s) / v; s = to; }
    this.seeds = Array.from({ length: count }, (_, i) => ({ i, s: this.step(start, ((i + Math.random()) / count) * total * 0.9999), lat: Math.random() * 2 - 1, h: Math.random() * 2 - 1, r: Math.random() }));
    for (let i = count - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), a = this.seeds[i], b = this.seeds[j]; [a.s, b.s] = [b.s, a.s]; }
  }
  zone(s) {
    let v = this.nips[0].v, to = this.end + this.fibre;
    for (const n of this.nips) if (s >= n.at) v = n.v; else { to = n.at; break; }
    return [v, to];
  }
  step(s, t) {
    for (let guard = 0; t > 0 && guard < 40; guard++) {
      const [v, to] = this.zone(s), need = (to - s) / v;
      if (need > t) return s + v * t;
      t -= need;
      s = to >= this.end + this.fibre ? this.start : to;
    }
    return s;
  }
  advance(t) { if (t > 0) for (const f of this.seeds) f.s = this.step(f.s, t); }
  // point(out, s, seed): where a point s metres along the path lies. uneven: how much shorter some fibres are
  lay(point, uneven = 0.4) {
    for (const f of this.seeds) {
      point(F0, f.s, f);
      point(F1, Math.min(f.s - this.fibre * (1 - uneven * f.r), this.end), f);
      F2.subVectors(F0, F1);
      const l = Math.max(F2.length(), 1e-6);
      Q.setFromUnitVectors(FWD, F2.divideScalar(l));
      this.setMatrixAt(f.i, M.compose(P.addVectors(F0, F1).multiplyScalar(0.5), Q, F2.set(this.thick, this.thick, l)));
    }
    this.instanceMatrix.needsUpdate = true;
  }
}

// ---------- 4-over-3 drafting system with pressure bar (draw frame and comber) ----------
// Origin: the back roller's nip. Fibre runs along +X, rollers lie along Z. parts: the part name for each piece.
export class FourOverThree {
  static BACK = { x: 0, r: 0.015 };
  static MID = { x: 0.044, r: 0.015 };
  static FRONT = { x: 0.086, r: 0.02 };
  static TOP = 0.019;
  constructor({ parts, speeds, funnel, count = 1700, spread = [0.095, 0.08], uneven = 0.25 }) {
    const { BACK, MID, FRONT, TOP } = FourOverThree, LEAVE = 28 * (Math.PI / 180), len = 0.27;
    this.base = new THREE.Group();
    this.top = new THREE.Group();
    this.uneven = uneven;
    this.turned = { back: 0, middle: 0, front: 0 };
    const roll = (r, l, x, y, m, flutes, part, to) => {
      const o = new THREE.Mesh(rollerGeometry({ r, len: l, flutes, axis: 'z' }), m), axle = new THREE.Mesh(rollerGeometry({ r: 0.0085, len: 0.36, axis: 'z' }), mat.steel);
      o.position.set(x, y, 0);
      o.add(axle);
      to.add(o);
      return tag(part, o);
    };
    this.bottoms = { back: roll(BACK.r, len, 0, -BACK.r, mat.flute, 26, parts.back, this.base), middle: roll(MID.r, len, MID.x, -MID.r, mat.flute, 26, parts.middle, this.base), front: roll(FRONT.r, len, FRONT.x, -FRONT.r, mat.flute, 34, parts.front, this.base) };
    // The fourth top roller sits further round the front roller and bends the web down
    this.lean = { x: FRONT.x + (FRONT.r + TOP) * Math.cos(LEAVE), y: -FRONT.r + (FRONT.r + TOP) * Math.sin(LEAVE) };
    this.tops = [['back', 0, TOP], ['middle', MID.x, TOP], ['front', FRONT.x, TOP], ['front', this.lean.x, this.lean.y]].map(([k, x, y]) => ({ k, o: roll(TOP, 0.225, x, y, mat.rubber, 0, parts.tops, this.top) }));
    const bar = new THREE.Mesh(rollerGeometry({ r: 0.0045, len: 0.225, axis: 'z' }), mat.brass);
    bar.position.set(0.0645, 0.0032, 0);
    this.top.add(tag(parts.bar, bar), ...[-1, 1].map((s) => tag(parts.bar, box(0.006, 0.05, 0.006, mat.brass, 0.0645, 0.028, s * 0.118))));
    this.top.add(...[-1, 1].map((s) => tag(parts.arm, rbox(0.21, 0.022, 0.026, mat.accent, 0.058, 0.077, s * 0.15, 0.006))), tag(parts.arm, rbox(0.03, 0.03, 0.33, mat.black, -0.064, 0.08, 0, 0.008)),
      tag(parts.arm, new Copies(new THREE.CylinderGeometry(0.008, 0.008, 0.044, 14), mat.steel, [0, MID.x, FRONT.x].flatMap((x) => [-0.15, 0.15].map((z) => [x, 0.046, z])))));
    // Where the web leaves the front roller, and the way each fibre takes to the funnel
    const exit = { x: FRONT.x + FRONT.r * Math.cos(LEAVE), y: -FRONT.r + FRONT.r * Math.sin(LEAVE) }, round = (Math.PI / 2 - LEAVE) * FRONT.r, leg = Math.hypot(funnel.x - exit.x, funnel.y - exit.y);
    this.exit = exit;
    this.thick = 1;
    this.nips = [{ at: -1, v: speeds.into }, { at: MID.x, v: speeds.mid }, { at: FRONT.x, v: speeds.out }];
    this.fibres = new DraftFibres({ count, start: -0.08, end: FRONT.x + round + leg, nips: this.nips, length: 0.03, thick: 0.00032 });
    this.base.add(this.fibres);
    const mix = THREE.MathUtils.lerp, hold = (v) => Math.max(0, Math.min(1, v));
    this.point = (o, s, k) => {
      if (s <= FRONT.x) {
        const u = hold(s / FRONT.x), dip = -0.0016 * Math.exp(-(((s - 0.0645) / 0.008) ** 2));
        return o.set(s, dip + k.h * mix(0.0045 * this.thick, 0.0005, Math.sqrt(u)), k.lat * mix(spread[0], spread[1], u));
      }
      if (s <= FRONT.x + round) { const a = Math.PI / 2 - (s - FRONT.x) / FRONT.r; return o.set(FRONT.x + (FRONT.r + 0.0006) * Math.cos(a), -FRONT.r + (FRONT.r + 0.0006) * Math.sin(a), k.lat * spread[1]); }
      const u = hold((s - FRONT.x - round) / leg);
      return o.set(mix(exit.x, funnel.x, u), mix(exit.y, funnel.y, u) - 0.012 * Math.sin(Math.PI * u) * (1 - Math.abs(k.lat)), k.lat * mix(spread[1], 0.004, u ** 1.35));
    };
  }
  // t: seconds of machine time. Speeds in metres per second; the feed side may change while running.
  run(t, { into, mid, out }) {
    const { BACK, MID, FRONT, TOP } = FourOverThree, v = { back: into, middle: mid, front: out }, r = { back: BACK.r, middle: MID.r, front: FRONT.r };
    this.nips[0].v = into;
    this.nips[1].v = mid;
    this.nips[2].v = out;
    for (const k in v) { this.turned[k] = (this.turned[k] + v[k] * t) % (TAU * r[k] * TOP * 1e6); this.bottoms[k].rotation.z = -(this.turned[k] / r[k]) % TAU; }
    for (const { k, o } of this.tops) o.rotation.z = (this.turned[k] / TOP) % TAU;
    this.fibres.advance(t);
    this.fibres.lay(this.point, this.uneven);
  }
}

// Trumpet: funnel that gathers a web into a sliver, pointing along +X
export const trumpet = (scale = 1) => new THREE.Mesh(new THREE.LatheGeometry([[0.05, 0], [0.03, 0.03], [0.012, 0.07], [0.014, 0.085], [0.04, 0.06], [0.056, 0.01], [0.05, 0]].map(([r, y]) => new THREE.Vector2(r * scale, y * scale)), 32).rotateZ(-Math.PI / 2), mat.brass);

// ---------- instancing ----------
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const F0 = new THREE.Vector3(), F1 = new THREE.Vector3(), F2 = new THREE.Vector3(), FWD = new THREE.Vector3(0, 0, 1);

// positions: [x, y, z][]. place() moves/turns every copy.
export class Copies extends THREE.InstancedMesh {
  constructor(geometry, material, positions) {
    super(geometry, material, positions.length);
    this.at = positions;
    this.place();
  }
  place(turn = () => 0, dy = 0, axis = 'y') {
    this.at.forEach(([x, y, z], i) => {
      Q.setFromEuler(axis === 'y' ? E.set(0, turn(i), 0) : axis === 'x' ? E.set(turn(i), 0, 0) : E.set(0, 0, turn(i)));
      this.setMatrixAt(i, M.compose(P.set(x, y + dy, z), Q, S));
    });
    this.instanceMatrix.needsUpdate = true;
  }
}

// ---------- labels ----------
// Keeps the same size on screen however far away it is. height: share of the screen height.
export function label(english, { number, sub: note = '', height = 0.052, tint = '#d9772b' } = {}) {
  const text = tr(english), sub = tr(note);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = '600 50px "Segoe UI", system-ui, sans-serif', small = '400 32px "Segoe UI", system-ui, sans-serif';
  g.font = font;
  let w = g.measureText(text).width;
  g.font = small;
  const pad = number ? 104 : 34;
  w = Math.ceil(Math.max(w, g.measureText(sub).width)) + pad + 36;
  const h = sub ? 124 : 88;
  c.width = w;
  c.height = h;
  g.fillStyle = 'rgba(18,28,35,.9)';
  g.beginPath();
  g.roundRect(0, 0, w, h, h / 2);
  g.fill();
  if (number) {
    g.fillStyle = tint;
    g.beginPath();
    g.arc(h / 2, h / 2, h / 2 - 9, 0, TAU);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = font;
    g.fillText(number, h / 2, h / 2 + 18);
  }
  g.textAlign = 'left';
  g.fillStyle = '#fff';
  g.font = font;
  const tx = number ? h + 6 : pad;
  g.fillText(text, tx, sub ? 58 : 61);
  g.fillStyle = '#b7c8d1';
  g.font = small;
  g.fillText(sub, tx, 100);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false }));
  const k = height * (sub ? 1.35 : 1) * 0.93;
  s.scale.set((k * w) / h, k, 1);
  s.center.set(0.5, 0);
  s.renderOrder = 10;
  return s;
}

// ---------- CAD parts ----------
// GLB from cad/*.py -> { label: geometry } in metres, +Y up, with transforms baked in.
export async function loadCad(name) {
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`);
  gltf.scene.updateMatrixWorld(true);
  const out = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let n = o;
    while (n && !n.name) n = n.parent;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    out[n ? n.name : name] = g;
  });
  return out;
}
