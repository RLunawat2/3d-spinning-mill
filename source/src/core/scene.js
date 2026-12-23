// Renderer, lights, the mill floor, placeholder boxes and the process route.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bale, BALE, barTexture, box, can, canvasTexture, Copies, label, mat, rbox } from './parts.js';

const THEMES = {
  light: { bg: '#c6d3d9', floor: '#b4bdc0', aisle: '#8fa79d', wall: '#cdd6da', band: '#86a0ac', sun: 1.6, sky: 0.8, env: 0.4, glow: 1 },
  dark: { bg: '#232e35', floor: '#7d8990', aisle: '#587068', wall: '#5d6c75', band: '#42515a', sun: 1.75, sky: 0.9, env: 0.42, glow: 0.92 },
};

// Speckled resin floor with joints every two metres
const floorTexture = () => canvasTexture(512, 512, (g) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    const v = 200 + ((i * 37) % 50);
    g.fillStyle = `rgba(${v - 30},${v - 26},${v - 22},.28)`;
    g.fillRect((i * 149.3) % 512, (i * 83.7 + ((i * i) % 97)) % 512, 1.2, 1.2);
  }
  g.fillStyle = 'rgba(70,84,92,.38)';
  g.fillRect(0, 0, 512, 2);
  g.fillRect(0, 0, 2, 512);
});

export function createScene(canvas, mill) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // only redrawn when something large moves
  const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 200);
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog('#fff', 90, 260);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const sky = new THREE.HemisphereLight('#ffffff', '#8a8f90', 1);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.015;
  scene.add(sky, sun, sun.target);
  // Point the shadows at a box: the whole hall, or one machine for a finer shadow
  const aimed = { x: 0, y: 0, z: 0, half: 0 };
  function aimShadows(x, z, half, y = 0) {
    const room = Math.max(5, half * 1.5); // how far above and below the target counts
    Object.assign(aimed, { x, y, z, half });
    sun.target.position.set(x, y, z);
    sun.position.set(x + 9, y + 26, z + 14);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half * 0.8, bottom: -half * 0.8, near: Math.max(1, 31 - room), far: 31 + room });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -(half * 0.0018) / room;
    sun.shadow.normalBias = half * 0.0022;
    renderer.shadowMap.needsUpdate = true;
  }
  // A soft lamp at the camera, so the inside of a machine is never black
  const lamp = new THREE.DirectionalLight('#ffffff', 0);
  scene.add(lamp, lamp.target);

  // Room
  const { width: W, depth: D, height: H } = mill.room;
  const floorMap = floorTexture();
  floorMap.repeat.set(W / 2, D / 2);
  const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.42, map: floorMap });
  const aisleMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const wallMat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.BackSide });
  const bandMat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.BackSide });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const ground = (w, d, m, x, y, z) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
    p.position.set(x, y, z);
    p.receiveShadow = true;
    return p;
  };
  const shellOf = (m) => [m, m, mat.hidden, mat.hidden, m, m];
  scene.add(
    ground(W, D, floorMat, 0, 0, 0), box(W, H, D, shellOf(wallMat), 0, H / 2, 0), box(W - 0.04, 1.1, D - 0.04, shellOf(bandMat), 0, 0.55, 0),
    ground(W - 6, 3.2, aisleMat, 0, 0.004, 0.6));
  for (const z of [-1.05, 2.25]) scene.add(ground(W - 6, 0.09, mat.yellow, 0, 0.006, z));

  // Ceiling: seen from inside the hall only, so the view from above stays open
  const upper = new THREE.Group();
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfd8dc', roughness: 1, emissive: '#77838a', emissiveIntensity: 0.55 }));
  ceiling.position.y = H;
  ceiling.userData.noShade = true; // the lamps hang below it, so it must not shade the hall
  const lamps = [], columns = [];
  for (let x = -36; x <= 36; x += 6) for (const z of [-10.4, -3, 2.6, 9.6]) lamps.push([x, H - 0.03, z]);
  for (let x = -36; x <= 36; x += 12) for (const z of [-12.6, 0.6, 12.6]) columns.push([x, H / 2, z]);
  scene.add(ceiling, new Copies(new THREE.PlaneGeometry(3.4, 0.22).rotateX(Math.PI / 2), glowMat, lamps));
  const fadeMat = (color, metalness = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.6, transparent: true, opacity: 0 });
  const columnMat = fadeMat('#dde4e7'), guardMat = fadeMat('#e9b931'), airMat = fadeMat('#c5d0d6', 0.4);
  upper.add(new Copies(new THREE.BoxGeometry(0.32, H, 0.32), columnMat, columns), new Copies(new THREE.BoxGeometry(0.36, 1.1, 0.36).translate(0, 0.55 - H / 2, 0), guardMat, columns));
  for (const z of [-0.6, 12]) {
    const run = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, W - 8, 24).rotateZ(Math.PI / 2), airMat);
    run.position.set(0, H - 0.6, z);
    upper.add(run);
  }
  scene.add(upper);

  // Lamp housings, windows, doors, cable trays, water pipes
  scene.add(new Copies(new THREE.BoxGeometry(3.5, 0.06, 0.28), mat.paint, lamps.map(([x, y, z]) => [x, y + 0.045, z])));
  const paneMat = new THREE.MeshBasicMaterial({ color: '#d5e8f2' }), panes = [], bars = [];
  for (let x = -33; x <= 33; x += 6) { panes.push([x, 4.1, -D / 2 + 0.05]); for (const s of [-2, -0.667, 0.667, 2]) bars.push([x + s, 4.1, -D / 2 + 0.07]); }
  scene.add(new Copies(new THREE.PlaneGeometry(4, 1.3), paneMat, panes), new Copies(new THREE.BoxGeometry(0.06, 1.4, 0.06), mat.paint, bars),
    new Copies(new THREE.BoxGeometry(4.12, 0.06, 0.08), mat.paint, panes.flatMap(([x, , z]) => [3.42, 4.1, 4.78].map((y) => [x, y, z + 0.02]))));
  const tray = new THREE.Group();
  for (const z of [-D / 2 + 0.35]) tray.add(box(W - 2, 0.02, 0.3, mat.darkSteel, 0, 3.05, z), box(W - 2, 0.07, 0.012, mat.darkSteel, 0, 3.08, z + 0.15), ...[-0.08, 0, 0.07].map((o, i) => box(W - 2, 0.03, 0.03, [mat.black, mat.red, mat.black][i], 0, 3.075, z + o)),
    new Copies(new THREE.BoxGeometry(0.04, 0.05, 0.4), mat.darkSteel, Array.from({ length: 24 }, (_, i) => [-W / 2 + 2 + i * 3.2, 3.02, z - 0.05])));
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, W - 2, 14).rotateZ(Math.PI / 2), mat.red);
  water.position.set(0, 2.72, -D / 2 + 0.16);
  scene.add(tray, water);
  // Roller door by the bale store, and a personnel door
  scene.add(box(0.06, 3.6, 4.4, mat.liner, -W / 2 + 0.06, 1.8, 6), new Copies(new THREE.BoxGeometry(0.03, 0.02, 4.3), mat.darkSteel, Array.from({ length: 17 }, (_, i) => [-W / 2 + 0.1, 0.2 + i * 0.2, 6])), new Copies(new THREE.BoxGeometry(0.12, 3.7, 0.14), mat.yellow, [[-W / 2 + 0.1, 1.85, 3.75], [-W / 2 + 0.1, 1.85, 8.25]]),
    box(1.1, 2.1, 0.06, mat.paintDark, 35, 1.05, -D / 2 + 0.05), box(0.9, 0.3, 0.05, new THREE.MeshBasicMaterial({ color: '#1f9d63' }), 35, 2.35, -D / 2 + 0.06));
  // Fire points: extinguisher, hose reel box and sign on the columns
  const post = columns.filter(([, , z]) => z > 12);
  const red = new THREE.CylinderGeometry(0.075, 0.075, 0.46, 20), wall = columns.filter(([, , z]) => z < -12).map(([x]) => x + 1.1);
  scene.add(new Copies(red, mat.red, [...post.map(([x, , z]) => [x, 0.85, z - 0.27]), ...wall.map((x) => [x, 0.85, -D / 2 + 0.13])]), new Copies(new THREE.CylinderGeometry(0.02, 0.045, 0.1, 14), mat.black, [...post.map(([x, , z]) => [x, 1.13, z - 0.27]), ...wall.map((x) => [x, 1.13, -D / 2 + 0.13])]),
    new Copies(new THREE.BoxGeometry(0.6, 0.6, 0.18), mat.red, wall.map((x) => [x + 0.7, 1.3, -D / 2 + 0.12])), new Copies(new THREE.BoxGeometry(0.34, 0.34, 0.01), mat.label, wall.map((x) => [x + 0.7, 1.3, -D / 2 + 0.215])));
  // White line on the floor round each machine
  const marks = [];
  for (const m of mill.machines) { const [w, , d] = m.size, [x, z] = m.pos, a = w / 2 + 0.45, b = d / 2 + 0.45; marks.push([x, z - b, a * 2, 0.07], [x, z + b, a * 2, 0.07], [x - a, z, 0.07, b * 2], [x + a, z, 0.07, b * 2]); }
  scene.add(...marks.map(([x, z, w, d]) => ground(w, d, mat.label, x, 0.0055, z)));

  // Bale store: where the cotton arrives
  const store = mill.baleStore, bales = [], b = bale();
  const slab = [store.pos[0], store.pos[1]];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < (i + j > 9 || i < 1 ? 1 : 2); k++)
    bales.push([slab[0] + (i - 4) * 0.68, 0.1 + k * (BALE.h + 0.01), slab[1] + (j - 1.5) * 0.92]);
  const stack = new Copies(b.body, mat.cotton, bales), tone = new THREE.Color();
  bales.forEach((_, i) => stack.setColorAt(i, tone.setHSL(0.11, 0.3, 0.8 + ((i * 7) % 10) * 0.014)));
  const straps = bales.flatMap(([x, y, z]) => [0.25, 0.55, 0.85, 1.15].map((h) => [x, y + h, z]));
  const storeTag = label(store.name, { height: 0.031 });
  storeTag.position.set(slab[0], store.size[1] + 0.35, slab[1]);
  const storeGroup = new THREE.Group();
  scene.add(storeGroup);
  storeGroup.add(stack, new Copies(b.strap, mat.plastic, straps), rbox(store.size[0], 0.1, store.size[2], mat.darkSteel, slab[0], 0.05, slab[1]), storeTag);

  // Cans waiting at the speed frame
  const c = can();
  const spots = [];
  for (let i = 0; i < 8; i++) spots.push([21 + i * 0.6, 0, 7.7]);
  scene.add(new Copies(c.body, mat.plastic, spots), new Copies(c.fill, mat.cotton, spots));

  // Solid things cast and catch shadows; see-through and moving things do not
  function shade(root) {
    root.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || o.material.isMeshBasicMaterial || o.material.transparent || o.userData.noShade) return;
      o.castShadow = o.receiveShadow = true;
    });
  }

  // Machines not built yet are labelled boxes
  const slots = {};
  const boxMat = new THREE.MeshStandardMaterial({ color: '#7f9aa8', roughness: 0.8 });
  const skipMat = new THREE.MeshStandardMaterial({ color: '#7f9aa8', transparent: true, opacity: 0.18, depthWrite: false });
  mill.machines.forEach((m, i) => {
    const slot = new THREE.Group();
    slot.position.set(m.pos[0], 0, m.pos[1]);
    slot.userData.machine = m.id;
    const [w, h, d] = m.size;
    const waiting = m.stage > mill.builtStage;
    if (waiting) {
      const body = box(w, h, d, boxMat, 0, h / 2, 0);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), new THREE.LineBasicMaterial({ color: '#47606d' }));
      body.add(edges);
      slot.add(body);
      slot.userData.body = body;
    }
    const tag = label(m.name, { number: String(i + 1), height: waiting ? 0.031 : 0.037, tint: waiting ? '#6f8791' : '#d9772b', sub: waiting ? 'Not built yet' : '' });
    tag.position.y = h + 0.35;
    slot.add(tag);
    slot.userData.tag = tag;
    scene.add(slot);
    slots[m.id] = slot;
  });
  shade(scene);
  aimShadows(0, 0, 42);

  // Route on the floor: bars drift the way the cotton goes
  const routeTex = barTexture('#d9772b', '#ffd2a3');
  const routeMat = new THREE.MeshBasicMaterial({ map: routeTex });
  let route = null;
  function setProcess(process) {
    if (route) { scene.remove(route); route.geometry.dispose(); }
    const pts = mill.routes[process], pos = [], uv = [], idx = [];
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, h = 0.09;
      const k = pos.length / 3;
      for (const [x, z, v] of [[ax - ux * h, az - uz * h, run], [bx + ux * h, bz + uz * h, run + len]])
        for (const s of [-h, h]) { pos.push(x - uz * s, 0.012, z + ux * s); uv.push(s > 0 ? 1 : 0, v * 1.4); }
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      run += len;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    routeMat.side = THREE.DoubleSide;
    route = new THREE.Mesh(g, routeMat);
    scene.add(route);
    // Machines the carded route skips: faded name, and a faded box if not built yet
    for (const id of mill.combedOnly) {
      const { body, tag } = slots[id].userData, used = process === 'combed';
      if (body) body.material = used ? boxMat : skipMat;
      tag.material.opacity = used ? 1 : 0.4;
    }
  }

  function setTheme(name) {
    const t = THEMES[name];
    scene.background.set(t.bg);
    floorMat.color.set(t.floor);
    scene.fog.color.set(t.bg);
    aisleMat.color.set(t.aisle);
    wallMat.color.set(t.wall);
    bandMat.color.set(t.band);
    glowMat.color.setScalar(t.glow);
    sun.intensity = t.sun;
    sky.intensity = t.sky;
    scene.environmentIntensity = t.env;
  }

  // Lower the resolution if frames run long, so an ordinary laptop stays smooth
  const full = Math.min(window.devicePixelRatio, 1.5);
  let ratio = full, slow = 0, fast = 0, drops = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 64 : 50;
    if (free) camera.setViewOffset(w, h, w / 2 - free.x - free.w / 2, h / 2 - free.y - free.h / 2, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  // Centre the picture in the part of the screen the panels leave free
  let free = null;
  function setFree(r) {
    if (free && r && ['x', 'y', 'w', 'h'].every((k) => Math.abs(free[k] - r[k]) < 1)) return;
    if (!free && !r) return;
    free = r;
    resize();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // Focus on one machine: the rest of the hall fades back
  let focused = null;
  function focus(m) {
    focused = m;
    // Anything standing between the camera and the machine steps aside
    const inFront = (z) => !!m && z > m.pos[1] + 3;
    // and so does anything lost in the haze beyond it
    const far = (o) => !!m && Math.abs(o.pos[0] - m.pos[0]) - (o.size[0] + m.size[0]) / 2 > 9;
    for (const o of mill.machines) slots[o.id].visible = o === m || (!inFront(o.pos[1]) && !far(o));
    storeGroup.visible = !inFront(store.pos[1]);
    if (m) aimShadows(m.pos[0], m.pos[1], Math.max(4.5, m.size[0] * 0.62));
    else aimShadows(0, 0, 42);
  }

  let beat = 0;
  function render(dt, moving, look) {
    lamp.position.copy(camera.position);
    lamp.target.position.copy(look);
    lamp.intensity += ((focused ? 0.4 : 0) - lamp.intensity) * (1 - Math.exp(-dt * 3));
    if (focused) { // close to a part, fit the shadows to what is in view, and keep them moving
      const half = Math.min(Math.max(4.5, focused.size[0] * 0.62), Math.max(0.09, camera.position.distanceTo(look) * 0.95));
      const gone = Math.hypot(look.x - aimed.x, look.y - aimed.y, look.z - aimed.z);
      if (Math.abs(half / aimed.half - 1) > 0.12 || gone > aimed.half * 0.15) aimShadows(look.x, look.z, half, look.y);
      else if (moving && ++beat % 3 === 0) renderer.shadowMap.needsUpdate = true;
    }
    if (moving) routeTex.offset.y -= dt * 0.5;
    const ease = 1 - Math.exp(-dt * 3.5);
    // Fog starts behind the machine, however far back the camera stands
    const reach = focused ? Math.hypot(camera.position.x - focused.pos[0], camera.position.z - focused.pos[1]) + focused.size[0] * 0.55 : 0;
    const near = focused ? reach + 1.5 : 90, far = focused ? near + Math.max(11, reach * 0.9) : 260;
    scene.fog.near += (near - scene.fog.near) * ease;
    scene.fog.far += (far - scene.fog.far) * ease;
    // Columns and air ducts give way when they would block the view
    const show = focused || camera.position.y > H - 0.8 ? 0 : 1;
    for (const f of [columnMat, guardMat, airMat]) f.opacity += (show - f.opacity) * ease * 1.6;
    upper.visible = columnMat.opacity > 0.02;
    storeTag.visible = !focused;
    slow = dt > 0.028 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50 && ratio > 0.75) { ratio = Math.max(0.75, ratio - 0.25); slow = fast = 0; drops++; resize(); }
    // Recover after a passing slowdown, but not over and over
    fast = dt < 0.02 ? fast + 1 : 0;
    if (fast > 240 && ratio < full && drops < 6) { ratio = Math.min(full, ratio + 0.25); fast = 0; resize(); }
    renderer.render(scene, camera);
  }

  return { scene, camera, renderer, slots, setProcess, setTheme, setFree, render, focus, light: (look, from) => { lamp.position.copy(from); lamp.target.position.copy(look); lamp.target.updateMatrixWorld(); lamp.intensity = 0.4; aimShadows(look.x, look.z, Math.max(0.09, from.distanceTo(look) * 0.95), look.y); sun.target.updateMatrixWorld(); }, shade, redrawShadows: () => { renderer.shadowMap.needsUpdate = true; } };
}
