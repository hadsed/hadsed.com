// The 3D engine: one scene, part meshes, section cuts, selection look, picking, labels and the camera.
// It knows nothing about any chip. Builders (hbm.js, pkg.js) call the helpers here to add geometry.
import * as THREE from '../vendor/three-0.128.0/three.module.min.js';
import { OrbitControls } from '../vendor/three-0.128.0/OrbitControls.js';
export { THREE };

// Part colours. One table for the model, the legend and the floor plans.
export const C = {
  dram: 0x5b8fb9, base: 0x3a5bb0, phy: 0xe4c56f, tsv: 0xd08a2e, bump: 0xd6dbe2, interp: 0x56627a, sub: 0x4e3c28,
  die: 0xb4567f, iod: 0x7d5fb2, cpu: 0x9a5fa8, mc: 0x2a9d8f, test: 0xb9bec6, board: 0x1d5a44, lp: 0x5f9a72, mold: 0xb9c4d2,
  // floor plan blocks
  gpc: 0x3f6b2a, tpc: 0x2f4f22, sm: 0x5c9a1f, l2: 0x5aa2d6, link: 0x1faa3c, host: 0x8a6fd0, sched: 0xe8892b, hub: 0x8b93a1,
  cache: 0x3d86c6, reg: 0x1f5a6b, tensor: 0x6aa300, fp: 0x4c8a12, int: 0x79a823, mem: 0xa23a34, tex: 0x2f55b0, disp: 0xa24a0c,
  cu: 0x1c8fa6, ace: 0x7fb7c9, net: 0xd9b03a, noc: 0x9aa5b5, core: 0xd77aa6, io: 0x3fa37c, off: 0x59606b
};
export const hex = c => '#' + c.toString(16).padStart(6, '0');

// Thicknesses in mm. BH micro-bump height, TB base die, SIDE side mold, then interposer, its wiring layer, C4 bumps, substrate. All approximate.
export const BH = 0.03, TB = 0.06, SIDE = 0.3, T_INT = 0.1, T_RDL = 0.02, T_C4 = 0.08, T_SUB = 0.3;

const noRay = () => {};
const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6), CLIP = [cutPlane];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GREY = new THREE.Color(0x7d8590), WHITE = new THREE.Color(0xffffff), FADE = 0.13;
const bx = new THREE.Box3(), M4 = new THREE.Matrix4(), v = new THREE.Vector3(), v2 = new THREE.Vector3();

// Draw order of the section caps: small parts last, so a TSV shows inside a die.
const ORDER = ['board', 'sub', 'interp', 'xpu', 'die', 'bw', 'iod', 'grace', 'lpddr', 'base', 'stack', 'core', 'xcd', 'hbi', 'if', 'c2c', 'test', 'tsvband', 'phy', 'phyx', 'mc', 'wires', 'tsv', 'ptsv', 'bump', 'bbump', 'c4'];

export const S = {
  scene: 'pkg',            // 'stack' or 'pkg': sets the drawn scale of rims and section offsets
  sel: null, hover: null,
  ex: 1, exT: 1,           // exploded amount of the stack view, and its target
  dimK: 0.8,               // how far the rest fades when a part is selected (0 on floor plan stops)
  glassK: 1,               // opacity factor of glass dies (low on top-down stops, so block colours stay clear)
  showCls: new Set(['phy']), // classes of leader labels shown while nothing is selected
  ghost: () => false,      // layer filter of the package scene: key -> true when faded
  peel: 3,                 // layer peel of the stack scene
  alias: {},               // a key that stands for several keys
  nameOf: k => k,          // key -> display name
  onPick: () => {}, onHover: () => {}, onMove: () => {},
  actOf: () => ['', ''],   // key -> [class, text]: what a click on it does, shown under the name at the pointer
  onPush: () => {},        // (dir, key): the wheel kept turning at the zoom limit of a stop. dir is 'in' or 'out'
  stop: null,              // id of the current stop. A block with an `at` list shows its label only on those stops
  fpOn: true,              // floor plan labels on
  fpDepth: 99,             // deepest block level that gets a floor plan label (0 on angled stops)
  glassT: null, dimT: null, fpDepthT: null // targets: set these and the frame loop eases glassK and dimK there, and fades the floor plan labels over
};

let renderer, fig, lay, fpl, ctl, cam, scene3, root, capRoot;
let labels = [], fp = [], movers = [], hideWhenEx = [], byKey = {}, caps = {}, hulls = [];
let cutDef = null, cutK = 0, cutT = 0, cuts = {};
let camAnim = null, bounds = null, camDirty = true, userMoved = false;
let LV = 0;
export const setLV = n => { LV = n; };
export const meshes = k => byKey[k] || [];
export const allKeys = () => Object.keys(byKey);
export const hl = k => S.alias[k] || [k];
export const getRoot = () => root;
export const isReduced = () => reduce;
export const didMove = () => userMoved;

function mat(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.08, clippingPlanes: CLIP }, o || {})); }
function reg(m, key, part) { m.userData.id = key; m.userData.part = part || key; m.userData.lv = LV; m.userData.lodOk = true; m.userData.lvOk = true; (byKey[key] = byKey[key] || []).push(m); return m; }

// A box with its bottom at y. Options beyond the material's own:
//   glass: opacity. Bulk silicon of a face-down die, see-through, so the circuits on its bottom face show.
//   inlay: a thin circuit block inside a glass die. A tap through the glass selects it.
//   part: the part id for the explanation, when the key names one instance. nocap: no section cap. noedge: no outline.
export function box(par, key, c, sx, sy, sz, x, y, z, o) {
  o = Object.assign({}, o); const { glass, inlay, part, nocap, noedge, gkMin } = o;
  delete o.glass; delete o.inlay; delete o.part; delete o.nocap; delete o.noedge; delete o.gkMin;
  if (glass) Object.assign(o, { transparent: true, opacity: glass, depthWrite: false, roughness: 0.25, metalness: 0.2, emissive: new THREE.Color(c).multiplyScalar(0.22) });
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(c, o));
  m.position.set(x, y + sy / 2, z); par.add(reg(m, key, part));
  m.userData.glass = !!glass; m.userData.inlay = !!inlay; m.userData.nocap = !!nocap; m.userData.gkMin = gkMin || 0; // gkMin: the least glass factor, for a body that has no floor plan to show through it
  if ((glass || !o.transparent) && !noedge) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0b1018, transparent: true, opacity: glass ? 0.6 : 0.35, clippingPlanes: CLIP }));
    e.raycast = noRay; m.userData.edge = e; m.userData.eo = glass ? 0.6 : 0.35; m.add(e);
  }
  if (c === C.phy) { m.material.emissive = new THREE.Color(0x6a5310); }
  return m;
}
export function pins(par, key, c, r, h, pts, y, glow, part) {
  const g = new THREE.CylinderGeometry(r, r, h, 8);
  const im = new THREE.InstancedMesh(g, mat(c, { metalness: 0.45, roughness: 0.35, emissive: glow ? 0x3a2a08 : 0x000000 }), pts.length);
  const M = new THREE.Matrix4();
  pts.forEach((p, i) => { M.makeTranslation(p[0], y + h / 2, p[1]); im.setMatrixAt(i, M); });
  im.instanceMatrix.needsUpdate = true; par.add(reg(im, key, part)); return im;
}
// n evenly spaced values from a to b. With c, the value nearest c is moved onto c, so a section plane at c meets a row.
export function seq(a, b, n, c) {
  const out = []; for (let i = 0; i < n; i++) out.push(n < 2 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
  if (c != null) { let k = 0; out.forEach((x, i) => { if (Math.abs(x - c) < Math.abs(out[k] - c)) k = i; }); out[k] = c; }
  return out;
}
export const cross = (xs, zs) => { const a = []; xs.forEach(x => zs.forEach(z => a.push([x, z]))); return a; };
// A leader label: a pill above an anchor point on a part.
export function lab(key, obj, x, y, z, cls) { labels.push({ id: key, obj, p: new THREE.Vector3(x, y, z), cls: cls || '' }); }
export function group(par) { const g = new THREE.Group(); (par || root).add(g); return g; }
export function mover(o, k) { movers.push({ o, k }); }
export function hideWhenExploded(o) { hideWhenEx.push(o); }

// Diagonal stripes for a unit that is not enabled on this product.
let stripeTex = null;
function stripes() {
  if (stripeTex) return stripeTex;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#8b929c'; g.fillRect(0, 0, 32, 32); g.strokeStyle = '#2a3038'; g.lineWidth = 7;
  for (let i = -32; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 32); g.lineTo(i + 32, 0); g.stroke(); }
  stripeTex = new THREE.CanvasTexture(c); stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping; return stripeTex;
}
export function hatch(m, rep) {
  const t = stripes().clone(); t.needsUpdate = true; t.repeat.set(rep || 2, rep || 2);
  m.material.map = t; m.material.color.set(0xffffff); m.material.needsUpdate = true; m.userData.off = true;
}

// A lattice of nx by nz cells for a block that stands for a regular array too fine to draw cell by cell.
// One texture per lattice size, shared by every block that uses it and kept across rebuilds.
const latTex = {};
export function lattice(m, nx, nz) {
  const k = nx + 'x' + nz; let t = latTex[k];
  if (!t) {
    const px = Math.max(4, Math.min(8, Math.floor(2048 / Math.max(nx, nz)))), c = document.createElement('canvas'); c.width = nx * px; c.height = nz * px; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#5a5f68';
    for (let i = 0; i <= nx; i++) g.fillRect(i * px - (i ? 1 : 0), 0, i && i < nx ? 2 : 1, c.height);
    for (let j = 0; j <= nz; j++) g.fillRect(0, j * px - (j ? 1 : 0), c.width, j && j < nz ? 2 : 1);
    t = latTex[k] = new THREE.CanvasTexture(c); t.anisotropy = 8;
  }
  m.material.map = t; m.material.needsUpdate = true; m.userData.keepMap = true;
}

/* ---------- Floor plan blocks ----------
   A block is a thin coloured inlay with a text label that shows only when it fits.
   b: { key, part, cx, cz, w, d, color, label, cap, depth, parent, stop, off, minPx, nomesh, y, h, at, grid, plate } */
export function block(par, b, y, t) {
  let m = null;
  if (!b.nomesh) {
    m = box(par, b.key, b.off ? C.off : b.color, b.w, t, b.d, b.cx, y, b.cz, { inlay: 1, part: b.part, nocap: 1, noedge: (b.depth || 0) > 1, roughness: 0.7, metalness: 0 });
    if (b.off) hatch(m, Math.max(1, Math.round(Math.max(b.w, b.d) / 0.8)));
    if (b.grid) lattice(m, b.grid[0], b.grid[1]);
    m.userData.block = b;
  }
  fp.push({ b, m, y: y + t, par, el: null, tw: {}, kids: [] });
  return m;
}

/* ---------- Scene lifecycle ---------- */
export function clear() {
  scene3.remove(root);
  root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.keepMat) { if (o.material.map && !o.userData.keepMap) o.material.map.dispose(); o.material.dispose(); } });
  capRoot.children.slice().forEach(c => { capRoot.remove(c); c.material.dispose(); });
  root = new THREE.Group(); scene3.add(root); labels = []; fp = []; movers = []; hideWhenEx = []; byKey = {}; caps = {}; hulls = [];
  cutDef = null; cutK = cutT = 0; cutPlane.constant = 1e6; cuts = {}; S.sel = null; S.hover = null; vhulls = [];
  fpl.innerHTML = ''; selA = null; fhulls = [];
}
// Remove the meshes and floor plan blocks whose key starts with a prefix (the detail of one unit).
export function dropPrefix(pre) {
  for (const k of Object.keys(byKey)) if (k.startsWith(pre)) {
    byKey[k].forEach(m => { if (m.parent) m.parent.remove(m); m.geometry.dispose(); if (m.material.map && !m.userData.keepMap) m.material.map.dispose(); m.material.dispose(); });
    delete byKey[k];
  }
  fp = fp.filter(f => { if (f.b.key.startsWith(pre)) { if (f.el) f.el.remove(); return false; } return true; });
  linkKids(); camDirty = true;
}
function straddles(m, defs) {
  if (m.isInstancedMesh) {
    const r = m.geometry.parameters.radiusTop, e = m.matrixWorld.elements;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M4);
      for (const d of defs) if (Math.abs((d.axis === 'x' ? M4.elements[12] + e[12] : M4.elements[14] + e[14]) - d.c) < r) return true;
    }
    return false;
  }
  bx.setFromObject(m);
  return defs.some(d => bx.min[d.axis] < d.c && bx.max[d.axis] > d.c);
}
const stencilMat = (side, op) => new THREE.MeshBasicMaterial({ side, clippingPlanes: CLIP, depthWrite: false, depthTest: false, colorWrite: false, transparent: true,
  stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
const SM = [0, 1].map(() => [stencilMat(THREE.BackSide, THREE.IncrementWrapStencilOp), stencilMat(THREE.FrontSide, THREE.DecrementWrapStencilOp)]);
const hullMat = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0xffe9a8, side: THREE.BackSide, transparent: true, clippingPlanes: CLIP }));
const barMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, clippingPlanes: CLIP, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); // the outline of a selected floor plan tile
const capGeo = new THREE.PlaneGeometry(1600, 1600);

function remember(m) {
  const u = m.userData, M = m.material;
  u.c0 = M.color.clone(); u.e0 = M.emissive.clone(); u.o0 = M.opacity; u.t0 = M.transparent; u.dw0 = M.depthWrite;
  const l = 0.3 * u.c0.r + 0.59 * u.c0.g + 0.11 * u.c0.b; u.g0 = new THREE.Color(l, l, l).lerp(GREY, 0.5);
  u.st = u.st || [];
}
// After a build: remember each mesh's own look, and add stencil helpers and caps for the parts a cut can cross.
// A cut is one world plane. Each part that the plane can cross gets a cap: the part's meshes are drawn into the
// stencil buffer (back faces +1, front faces -1), which leaves a mark exactly where the plane is inside the solid,
// and a flat quad on the plane is drawn there in the part's colour.
export function finalize(cutDefs) {
  cuts = cutDefs || {};
  root.updateMatrixWorld(true);
  const defs = Object.values(cuts);
  for (const id in byKey) {
    let any = false;
    for (const m of byKey[id]) {
      if (m.userData.c0) continue;
      remember(m);
      if (!defs.length || m.userData.nocap || !straddles(m, defs)) continue;
      any = true;
      SM[m.isInstancedMesh ? 1 : 0].forEach(sm => {
        let s;
        if (m.isInstancedMesh) { s = new THREE.InstancedMesh(m.geometry, sm, m.count); s.instanceMatrix = m.instanceMatrix; } else s = new THREE.Mesh(m.geometry, sm);
        s.raycast = noRay; s.userData.keepMat = true; s.visible = false; m.add(s); m.userData.st.push(s);
      });
    }
    if (!any || caps[id]) continue;
    const c0 = byKey[id][0].userData.c0.clone().lerp(WHITE, 0.1);
    const cap = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: c0, side: THREE.DoubleSide, transparent: true,
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }));
    cap.onAfterRender = r => r.clearStencil();
    cap.raycast = noRay; cap.userData.c0 = c0; cap.userData.g0 = byKey[id][0].userData.g0;
    capRoot.add(cap); caps[id] = cap;
  }
  linkKids(); drawLabels(); camDirty = true;
}
function linkKids() {
  const map = {}; fp.forEach(f => { map[f.b.key] = f; f.kids = []; });
  fp.forEach(f => { f.up = f.b.parent ? map[f.b.parent] : null; if (f.up) f.up.kids.push(f); });
}
export const blockOf = key => { const f = fp.find(f => f.b.key === key); return f ? f.b : null; };
export const blocks = () => fp.map(f => f.b);

/* ---------- Section ---------- */
export function setCut(name, instant) {
  const d = name && cuts[name] ? cuts[name] : null;
  if (d) { if (d !== cutDef) { cutDef = d; cutK = 0; } cutT = 1; } else cutT = 0;
  if (instant || reduce) { cutK = cutT; if (!cutT) cutDef = null; }
  poseCut();
}
export const cutNow = () => (cutT ? cutDef : null);
function poseCut() {
  const on = !!cutDef; camDirty = true;
  capRoot.visible = on;
  for (const id in byKey) for (const m of byKey[id]) for (const s of m.userData.st || []) s.visible = on;
  if (!on) { cutPlane.constant = 1e6; return; }
  const k = cutK * cutK * (3 - 2 * cutK), x = cutDef.from + (cutDef.c - cutDef.from) * k, eps = S.scene === 'stack' ? 0.0015 : 0.006;
  if (cutDef.axis === 'z') { cutPlane.normal.set(0, 0, -1); cutPlane.constant = x; } else { cutPlane.normal.set(1, 0, 0); cutPlane.constant = -x; }
  for (const id in caps) {
    const c = caps[id], o = eps * (ORDER.indexOf(partOf(id)) + 2);
    if (cutDef.axis === 'z') { c.rotation.set(0, 0, 0); c.position.set(0, 0, x + o); } else { c.rotation.set(0, -Math.PI / 2, 0); c.position.set(x - o, 0, 0); }
  }
}
export const partOf = key => { const m = (byKey[key] || [])[0]; if (m) return m.userData.part; const f = fp.find(f => f.b.key === key); return f ? f.b.part : key; };

/* ---------- Visibility: layer peel (stack scene) and level of detail (floor plans) ---------- */
const deepVisible = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
export const keyVisible = key => hl(key).some(k => (byKey[k] || []).some(deepVisible));
export const keyPeeled = key => hl(key).some(k => (byKey[k] || []).some(m => m.userData.lvOk));
export function applyVis() {
  for (const id in byKey) for (const m of byKey[id]) { const u = m.userData; u.lvOk = S.scene !== 'stack' || u.lv <= S.peel; m.visible = u.lvOk && u.lodOk; }
  moldVis(); restyle();
}
function moldVis() { hideWhenEx.forEach(o => { o.visible = o.userData.lvOk && S.ex < 0.05; }); }

/* ---------- Selection look ----------
   Selected: full colour, drawn over everything, with a rim. The rest: grey and nearly clear (by S.dimK). */
function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }
export function restyle() {
  const sel = S.sel ? hl(S.sel) : null, hov = S.hover ? hl(S.hover) : [], K = S.dimK;
  hullMat.concat(barMat).forEach(h => h.color.set(isLight() ? 0x8c6408 : 0xffe9a8)); hovMat.color.set(isLight() ? 0x1c2433 : 0xffffff);
  for (const id in byKey) {
    const isSel = !!sel && sel.includes(id), g = S.ghost(id);
    const dim = sel ? (!isSel && (K > 0 || g)) : g, on = isSel, hv = hov.includes(id) && !on;
    const k = g ? 0.8 : K;
    const ro = 10 + ORDER.indexOf(partOf(id)) + (on ? 100 : 0);
    for (const m of byKey[id]) {
      const u = m.userData, M = m.material; if (!u.c0) continue;
      const gk = u.glass && !on ? Math.max(S.glassK, u.gkMin) : 1;
      if (dim) {
        M.color.copy(u.c0).lerp(u.g0, hv ? 0.35 * k : k); M.emissive.setRGB(0, 0, 0);
        M.opacity = hv ? Math.max(0.45, u.o0) : u.o0 * (1 - (1 - FADE) * k / 0.8) * gk; M.transparent = true; M.depthWrite = false; m.renderOrder = 0;
      } else {
        M.color.copy(u.c0); M.emissive.copy(u.e0); if (hv) M.emissive.addScalar(u.off ? 0.04 : 0.09);
        M.opacity = on ? Math.max(u.o0, 0.5) : u.o0 * gk; M.transparent = u.t0 || on; M.depthWrite = on ? true : u.dw0;
        m.renderOrder = on ? 100 : u.t0 ? 60 : 0;
      }
      if (u.edge) { u.edge.material.opacity = dim ? 0.05 + 0.3 * (1 - k / 0.8) : u.eo; u.edge.renderOrder = m.renderOrder + 0.2; }
      for (const s of u.st) s.renderOrder = ro;
    }
    const c = caps[id];
    if (c) {
      c.renderOrder = ro + 0.5;
      if (dim) { c.material.color.copy(c.userData.c0).lerp(c.userData.g0, 0.8); c.material.opacity = hv ? 0.45 : FADE; c.material.depthWrite = false; }
      else { c.material.color.copy(c.userData.c0); c.material.opacity = 1; c.material.depthWrite = true; }
    }
  }
  camDirty = true;
}
function setHulls(ids) {
  hulls.forEach(h => { if (h.parent) h.parent.remove(h); h.geometry.dispose(); });
  hulls = [];
  if (!ids) return;
  ids.forEach(id => (byKey[id] || []).forEach(m => {
    const p = m.geometry.parameters; let h;
    if (m.isInstancedMesh) { const q = (S.scene === 'stack' ? 0.045 : 0.2) / 2; h = new THREE.InstancedMesh(new THREE.CylinderGeometry(p.radiusTop + q, p.radiusTop + q, p.height + 2 * q, 8), hullMat[1], m.count); h.instanceMatrix = m.instanceMatrix; }
    else {
      const big = S.scene === 'stack' ? 0.045 : 0.2, t = m.userData.block ? Math.max(0.006, Math.min(big, Math.min(p.width, p.depth) * 0.05)) : big;
      if (m.userData.block) { tileRim(m, barMat, hulls, 0.14, 99); return; }
      h = new THREE.Mesh(new THREE.BoxGeometry(p.width + 2 * t, p.height + 2 * t, p.depth + 2 * t), hullMat[0]);
    }
    h.renderOrder = 99; h.raycast = noRay; h.userData.keepMat = true; m.add(h); hulls.push(h);
  }));
}

// A border on a floor plan tile: four flat bars just inside its edge, a hair above its top face. Inside, so it never covers the
// tile next to it; thick enough (k of the short side) to read at a glance. One inside-out box as tall as the tile flickers into stripes.
function tileRim(m, mat, list, k, ro) {
  const p = m.geometry.parameters, lo = Math.min(p.width, p.depth), t = Math.min(lo * k, Math.max(lo * 0.05, Math.max(p.width, p.depth) * 0.012)), th = Math.max(0.002, t * 0.12), y = p.height / 2 + th;
  [[p.width, t, 0, -(p.depth - t) / 2], [p.width, t, 0, (p.depth - t) / 2], [t, p.depth - 2 * t, -(p.width - t) / 2, 0], [t, p.depth - 2 * t, (p.width - t) / 2, 0]].forEach(([w, d, x, z]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, th, d), mat);
    b.position.set(x, y, z); b.renderOrder = ro; b.raycast = noRay; b.userData.keepMat = true; m.add(b); list.push(b);
  });
}
// Hover: the same border, thinner and softer, so you can see which tiles a name in the panel (or under the pointer) means.
let vhulls = [];
const hovMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, clippingPlanes: CLIP, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
function hoverRims(ids) {
  vhulls.forEach(h => { if (h.parent) h.parent.remove(h); h.geometry.dispose(); }); vhulls = [];
  let n = 0;
  (ids || []).forEach(id => (byKey[id] || []).forEach(m => { if (m.userData.block && !(S.sel && hl(S.sel).includes(id)) && n++ < 600) tileRim(m, hovMat, vhulls, 0.1, 99); }));
}
// A quiet white rim around the block a stop is focused on: four flat bars just outside the block, a hair above its top face.
// (It used to be one inside-out box as tall as the block. Its faces lay in the plane of the tiles around the block and flickered into stripes.)
let fhulls = [];
const focusMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, clippingPlanes: CLIP, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
export function focusRim(key) {
  fhulls.forEach(h => { if (h.parent) h.parent.remove(h); h.geometry.dispose(); }); fhulls = [];
  (key && byKey[key] || []).forEach(m => {
    if (!m.userData.block) return;
    const p = m.geometry.parameters, lo = Math.min(p.width, p.depth), t = Math.max(lo * 0.012, Math.max(p.width, p.depth) * 0.003), th = Math.max(0.0004, t * 0.12), y = p.height / 2 + th / 2;
    [[p.width + 2 * t, t, 0, -(p.depth + t) / 2], [p.width + 2 * t, t, 0, (p.depth + t) / 2], [t, p.depth, -(p.width + t) / 2, 0], [t, p.depth, (p.width + t) / 2, 0]].forEach(([w, d, x, z]) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w, th, d), focusMat);
      h.position.set(x, y, z); h.renderOrder = 98; h.raycast = noRay; h.userData.keepMat = true; m.add(h); fhulls.push(h);
    });
  });
  camDirty = true;
}

/* ---------- Leader labels and selection ---------- */
let selLbl, tag, selA = null;
function drawLabels() {
  lay.innerHTML = '';
  labels.forEach((l, i) => {
    if (!l.cls) return;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'lbl'; el.dataset.i = i; el.dataset.id = l.id; el.textContent = S.nameOf(l.id);
    lay.append(el); l.el = el; l.w = el.offsetWidth; l.h = el.offsetHeight;
  });
  lay.append(selLbl, tag);
}
// anchor: { obj, p } from a tap on the model. Without one, the label sits at the part's listed anchor.
export function select(key, anchor) {
  key = key && (byKey[hl(key)[0]] || labels.some(l => l.id === key) || fp.some(f => f.b.key === key)) ? key : null;
  S.sel = key; selA = null;
  if (key) {
    const l = labels.find(l => l.id === key), m0 = (byKey[hl(key)[0]] || [])[0];
    const isBlock = m0 && m0.userData.block;
    const a = isBlock ? null : anchor || (l ? { obj: l.obj, p: l.p } : m0 ? { obj: m0, p: new THREE.Vector3() } : null);
    selLbl.textContent = S.nameOf(key); selLbl.classList.remove('hide');
    if (a) selA = { obj: a.obj, p: a.p, el: selLbl, w: selLbl.offsetWidth, h: selLbl.offsetHeight, lead: 26 };
  }
  selLbl.classList.toggle('hide', !selA);
  setHulls(key ? hl(key) : null); restyle();
}
export function setHover(key) { if (key === S.hover) return; S.hover = key; hoverRims(key ? hl(key) : null); restyle(); }
export const leaderKeys = () => { const seen = []; labels.forEach(l => { if (!seen.includes(l.id)) seen.push(l.id); }); return seen; };
export const colorOf = key => { const m = (byKey[hl(key)[0]] || [])[0]; return m ? '#' + (m.userData.c0 || m.material.color).getHexString() : '#8a919c'; };

/* ---------- Picking ---------- */
const ray = new THREE.Raycaster(), mp = new THREE.Vector2(), P = new THREE.Vector3();
function pick(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  mp.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  return pickNdc();
}
// What is under the point mp (normalized device coordinates): { id, obj, p (local point on obj), d } or null.
function pickNdc() {
  ray.setFromCamera(mp, cam);
  // On the section face: the part whose solid holds the point where the ray meets the plane. Smallest wins.
  if (cutDef && cutPlane.distanceToPoint(cam.position) < 0 && ray.ray.intersectPlane(cutPlane, P)) {
    let best = null, bv = Infinity;
    for (const id in byKey) {
      if (id === 'mold') continue;
      for (const m of byKey[id]) {
        if (!deepVisible(m)) continue;
        const g = m.geometry.parameters, e = m.matrixWorld.elements;
        if (m.isInstancedMesh) {
          const rr = g.radiusTop * 1.6;
          for (let i = 0; i < m.count; i++) {
            m.getMatrixAt(i, M4); const q = M4.elements;
            if (Math.abs(P.y - q[13] - e[13]) <= g.height / 2 && Math.hypot(P.x - q[12] - e[12], P.z - q[14] - e[14]) <= rr) { if (0 < bv) { bv = 0; best = m; } break; }
          }
        } else if (Math.abs(P.x - e[12]) <= g.width / 2 + 1e-3 && Math.abs(P.y - e[13]) <= g.height / 2 + 1e-3 && Math.abs(P.z - e[14]) <= g.depth / 2 + 1e-3) {
          const vol = g.width * g.height * g.depth; if (vol < bv) { bv = vol; best = m; }
        }
      }
    }
    if (best) return { id: best.userData.id, obj: best, p: best.worldToLocal(P.clone()), d: P.distanceTo(cam.position) };
  }
  const hits = ray.intersectObjects(root.children, true).filter(h => h.object.userData.id && deepVisible(h.object) && !S.ghost(h.object.userData.id) && cutPlane.distanceToPoint(h.point) > -1e-3);
  let h = hits.find(h => h.object.userData.id !== 'mold') || hits[0];
  // Through a glass die: the circuit block on its bottom face wins, if that is the next solid thing on the ray.
  if (h && h.object.userData.glass) { const k = hits.find(q => !q.object.userData.glass && q.object.userData.id !== 'mold'); if (k && k.object.userData.inlay) h = k; }
  return h ? { id: h.object.userData.id, obj: h.object, p: h.object.worldToLocal(h.point.clone()), d: h.distance } : null;
}
// Test hook: which part is under each leader label's anchor.
export function probe() {
  return labels.map(l => { v2.copy(l.p); l.obj.localToWorld(v2); v2.project(cam); mp.set(v2.x, v2.y); const h = pickNdc(); return l.id + '>' + (h ? h.id : 'none'); }).join(' ');
}

/* ---------- Insets: panels float over the model. The view centres itself, and fits, in the space they leave free. ---------- */
let insT = { l: 0, r: 0, t: 0, b: 0 }, insC = { l: 0, r: 0, t: 0, b: 0 };
export function setInsets(o) { insT = o; if (reduce) insC = Object.assign({}, o); camDirty = true; }
function freeFrac() {
  const W = fig.clientWidth || 1, H = fig.clientHeight || 1;
  return [Math.max(0.35, (W - insT.l - insT.r) / W), Math.max(0.35, (H - insT.t - insT.b) / H)];
}
function applyOffset() {
  const W = fig.clientWidth, H = fig.clientHeight; if (!W || !H) return;
  cam.setViewOffset(W, H, (insC.r - insC.l) / 2, (insC.b - insC.t) / 2, W, H);
}
// Moves the camera back by k along its line of sight, at once. A scene that fades in starts a little far and eases in.
export function backOff(k) { camAnim = null; v.copy(cam.position).sub(ctl.target).multiplyScalar(k); cam.position.copy(ctl.target).add(v); ctl.update(); camDirty = true; }

/* ---------- Camera: a pose for each stop, eased, and clamped while you move inside the stop ---------- */
const tmpCam = new THREE.PerspectiveCamera();
// spec: { kind: 'top' | 'iso' | 'fixed', rect: { cx, cz, w, d }, h, dir, margin, pos, tgt, fov }
export function poseFor(spec) {
  const a = cam.aspect || 1.5, fov = spec.fov || 32, [fw, fh] = freeFrac();
  if (spec.kind === 'fixed') {
    const t = new THREE.Vector3(...spec.tgt), p = new THREE.Vector3(...spec.pos).sub(t);
    if (a < 1.3) p.multiplyScalar(Math.pow(1.3 / a, 0.85));
    return { pos: p.add(t), tgt: t, fov };
  }
  const r = spec.rect, h = spec.h || 0, y0 = spec.y || 0, t = new THREE.Vector3(r.cx, y0 + h / 2, r.cz);
  const dir = new THREE.Vector3(...(spec.kind === 'top' ? [0, 1, 0.012] : spec.dir || [-0.28, 0.72, 0.95])).normalize();
  // Distance at which the box of the stop just fits the view.
  tmpCam.fov = fov; tmpCam.aspect = a; tmpCam.near = 0.1; tmpCam.far = 5000; tmpCam.updateProjectionMatrix();
  tmpCam.position.copy(dir).multiplyScalar(100).add(t); tmpCam.lookAt(t); tmpCam.updateMatrixWorld(true);
  // Each corner, in camera space, needs the camera this much further back (or allows it this much closer). Exact, since x and y do not change.
  const tv = Math.tan(fov * Math.PI / 360); let need = -Infinity;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [y0, y0 + h]) {
    v.set(r.cx + sx * r.w / 2, y, r.cz + sz * r.d / 2).applyMatrix4(tmpCam.matrixWorldInverse);
    need = Math.max(need, Math.abs(v.x) / (tv * a * fw) + v.z, Math.abs(v.y) / (tv * fh) + v.z);
  }
  const dist = (100 + need) * (spec.margin || 1.12);
  return { pos: dir.multiplyScalar(dist).add(t), tgt: t, fov, dist };
}
// b: { rect, dMin, dMax, polMax, az } limits for free movement inside a stop.
export function goTo(to, b, instant) {
  userMoved = false;
  const nb = b || null;
  if (instant || reduce) {
    camAnim = null; cam.position.copy(to.pos); ctl.target.copy(to.tgt); cam.fov = to.fov; cam.updateProjectionMatrix();
    applyBounds(nb); ctl.update(); camDirty = true; return;
  }
  applyBounds(null);
  const s0 = new THREE.Spherical().setFromVector3(v.copy(cam.position).sub(ctl.target)), s1 = new THREE.Spherical().setFromVector3(v.copy(to.pos).sub(to.tgt));
  let dth = s1.theta - s0.theta; dth -= Math.round(dth / (2 * Math.PI)) * 2 * Math.PI;
  // A long move takes a little longer, so the eye can follow it.
  const far = Math.abs(Math.log(s1.radius / s0.radius)) + ctl.target.distanceTo(to.tgt) / Math.max(s0.radius, s1.radius);
  camAnim = { t: 0, dur: 520 + 260 * Math.min(2, far), s0, s1, dth, t0: ctl.target.clone(), t1: to.tgt.clone(), f0: cam.fov, f1: to.fov, sph: new THREE.Spherical(), b: nb };
}
function applyBounds(b) {
  bounds = b;
  // A drag pans, like a map, on every stop, so you can move straight to a part. A right drag (or Shift and a drag,
  // or two fingers) turns the view. The wheel and a pinch zoom toward the pointer.
  ctl.mouseButtons.LEFT = THREE.MOUSE.PAN; ctl.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
  ctl.touches.ONE = THREE.TOUCH.PAN; ctl.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  if (!b) { ctl.minDistance = 0.5; ctl.maxDistance = 2000; ctl.maxPolarAngle = Math.PI * 0.49; ctl.minPolarAngle = 0; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; return; }
  ctl.minDistance = b.dMin; ctl.maxDistance = b.dMax; ctl.maxPolarAngle = b.polMax; ctl.minPolarAngle = b.polMin || 0;
  ctl.minAzimuthAngle = b.az != null ? -b.az : -Infinity; ctl.maxAzimuthAngle = b.az != null ? b.az : Infinity;
}
function clampTarget() {
  if (!bounds || !bounds.rect) return;
  const r = bounds.rect, t = ctl.target;
  const x = Math.min(r.cx + r.w / 2, Math.max(r.cx - r.w / 2, t.x)), z = Math.min(r.cz + r.d / 2, Math.max(r.cz - r.d / 2, t.z));
  const y = Math.min(bounds.yMax != null ? bounds.yMax : 4, Math.max(bounds.yMin != null ? bounds.yMin : -2, t.y));
  if (x !== t.x || y !== t.y || z !== t.z) { v.set(x - t.x, y - t.y, z - t.z); t.add(v); cam.position.add(v); }
}
export const camState = () => ({ pos: cam.position.toArray().map(n => +n.toFixed(2)), tgt: ctl.target.toArray().map(n => +n.toFixed(2)), dist: +cam.position.distanceTo(ctl.target).toFixed(2), bounds });
export function nudge(dx, dz, zoom) { // keyboard pan and zoom, inside the bounds
  camAnim = null; userMoved = true;
  const d = cam.position.distanceTo(ctl.target), step = d * 0.12;
  v.set(dx * step, 0, dz * step); ctl.target.add(v); cam.position.add(v);
  if (zoom) { v.copy(cam.position).sub(ctl.target).multiplyScalar(zoom > 0 ? 0.8 : 1.25); cam.position.copy(ctl.target).add(v); }
  ctl.update(); clampTarget(); camDirty = true;
}

/* ---------- Floor plan labels and level of detail ----------
   Each block projects its top face to the screen. A block's mesh shows when it is at least minPx wide,
   and its label shows when the text fits inside the block. */
const mctx = document.createElement('canvas').getContext('2d'), FONT = 'Verdana, Geneva, sans-serif';
let fplFont = null;
function textW(s) { if (!fplFont) fplFont = getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || (fpl && getComputedStyle(fpl).fontFamily) || FONT; mctx.font = '10px ' + fplFont; return mctx.measureText(s).width * 1.04; } // measured in the font the labels are drawn in, plus a little slack
function rectPx(f, r, W, H) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, zmax = -1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    v.set(r.cx + sx * r.w / 2, f.y, r.cz + sz * r.d / 2); f.par.localToWorld(v); v.project(cam);
    const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); zmax = Math.max(zmax, v.z);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, z: zmax };
}
let fpStamp = 0, leadRects = [], leadSig = '';
// A block on the cut-away side of a section has no label.
function cutHides(f) { if (!cutDef) return false; v2.set(f.b.cx, f.y, f.b.cz); f.par.localToWorld(v2); return cutPlane.distanceToPoint(v2) < 0; }
function updateFp() {
  const W = fig.clientWidth, H = fig.clientHeight;
  let changed = false;
  // pass 1: level of detail, parents first (the list is built parents first)
  const stamp = ++fpStamp;
  const calc = f => {
    if (f.stamp === stamp) return f.shown; f.stamp = stamp;
    const b = f.b; f.px = rectPx(f, b, W, H);
    const upOk = !f.up || calc(f.up);
    // Hysteresis: a shown block stays until it shrinks to 70% of its threshold, so blocks do not blink at the edge.
    const need = (b.minPx || 5) * (f.shown ? 0.7 : 1);
    return (f.shown = upOk && ((b.depth || 0) === 0 || Math.min(f.px.w, f.px.h) >= need));
  };
  for (const f of fp) {
    calc(f);
    if (f.m && f.m.userData.lodOk !== f.shown) { f.m.userData.lodOk = f.shown; f.m.visible = f.shown && f.m.userData.lvOk; changed = true; }
  }
  // pass 2: labels
  const top = Math.abs(cam.position.y - ctl.target.y) / cam.position.distanceTo(ctl.target) > 0.94;
  const taken = top ? null : leadRects.slice(), order = top ? fp : fp.slice().sort((p, q) => (p.b.depth || 0) - (q.b.depth || 0));
  for (const f of order) {
    const b = f.b; let show = false, txt = '', fs = 0, rot = false, px = f.px;
    if (S.fpOn && b.label && (!b.at || b.at.includes(S.stop)) && (b.depth || 0) <= S.fpDepth && !cutHides(f) && f.shown && px.z < 1 && !(f.m && S.ghost(b.key)) && (!f.m || f.m.userData.lvOk)) {
      const kidsShown = f.kids.some(k => k.shown && !k.b.nomesh);
      if (kidsShown) { if (b.cap) px = rectPx(f, b.cap, W, H); else px = null; }
      if (px && px.x1 > 0 && px.x0 < W && px.y1 > 0 && px.y0 < H) {
        const cands = Array.isArray(b.label) ? b.label : [b.label]; let rotC = null, rotS = 0;
        for (const c of cands) {
          const tw = f.tw[c] || (f.tw[c] = textW(c));
          // font size that fits, between 8.5 and 15 px
          const s = Math.min(15, (px.w - 10) / tw * 10, (px.h - 3) / 1.25), sr = top && px.h > px.w * 1.15 ? Math.min(15, (px.h - 6) / tw * 10, (px.w - 3) / 1.25) : 0;
          const need = f.txt === c && f.el && f.el.style.display !== 'none' ? 7 : 8; // hysteresis, so labels do not blink
          if (s >= need) { show = true; txt = c; fs = Math.max(s, 8); rot = false; break; }
          if (sr >= need && !rotC) { rotC = c; rotS = Math.max(sr, 8); }
        }
        if (!show && rotC) { show = true; txt = rotC; fs = rotS; rot = true; }
      }
    }
    // In a tilted view the blocks foreshorten and labels of neighbours can land on each other or under a leader label. The first one keeps its place; one that would overlap it is left out.
    if (show && taken) {
      const tw = f.tw[txt] * fs / 10 / 2 + 1, th = fs * 0.62 + 1, cx = (px.x0 + px.x1) / 2, cy = (px.y0 + px.y1) / 2, r = [cx - tw, cy - th, cx + tw, cy + th];
      if (taken.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) show = false; else taken.push(r);
    }
    if (show) {
      if (!f.el) { f.el = document.createElement('div'); f.el.className = 'fpl' + (b.off ? ' off' : '') + (b.dark ? ' dark' : '') + (b.plate || b.grid ? ' plate' : ''); fpl.append(f.el); } // plate: a label on a lattice or other busy tile gets a plain backing
      if (f.txt !== txt) { f.el.textContent = txt; f.txt = txt; }
      f.el.style.fontSize = fs.toFixed(1) + 'px';
      f.el.style.transform = `translate(${((px.x0 + px.x1) / 2).toFixed(1)}px, ${((px.y0 + px.y1) / 2).toFixed(1)}px) translate(-50%, -50%)` + (rot ? ' rotate(-90deg)' : '');
      if (f.hidden !== false) { f.el.style.display = ''; f.hidden = false; }
      const isSel = S.sel === b.key; if (f.selOn !== isSel) { f.el.classList.toggle('sel', isSel); f.selOn = isSel; }
    } else if (f.el && f.hidden !== true) { f.el.style.display = 'none'; f.hidden = true; }
  }
  if (changed) restyle();
}

/* ---------- Render loop ---------- */
let last = 0, hoverPt = null, hoverDirty = false, tick = 0;
const lastCam = new THREE.Matrix4();
function placeMovers(ex) {
  const n = movers.length - 1 || 1, step = 5 / n;
  movers.forEach(m => { m.o.position.y = ex * m.k * step + (m.k ? ex * 2.2 : 0); });
}
// A default label hides when another part sits in front of its anchor, so it never points at something you cannot see.
function occluded(l) {
  v2.copy(l.p); l.obj.localToWorld(v2);
  if (cutDef) { const d = cutPlane.distanceToPoint(v2); if (d < 0) v2.addScaledVector(cutPlane.normal, -d); }
  const far = v2.distanceTo(cam.position); v2.project(cam); mp.set(v2.x, v2.y);
  const h = pickNdc();
  return !!h && !hl(l.id).includes(h.id) && h.d < far - (S.scene === 'stack' ? 0.25 : 1);
}
// The floor plan labels fade out, change, and fade back in. Going to a top view they wait until the camera is most of the way there.
let fpWait = null;
function fpTween() {
  if (S.fpDepthT == null || S.fpDepthT === S.fpDepth || fpWait) return;
  if (reduce) { S.fpDepth = S.fpDepthT; camDirty = true; return; }
  fpl.style.opacity = '0';
  const delay = S.fpDepthT > S.fpDepth && camAnim ? Math.max(150, camAnim.dur * (0.6 - camAnim.t)) : 150;
  fpWait = setTimeout(() => { fpWait = null; S.fpDepth = S.fpDepthT; camDirty = true; requestAnimationFrame(() => requestAnimationFrame(() => { fpl.style.opacity = ''; })); }, delay);
}
function frame(now) {
  const dt = Math.min(64, (now || 0) - last); last = now || 0;
  if (Math.abs(S.ex - S.exT) > 0.001) { S.ex += (S.exT - S.ex) * (reduce ? 1 : 0.12); camDirty = true; } else S.ex = S.exT;
  placeMovers(S.ex); moldVis();
  // Glass and dimming ease to their targets on the camera's own time, so the tilt and the change of look read as one move.
  let restyleNow = false;
  for (const [k, t] of [['glassK', 'glassT'], ['dimK', 'dimT']]) {
    if (S[t] == null || S[k] === S[t]) continue;
    const d = S[t] - S[k], stepK = reduce ? 1 : Math.min(1, dt / (camAnim ? Math.max(120, camAnim.dur * (1 - camAnim.t)) : 260));
    S[k] = Math.abs(d) < 0.01 ? S[t] : S[k] + d * Math.max(stepK, 0.08); restyleNow = true;
  }
  if (restyleNow) restyle();
  fpTween();
  { let moved = false; for (const k of ['l', 'r', 't', 'b']) { const d = insT[k] - insC[k]; if (Math.abs(d) > 0.5) { insC[k] += d * (reduce ? 1 : 0.18); moved = true; } else if (d) { insC[k] = insT[k]; moved = true; } } if (moved) { applyOffset(); camDirty = true; } }
  if (cutK !== cutT) {
    cutK = cutT > cutK ? Math.min(1, cutK + dt / 520) : Math.max(0, cutK - dt / 380);
    if (!cutT && cutK === 0) cutDef = null;
    poseCut();
  }
  if (camAnim) {
    const a = camAnim; a.t = Math.min(1, a.t + dt / a.dur);
    const k = a.t * a.t * (3 - 2 * a.t);
    // radius eases in log space, so a zoom feels even from start to end
    a.sph.set(Math.exp(Math.log(a.s0.radius) + (Math.log(a.s1.radius) - Math.log(a.s0.radius)) * k), a.s0.phi + (a.s1.phi - a.s0.phi) * k, a.s0.theta + a.dth * k);
    ctl.target.lerpVectors(a.t0, a.t1, k); cam.position.setFromSpherical(a.sph).add(ctl.target);
    cam.fov = a.f0 + (a.f1 - a.f0) * k; cam.updateProjectionMatrix();
    if (a.t >= 1) { camAnim = null; applyBounds(a.b); }
  }
  ctl.update();
  if (!camAnim) clampTarget();
  if (hoverDirty) {
    hoverDirty = false;
    const h = hoverPt ? pick(hoverPt[0], hoverPt[1]) : null;
    setHover(h ? h.id : null); S.onHover(h ? h.id : null);
    const act = h ? S.actOf(h.id) : ['', ''];
    renderer.domElement.classList.toggle('over', !!h); renderer.domElement.classList.toggle('zin', act[0] === 'in');
    tag.hidden = !h;
    if (h) {
      const r = fig.getBoundingClientRect(); tag.textContent = S.nameOf(h.id);
      if (act[1]) { const sm = document.createElement('small'); sm.className = act[0]; sm.textContent = act[1]; tag.append(sm); }
      const x = Math.min(hoverPt[0] - r.left + 14, r.width - tag.offsetWidth - 6), y = Math.min(hoverPt[1] - r.top + 16, r.height - tag.offsetHeight - 6);
      tag.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
    }
  }
  cam.updateMatrixWorld();
  if (!lastCam.equals(cam.matrixWorld)) { lastCam.copy(cam.matrixWorld); camDirty = true; }
  if (camDirty) { camDirty = false; updateFp(); S.onMove(); }
  renderer.render(scene3, cam);
  // leader labels: the selected part's one label, or the default ones of this stop
  const W = fig.clientWidth, H = fig.clientHeight, placed = [], act = [];
  if (S.sel) { const ok = !!selA && keyVisible(S.sel); selLbl.classList.toggle('hide', !ok); if (ok) act.push(selA); }
  const check = !S.sel && tick++ % 8 === 0;
  labels.forEach(l => {
    if (!l.el) return;
    const want = !S.sel && S.showCls.has(l.cls) && keyVisible(l.id) && !S.ghost(l.id);
    if (want && check) l.occ = occluded(l);
    const ok = want && !l.occ; l.el.classList.toggle('hide', !ok); if (ok) act.push(l);
  });
  const pts = act.map(l => {
    v.copy(l.p); l.obj.localToWorld(v);
    if (cutDef) { const d = cutPlane.distanceToPoint(v); if (d < 0) v.addScaledVector(cutPlane.normal, -d); } // keep the anchor on the kept side
    v.project(cam);
    const ax = (v.x + 1) / 2 * W;
    return { l, ax, x: Math.min(W - l.w / 2 - 4, Math.max(l.w / 2 + 4, ax)), y: (1 - v.y) / 2 * H, z: v.z };
  }).sort((a, b) => b.y - a.y);
  for (const p of pts) {
    const l = p.l, lead = l.lead || 14;
    if (p.z > 1 || p.ax < 2 || p.ax > W - 2 || p.y < 2 || p.y > H - 2) { l.el.classList.add('hide'); continue; }
    let shift = 0;
    for (let k = 0; k < 10; k++) {
      const r = [p.x - l.w / 2 - 2, p.y - lead - shift - l.h - 2, p.x + l.w / 2 + 2, p.y - lead - shift];
      if (placed.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) shift += l.h + 3; else { placed.push(r); break; }
    }
    const top = Math.max(4, p.y - lead - shift - l.h);
    l.el.style.setProperty('--lh', Math.max(0, p.y - top - l.h) + 'px');
    l.el.style.setProperty('--lx', (p.ax - p.x).toFixed(1) + 'px');
    l.el.style.transform = `translate(${(p.x - l.w / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
  }
  // floor-plan labels keep clear of the leader labels: when those move, lay the floor-plan labels out again
  const sig = placed.map(r => r.map(Math.round).join(',')).join(';');
  if (sig !== leadSig) { leadSig = sig; leadRects = placed; camDirty = true; }
  requestAnimationFrame(frame);
}
function resize() {
  const W = fig.clientWidth, H = fig.clientHeight; if (!W || !H) return;
  renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); applyOffset(); camDirty = true;
  if (S.onResize) S.onResize();
}

/* ---------- Boot ---------- */
export function init(figEl) {
  fig = figEl;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true, logarithmicDepthBuffer: true }); renderer.localClippingEnabled = true; }
  catch (e) { return false; }
  scene3 = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.1, 5000);
  root = new THREE.Group(); scene3.add(root); capRoot = new THREE.Group(); scene3.add(capRoot);
  scene3.add(new THREE.HemisphereLight(0xe8eef6, 0x1a2230, 0.55));
  const d1 = new THREE.DirectionalLight(0xffffff, 0.62); d1.position.set(25, 50, 30); scene3.add(d1);
  const d2 = new THREE.DirectionalLight(0xbfd2ff, 0.3); d2.position.set(-30, 15, -25); scene3.add(d2);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  fig.prepend(renderer.domElement);
  fpl = document.createElement('div'); fpl.id = 'fpl'; lay = document.createElement('div'); lay.id = 'labels'; fig.append(fpl, lay);
  selLbl = document.createElement('div'); selLbl.className = 'lbl sel hide';
  tag = document.createElement('div'); tag.className = 'tag'; tag.hidden = true;
  lay.addEventListener('click', e => { const b = e.target.closest('button.lbl'); if (b) S.onPick(b.dataset.id, null); });
  ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.zoomSpeed = 1.6; ctl.screenSpacePanning = false; applyBounds(null);
  ctl.addEventListener('start', () => { camAnim && applyBounds(camAnim.b); camAnim = null; userMoved = true; });
  new ResizeObserver(resize).observe(fig);
  // Tap to select, ignoring drags and pinches. Hover (mouse only) shows one name tag at the pointer.
  const el = renderer.domElement, downs = new Map(); let tap = null;
  el.addEventListener('pointerdown', e => {
    downs.set(e.pointerId, 1);
    tap = downs.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
    hoverPt = null; hoverDirty = true;
  });
  el.addEventListener('pointermove', e => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > (e.pointerType === 'mouse' ? 5 : 10)) tap = null;
    if (e.pointerType === 'mouse' && !e.buttons) { hoverPt = [e.clientX, e.clientY]; hoverDirty = true; }
  });
  el.addEventListener('pointerleave', () => { hoverPt = null; hoverDirty = true; });
  el.addEventListener('pointercancel', e => { downs.delete(e.pointerId); tap = null; });
  el.addEventListener('pointerup', e => {
    downs.delete(e.pointerId);
    if (!tap || tap.id !== e.pointerId || e.button > 0) { tap = null; return; }
    tap = null;
    const h = pick(e.clientX, e.clientY);
    S.onPick(h ? h.id : null, h ? { obj: h.obj, p: h.p } : null);
    if (e.pointerType === 'mouse') { hoverPt = [e.clientX, e.clientY]; hoverDirty = true; }
  });
  // The wheel zooms inside the limits of the stop. If it keeps turning at a limit, that is a step to the next stop, in or out.
  // This handler owns the wheel (OrbitControls never sees it), so a mouse wheel, a two-finger trackpad swipe and a trackpad
  // pinch (a wheel event with ctrlKey) all zoom by how far they move, not by how many events they send.
  // Events less than 220 ms apart are one gesture. A gesture steps at most one stop, and after a step the rest of the
  // gesture is ignored, so the long momentum tail of a trackpad swipe cannot step a second time.
  // A gesture that starts at the limit steps after a short push. A gesture that reaches the limit on the way needs a
  // longer push, so one fast swipe does not zoom in and also jump to the next stop.
  const WK = 0.0012, PINCH = 8, GAP = 220, PUSH_AT = 160, PUSH_ON_WAY = 520;
  let gT = 0, gLock = false, gOver = 0, gStart = null;
  const onFig = t => t && t.closest && t.closest('canvas, #labels, #fpl'); // tool panels on the figure keep their own scroll
  fig.addEventListener('wheel', e => {
    if (!onFig(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    zoomBy(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1) * (e.ctrlKey ? PINCH : 1), e.clientX, e.clientY);
  }, { capture: true, passive: false });
  // Safari on a Mac sends a trackpad pinch as gesture events, not as wheel events.
  let gScale = 1;
  fig.addEventListener('gesturestart', e => { if (onFig(e.target)) { e.preventDefault(); gScale = 1; } });
  fig.addEventListener('gesturechange', e => {
    if (!onFig(e.target)) return;
    e.preventDefault();
    const r = e.scale / gScale; gScale = e.scale;
    if (r > 0) zoomBy(-Math.log(r) / WK, e.clientX, e.clientY);
  });
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  function pointAt(x, y) {
    const h = pick(x, y);
    if (h && h.obj) return h.obj.localToWorld(new THREE.Vector3().copy(h.p));
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: -((y - r.top) / r.height) * 2 + 1 }, cam);
    plane.set(new THREE.Vector3(0, 1, 0), -ctl.target.y);
    return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null;
  }
  function zoomBy(dy, x, y) {
    const now = performance.now();
    if (now - gT > GAP) { gLock = false; gOver = 0; gStart = null; }
    gT = now;
    if (gLock || !dy) return;
    if (camAnim) { applyBounds(camAnim.b); camAnim = null; }
    const dir = dy < 0 ? 'in' : 'out';
    const off = v.copy(cam.position).sub(ctl.target), d = off.length();
    const atLim = dir === 'in' ? d <= ctl.minDistance * 1.01 : d >= ctl.maxDistance * 0.99;
    if (gStart === null || gStart.dir !== dir) gStart = { dir, at: atLim };
    if (!atLim) {
      gOver = 0;
      const nd = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, d * Math.exp(dy * WK))), f = nd / d;
      // Zoom toward the point under the pointer: the camera and its target both close in on it.
      const P = pointAt(x, y);
      if (P) { cam.position.sub(P).multiplyScalar(f).add(P); ctl.target.sub(P).multiplyScalar(f).add(P); }
      else cam.position.copy(ctl.target).add(off.multiplyScalar(f));
      ctl.update(); clampTarget(); camDirty = true; userMoved = true;
      return;
    }
    gOver += Math.abs(dy);
    if (gOver < (gStart.at ? PUSH_AT : PUSH_ON_WAY)) return;
    gOver = 0;
    const h = dir === 'in' ? pick(x, y) : null;
    if (S.onPush(dir, h ? h.id : null)) gLock = true;
  }
  resize(); requestAnimationFrame(frame);
  return true;
}
