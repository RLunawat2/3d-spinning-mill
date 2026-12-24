// All on-screen controls. Knows nothing about any one machine: it draws from the JSON.
import './ui.css';
import { drawMark, drawSample, drawStrip } from './compare.js';
import { createQuiz } from './quiz.js';
import { createLab, lab } from './experiment.js';
import { tr } from './i18n.js';

// el('button.big', { onclick }, 'text', child...)  Text is written in English and shown in the chosen language.
const SPOKEN = new Set(['title', 'aria-label', 'aria-valuetext']);
export function el(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on') || k in n) n[k] = SPOKEN.has(k) ? tr(v) : v;
    else n.setAttribute(k, SPOKEN.has(k) ? tr(v) : v);
  }
  n.append(...kids.filter((x) => x !== null && x !== undefined).map((x) => tr(x)));
  return n;
}

const PATHS = {
  prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', home: 'M3 6h18v12H3zM3 12h18M9 6v12M15 6v12',
  play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14',
  fwd: 'M12 19V5M6 11l6-6 6 6', back: 'M12 5v14M6 13l6 6 6-6', left: 'M19 12H5M11 6l-6 6 6 6', right: 'M5 12h14M13 6l6 6-6 6',
  turnL: 'M20 18v-4a6 6 0 0 0-6-6H5M9 4L5 8l4 4', turnR: 'M4 18v-4a6 6 0 0 1 6-6h9M15 4l4 4-4 4',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
const iconButton = (cls, name, text, onclick) => el(`button.icon${cls ? `.${cls}` : ''}`, { type: 'button', 'aria-label': text, title: text, innerHTML: icon(name), onclick });

const SAVED = 'mill-settings';
export function loadSettings() {
  const media = (q) => window.matchMedia(q).matches;
  const base = {
    theme: media('(prefers-color-scheme: dark)') ? 'dark' : 'light',
    textSize: 16, reducedMotion: media('(prefers-reduced-motion: reduce)'), process: 'combed', labels: true, lang: 'en',
  };
  try { return { ...base, ...JSON.parse(localStorage.getItem(SAVED) || '{}') }; } catch { return base; }
}

const STATUS = { sourced: 'Sourced', weak: 'Weak source', calculated: 'Calculated', assumed: 'Assumed, not verified', spec: 'Project setting' };
const slowText = (s) => `1/${Math.round(1 / s).toLocaleString('en')} speed`;

export function createUI({ root, mill, settings, on }) {
  const save = () => { try { localStorage.setItem(SAVED, JSON.stringify(settings)); } catch { /* private window */ } };
  const segment = (label, options, value, change) => {
    const s = el('div.seg', { role: 'group', 'aria-label': label });
    s.append(...options.map(([id, text]) => el('button', { type: 'button', 'data-id': id, onclick: () => change(id) }, text)));
    s.set = (v) => { for (const b of s.children) b.setAttribute('aria-pressed', String(b.dataset.id === String(v))); };
    s.set(value);
    return s;
  };

  // ---------- top bar ----------
  const waiting = (m) => m.stage > mill.builtStage;
  const jump = el('select', { 'aria-label': 'Go to a machine', onchange: () => { if (jump.value) on.jump(jump.value); } },
    el('option', { value: '' }, 'Go to a machine'),
    ...mill.machines.map((m, i) => el('option', { value: m.id }, `${i + 1}. ${m.name}${waiting(m) ? ' (not built yet)' : ''}`)));
  // Previous and next follow the cotton, and skip the combing machines on the carded route
  const stops = () => mill.machines.filter((m) => settings.process === 'combed' || !mill.combedOnly.includes(m.id));
  const stepBy = (d) => {
    const s = stops(), i = s.findIndex((m) => m.id === jump.value);
    on.jump(s[i < 0 ? (d > 0 ? 0 : s.length - 1) : (i + d + s.length) % s.length].id);
  };
  const process = segment('Process route', [['carded', 'Carded'], ['combed', 'Combed']], settings.process, (v) => {
    settings.process = v; process.set(v); save(); on.process(v);
  });
  const mode = segment('Move by', [['orbit', 'Orbit'], ['walk', 'Walk']], 'orbit', (v) => on.mode(v));
  const showMenu = (yes) => { menu.hidden = !yes; menuBtn.setAttribute('aria-expanded', String(yes)); };
  const menuBtn = iconButton('gear', 'gear', 'Settings and help', () => showMenu(menu.hidden));
  menuBtn.setAttribute('aria-expanded', 'false');
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) showMenu(false); });
  const tourBtn = el('button', { type: 'button', 'aria-pressed': 'false', title: 'Follow the cotton from bale to cone, stop by stop', onclick: () => on.tour() }, 'Fibre tour');
  const bar = el('div.bar.card', {}, el('h1', {}, mill.title),
    el('div.step', {}, iconButton('', 'prev', 'Previous machine', () => stepBy(-1)), jump, iconButton('', 'next', 'Next machine', () => stepBy(1))),
    el('span.fill'), tourBtn, process, mode, el('button.home', { type: 'button', onclick: () => on.overview() }, 'Whole mill'), menuBtn);

  // ---------- settings ----------
  const apply = () => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.setProperty('--size', `${settings.textSize}px`);
    document.documentElement.toggleAttribute('data-calm', settings.reducedMotion);
    save();
    on.settings();
  };
  const theme = segment('Theme', [['light', 'Light'], ['dark', 'Dark']], settings.theme, (v) => { settings.theme = v; theme.set(v); apply(); });
  const size = segment('Text size', [[14, 'A−'], [16, 'A'], [19, 'A+'], [22, 'A++']], settings.textSize, (v) => { settings.textSize = Number(v); size.set(v); apply(); });
  const flick = (key) => { const i = el('input', { type: 'checkbox', checked: settings[key], onchange: () => { settings[key] = i.checked; apply(); } }); return i; };
  const names = flick('labels');
  const lang = segment('Language', [['en', 'English'], ['hi', 'हिन्दी']], settings.lang, (v) => { settings.lang = v; save(); location.reload(); });
  const menu = el('div.menu.card', { hidden: true }, el('div.row', {}, 'Language', lang), el('div.row', {}, 'Theme', theme), el('div.row', {}, 'Text size', size),
    el('label.switch', {}, 'Names on the parts', names), el('label.switch', {}, 'Reduced motion', flick('reducedMotion')),
    el('dl', {}, ...[
      ['Orbit', 'Drag to turn, right-drag or two fingers to slide, scroll or pinch to zoom. Arrow keys, + and − do the same.'],
      ['Walk', 'W A S D or arrows to move and turn, drag to look, or use the buttons on screen.'],
      ['E', 'Open the machine nearest you'], ['Esc', 'Close the machine'], ['Space', 'Run or pause'], ['L', 'Show or hide the names'], ['N, B', 'Fibre tour: next stop, back one stop'], ['C', 'Before and after, with a machine open'], ['X', 'Experiment: spin your own yarn'],
    ].flatMap(([k, t]) => [el('dt', {}, k), el('dd', {}, t)])),
    el('div.soft', {}, mill.note));

  // ---------- mini-map ----------
  const mapC = el('canvas', { width: 480, height: 208, role: 'img', 'aria-label': 'Mini-map of the mill. The jump menu does the same by keyboard.' });
  const map = el('div.map.card', {}, mapC);
  const store = mill.baleStore;
  const { width: W, depth: D } = mill.room, k = 480 / W;
  const toMap = (x, z) => [(x + W / 2) * k, (z + D / 2) * k];
  mapC.addEventListener('click', (e) => {
    const r = mapC.getBoundingClientRect();
    on.map(((e.clientX - r.left) / r.width) * W - W / 2, ((e.clientY - r.top) / r.height) * D - D / 2);
  });
  function drawMap(pos, dir, openId) {
    const g = mapC.getContext('2d'), css = getComputedStyle(document.documentElement);
    const c = (n) => css.getPropertyValue(n).trim();
    g.fillStyle = c('--fill');
    g.fillRect(0, 0, 480, 208);
    g.strokeStyle = '#e58a3c';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.beginPath();
    mill.routes[settings.process].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...toMap(x, z)));
    g.stroke();
    g.fillStyle = '#cbb98d';
    g.fillRect(...toMap(store.pos[0] - store.size[0] / 2, store.pos[1] - store.size[2] / 2), store.size[0] * k, store.size[2] * k);
    g.font = '600 20px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    mill.machines.forEach((m, i) => {
      const [x, y] = toMap(m.pos[0] - m.size[0] / 2, m.pos[1] - m.size[2] / 2);
      const w = m.size[0] * k, h = Math.max(m.size[2] * k, 14);
      const skip = settings.process === 'carded' && mill.combedOnly.includes(m.id);
      g.globalAlpha = skip ? 0.35 : 1;
      g.fillStyle = m.id === openId ? c('--accent') : waiting(m) ? '#8ea3ad' : c('--ok');
      g.beginPath();
      g.roundRect(x, y, w, h, 3);
      g.fill();
      g.fillStyle = c('--ink');
      g.fillText(String(i + 1), x + w / 2, y - 6);
      g.globalAlpha = 1;
    });
    const [px, py] = toMap(Math.max(-W / 2 + 1, Math.min(W / 2 - 1, pos.x)), Math.max(-D / 2 + 1, Math.min(D / 2 - 1, pos.z)));
    g.save();
    g.translate(px, py);
    g.rotate(Math.atan2(dir.z, dir.x));
    g.fillStyle = c('--ink');
    g.strokeStyle = c('--solid');
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(15, 0); g.lineTo(-9, -9); g.lineTo(-4, 0); g.lineTo(-9, 9);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  // ---------- walk buttons ----------
  const hold = (name, aria) => {
    const b = el('button', { type: 'button', 'aria-label': aria, innerHTML: icon(name) });
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); on.press(name, true); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => on.press(name, false));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  };
  const pad = el('div.pad.card', { hidden: true },
    hold('turnL', 'Turn left'), hold('fwd', 'Forward'), hold('turnR', 'Turn right'),
    hold('left', 'Step left'), hold('back', 'Back'), hold('right', 'Step right'));
  const hint = el('div.hint.card', { role: 'status', hidden: true });

  // ---------- name under the mouse ----------
  const tip = el('div.tip', { 'aria-hidden': 'true' });
  function showTip(text, x, y) {
    tip.classList.toggle('on', !!text);
    if (!text) return;
    if (tip.textContent !== text) tip.textContent = text;
    tip.style.transform = `translate(${Math.min(x + 14, innerWidth - tip.offsetWidth - 8)}px, ${Math.max(8, y - 36)}px)`;
  }

  // ---------- names pinned to parts, in two columns beside the machine ----------
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  const marks = el('div.marks', { 'aria-hidden': 'true' }, svg);
  const pins = new Map();
  let rows = false;
  function pin(id) {
    if (pins.has(id)) return pins.get(id);
    const line = document.createElementNS(NS, 'line'), dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', 3.5);
    svg.append(line, dot);
    const btn = el('button', { type: 'button', tabIndex: -1, onclick: () => on.part(id, false) }, cur.data.parts[id].name);
    marks.append(btn);
    const p = { id, line, dot, btn, w: btn.offsetWidth, h: btn.offsetHeight, side: 0, cx: null, cy: null };
    pins.set(id, p);
    return p;
  }
  function clearPins() { pins.clear(); svg.replaceChildren(); marks.replaceChildren(svg); }
  const hidePin = (p) => { if (p.btn.hidden) return; p.btn.hidden = true; p.line.style.display = p.dot.style.display = 'none'; p.cx = null; };
  // points: [{ id, x, y }] in screen pixels
  function callouts(points, dt) {
    const area = free();
    if (!area || !cur) return;
    const small = innerWidth <= 760;
    const secret = finding(); // the names would give the answer away
    const want = points.filter((q) => !secret && (settings.labels || q.id === part) && (!small || q.id === part)
      && q.x > area.x + 4 && q.x < area.x + area.w - 4 && q.y > area.y + 4 && q.y < area.y + area.h - 4);
    const live = new Set(want.map((q) => q.id));
    for (const p of pins.values()) if (!live.has(p.id)) hidePin(p);
    if (!want.length) return;
    const xs = want.map((q) => q.hx), lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2;
    const ease = settings.reducedMotion ? 1 : 1 - Math.exp(-dt * 12);
    const ys = want.map((q) => q.hy), top = Math.min(...ys);
    // A long, low scene: names in rows above it, each with a line straight down
    const row = hi - lo > area.w * 0.5 && hi - lo > (Math.max(...ys) - top) * 4.5;
    if (row !== rows) { rows = row; for (const p of pins.values()) p.cx = null; }
    const show = (p, q, x1, y1) => {
      p.btn.hidden = false;
      p.line.style.display = p.dot.style.display = '';
      const on = String(q.id === part);
      if (p.btn.getAttribute('aria-pressed') !== on) {
        p.btn.setAttribute('aria-pressed', on);
        p.line.classList.toggle('on', on === 'true');
        p.dot.classList.toggle('on', on === 'true');
      }
      for (const [k, val] of [['x1', x1], ['y1', y1], ['x2', q.x], ['y2', q.y]]) p.line.setAttribute(k, val.toFixed(1));
      p.dot.setAttribute('cx', q.x.toFixed(1));
      p.dot.setAttribute('cy', q.y.toFixed(1));
    };
    const glide = (p, x, y) => {
      if (p.cx === null) { p.cx = x; p.cy = y; } else { p.cx += (x - p.cx) * ease; p.cy += (y - p.cy) * ease; }
    };
    if (row) {
      const ends = [], base = top - area.h * 0.17;
      for (const q of [...want].sort((a, b) => a.hx - b.hx)) {
        const p = pin(q.id), over = map.getBoundingClientRect(), start = over.width && base - p.h < over.bottom + 4 ? over.right : area.x; // beside the mini-map, not under it
        const x = Math.max(start + 10 + p.w / 2, Math.min(area.x + area.w - 10 - p.w / 2, q.hx));
        let r = ends.findIndex((e) => e < x - p.w / 2 - 8);
        if (r < 0) r = ends.length;
        ends[r] = x + p.w / 2;
        glide(p, x, Math.max(area.y + p.h, base - r * (p.h + 6)));
        p.btn.style.transform = `translate(${(p.cx - p.w / 2).toFixed(1)}px, ${(p.cy - p.h / 2).toFixed(1)}px)`;
        show(p, q, Math.max(p.cx - p.w / 2 + 8, Math.min(p.cx + p.w / 2 - 8, q.x)), p.cy + p.h / 2);
      }
      return;
    }
    const cols = { [-1]: [], 1: [] };
    for (const q of want) {
      const p = pin(q.id);
      if (!p.side || Math.abs(q.hx - mid) > 30) p.side = q.hx < mid ? -1 : 1;
      cols[p.side].push({ p, q });
    }
    // Keep the columns about even
    for (const s of [-1, 1]) while (cols[s].length > cols[-s].length + 2) {
      cols[s].sort((a, b) => (a.q.hx - b.q.hx) * s);
      const moved = cols[s].shift();
      moved.p.side = -s;
      cols[-s].push(moved);
    }
    for (const s of [-1, 1]) {
      const col = cols[s].sort((a, b) => a.q.hy - b.q.hy);
      if (!col.length) continue;
      const wide = Math.max(...col.map((c) => c.p.w)), step = col[0].p.h + 5;
      const edge = s < 0 ? Math.max(area.x + 10 + wide, lo - 56) : Math.min(area.x + area.w - 10 - wide, hi + 56);
      let y = area.y + 8 + step / 2;
      const m = map.getBoundingClientRect(); // keep clear of the mini-map
      if (m.width && s < 0 && edge - wide < m.right + 4) y = Math.max(y, m.bottom + 6 + step / 2);
      for (const c of col) { c.y = Math.max(y, c.q.hy); y = c.y + step; }
      let floor = area.y + area.h - 8 - step / 2;
      for (const c of [...col].reverse()) { c.y = Math.min(c.y, floor); floor = c.y - step; }
      for (const { p, q, y: ty } of col) {
        glide(p, edge, ty);
        p.btn.style.transform = `translate(${(s < 0 ? p.cx - p.w : p.cx).toFixed(1)}px, ${(p.cy - p.h / 2).toFixed(1)}px)`;
        show(p, q, p.cx, p.cy);
      }
    }
  }

  // ---------- machine panel ----------
  const title = el('h2', { tabIndex: -1 }), basis = el('small'), body = el('div.scrolls', { tabIndex: 0 });
  const tabs = segment('Panel section', [['tour', 'Tour'], ['about', 'About'], ['parts', 'Parts'], ['speeds', 'Speeds'], ['sources', 'Figures'], ['quiz', 'Quiz']], 'about', (v) => { fold(false); showTab(v); });
  const foldBtn = iconButton('', 'down', 'Fold the panel', () => fold(!document.body.classList.contains('min')));
  function fold(yes) {
    document.body.classList.toggle('min', yes);
    foldBtn.innerHTML = icon(yes ? 'down' : 'up');
    const t = tr(yes ? 'Unfold the panel' : 'Fold the panel');
    foldBtn.title = t;
    foldBtn.setAttribute('aria-label', t);
    foldBtn.setAttribute('aria-expanded', String(!yes));
  }
  tabs.firstChild.hidden = true; // only during the tour
  const nav = el('nav', {}, tabs);
  // Tour buttons stay below every tab, so the learner can read about a machine and then go on
  const legs = el('div.legs', { role: 'group', 'aria-label': 'Machines on the tour' });
  const tourBack = iconButton('', 'prev', 'Back one stop', () => on.tourStep(-1)), tourNext = el('button.go', { type: 'button', onclick: () => on.tourStep(1) });
  const tourAuto = el('button', { type: 'button', 'aria-pressed': 'false', title: 'Go on by itself', onclick: () => on.auto() }, 'Auto'), tourCount = el('span.soft');
  const foot = el('footer', { hidden: true }, legs, el('div', {}, tourBack, tourCount, tourAuto, tourNext));
  const panel = el('aside.panel.card', { hidden: true, 'aria-label': 'Machine details' },
    el('header', {}, el('div', {}, title, basis), foldBtn, iconButton('', 'close', 'Close the machine', () => on.close())), nav, body, foot);

  let cur = null, tab = 'about', part = null, speedRows = null, tour = null, held = null;
  const list = (items) => el('ul', {}, ...items.map((t) => el('li', {}, ...[].concat(t))));
  const h = (t) => el('h3', {}, t);
  const figure = (n, value, ...more) => el('div.num', {}, `${n.label} `, el(`span.badge.${n.status}`, {}, STATUS[n.status]), el('b', {}, value), n.note ? el('div.soft', {}, n.note) : null, ...more);
  const quiz = createQuiz({ el, mill, stops, on, figure: (label) => { const n = cur.data.numbers.find((x) => x.label === label); return figure(n, n.value ?? cur.calc[n.calc]); } });
  const finding = () => !!cur && tab === 'quiz' && quiz.finding;
  const weigh = (g) => `1 metre weighs ${g >= 1 ? Math.round(g) : g.toPrecision(2)} g`;

  // t: what tour.describe() returns, or null when the tour ends
  function setTour(t, auto) {
    const was = tour;
    tour = t;
    tabs.firstChild.hidden = foot.hidden = !t;
    tourBtn.setAttribute('aria-pressed', String(!!t));
    if (!t) { if (was) tourBtn.textContent = tr(was.n < was.total ? 'Resume tour' : 'Fibre tour'); if (cur && tab === 'tour') showTab('about'); return; }
    tourBtn.textContent = tr('End tour');
    if (legs.children.length !== t.legs.length) legs.replaceChildren(...t.legs.map(() => el('button', { type: 'button' }, el('i'))));
    t.legs.forEach((l, i) => {
      const b = legs.children[i];
      b.onclick = () => on.jump(l.id);
      b.title = tr(l.name);
      b.setAttribute('aria-label', tr('Go to #', l.name));
      b.setAttribute('aria-current', String(l.done > 0 && !t.legs[i + 1]?.done));
      b.style.flexGrow = l.stops;
      b.firstChild.style.width = `${(l.done / l.stops) * 100}%`;
    });
    tourBack.disabled = t.n === 1;
    tourCount.textContent = tr(`Stop ${t.n} of ${t.total}`);
    tourNext.textContent = tr(t.n < t.total ? 'Next' : 'Finish');
    setAuto(auto);
    showTab('tour');
    held?.focus({ preventScroll: true }); // changing machine hides the panel for a moment
    held = null;
  }
  const setAuto = (yes) => tourAuto.setAttribute('aria-pressed', String(yes));

  const link = (s) => s && el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title);
  const labView = createLab({ el, figure, link, on, slider: (...a) => slider(...a) });
  function showTab(id) {
    if (tab === 'lab' && id !== 'lab') on.trial(null); // the machine goes back to its normal settings
    tab = id;
    tabs.set(id); // the experiment has no tab: its button is with the views
    dock.querySelector('.lab')?.setAttribute('aria-pressed', String(id === 'lab'));
    speedRows = null;
    const { data, calc } = cur, p = data.panel;
    body.scrollTop = 0;
    if (id === 'quiz') quiz.show(body, cur);
    else if (id === 'lab') labView.draw(body, { model: data.model, figures: cur.figures }, settings.process);
    else if (id === 'tour') {
      const t = tour;
      body.replaceChildren(el('div', { role: 'status' }, h(t.title), el('p', {}, t.text), t.extra ? el('p', {}, t.extra) : ''),
        el('div.nowcard', {}, el('b', {}, 'The cotton now'), t.form, t.grams ? el('div.soft', {}, `${weigh(t.grams)} in this model`) : ''),
        el('p.lit', {}, 'Look for: ', el('button', { type: 'button', title: 'Read about this part', onclick: () => on.part(t.part, false) }, data.parts[t.part].name)),
        ...t.figures.map((n) => figure(n, n.value)),
        t.carry ? el('p.carry', {}, el('b', {}, 'Then: '), t.carry) : '');
    } else if (id === 'about') {
      body.replaceChildren(h('Purpose'), el('p', {}, p.purpose),
        el('div.inout', {}, el('div', {}, el('b', {}, 'Goes in'), p.input), el('div', {}, el('b', {}, 'Comes out'), p.output)),
        h(settings.process === 'combed' ? 'Combed cotton' : 'Carded cotton'), el('p', {}, data.variants[settings.process]),
        h('How it works'), list(p.principle), h('Settings'), list(p.settings),
        h('Defects'), list(p.defects.map((d) => [el('b', {}, `${d.name}. `), d.cause])), h('Waste'), el('p', {}, p.waste));
    } else if (id === 'parts') {
      const info = part && data.parts[part];
      body.replaceChildren(
        ...(info ? [el('div.partcard', { role: 'status' }, h(info.name), el('p', {}, info.job), el('b', {}, 'If it is faulty'), el('p', {}, info.fault))]
          : [el('p.soft', {}, 'Click a part in the 3D view, or pick one here.')]),
        el('div.partlist', {}, ...Object.entries(data.parts).map(([pid, x]) =>
          el('button', { type: 'button', 'aria-pressed': String(pid === part), onclick: () => on.part(pid, true) }, x.name))));
    } else if (id === 'speeds') {
      const rows = el('tbody');
      body.replaceChildren(el('table.speeds', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Part'), el('th', {}, 'Real'), el('th', {}, 'As shown'))), rows),
        ...data.speedNotes.map((t) => el('p.soft', {}, t)));
      speedRows = rows;
    } else {
      body.replaceChildren(el('p.soft', {}, data.sourceNote),
        ...data.numbers.map((n) => figure(n, n.value ?? calc[n.calc], ...[n.source, n.source2].filter(Boolean).map((s) => el('div.soft', {}, 'Source: ', link(data.sources[s]))))),
        h('Simplified in this model'), list(data.simplified));
    }
  }

  // ---------- machine controls ----------
  const dock = el('div.dock.card', { hidden: true, role: 'group', 'aria-label': 'Machine controls' });
  const slider = (label, value, inEnglish, input) => {
    const text = (v) => tr(inEnglish(v));
    const out = el('span', {}, text(value));
    const r = el('input', { type: 'range', min: 0, max: 1000, value: value * 1000, 'aria-label': label, 'aria-valuetext': text(value) });
    const paint = () => r.style.setProperty('--at', `${r.value / 10}%`);
    r.oninput = () => { const v = r.value / 1000; out.textContent = text(v); r.setAttribute('aria-valuetext', text(v)); paint(); input(v); };
    paint();
    return el('label', {}, el('div', {}, el('em', {}, label), out), r);
  };
  let play = null, playing = null;
  const now = el('div.now'); // what the machine is doing at this moment
  function togglePlay() {
    if (!playing) return;
    playing.running = !playing.running;
    play.innerHTML = icon(playing.running ? 'pause' : 'play');
    play.title = tr(playing.running ? 'Pause' : 'Run');
    play.setAttribute('aria-label', play.title);
  }

  function openMachine({ id, data, calc, state, views, viewParts, figures }) {
    cur = { id, data, calc, viewParts, figures };
    part = null;
    clearPins();
    jump.value = id;
    title.textContent = tr(data.name);
    basis.textContent = tr(data.basis);
    const { slowest, fastest } = data.slowMotion; // e.g. 1000 means 1/1000 of real speed
    const span = Math.log(slowest / fastest);
    const toSpeed = (v) => 1 / Math.round(slowest / Math.exp(v * span));
    play = el('button.play', { type: 'button', onclick: togglePlay });
    playing = state;
    state.running = !state.running;
    togglePlay();
    const extra = data.controls.map((c) => {
      if (c.type === 'slider') return slider(c.label, state[c.id], (v) => `${Math.round(v * 100)}% ${c.unit}`.trim(), (v) => { state[c.id] = v; if (c.pauses && state.running) togglePlay(); });
      if (c.type === 'button') return el('button', { type: 'button', onclick: () => { state[c.id]++; if (!state.running) togglePlay(); } }, c.label);
      const i = el('input', { type: 'checkbox', checked: state[c.id], onchange: () => { state[c.id] = i.checked; } });
      return el('label.switch', {}, i, c.label);
    });
    const isSlider = (_, i) => data.controls[i].type === 'slider';
    dock.replaceChildren(
      el('div.top', {}, el('div.views', { role: 'group', 'aria-label': 'Views' }, ...views.map((v) => el('button', { type: 'button', 'data-view': v, onclick: () => on.view(v) }, data.views[v])),
        el('button.vs', { type: 'button', 'data-view': 'compare', title: 'The cotton going in, next to the cotton coming out', onclick: () => on.compare(compare.hidden ? 'machine' : null) }, 'Before / after')),
      id === lab.machine ? el('button.lab', { type: 'button', 'aria-pressed': 'false', title: lab.title, onclick: () => on.lab() }, 'Experiment') : '', now),
      el('div.row', {}, play, el('div.sliders', {},
        slider('Cut away', state.cut, (v) => (v < 0.02 ? 'closed' : v <= 0.5 ? `${Math.round(v * 200)}% open` : `${Math.round(v * 200 - 100)}% spread`), (v) => { state.cut = v; }),
        data.slowMotion.pace ? slider('Pace', Math.log(slowest * state.speed) / span, (v) => `${(Math.exp(v * span) / slowest).toFixed(1)}×`, (v) => { state.speed = Math.exp(v * span) / slowest; }) : slider('Slow motion', Math.log(slowest * state.speed) / span, (v) => slowText(toSpeed(v)), (v) => { state.speed = toSpeed(v); }),
        ...extra.filter(isSlider)), ...extra.filter((x, i) => !isSlider(x, i))));
    hint.hidden = true;
    panel.hidden = dock.hidden = false;
    document.body.classList.add('open');
    fold(tour ? document.body.classList.contains('min') : innerWidth <= 760);
    showTab('about');
    if (!tour) title.focus({ preventScroll: true });
  }
  function closeMachine() {
    if (tour && foot.contains(document.activeElement)) held = document.activeElement;
    cur = playing = null;
    speedRows = null;
    clearPins();
    jump.value = '';
    panel.hidden = dock.hidden = true;
    document.body.classList.remove('open');
  }

  // ---------- before and after ----------
  const compare = el('section.compare.card', { hidden: true, 'aria-label': 'Before and after' });
  let redraw = null;
  // c: what describeCompare() returns, or null to close it
  function setCompare(c) {
    const inside = compare.contains(document.activeElement) && document.activeElement;
    compare.hidden = !c;
    marks.hidden = !!c;
    document.body.classList.toggle('comparing', !!c);
    redraw = null;
    if (!c) { compare.replaceChildren(); if (inside) dock.querySelector('.vs')?.focus(); return; }
    const jobs = [], canvas = (cls, props, draw) => { const n = el(`canvas.${cls}`, props); jobs.push(() => draw(n)); return n; };
    const side = (when, s) => el('figure', {},
      el('figcaption', {}, el('b', {}, when), el('strong', {}, s.name), el('span.soft', {}, s.grams ? weigh(s.grams).replace('metre', s.each ? 'metre of each' : 'metre') : '')),
      canvas('sample', { role: 'img', 'aria-label': tr('#, close up: #', when, s.name) }, (n) => drawSample(n, s.draw)),
      canvas('strip', { role: 'img', 'aria-label': s.strip ?? tr('#, at the same scale as the other strands', s.name) }, (n) => drawStrip(n, s)));
    const which = segment('Compare', [['machine', 'This machine'], ['mill', 'Whole mill']], c.what, (v) => on.compare(v));
    compare.replaceChildren(
      el('header', {}, el('h2', {}, c.what === 'mill' ? 'From bale to yarn' : tr('Before and after: #', cur.data.name)), which, iconButton('', 'close', 'Close before and after', () => on.compare(null))),
      el('div.pair', {}, side('Before', c.before), side('After', c.after)),
      el('div.key', {}, ...c.marks.map(([k, text]) => el('span', {}, canvas('mark', { 'aria-hidden': 'true' }, (n) => drawMark(n, k)), text)), el('span.soft', {}, 'Lower strips: every strand at one scale')),
      el('div.changes', {}, ...c.changes.map((x) => el('div', {}, el('b', {}, x.what), x.text,
        x.figure ? el('div.fig', { title: x.figure.note ?? '' }, `${x.figure.label}: `, el('strong', {}, x.figure.value), ' ', el(`span.badge.${x.figure.status}`, {}, STATUS[x.figure.status])) : ''))),
      el('p', {}, el('b', {}, 'What stays the same: '), c.same), el('p.soft', {}, c.note));
    redraw = () => jobs.forEach((j) => j());
    placeCompare();
    redraw();
    if (inside) which.querySelector('[aria-pressed="true"]').focus();
  }
  // It fills the space between the top bar, the controls and the panel
  function placeCompare() {
    const gap = map.offsetLeft || 10, p = panel.getBoundingClientRect(), d = dock.getBoundingClientRect(), b = bar.getBoundingClientRect();
    Object.assign(compare.style, { left: `${gap}px`, top: `${Math.round(b.bottom + gap)}px`, width: `${Math.floor(Math.max(280, p.left - gap * 2))}px`, height: `${Math.floor(Math.max(200, d.top - b.bottom - gap * 2))}px` });
  }
  const fitted = new ResizeObserver(() => { if (redraw) { placeCompare(); redraw(); } });
  for (const n of [dock, panel, bar, compare]) fitted.observe(n);

  root.append(marks, map, hint, pad, compare, dock, panel, bar, menu, tip);

  // The part of the screen not covered by the bar, controls and panel
  function free() {
    if (!cur) return null;
    const top = bar.getBoundingClientRect().bottom, bottom = dock.getBoundingClientRect().top;
    const side = document.body.classList.contains('min') ? innerWidth : panel.getBoundingClientRect().left;
    const w = side > innerWidth * 0.4 ? side : innerWidth;
    return { x: 0, y: top, w, h: Math.max(80, bottom - top) };
  }

  return {
    get part() { return part; },
    setTour, setAuto, setCompare, apply, free, drawMap, callouts, tip: showTip, togglePlay,
    toggleNames() { names.checked = !names.checked; names.onchange(); },
    at(id) { if (!cur) jump.value = id ?? ''; }, openMachine, closeMachine,
    refresh: () => { if (cur) showTab(tab); },
    get finding() { return finding(); },
    foundPart: (id) => quiz.clicked(id),
    get inLab() { return !!cur && tab === 'lab'; },
    openLab() { fold(false); showTab('lab'); },
    closeLab() { showTab(tour ? 'tour' : 'about'); },
    openQuiz() { fold(false); showTab('quiz'); title.focus({ preventScroll: true }); },
    // stay: keep the tab that is open, for the quiz
    setPart(id, stay) { part = id; if (cur && !stay) { if (id && innerWidth <= 760) fold(false); showTab('parts'); } },
    setView(v) {
      for (const b of dock.querySelectorAll('[data-view]')) {
        b.setAttribute('aria-pressed', String(b.dataset.view === v));
        if (b.dataset.view === v) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    },
    setMode(m) { mode.set(m); pad.hidden = m !== 'walk' || !!cur; },
    setHint(text) { const t = tr(text); hint.hidden = !t || !!cur; if (hint.textContent !== t) hint.textContent = t; },
    now(english) { const text = tr(english); if (now.textContent !== text) now.textContent = text; },
    speeds(rows) {
      if (!speedRows) return;
      if (speedRows.children.length !== rows.length) speedRows.replaceChildren(...rows.map((r) => el('tr', {}, el('td', {}, r.label), el('td'), el('td'))));
      rows.forEach((r, i) => { const c = speedRows.children[i].children; c[1].textContent = tr(r.real); c[2].textContent = tr(r.shown); });
    },
  };
}
