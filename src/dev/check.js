// Development only: run from the browser console with
//   const c = await import('/src/dev/check.js'); await c.audit(['card']); await c.sheet('card')
// Never imported by the app, so it is not part of the build.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Every part has a mesh, a view, a label point and text; every figure has a value and a source
export async function audit(ids = Object.keys(window.mill.built)) {
  const { mill } = window, T = mill.THREE, out = {};
  for (const id of ids) {
    const t0 = performance.now();
    await mill.openMachine(id);
    const loadMs = Math.round(performance.now() - t0);
    await wait(150);
    const o = mill.open;
    if (o?.id !== id) { out[id] = 'did not open'; continue; }
    const { inner, data } = o, parts = Object.keys(data.parts), r = (out[id] = { loadMs }), note = (k, v) => { if (v.length) r[k] = v; };
    const used = new Set();
    for (const g of [inner.group, ...(o.ext.pick ?? [])]) g.traverse((m) => { if (m.isMesh && m.userData.part) used.add(m.userData.part); });
    note('unknownPart', [...used].filter((p) => !data.parts[p]));
    note('noMesh', parts.filter((p) => !used.has(p)));
    note('noView', parts.filter((p) => !inner.views[inner.partView[p]]));
    note('noAnchor', parts.filter((p) => !inner.anchors[p]));
    note('badLabel', Object.values(inner.viewParts).flat().filter((p) => !data.parts[p]));
    note('unnamedView', Object.keys(inner.views).filter((v) => !data.views[v]));
    const calc = o.mod.calculated(data.model);
    note('noValue', data.numbers.filter((n) => n.value === undefined && !calc[n.calc]).map((n) => n.label));
    note('noSource', data.numbers.filter((n) => n.source && !data.sources[n.source]).map((n) => n.label));
    note('badAnchor', parts.filter((p) => { const v = new T.Vector3(); inner.anchors[p]?.(v); return ![v.x, v.y, v.z].every(Number.isFinite); }));
    const st = { ...o.state, running: true, process: 'combed' }, t = performance.now();
    for (let i = 0; i < 60; i++) inner.update(1 / 60, st);
    r.updateMs = +((performance.now() - t) / 60).toFixed(2);
    let bad = 0;
    inner.group.traverse((m) => { if (m.isMesh && [...(m.isInstancedMesh ? m.instanceMatrix.array : m.geometry.attributes.position?.array ?? [])].some((x) => !Number.isFinite(x))) bad++; });
    if (bad) r.brokenMeshes = bad;
    r.calc = calc;
  }
  return out;
}

// Every tour stop, on both routes, names a real view, part and figure, and opens
export async function auditTour() {
  const { mill } = window, { tour } = mill, bad = [], count = {};
  for (const process of ['combed', 'carded']) {
    const stops = tour.route(process);
    count[process] = stops.length;
    for (const s of stops) {
      const say = (t) => bad.push(`${process} ${s.machine}/${s.view}: ${t}`), nums = mill.built[s.machine].data.numbers;
      for (const f of s.figures ?? []) if (!nums.some((n) => n.label === f)) say(`no figure "${f}"`);
      if (bad.length) continue;
      await mill.tourTo(s);
      const { inner } = mill.open, d = tour.describe(process, mill.built);
      if (mill.open.id !== s.machine || mill.open.view !== s.view) say('did not open');
      if (!inner.views[s.view]) say('no such view');
      if (!inner.anchors[s.part]) say('no such part');
      if (!inner.viewParts[s.view].includes(s.part)) say(`${s.part} is not named in this view`);
      if (d.grams !== null && !Number.isFinite(d.grams)) say('no weight');
      if (d.figures.some((f) => !f.value)) say('figure without a value');
    }
  }
  return { count, bad };
}

// Every machine has a before and an after, on both routes, with real figures and weights
export async function auditCompare() {
  const { compareData: d, describeCompare } = await import('/src/core/compare.js'), { built } = window.mill, bad = [], used = new Set();
  for (const process of ['combed', 'carded']) for (const id of Object.keys(built)) for (const what of ['machine', 'mill']) {
    const say = (t) => bad.push(`${process} ${id} ${what}: ${t}`), raw = what === 'mill' ? d.mill : d.machines[id];
    if (!raw) { say('missing'); continue; }
    for (const k of [raw.before, raw.after]) for (const s of typeof k === 'string' ? [k] : Object.values(k)) { used.add(s); if (!d.states[s]) say(`no state ${s}`); }
    for (const c of raw.changes) if (c.figure && !built[id].data.numbers.some((n) => n.label === c.figure)) say(`no figure "${c.figure}"`);
    if (bad.length) continue;
    const r = describeCompare(what, id, process, built);
    for (const s of [r.before, r.after]) if (s.draw.kind === 'strand' && !(s.grams > 0)) say(`${s.name} has no weight`);
    if (r.changes.some((c) => c.figure && !c.figure.value)) say('figure without a value');
  }
  return { bad, unusedStates: Object.keys(d.states).filter((s) => !used.has(s)) };
}

// Every question names real parts, views and figures, and a part to find can really be clicked in its view
export async function auditQuiz() {
  const { mill } = window, { renderer: { domElement: canvas }, camera, controls } = mill, bad = [], share = {};
  let count = 0;
  for (const id of Object.keys(mill.built)) {
    await mill.openMachine(id);
    const { data, inner } = mill.open;
    for (let i = 0; i < 60 && mill.open.cut < 0.499; i++) await wait(50); // covers slide open
    for (const q of data.quiz) {
      const say = (t) => bad.push(`${id}: ${t}: ${q.ask}`);
      count++;
      if (!q.why) say('no reason given');
      if (q.figure && !data.numbers.some((n) => n.label === q.figure)) say(`no figure "${q.figure}"`);
      if (!q.find) {
        if (!(q.options?.length === 3) || new Set(q.options).size !== 3) say('needs three different options');
        if (!inner.views[inner.partView[q.show]]) say(`cannot show ${q.show}`);
        continue;
      }
      if (!data.parts[q.find] || !inner.viewParts[q.view]?.includes(q.find)) { say('part is not in that view'); continue; }
      mill.goView(q.view);
      for (let i = 0; i < 80 && controls.flying; i++) controls.update(0.05);
      camera.updateMatrixWorld();
      const b = canvas.getBoundingClientRect(), f = document.querySelector('.panel').getBoundingClientRect().left, d = document.querySelector('.dock').getBoundingClientRect().top;
      // Clicks on and close round the point its name would point at, then a coarse grid for its size on screen
      const p = inner.anchors[q.find](new mill.THREE.Vector3()).add(mill.slots[id].position).project(camera), px = b.left + ((p.x + 1) / 2) * b.width, py = b.top + ((1 - p.y) / 2) * b.height;
      const near = [[0, 0], [0, 8], [0, -8], [8, 0], [-8, 0], [0, 18], [0, -18], [18, 0], [-18, 0]].filter(([x, y]) => mill.partAt(px + x, py + y) === q.find).length;
      let hit = 0, all = 0;
      for (let x = b.left + 36; x < f; x += 72) for (let y = 110; y < d; y += 72) { all++; if (mill.partAt(x, y) === q.find) hit++; }
      share[`${id} ${q.find}`] = `${near} of 9 near its label point, ${((hit / all) * 100).toFixed(1)}% of the view, at ${Math.round(px)},${Math.round(py)}`;
      if (!near && !hit) say('cannot be clicked');
    }
  }
  return { count, bad, share };
}

// The experiment: every setting gives sane numbers, each result moves the right way, and every goal can be reached
export async function auditLab() {
  const { lab, spin, standard } = await import('/src/core/experiment.js'), { mod, data } = window.mill.built.ringframe, bad = [], std = standard(data.model), S = Object.fromEntries(lab.sliders.map((s) => [s.id, s]));
  const at = (set, route = 'combed') => spin(data.model, mod.figures, { ...std, ...set }, route), s = at({});
  const steps = (id, n = 24) => Array.from({ length: n + 1 }, (_, i) => S[id].min + ((S[id].max - S[id].min) * i) / n), check = (ok, t) => { if (!ok) bad.push(t); };
  const rises = (id, of, route) => { const v = steps(id).map((x) => at({ [id]: x }, route)).filter((r) => r.can).map(of); return v.every((x, i) => !i || x > v[i - 1]); };
  let n = 0;
  for (const route of ['combed', 'carded']) {
    for (const d of steps('draft')) for (const t of steps('twist', 12)) for (const v of steps('speed', 12)) { const r = at({ draft: d, twist: t, speed: v }, route); n++; if (![r.load, r.tenacity, r.breaks, r.output, r.twist, r.fibres].every((x) => Number.isFinite(x) && x > 0)) bad.push(`bad number at ${d}, ${t}, ${v}`); }
    check(rises('draft', (r) => -r.load, route), `${route}: finer yarn must carry less`);
    check(rises('draft', (r) => r.breaks, route), `${route}: finer yarn must break more`);
    check(rises('speed', (r) => r.breaks, route), `${route}: faster must break more`);
    check(rises('speed', (r) => r.output, route), `${route}: faster must make more`);
    check(rises('twist', (r) => -r.output, route), `${route}: more twist must make less`);
  }
  const peak = steps('twist', 32).reduce((a, t) => (at({ twist: t }).load > at({ twist: a }).load ? t : a));
  check(Math.abs(peak - lab.model.bestTwist) < 0.11, `strongest twist is ${peak}`);
  check(at({}, 'carded').load < s.load && at({}, 'carded').breaks > s.breaks, 'carded must be weaker and break more');
  for (const g of lab.goals) {
    const d = (g.test.ne[0] + g.test.ne[1]) / 2 / data.model.rovingNe;
    check(steps('twist', 32).some((t) => steps('speed', 80).some((v) => { const r = at({ draft: d, twist: t, speed: v }); return r.can && !(g.test.breaksMax && r.breaks / s.breaks > g.test.breaksMax) && !(g.test.outputMin && r.output / s.output < g.test.outputMin); })), `cannot be reached: ${g.text}`);
  }
  for (const x of lab.numbers) for (const k of [x.source, x.source2]) if (k) check(lab.sources[k], `no source ${k}`);
  return { settings: n, bad };
}

// With Hindi chosen: goes everywhere in the app and lists every text that is still in English
export async function auditHindi() {
  const { mill } = window, { missed } = await import('/src/core/i18n.js'), { compareData: c } = await import('/src/core/compare.js'), { lab } = await import('/src/core/experiment.js'), { tr } = await import('/src/core/i18n.js');
  if (document.documentElement.lang !== 'hi') return 'choose Hindi in the settings first';
  const press = (sel) => document.querySelector(sel)?.click(), SKIP = new Set(['id', 'type', 'status', 'url', 'title', 'source', 'source2', 'view', 'part', 'machine', 'press', 'show', 'find', 'calc', 'model', 'sources', 'draw', 'weight', 'basisNote']);
  const walk = (v, k) => { if (typeof v === 'string') tr(v); else if (v && typeof v === 'object') for (const [i, x] of Object.entries(v)) if (!SKIP.has(i) || (i === 'title' && k === 'stop')) walk(x, i); };
  for (const b of Object.values(mill.built)) {
    await mill.openMachine(b.data === undefined ? '' : Object.keys(mill.built).find((id) => mill.built[id] === b));
    walk(b.data);
    Object.values(b.mod.calculated(b.data.model)).forEach((x) => tr(x));
    for (const t of ['parts', 'speeds', 'sources', 'quiz']) { press(`.panel nav [data-id="${t}"]`); await wait(160); }
    for (const w of ['machine', 'mill']) await mill.compare(w);
  }
  for (const s of mill.tour.all) walk(s, 'stop');
  for (const x of [...Object.values(c.machines), c.mill]) { walk(x.changes); tr(x.same); } walk(lab.goals); walk(lab.numbers); walk(lab.advice);
  for (const x of Object.values(c.states)) { tr(x.name); tr(x.draw.label); }
  for (const p of ['carded', 'combed']) for (const s of mill.tour.route(p).slice(0, 3)) await mill.tourTo(s);
  await mill.openMachine('ringframe');
  press('.lab');
  await wait(200);
  document.querySelectorAll('.labset input').forEach((i) => { for (const v of [0, 500, 1000]) { i.value = v; i.oninput(); } });
  // Units, model names, key names and the titles of publications stay as they are
  const titles = new Set([...Object.values(mill.built).map((b) => b.data), lab].flatMap((d) => Object.values(d.sources).map((s) => s.title))), fixed = /\b(rpm|ktex|mm|min|kg|tex|Ne|mbar|English|Esc|Space|RSB draw frame|OMEGAlap|UNI\w+|Comber E 90|Autoconer X6)\b/g;
  return [...missed].filter((x) => !titles.has(x) && /[a-z]{2}/i.test(x.replace(fixed, '')));
}

// All views of one machine on one page. pose: state to use for a view, e.g. { combing: { scrub: 0.2 } }
export async function sheet(id, pose = {}, seconds = 2.5) {
  const { mill } = window, T = mill.THREE, R = mill.renderer;
  document.getElementById('sheet')?.remove();
  await mill.openMachine(id);
  await wait(1200);
  const o = mill.open, C = mill.camera.clone(), W = 660, H = 490, tan = Math.tan((21 * Math.PI) / 180), base = mill.slots[id].position, size = R.getSize(new T.Vector2()), ratio = R.getPixelRatio();
  o.state.running = false;
  C.clearViewOffset();
  Object.assign(C, { aspect: W / H, fov: 42 });
  C.updateProjectionMatrix();
  const page = document.createElement('div');
  page.id = 'sheet';
  page.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);background:#000;gap:3px';
  R.setPixelRatio(1.25);
  R.setSize(W, H, false);
  const st = { ...o.state, process: 'combed' };
  const snap = (v, name) => {
    const t = v.target.clone().add(base), p = v.pos.clone().add(base).sub(t);
    if (v.fit) p.normalize().multiplyScalar(Math.max(v.fit[1] / (2 * tan), v.fit[0] / (2 * tan * C.aspect)) * 1.03);
    C.position.copy(p.add(t));
    C.lookAt(t);
    C.updateMatrixWorld();
    mill.world.light(t, C.position);
    R.render(mill.scene, C);
    const f = document.createElement('div');
    f.style.cssText = `position:relative;min-width:0;min-height:0;background:center/cover url(${R.domElement.toDataURL('image/jpeg', 0.92)})`;
    f.innerHTML = `<b style="position:absolute;left:6px;top:4px;color:#fff;background:#000a;padding:1px 7px;font:600 15px sans-serif">${name}</b>`;
    page.append(f);
  };
  const cut = (a, e) => { o.ext.setCut(a, e); o.inner.setCut(a, e); };
  for (let i = 0; i < seconds * 30; i++) o.inner.update(1 / 30, { ...st, running: true });
  o.ext.setOpen(false); o.inner.group.visible = false; cut(0, 0);
  snap(o.inner.views.section(), 'closed');
  o.ext.setOpen(true); o.inner.group.visible = true; cut(1, 0);
  for (const k of Object.keys(o.inner.views)) { o.inner.update(0, { ...st, running: false, view: k, ...pose[k] }); snap(o.inner.views[k](), k); }
  if (page.children.length < 9) { cut(1, 1); o.inner.update(0, { ...st, running: false }); snap(o.inner.views[Object.keys(o.inner.views)[1]](), 'spread'); cut(1, 0); }
  document.body.append(page);
  R.setPixelRatio(ratio);
  R.setSize(size.x, size.y, false);
  return page.children.length;
}
