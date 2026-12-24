// The spinning experiment: draft, twist and spindle speed in; count, strength and end breaks out.
// A simplified model. What is exact, sourced or assumed is listed in data/experiment.json.
import data from '../data/experiment.json';
import { tr } from './i18n.js';

export const lab = data;
const TEX = 590.5; // tex = 590.5 / Ne

// base: the ring frame's own model. figures: its own function for speeds. set: { draft, twist, speed }
export function spin(base, figures, set, process) {
  const p = data.model, ne = base.rovingNe * set.draft, tex = TEX / ne;
  const machine = { countNe: ne, twistMultiplier: set.twist, spindleRpm: set.speed };
  const f = figures({ ...base, ...machine });
  const fibres = p.fibreConstant / p.fibreDenier / ne, least = p.minFibres[process];
  const off = (set.twist - p.bestTwist) / p.bestTwist, pace = set.speed / base.spindleRpm;
  const tenacity = Math.max(0.05, 1 - (off < 0 ? p.lowTwistLoss : p.highTwistLoss) * off * off) // twist
    * (1 - (p.unevenness * p.minFibres.combed) / fibres)                                        // fewer fibres, less even
    * (1 - p.speedLoss * (pace - 1)) * (p.routeStrength[process] / p.routeStrength.combed);
  // A finer yarn runs with a lighter traveller, so the pull for each tex depends on speed alone
  const breaks = ((pace * pace) / tenacity) ** p.breakPower * Math.exp(p.thinPlaces * (least / fibres) ** 3) * Math.exp(p.heat * Math.max(0, f.travellerSpeed - p.travellerLimit));
  return {
    machine, ne, tex, fibres, least, can: fibres >= least, tenacity, load: tenacity * tex, breaks,
    twist: f.twist, delivery: f.delivery * 60, traveller: f.travellerSpeed, output: f.delivery * 3.6 * tex, // grams an hour from one spindle
  };
}
export const standard = (base) => ({ draft: base.countNe / base.rovingNe, twist: base.twistMultiplier, speed: base.spindleRpm });

export function createLab({ el, slider, figure, link, on }) {
  const NS = 'http://www.w3.org/2000/svg', done = new Set();
  let set = null, moved = 'draft', host = null, base = null, figures = null, process = 'combed';
  const svg = (tag, props, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); n.append(...kids); return n; };
  const run = (s, route = process) => spin(base, figures, s, route);
  const n0 = (v) => Math.round(v).toLocaleString('en');
  const show = { draft: (v) => `${v} times`, twist: (v) => v.toFixed(1), speed: (v) => `${n0(v)} rpm` };
  const percent = (v) => `${Math.round(v * 100)}%`, times = (v) => (v > 20 ? 'over 20 ×' : `${v.toFixed(v < 9.95 ? 1 : 0)} ×`);

  // How one result answers to the slider moved last. One line, one scale; the ring marks the standard yarn's level.
  function curve(name, of, top, text) {
    const s = data.sliders.find((x) => x.id === moved), W = 300, H = 52, L = 6, R = 294, B = 42, T = 6, N = 60;
    const x = (v) => L + ((v - s.min) / (s.max - s.min)) * (R - L), y = (v) => B - (Math.min(v, top) / top) * (B - T);
    const at = (v) => run({ ...set, [moved]: v });
    let path = '', dead = null, out = null;
    for (let i = 0; i <= N && out === null; i++) {
      const v = s.min + ((s.max - s.min) * i) / N, r = at(v);
      if (!r.can) { dead ??= x(v); continue; }
      if (of(r) > top) out = x(v); // the line leaves the chart here; it does not level off
      path += `${path ? 'L' : 'M'}${x(v).toFixed(1)} ${y(of(r)).toFixed(1)}`;
    }
    const now = run(set), guide = svg('line', { y1: T, y2: B, class: 'guide', visibility: 'hidden' });
    const g = svg('svg', { viewBox: `0 0 ${W} ${H + 8}`, role: 'img', 'aria-label': tr('# against #. Now #.', name, s.label, now.can ? text(of(now)) : 'cannot be spun') },
      svg('line', { x1: L, x2: R, y1: B, y2: B, class: 'base' }), svg('line', { x1: L, x2: R, y1: y(1), y2: y(1), class: 'level' }), guide);
    if (dead !== null) { g.append(svg('rect', { x: dead, y: T, width: R - dead, height: B - T, class: 'dead' })); if (R - dead > 80) { const t = svg('text', { x: (dead + R) / 2, y: (T + B) / 2 + 4, 'text-anchor': 'middle' }); t.textContent = tr('too few fibres'); g.append(t); } }
    if (out !== null && R - out > 50) { const t = svg('text', { x: out + 7, y: T + 6 }); t.textContent = tr(`over ${text(top)}`); g.append(t); }
    g.append(svg('path', { d: path, class: 'line' }));
    if (now.can) g.append(svg('circle', { cx: x(set[moved]), cy: y(of(now)), r: 5, class: 'dot' }));
    for (const [px, anchor, t] of [[L, 'start', s.low], [R, 'end', s.high]]) { const n = svg('text', { x: px, y: H + 4, 'text-anchor': anchor }); n.textContent = tr(t); g.append(n); }
    const note = el('span.soft', {}, '');
    g.onpointermove = (e) => {
      const b = g.getBoundingClientRect(), v = Math.max(s.min, Math.min(s.max, s.min + ((((e.clientX - b.left) / b.width) * W - L) / (R - L)) * (s.max - s.min))), snap = Math.round(v / s.step) * s.step, r = at(snap);
      guide.setAttribute('x1', x(snap)); guide.setAttribute('x2', x(snap)); guide.setAttribute('visibility', 'visible');
      note.textContent = tr('at #: #', show[moved](snap), r.can ? text(of(r)) : 'cannot be spun');
    };
    g.onpointerleave = () => { guide.setAttribute('visibility', 'hidden'); note.textContent = ''; };
    return [g, note];
  }

  function advise(r) {
    const a = data.advice, p = data.model, std = standard(base);
    if (!r.can) return process === 'carded' && p.fibreConstant / p.fibreDenier / r.ne >= p.minFibres.combed ? a.cannotCarded : a.cannot;
    const says = [
      ['speed', r.traveller > p.travellerLimit, a.hot], ['twist', set.twist < 3, a.soft], ['twist', set.twist > p.bestTwist + 0.4, a.hard], ['speed', set.speed > std.speed * 1.08, a.fast],
      ['draft', set.draft > std.draft * 1.25, a.fine], ['draft', set.draft < std.draft * 0.75, a.coarse], ['speed', set.speed < std.speed * 0.8, a.slow],
    ].filter(([, yes]) => yes);
    return (says.find(([id]) => id === moved) ?? says[0])?.[2] ?? a.fair; // first about the slider just moved
  }
  const verdict = (b) => (b < 0.85 ? 'fewer' : b <= 1.15 ? 'about the same' : b <= 2 ? 'more' : 'far too many for steady work');

  function reached(test, r, s) {
    if (!r.can || r.ne < test.ne[0] || r.ne > test.ne[1]) return false;
    if (test.breaksMax && r.breaks / s.breaks > test.breaksMax + 0.004) return false;
    if (test.outputMin && r.output / s.output < test.outputMin - 0.001) return false;
    return !test.strongest || Math.abs(set.twist - data.model.bestTwist) <= test.strongest;
  }

  let results = null;
  function update() {
    const r = run(set), s = run(standard(base), 'combed');
    data.goals.forEach((g, i) => { if (reached(g.test, r, s)) done.add(i); });
    const top = moved === 'draft' ? 2.8 : 1.3;
    const tile = (name, big, small, plot) => el('div.result', {}, el('div', {}, el('b', {}, name), plot ? '' : el('span', {}, small), el('strong', {}, big)), ...(plot ? [el('div', {}, plot[1], el('span', {}, small)), plot[0]] : []));
    const no = 'cannot be spun';
    results.replaceChildren(
      el('p.advice', { role: 'status' }, advise(r)),
      tile('Yarn count', `${n0(r.ne)}s Ne`, `${r.tex.toFixed(1)} g for 1,000 metres`),
      tile('Strength, against standard', r.can ? percent(r.load / s.load) : '–', r.can ? `for its thickness: ${percent(r.tenacity / s.tenacity)}` : no, curve('Strength', (q) => q.load / s.load, top, percent)),
      tile('End breaks, against standard', r.can ? times(r.breaks / s.breaks) : '–', r.can ? verdict(r.breaks / s.breaks) : no, curve('End breaks', (q) => q.breaks / s.breaks, 5, times)),
      el('table.speeds', {}, el('tbody', {}, ...[
        ['Twist', `${n0(r.twist)} turns per metre`], ['Yarn made', `${r.delivery.toFixed(1)} m/min`],
        ['Output of one spindle', `${r.output.toFixed(1)} g per hour`], ['Traveller speed', `${r.traveller.toFixed(0)} m/s`], ['Fibres side by side', `${n0(r.fibres)} (at least ${r.least})`],
      ].map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, v))))),
      el('h3', {}, 'Can you do it?'),
      el('ul.goals', {}, ...data.goals.map((g, i) => el(`li${done.has(i) ? '.done' : ''}`, {}, el('b', { 'aria-label': done.has(i) ? 'Done' : 'To do' }, done.has(i) ? '✓' : '○'), el('span', {}, g.text, done.has(i) ? el('span.soft', {}, ` ${g.why}`) : '')))));
    on.trial({ ...r.machine, broken: !r.can });
  }

  // where: the panel body. ring: { model, figures } of the ring frame
  function draw(where, ring, route) {
    host = where; base = ring.model; figures = ring.figures; process = route;
    set ??= standard(base);
    results = el('div');
    const sliders = data.sliders.map((s) => slider(s.label, (set[s.id] - s.min) / (s.max - s.min), (v) => show[s.id](stepped(s, v)), (v) => { set[s.id] = stepped(s, v); moved = s.id; update(); }));
    sliders.forEach((n, i) => { const s = data.sliders[i]; n.title = tr(s.note); n.querySelector('input').step = (1000 * s.step) / (s.max - s.min); }); // one arrow key press is one step
    host.replaceChildren(
      el('h3', {}, data.title), el('p.model', {}, el('span.badge.assumed', {}, 'Simplified model'), ` ${data.short}`),
      el('div.labset', {}, ...sliders),
      results, el('p.soft', {}, data.standard),
      el('div.after', {}, el('button', { type: 'button', onclick: () => { set = null; draw(host, ring, process); host.scrollTop = 0; } }, 'Back to the standard yarn')),
      el('details', {}, el('summary', {}, 'What this model is built on'), el('p', {}, data.warning), el('p.soft', {}, data.sourceNote),
        ...data.numbers.map((n) => figure(n, n.value, ...[n.source, n.source2].filter(Boolean).map((k) => el('div.soft', {}, 'Source: ', link(data.sources[k])))))));
    update();
  }
  const stepped = (s, v) => Number((Math.round((s.min + v * (s.max - s.min)) / s.step) * s.step).toFixed(2));
  return { draw };
}
