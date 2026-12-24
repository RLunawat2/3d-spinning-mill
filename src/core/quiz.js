// The quiz of one machine at a time, drawn in the panel. Questions live in each machine's JSON:
//   { ask, options, why, show, figure }  the first option is the right one; they are shuffled here
//   { ask, find, view, why }             the learner clicks the part in the 3D view
import { tr } from './i18n.js';

const SAVED = 'mill-quiz';

export function createQuiz({ el, figure, mill, stops, on }) {
  const runs = new Map(); // machine id -> how far its quiz has got, kept until the page is reloaded
  let best = {}, body = null, cur = null;
  try { best = JSON.parse(localStorage.getItem(SAVED)) ?? {}; } catch { /* private window */ }

  const shuffled = (n) => {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const start = () => ({ n: 0, right: 0, missed: [], order: cur.data.quiz.map((q) => shuffled(q.options?.length ?? 0)), said: null, flown: false, list: null });
  const run = () => { if (!runs.has(cur.id)) runs.set(cur.id, start()); return runs.get(cur.id); };
  const question = () => cur?.data.quiz[run().n];
  const name = (part) => cur.data.parts[part].name;

  function answer(ok, pick) {
    const r = run(), q = question();
    if (r.said) return;
    r.said = { ok, pick };
    if (ok) r.right++; else r.missed.push(q);
    const total = cur.data.quiz.length;
    if (r.n === total - 1) {
      if (!(best[cur.id]?.[0] >= r.right)) best[cur.id] = [r.right, total];
      try { localStorage.setItem(SAVED, JSON.stringify(best)); } catch { /* private window */ }
    }
    if (q.find) on.quizShow(q.find, q.view);
    draw('.go');
  }
  function next() {
    Object.assign(run(), { n: run().n + 1, said: null, flown: false, list: null });
    on.quizView(null); // put out the light on the last part
    draw('h3');
  }

  const button = (text, onclick, cls = '') => el(`button${cls}`, { type: 'button', onclick }, text);
  function drawQuestion(r, q) {
    const { said } = r, total = cur.data.quiz.length;
    const choice = (key, text, right) => {
      const mark = said && (right ? ' ✓' : key === said.pick ? ' ✗' : '');
      return el(`button${mark ? (right ? '.right' : '.wrong') : ''}`, { type: 'button', disabled: !!said, onclick: () => answer(right, key) }, el('span', {}, text), mark ? el('b', { 'aria-label': right ? 'right answer' : 'your answer' }, mark) : '');
    };
    let choices = null;
    if (q.options) choices = r.order[r.n].map((i) => choice(i, q.options[i], i === 0));
    else if (r.list) choices = r.list.map((p) => choice(p, name(p), p === q.find));
    const verdict = said && (said.ok ? 'Right.' : q.find && !r.list ? tr('Not quite: that is “#”. The right part is “#”, lit up now.', name(said.pick), name(q.find)) : 'Not quite.');
    const f = said && q.figure && figure(q.figure);
    body.replaceChildren(
      el('p.soft', {}, `Question ${r.n + 1} of ${total}`), el('h3', { tabIndex: -1 }, q.ask),
      choices ? el('div.choices', {}, ...choices) : '',
      q.find && !said && !r.list ? el('div', {}, el('p.soft', {}, 'The names are hidden for now. You can turn and zoom the view.'),
        button('Choose from a list instead', () => { r.list = shuffled(cur.viewParts[q.view].length).map((i) => cur.viewParts[q.view][i]); draw('.choices button'); })) : '',
      said ? el(`div.verdict${said.ok ? '.good' : ''}`, { id: 'verdict', role: 'status' }, el('b', {}, verdict), el('p', {}, q.why), f ?? '') : '',
      said ? el('div.after', {}, q.show ? button('Show me', () => on.quizShow(q.show)) : '',
        el('button.go', { type: 'button', 'aria-describedby': 'verdict', onclick: next }, r.n < total - 1 ? 'Next question' : 'See the result')) : '');
    if (q.find && !said && !r.flown) { r.flown = true; on.quizView(q.view); }
  }
  function drawResult(r) {
    const total = cur.data.quiz.length, order = stops(), after = order[order.findIndex((m) => m.id === cur.id) + 1];
    body.replaceChildren(
      el('h3', { tabIndex: -1 }, `${r.right} of ${total} right`),
      el('p', {}, r.right === total ? 'You know how this machine works inside.' : 'Worth another look:'),
      r.missed.length ? el('ul', {}, ...r.missed.map((q) => el('li', {}, el('b', {}, q.ask), ` ${q.options ? `${q.options[0]}.` : `${name(q.find)}.`}`))) : '',
      el('div.after', {}, button('Try again', () => { runs.delete(cur.id); on.quizView(null); draw('h3'); }), after ? button(tr('Next: #', after.name), () => on.quizNext(after.id), '.go') : ''),
      el('h3', {}, 'Your best scores'),
      el('dl.scores', {}, ...mill.machines.flatMap((m) => [el('dt', {}, m.name), el('dd', {}, best[m.id] ? `${best[m.id][0]} of ${best[m.id][1]}` : 'not tried')])));
  }
  function draw(focus) {
    const r = run(), q = question();
    body.scrollTop = 0;
    if (q) drawQuestion(r, q); else drawResult(r);
    if (focus) body.querySelector(focus)?.focus({ preventScroll: focus === 'h3' });
  }

  return {
    // machine: { id, data, viewParts }
    show(where, machine) { body = where; cur = machine; draw(); },
    // Waiting for a click in the 3D view: names must stay hidden
    get finding() { const q = question(); return !!q?.find && !run().said; },
    clicked(part) { answer(part === question().find, part); },
  };
}
