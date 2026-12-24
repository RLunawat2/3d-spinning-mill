// Before and after: what goes into a machine and what comes out, drawn as magnified samples.
// Knows nothing about the 3D scene. Samples are drawn once, so the view costs nothing while it is open.
import data from '../data/compare.json';
import { tr } from './i18n.js';
import { figureOf, gramsPerMetre } from './tour.js';

export const compareData = data;

// what: 'machine' or 'mill'
export function describeCompare(what, id, process, built) {
  const c = what === 'mill' ? data.mill : data.machines[id];
  const side = (key) => {
    const s = data.states[typeof key === 'string' ? key : key[process]], { carded, ...draw } = s.draw;
    return { name: s.name, each: s.each, strip: s.strip, grams: gramsPerMetre(s.weight, built), draw: process === 'carded' ? { ...draw, ...carded } : draw };
  };
  const before = side(c.before), after = side(c.after);
  return {
    what, before, after, same: c.same, note: data.note,
    changes: c.changes.map((x) => ({ what: x.what, text: [x.text, x[process]].filter(Boolean).map((t) => tr(t)).join(' '), figure: x.figure ? figureOf(built[id], x.figure) : null })),
    marks: Object.entries(data.marks).filter(([k]) => before.draw[k] || after.draw[k]),
  };
}

// ---------- drawing ----------
const TAU = Math.PI * 2, GROUND = '#22303a';
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // the same sample every time
const cream = (l) => `hsl(42 42% ${l}%)`, amber = (l) => `hsl(27 88% ${l}%)`;

function knot(g, x, y, r, rnd) {
  g.fillStyle = '#fffdf4';
  g.strokeStyle = '#a34d10';
  g.lineWidth = Math.max(0.8, r * 0.22);
  g.beginPath();
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, q = i % 14 ? r * (0.8 + rnd() * 0.4) : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(x, y, r * 0.45, rnd() * TAU, rnd() * TAU + 4);
  g.stroke();
}
function speck(g, x, y, r, rnd) {
  const a = rnd() * Math.PI, n = 5;
  g.fillStyle = '#54301a';
  g.strokeStyle = '#c08552';
  g.lineWidth = Math.max(0.7, r * 0.16);
  g.beginPath();
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU, px = Math.cos(t) * r * 1.5 * (0.75 + rnd() * 0.4), py = Math.sin(t) * r * 0.75; g[i ? 'lineTo' : 'moveTo'](x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)); }
  g.closePath();
  g.fill();
  g.stroke();
}
function drop(g, x, y, r) {
  g.fillStyle = '#5bb4f2';
  g.strokeStyle = '#dff1ff';
  g.lineWidth = Math.max(0.8, r * 0.2);
  g.beginPath();
  g.moveTo(x, y - r * 1.5);
  g.bezierCurveTo(x + r * 1.5, y + r * 0.3, x + r * 0.7, y + r, x, y + r);
  g.bezierCurveTo(x - r * 0.7, y + r, x - r * 1.5, y + r * 0.3, x, y - r * 1.5);
  g.fill();
  g.stroke();
}
const MARK = { trash: speck, neps: knot, damp: drop };

// Fibres with no strand to follow: gently curved, in any direction
function loose(g, x, y, len, rnd, short, light, w) {
  const a = rnd() * TAU, bend = (rnd() - 0.5) * len * 0.9, l = short ? len * 0.35 : len;
  const cx = Math.cos(a) * l * 0.5, cy = Math.sin(a) * l * 0.5, nx = -Math.sin(a) * bend, ny = Math.cos(a) * bend;
  g.strokeStyle = short ? amber(light * 0.75) : cream(light);
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x - cx, y - cy);
  g.quadraticCurveTo(x + nx, y + ny, x + cx, y + cy);
  g.stroke();
}

// One strand. half: half its thickness in pixels; u: drawing unit
function strand(g, d, w, cy, half, u, rnd, detail) {
  const phase = [rnd() * TAU, rnd() * TAU], mid = w * 0.5, { order = 1, uneven = 0, twist = 0, bump = 0, fuzz = 0, flat } = d;
  const radius = (x) => half * (1 + uneven * (d.wave ? Math.sin((x / w) * TAU * 4 + phase[0]) : 0.6 * Math.sin((x / w) * 7 + phase[0]) + 0.4 * Math.sin((x / w) * 17 + phase[1])) + bump * Math.exp(-(((x - mid) / (u * 17)) ** 2)));
  const turn = twist / half, fibres = [], n = Math.min(1500, Math.max(50, Math.round((w * half * 2) / (u * u * 13))));
  for (let i = 0; i < n; i++) {
    const short = rnd() < (d.short ?? 0), len = u * (short ? 16 : 75) * (0.75 + rnd() * 0.5), r = Math.sqrt(rnd()), t0 = rnd() * TAU, x = rnd() * (w + len) - len / 2;
    fibres.push({ short, len, r, t0, x, slope: (rnd() - 0.5) * (1 - order) * 1.3, bend: (rnd() - 0.5) * (1 - order) * u * 16, z: flat ? rnd() * 1.6 - 0.8 : r * Math.sin(t0 + turn * x) });
  }
  fibres.sort((a, b) => a.z - b.z); // the far side first
  g.lineCap = 'round';
  for (const f of fibres) {
    const l = 52 + 20 * (f.z + 1) + rnd() * 6, steps = twist ? 14 : 6;
    g.strokeStyle = f.short ? amber(l * 0.72) : cream(l);
    g.lineWidth = Math.max(0.6, u * 1.05);
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const s = i / steps - 0.5, x = f.x + s * f.len;
      const y = cy + radius(x) * (flat ? f.t0 / Math.PI - 1 :f.r * Math.cos(f.t0 + turn * x)) + s * f.len * f.slope + Math.sin(s * 5) * f.bend;
      g[i ? 'lineTo' : 'moveTo'](x, y);
    }
    g.stroke();
  }
  if (!detail) return;
  const inside = () => { const x = w * (0.04 + rnd() * 0.92); return [x, cy + (rnd() * 1.5 - 0.75) * radius(x)]; };
  // Fibre ends that stick out
  const ends = (count, near) => {
    for (let i = 0; i < count; i++) {
      const x = near ? mid + (rnd() - 0.5) * u * 40 : rnd() * w, s = rnd() < 0.5 ? -1 : 1, l = u * (5 + rnd() * 11);
      g.strokeStyle = cream(76);
      g.lineWidth = Math.max(0.6, u * 0.7);
      g.beginPath();
      g.moveTo(x, cy + s * radius(x) * 0.85);
      g.quadraticCurveTo(x + l * 0.4, cy + s * (radius(x) + l * 0.7), x + l * (0.6 + rnd()), cy + s * (radius(x) + l * (0.4 + rnd() * 0.6)));
      g.stroke();
    }
  };
  ends(d.hair ?? 0);
  ends(fuzz, true);
  return { inside, radius, mid };
}

const fit = (canvas) => {
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  const g = canvas.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = GROUND;
  g.fillRect(0, 0, w, h);
  return [g, w, h];
};
const say = (g, text, x, y, size) => {
  g.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = '#e9f0f3';
  g.fillText(tr(text), x, y);
};

// The magnified sample
export function drawSample(canvas, d) {
  const [g, w, h] = fit(canvas), u = h / 100, rnd = random(4711);
  if (!w || !h) return;
  let spot = () => [w * (0.04 + rnd() * 0.92), h * (0.08 + rnd() * 0.84)];
  if (d.kind === 'mass') {
    const n = Math.min(3200, Math.round((w * h) / (u * u * 13)));
    for (let i = 0; i < n; i++) loose(g, rnd() * w, rnd() * h, u * 42, rnd, rnd() < d.short, 46 + (i / n) * 40, u * 1.1);
  } else if (d.kind === 'tufts') {
    const cols = Math.max(3, Math.round(w / (u * 44))), at = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) at.push([(w / cols) * (i + 0.5 + (j ? 0.16 : -0.12)) + (rnd() - 0.5) * u * 8, h * (j ? 0.73 : 0.28) + (rnd() - 0.5) * u * 10, u * (10 + rnd() * 5)]);
    for (const [x, y, r] of at) for (let i = 0; i < 150; i++) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()); loose(g, x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q, u * 22, rnd, rnd() < d.short, 52 + (i / 150) * 36, u * 1.05); }
    spot = () => { const [x, y, r] = at[Math.floor(rnd() * at.length)], a = rnd() * TAU; return [x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.8]; };
  } else {
    const count = d.count ?? 1, made = [];
    for (let i = 0; i < count; i++) made.push(strand(g, d, w, (h * (i + 0.5)) / count, d.half * u, u * (count > 1 ? 0.72 : 1), rnd, true));
    spot = () => made[Math.floor(rnd() * count)].inside();
    if (d.label) {
      const { mid, radius } = made[0], y = h / 2 - radius(mid) - u * 9;
      say(g, d.label, mid, y - u * 3, Math.max(13, u * 6.5));
      g.strokeStyle = '#e9f0f3';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(mid, y);
      g.lineTo(mid, y + u * 6);
      g.stroke();
    }
  }
  const size = { trash: 2.3, neps: 2.5, damp: 2.3 };
  for (const k of ['trash', 'neps', 'damp']) for (let i = 0; i < (d[k] ?? 0); i++) MARK[k](g, ...spot(), u * size[k] * (0.8 + rnd() * 0.5), rnd);
}

// The same strand at one scale for every machine. 5 g per metre fills about three quarters of the strip.
export function drawStrip(canvas, side) {
  const [g, w, h] = fit(canvas);
  if (!w || !h) return;
  if (side.strip || !side.grams) return say(g, side.strip ?? '', w / 2, h / 2 + 5, 14);
  const { bump, fuzz, uneven, ...d } = side.draw;
  d.order = 0.97; // loose fibres would hide the true thickness here
  strand(g, d, w, h / 2, h * 0.38 * Math.sqrt(side.grams / 5), h / 100 * 1.6, random(99), false);
}

// The little sign beside each word of the key
export function drawMark(canvas, kind) {
  const [g, w, h] = fit(canvas), rnd = random(7);
  if (kind !== 'short') return MARK[kind](g, w / 2, h / 2 + (kind === 'damp' ? 1 : 0), h * 0.26, rnd);
  g.strokeStyle = amber(60);
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(w * 0.22, h * 0.6);
  g.quadraticCurveTo(w * 0.5, h * 0.25, w * 0.78, h * 0.5);
  g.stroke();
}
