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
