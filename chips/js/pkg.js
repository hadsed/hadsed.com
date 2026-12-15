// Builds a package scene from a chip file's geometry: carrier, dies, floor plan blocks, HBM stacks with their
// PHYs and interposer wires, and token links. See README.md, "Add a chip", for the fields.
import { C, BH, TB, SIDE, T_INT, T_C4, box, pins, seq, cross, lab, block, hatch, setLV, getRoot } from './engine.js';
import { GEN, PV, sp, PTA, PY, carrier } from './hbm.js';

export const PHY_SET = 0.3, PHY_D = 1.2, MC_GAP = 0.1; // die-side PHY strip on the floor plans: setback and depth (approximate)
const FACE = { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] };

// Rect helpers for chip files. A rect is { cx, cz, w, d } in package mm, x to the right, z toward the viewer (down on a top view).
export const R = (x0, z0, w, d) => ({ cx: x0 + w / 2, cz: z0 + d / 2, w, d });
export const union = (...rs) => { const x0 = Math.min(...rs.map(r => r.cx - r.w / 2)), x1 = Math.max(...rs.map(r => r.cx + r.w / 2)), z0 = Math.min(...rs.map(r => r.cz - r.d / 2)), z1 = Math.max(...rs.map(r => r.cz + r.d / 2)); return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }; };
export const grow = (r, m) => ({ cx: r.cx, cz: r.cz, w: r.w + 2 * m, d: r.d + 2 * m });

export function buildPackage(geo) {
  const root = getRoot(), upOf = {}, dies = {}; setLV(0);
  for (const p of geo.packages) carrier(root, p.sub.w, p.sub.d, p.interp.w, p.interp.d, p.cx || 0, p.cz || 0, p.zc, p.xc);
  // Dies: sparse bumps, a glass body. Floor plan blocks go on the bottom face.
  for (const d of geo.dies) {
    const y0 = sp(BH + (d.lift || 0));
    if (!d.lift) pins(root, 'bbump', C.bump, 0.25, sp(BH), cross(seq(d.cx - d.w / 2 + 1, d.cx + d.w / 2 - 1, Math.max(3, Math.round(d.w / 3)), d.xc), seq(d.cz - d.d / 2 + 1, d.cz + d.d / 2 - 1, Math.max(3, Math.round(d.d / 3)), d.zc)), 0);
    box(root, d.key, d.color, d.w, sp(d.h), d.d, d.cx, y0, d.cz, { glass: d.glass || 0.5, part: d.part });
    dies[d.key] = Object.assign({ y0 }, d);
    if (d.up) upOf[d.key] = d.up;
    if (d.lab) lab(d.key, root, d.lab[0], y0 + sp(d.h), d.lab[1], d.lab[2] || 'pk');
  }
  // Floor plan blocks. A deeper block sits a hair above its parent, so it covers it from above.
  for (const b of geo.blocks) addBlock(root, b, dies);
  // HBM stacks
  let first = true;
  for (const s of geo.stacks) {
    const g = GEN[s.gen], f = FACE[s.face], ax = f[0] !== 0, die = dies[s.die];
    const w = ax ? g.dx : g.dz, d = ax ? g.dz : g.dx, perp = g.dx, H = g.H, yb = sp(BH);
    const ek = 'edge:' + s.key;
    for (const k of ['', '.b', '.phy', '.phyx', '.w']) upOf[s.key + k] = ek;
    pins(root, 'bbump', C.bump, 0.25, sp(BH), cross(seq(s.cx - w / 2 + 1, s.cx + w / 2 - 1, 5, s.xc), seq(s.cz - d / 2 + 1, s.cz + d / 2 - 1, 5, s.zc)), 0);
    box(root, s.key + '.b', C.base, w, sp(TB), d, s.cx, yb, s.cz, { glass: 0.5, part: 'base', gkMin: 0.3 });
    const body = box(root, s.key, s.on ? C.dram : C.off, w - 2 * SIDE, sp(H - TB), d - 2 * SIDE, s.cx, yb + sp(TB), s.cz, { glass: s.on ? 0.5 : 0.35, part: 'stack', gkMin: 0.5 });
    if (!s.on) hatch(body, 3);
    // PHY on the bottom face of the base die, 1.5 mm in from the edge that faces the compute die
    const off = perp / 2 - (g.chDepth - g.phyX) - g.phyX / 2, px = s.cx + f[0] * off, pz = s.cz + f[1] * off;
    const phy = box(root, s.key + '.phy', s.on ? C.phy : C.off, ax ? g.phyX : g.phyZ, PTA, ax ? g.phyZ : g.phyX, px, PY, pz, { inlay: 1, part: 'phy' });
    // PHY strip on the compute die, at the edge that faces this stack
    const edge = ax ? die.cx - f[0] * die.w / 2 : die.cz - f[1] * die.d / 2;         // coordinate of the facing die edge
    const ec = edge + (ax ? f[0] : f[1]) * (PHY_SET + PHY_D / 2);
    const ex = ax ? ec : s.cx, ez = ax ? s.cz : ec;
    const phyx = box(root, s.key + '.phyx', s.on ? C.phy : C.off, ax ? PHY_D : g.phyZ, PTA, ax ? g.phyZ : PHY_D, ex, die.y0 - sp(BH) + PY, ez, { inlay: 1, part: 'phyx' });
    if (!s.on) { hatch(phy, 3); hatch(phyx, 3); }
    // Wires in the interposer's top layer, from under one PHY to under the other. Not drawn for a site that is not used.
    if (s.on) {
      const n = 13, len = Math.abs(ax ? ex - px : ez - pz), mx = (px + ex) / 2, mz = (pz + ez) / 2;
      for (let i = 0; i < n; i++) {
        const o = -3.6 + 7.2 * i / (n - 1);
        box(root, s.key + '.w', C.phy, ax ? len : 0.12, 0.06, ax ? 0.12 : len, mx + (ax ? 0 : o), sp(-0.03) + 0.03, mz + (ax ? o : 0), { emissive: 0x4a3a0a, inlay: 1, part: 'wires', noedge: 1 });
      }
      if (first) {
        lab(s.key, root, s.cx, yb + sp(H), s.cz, 'pk'); lab(s.key + '.phy', root, px, PY + PTA, pz, 'phy');
        lab(s.key + '.phyx', root, ex, PY + PTA, ez, 'phy'); lab(s.key + '.w', root, mx + (ax ? 0 : 3.6), 0, mz + (ax ? 3.6 : 0), 'phy');
        first = false;
      }
    }
    // The edge group: the stack, both PHYs, the wires and the controllers behind. A stop can focus on it.
    const reach = 4.6, o0 = -perp / 2 - 0.6, o1 = perp / 2 + Math.abs(edge - (ax ? s.cx : s.cz)) - perp / 2 + reach;
    const mid = (o0 + o1) / 2, span = o1 - o0, along = g.dz + 1.6;
    block(root, { key: ek, part: 'edge', nomesh: true, stop: geo.edgeStop || 'edge', parent: s.parent || die.up, depth: 0, n: s.n, on: s.on,
      cx: s.cx + f[0] * mid, cz: s.cz + f[1] * mid, w: ax ? span : along, d: ax ? along : span }, 0, 0);
  }
  // Token links: thin bars in the interposer wiring layer ('rdl'), on a die's bottom face (a die key) or on the board.
  for (const t of geo.tokens || []) {
    const y = t.at === 'rdl' ? sp(-0.03) + 0.03 : t.at === 'board' ? t.y : dies[t.at].y0 - sp(BH) + PY;
    for (const r of t.rects) box(root, t.key, t.color || C.mc, r.w, t.at === 'rdl' ? 0.06 : t.at === 'board' ? 0.1 : PTA, r.d, r.cx, y, r.cz, { inlay: 1, part: t.part, noedge: t.at === 'rdl' });
    if (t.up) upOf[t.key] = t.up;
    if (t.lab) lab(t.key, root, t.lab[0], y + 0.06, t.lab[1], t.lab[2] || 'pk');
  }
  for (const l of geo.labels || []) lab(l[0], root, l[1], sp(l[2]), l[3], l[4] || 'pk');
  if (geo.extra) geo.extra({ root, upOf, dies });
  return { upOf, dies };
}

export function addBlock(root, b, dies) {
  const die = b.die ? dies[b.die] : null, lvl = b.depth || 0;
  const base = die ? die.y0 - sp(BH) + PY : PY;
  const y = lvl === 0 ? base : base + PTA + 0.012 * (lvl - 1), t = lvl === 0 ? PTA : 0.012;
  return block(root, b, y, t);
}
