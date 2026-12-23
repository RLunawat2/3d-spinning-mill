// The fibre tour: which stop comes next and what to say there. Knows nothing about the scene or the screen.
import data from '../data/tour.json';

const TEX = 590.5; // tex (grams per 1,000 m) = 590.5 / Ne
// ref: [machine, name of a value in its model]
export function gramsPerMetre(ref, built) {
  const model = ref && built[ref[0]]?.data.model;
  if (!model) return null;
  return ref[1].endsWith('Ne') ? TEX / model[ref[1]] / 1000 : model[ref[1]];
}
// A machine's own figure, found by its label
export function figureOf({ mod, data }, label) {
  const f = data.numbers.find((n) => n.label === label);
  return { ...f, value: f.value ?? mod.calculated(data.model)[f.calc] };
}

export function createTour(mill) {
  const all = data.stops;
  const route = (process) => all.filter((s) => process === 'combed' || !mill.combedOnly.includes(s.machine));
  const t = {
    on: false, auto: false, at: all[0], waited: 0, all, route,
    restart() { t.at = all[0]; },
    step(process, d) { const r = route(process); return r[r.indexOf(t.at) + d]; },
    first: (process, id) => route(process).find((s) => s.machine === id),
    // The same stop, or the next one that this route has
    fit(process) { const r = route(process); return all.slice(all.indexOf(t.at)).find((s) => r.includes(s)); },
    // Seconds to stay when it plays by itself: time to look, then to read
    get stay() { return 5 + t.at.text.split(' ').length * 0.35; },
    // Everything the panel shows. built: id -> { mod, data }
    describe(process, built) {
      const r = route(process), n = r.indexOf(t.at), s = t.at, own = built[s.machine];
      const from = r.slice(0, n + 1).findLast((x) => x.cotton).cotton;
      const legs = [];
      for (const x of r) {
        if (legs.at(-1)?.id !== x.machine) legs.push({ id: x.machine, name: mill.machines.find((m) => m.id === x.machine).name, stops: 0, done: 0 });
        legs.at(-1).stops++;
        if (r.indexOf(x) <= n) legs.at(-1).done++;
      }
      return {
        title: s.title, text: s.text, extra: s[process], part: s.part, n: n + 1, total: r.length, legs,
        form: from.form, grams: gramsPerMetre(from.weight, built),
        figures: (s.figures ?? []).map((l) => figureOf(own, l)),
        carry: s.carry?.[process] ?? (typeof s.carry === 'string' ? s.carry : ''),
      };
    },
  };
  return t;
}
