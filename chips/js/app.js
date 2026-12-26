// The explorer page: chip switcher, zoom stops, click to zoom or explain, the panel, the guided path, deep links.
import * as E from './engine.js';
import { GEN, PARTS, ST, A, buildStack } from './hbm.js';
import { buildPackage, addBlock, grow } from './pkg.js';
import { CHIPS, CHIP_ORDER } from './chips/index.js';

const $ = s => document.querySelector(s), S = E.S;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PEEL = { all: 3, core: 2, base: 1, interp: 0 };

const st = { chip: null, stop: null, focus: null, gen: null, ex: 0, cut: 'off', layer: 'all', pl: 'all', cam: 'iso', tour: -1, guide: 0 };
let chip = null, built = null, sceneKind = null, sceneGen = null, detailOf = [], lastFocus = {}, lastPkg = null, mute = false, cutsNow = {};

/* ---------- Blocks and the stop tree ---------- */
const B = k => (k ? E.blockOf(k) : null);
const upB = b => (b && b.parent ? B(b.parent) : null);
const isDesc = (b, fk) => { for (; b; b = upB(b)) if (b.key === fk) return true; return false; };
// A key's own block, or the block a plain mesh belongs to (a die body, a stack), then its ancestors.
function chainOf(key) { const out = []; for (let b = B(key) || B(built && built.upOf && built.upOf[key]); b; b = upB(b)) out.push(b); return out; }
const SD = id => chip.stops[id];
// The HBM generation as this chip uses it: a chip file can override rows and their status tags (genOver), because what is a vendor number for one chip is derived or a stand-in for another.
const genOf = () => Object.assign({}, GEN[st.gen], chip.genOver && chip.genOver[st.gen]);
const isStack = id => SD(id).scene === 'stack';
const kidsOf = id => chip.order.filter(k => SD(k).parent === id);
// The ancestor of a focus block that belongs to a given stop.
function focusAt(stopId, focus) { const sd = SD(stopId); if (!sd.multi) return sd.focus || null; const b = chainOf(focus).find(b => b.stop === stopId); return b ? b.key : null; }
function path() { // [stopId, focusKey] from the first stop down to the current one
  const out = []; let f = isStack(st.stop) ? (lastPkg && lastPkg.focus) : st.focus;
  for (let id = st.stop; id; id = SD(id).parent) out.unshift([id, isStack(id) ? null : focusAt(id, f)]);
  return out;
}
function scopeBlocks(stopId, within) { return E.blocks().filter(b => b.stop === stopId && (!within || isDesc(b, within))).sort((x, y) => x.key.localeCompare(y.key, undefined, { numeric: true })); }
function defaultFocus(stopId, within) {
  const l = lastFocus[stopId], lb = B(l);
  if (lb && lb.stop === stopId && (!within || isDesc(lb, within))) return l;
  const c = scopeBlocks(stopId, within)[0] || scopeBlocks(stopId)[0];
  return c ? c.key : null;
}
// Where a click on a key leads from the current stop: one stop deeper, a neighbour at this stop, or nowhere.
function navTarget(key) {
  if (S.scene !== 'pkg') return null;
  const ch = chainOf(key), f = st.focus;
  const deeper = ch.filter(b => b.stop && SD(b.stop) && SD(b.stop).parent === st.stop && (!f || isDesc(b, f))).pop();
  if (deeper && deeper.key !== f) return { stop: deeper.stop, focus: deeper.key, how: 'in' };
  const sib = ch.find(b => b.stop === st.stop && b.key !== f);
  if (sib && SD(st.stop).multi) return { stop: sib.stop, focus: sib.key, how: 'side' };
  return null;
}
function siblings() {
  if (isStack(st.stop) || !SD(st.stop).multi) return [];
  const p = path(), up = p.length > 1 ? p[p.length - 2][1] : null;
  return scopeBlocks(st.stop, up).sort((x, y) => x.key.localeCompare(y.key, undefined, { numeric: true }));
}

/* ---------- Names and explanations ---------- */
const partFor = key => (key.startsWith('part:') ? key.slice(5) : E.partOf(key));
const P = part => (S.scene === 'stack' ? PARTS[part] || chip.parts[part] : chip.parts[part] || PARTS[part]);
S.nameOf = key => {
  if (!chip) return key;
  if (key.startsWith('part:')) { const p = P(key.slice(5)); return p ? p.n : key; }
  if (S.scene === 'stack') return PARTS[key] ? PARTS[key].n : key;
  const p = P(E.partOf(key));
  return chip.nameOf(key, B(key)) || (p ? p.n : key);
};
const crumbName = (stopId, key) => (key && chip.crumb && chip.crumb(key, B(key))) || SD(stopId).name;

/* ---------- Scene ---------- */
function buildScene(kind) {
  E.clear(); S.scene = kind; S.alias = {}; detailOf = [];
  if (kind === 'stack') { built = buildStack(GEN[st.gen]); cutsNow = built.cuts; sceneGen = st.gen; }
  else { const geo = chip.geometry(); built = buildPackage(geo); built.geo = geo; cutsNow = geo.cut ? { on: geo.cut } : {}; }
  E.finalize(cutsNow); sceneKind = kind;
  S.ex = S.exT = kind === 'stack' ? st.ex : 0;
}
function setGhost() {
  const on = S.scene === 'pkg' && chip.ghost && st.pl !== 'all';
  S.ghost = on ? key => !!chip.ghost && chip.ghost(st.pl, key, E.partOf(key)) : () => false;
}
function poseOf() {
  const sd = SD(st.stop);
  if (sd.scene === 'stack') {
    const bounds = { rect: built.box, dMin: 9, dMax: 80, polMax: Math.PI * 0.49, yMin: -2, yMax: 9 };
    if (st.cam === 'iso') return [E.poseFor({ kind: 'fixed', pos: built.pos, tgt: built.tgt }), bounds];
    const dir = { front: [0, 0.16, 1], side: [-1, 0.16, 0], top: [0, 1, 0.03] }[st.cam];
    const r = st.cam === 'top' ? built.box : { cx: built.box.cx, cz: 0, w: built.box.w, d: built.box.d };
    return [E.poseFor({ kind: 'iso', rect: r, h: st.ex ? 12 : 5, dir, margin: 1.08 }), bounds];
  }
  const pk = built.geo.packages, top = sd.kind === 'top';
  // An angled stop on a chip with one package frames the whole substrate.
  // A stop may frame only a piece of its focus block (`frame`), for a block far wider than the view is. The whole block stays in reach by pan and zoom.
  const whole = sd.frame && st.focus && B(st.focus) ? B(st.focus) : null;
  const rect = !top && !sd.multi && pk.length === 1 ? { cx: pk[0].cx || 0, cz: pk[0].cz || 0, w: pk[0].sub.w, d: pk[0].sub.d } : whole ? sd.frame(whole) : sd.rect || B(st.focus);
  const fm = top && st.focus ? E.meshes(st.focus)[0] : null, fb = top && st.focus ? B(st.focus) : null, fd = fb && fb.die && built.dies[fb.die];
  const y = fm ? fm.position.y : fd ? fd.y0 : 0; // a block on a raised die sits higher. A group with no tile of its own takes the height of its die
  const pose = E.poseFor({ kind: sd.kind, rect, y, h: sd.h || 0, dir: sd.dir, margin: sd.margin || (top ? 1.12 : 1.08) });
  const lim = whole || rect, m = Math.max(lim.w, lim.d);
  const far = whole ? E.poseFor({ kind: sd.kind, rect: whole, y, h: sd.h || 0, dir: sd.dir, margin: sd.margin || 1.12 }).dist : pose.dist;
  return [pose, top
    ? { rect: grow(lim, m * 0.1), dMin: pose.dist * 0.55, dMax: far * 1.15, polMax: 0.8, az: 0.8, yMin: y - 1, yMax: y + 1, pan: true }
    : { rect, dMin: pose.dist * 0.5, dMax: pose.dist * 1.2, polMax: Math.PI * 0.49, yMin: -2, yMax: 6 }];
}
// The units whose insides are built right now, outermost first. A key names its place: 'd37/c5' is unit c5 inside unit d37.
// Keeps the details that lead to `focus`, drops the rest, and builds the missing ones. `self` says whether the focus itself has insides to build.
function setDetail(focus, self) {
  const want = [], parts = focus ? focus.split('/') : [];
  for (let i = 1; i <= parts.length; i++) want.push(parts.slice(0, i).join('/'));
  if (!self) want.pop();
  while (detailOf.length && detailOf[detailOf.length - 1] !== want[detailOf.length - 1]) E.dropPrefix(detailOf.pop() + '/');
  for (let i = detailOf.length; i < want.length; i++) {
    const b = B(want[i]), bs = b && chip.detail && chip.detail(b);
    if (!bs) break;
    bs.forEach(x => addBlock(E.getRoot(), x, built.dies)); E.finalize(cutsNow); detailOf.push(want[i]);
  }
}
function frameStop(instant) { const [pose, bounds] = poseOf(); E.goTo(pose, bounds, instant); }

// Go to a stop. o: { instant, cut, ex, layer, pl, sel, rebuild, keepTour }
function go(stopId, focus, o) {
  o = o || {}; const sd = SD(stopId); if (!sd) return;
  const kind = sd.scene === 'stack' ? 'stack' : 'pkg';
  if (kind === 'stack' && st.stop && !isStack(st.stop)) lastPkg = { stop: st.stop, focus: st.focus };
  if (!o.keepTour && st.tour >= 0) { st.tour = -1; }
  E.select(null);
  const fresh = sceneKind !== kind || (kind === 'stack' && sceneGen !== st.gen) || o.rebuild;
  // A change of scene (package to stack and back) fades the model out, builds, and fades the new one in while the camera eases closer.
  if (fresh && sceneKind && !o.instant && !o.veiled && !reduceMo) {
    $('#veil').classList.add('on'); clearTimeout(go.t);
    go.t = setTimeout(() => go(stopId, focus, Object.assign({}, o, { veiled: true, keepTour: true })), 190);
    return;
  }
  st.ex = 0; // the exploded view is gone: stacks are always assembled
  if (fresh) buildScene(kind);
  if (kind === 'pkg') {
    if (sd.multi) {
      // A unit inside a unit that is built on demand (a key like 'd37/c5'): build what is around it first, so the unit exists.
      const pd = sd.parent && SD(sd.parent), nested = pd && pd.detail && pd.multi && !isStack(sd.parent);
      if (nested) setDetail(focus && focus.includes('/') ? focus.slice(0, focus.lastIndexOf('/')) : (st.focus && st.stop && !isStack(st.stop) && focusAt(sd.parent, st.focus)) || defaultFocus(sd.parent), true);
      const fb = B(focus); if (!fb || fb.stop !== stopId) focus = defaultFocus(stopId, nested ? detailOf[detailOf.length - 1] : sd.parent && st.focus && st.stop && !isStack(st.stop) ? focusAt(sd.parent, st.focus) : null);
    }
    else focus = sd.focus || null;
    if (focus) lastFocus[stopId] = focus;
    setDetail(focus, !!sd.detail);
  } else focus = null;
  st.stop = stopId; st.focus = focus; S.stop = stopId;
  const top = kind === 'pkg' && sd.kind === 'top';
  S.glassT = top ? 0.2 : 1; S.dimT = top ? 0.45 : 0.8; S.fpDepthT = top ? 99 : 0;
  if (fresh || o.instant) { S.glassK = S.glassT; S.dimK = S.dimT; S.fpDepth = S.fpDepthT; }
  S.showCls = new Set(kind === 'stack' ? ['phy'] : sd.labels || []);
  st.pl = o.pl || sd.layer || 'all'; setGhost();
  st.layer = kind === 'stack' ? (o.layer || 'all') : 'all'; S.peel = PEEL[st.layer];
  st.cut = o.cut && cutsNow[o.cut] && !top ? o.cut : 'off';
  st.cam = kind === 'stack' && st.cut !== 'off' ? (cutsNow[st.cut].axis === 'z' ? 'front' : 'side') : 'iso';
  S.exT = kind === 'stack' ? st.ex : 0;
  E.focusRim(kind === 'pkg' && sd.multi ? focus : null);
  E.applyVis(); E.setCut(st.cut === 'off' ? null : st.cut, fresh || o.instant);
  frameStop(o.instant || fresh);
  if (o.veiled) { E.backOff(1.14); frameStop(false); requestAnimationFrame(() => $('#veil').classList.remove('on')); }
  if (o.sel) pickKey(o.sel, true);
  render(); writeHash();
}
function back() {
  if (isStack(st.stop) && lastPkg && SD(lastPkg.stop)) return go(lastPkg.stop, lastPkg.focus);
  const up = SD(st.stop).parent; if (!up) return;
  go(up, isStack(st.stop) ? null : focusAt(up, st.focus));
}
function deeper() {
  const t = S.sel && navTarget(S.sel); if (t && t.how === 'in') return go(t.stop, t.focus);
  const k = kidsOf(st.stop)[0]; if (k) go(k, isStack(k) ? null : defaultFocus(k, st.focus));
}
function step(d) { const s = siblings(), i = s.findIndex(b => b.key === st.focus); if (s.length > 1 && i >= 0) go(st.stop, s[(i + d + s.length) % s.length].key); }

/* ---------- Selection ---------- */
function pickKey(key, quiet) {
  if (key && key.startsWith('part:')) {
    const part = key.slice(5), f = st.focus;
    let keys = E.allKeys().filter(k => E.partOf(k) === part);
    if (f && S.scene === 'pkg') { const inside = keys.filter(k => { const b = B(k); return !b || isDesc(b, f); }); if (inside.length) keys = inside; }
    if (!keys.length) { const b = E.blocks().find(b => b.part === part); if (b) keys = [b.key]; }
    if (!keys.length) return;
    if (keys.length === 1) key = keys[0]; else S.alias[key] = keys;
  }
  E.select(key && !(S.sel === key && !quiet) ? key : null);
  info(); listState(); writeHash();
}
S.onPick = (id, anchor) => {
  if (!id) { E.select(null); info(); listState(); return; }
  inspOpen(true, 'content'); // a picked part shows its explanation
  if (S.scene === 'pkg') {
    const t = navTarget(id);
    if (t) { go(t.stop, t.focus, { keepTour: false }); if (!B(id) && E.meshes(id).length) { E.select(id); info(); listState(); } return; }
  }
  E.select(S.sel === id ? null : id, anchor); info(); listState();
};
S.actOf = id => {
  if (S.scene !== 'pkg') return ['', coarse ? '' : 'Click to read'];
  const t = navTarget(id);
  return t && t.how === 'in' ? ['in', 'Click to zoom in'] : t ? ['in', 'Click to go to ' + crumbName(t.stop, t.focus)] : ['', S.sel === id ? 'Click to clear' : 'Click to read'];
};
S.onPush = (dir, id) => {
  if (dir === 'out') { if (!isStack(st.stop) && !SD(st.stop).parent) return false; back(); return true; }
  const t = id && S.scene === 'pkg' ? navTarget(id) : null;
  if (!t || t.how !== 'in') return false;
  go(t.stop, t.focus); return true;
};
S.onResize = () => { if (st.stop && !E.didMove()) frameStop(true); };

/* ---------- Panel ---------- */
const dlRow = r => `<dt>${r[0]}</dt><dd>${r[1]}${ST[r[2]] || ''}</dd>`;
// The first four numbers show. The rest open on demand.
const DL_TOP = 4;
function dl(rows) {
  if (!rows || !rows.length) return '';
  if (rows.length <= DL_TOP + 1) return '<dl>' + rows.map(dlRow).join('') + '</dl>';
  const n = rows.length - DL_TOP;
  return '<dl>' + rows.slice(0, DL_TOP).map(dlRow).join('') + '</dl>' +
    `<details data-more="nums"${moreOpen.nums ? ' open' : ''}><summary><span class="closed">${n} more numbers</span><span class="opened">Fewer numbers</span></summary><dl>${rows.slice(DL_TOP).map(dlRow).join('')}</dl></details>`;
}
// Short summary first: the first sentence or two of a text. The rest opens on demand. Nothing is dropped.
const moreOpen = { text: false, nums: false };
function splitLead(t) {
  const re = /[.?!]["”)]?\s+(?=[A-Z"“(])/g; let m, cut = -1;
  while ((m = re.exec(t))) {
    const i = m.index, head = t.slice(0, i);
    if (t.lastIndexOf('<', i) > t.lastIndexOf('>', i)) continue;                                  // inside a tag
    if ((head.match(/<a\b/g) || []).length > (head.match(/<\/a>/g) || []).length) continue;        // inside a link
    if ((head.match(/"/g) || []).length % 2 && !m[0].includes('"')) continue;                      // inside a quote
    if (/\b(Fig|Figs|No|vs|approx|incl)$/.test(head)) continue;
    const end = i + m[0].trimEnd().length;
    if (cut > 0 && end > 210) break;
    cut = end; if (end >= 95) break;
  }
  if (cut < 0 || t.length - cut < 110) return [t, '']; // a short rest is not worth a click
  return [t.slice(0, cut), t.slice(cut).trim()];
}
function textHtml(t) {
  const [lead, rest] = splitLead(t);
  return `<p class="lead">${lead}</p>` + (rest ? `<details data-more="text"${moreOpen.text ? ' open' : ''}><summary><span class="closed">Read more</span><span class="opened">Read less</span></summary><p>${rest}</p></details>` : '');
}
function srcLine(p) {
  if (!p.s) return '';
  const s = Array.isArray(p.s) ? p.s.map(x => A(x[1], x[0])).join(', ') : p.s + '. Links on the <a href="sources.html">sources page</a>';
  return `<p class="src">Source: ${s}${p.f ? '. Figure: ' + p.f : ''}.</p>`;
}
// The inspector at the right: Content (title, text, actions), Data (numbers and source), Legend (parts in view).
// A change of subject crossfades, so the pane never jumps from one text to the next.
let infoSig = '';
function drawer(title, left, right) {
  const sig = title + left + right; if (sig === infoSig) return; infoSig = sig;
  const t = $('#drtitle'), b = $('#info'), d = $('#data'), put = () => {
    t.innerHTML = title; b.innerHTML = left; d.innerHTML = right || '<p class="empty">No numbers for this view.</p>';
    $('#datan').textContent = (right.match(/<dt>/g) || []).length || '';
    $('.in-body').scrollTop = 0; bindActs(); bindMore(); [t, b, d].forEach(x => x.classList.remove('swap'));
  };
  if (reduceMo || !t.innerHTML) return put();
  [t, b, d].forEach(x => x.classList.add('swap')); clearTimeout(drawer.t); drawer.t = setTimeout(put, 120);
}
function info() {
  const g = genOf(), sd = SD(st.stop);
  const key = S.sel || (S.scene === 'pkg' ? st.focus : null);
  let part = key ? partFor(key) : sd.part, p = part && P(part);
  if (!p && S.scene === 'stack') {
    const rows = [...PARTS.core.k({ g }).slice(0, 3), PARTS.base.k({ g })[0], PARTS.mold.k({ g })[0]];
    return drawer(`<p class="kind">${esc(chip.name)} · stack view</p><h3>${g.name}</h3>`, textHtml(`One HBM (high bandwidth memory) stack next to the edge of the processor die. ${chip.genNote || ''}`) + `<p class="how">${coarse ? 'Tap' : 'Click'} a part to see where it sits. Use Section and Layers to look inside.</p>`, dl(rows));
  }
  if (!p) return drawer(`<h3>${esc(key ? S.nameOf(key) : sd.name)}</h3>`, '<p class="how">No explanation is written for this part yet.</p>' + acts(key), '');
  const blk = key && !key.startsWith('part:') ? B(key) || B(built.upOf && built.upOf[key]) : null;
  const name = key ? S.nameOf(key) : p.n, many = key && S.alias[key] && key.startsWith('part:') ? S.alias[key].length : 0;
  let left = '';
  if (name !== p.n) left += `<p class="what">${esc(p.n)}</p>`;
  if (many) left += `<p class="what">${many} highlighted in this view</p>`;
  left += textHtml(p.t) + acts(key);
  drawer(`<h3>${esc(name)}</h3><p class="kind${S.sel ? ' on' : ''}">${S.sel ? 'Selected · ' : ''}${esc(sd.name)}</p>`, left, dl(p.k ? p.k({ g, chip, scene: S.scene, block: blk }) : []) + srcLine(p));
}
// An opened section stays open from part to part, until it is closed again.
function bindMore() { $('.in-body').querySelectorAll('details[data-more]').forEach(d => d.addEventListener('toggle', () => { moreOpen[d.dataset.more] = d.open; })); }
function acts(key) {
  let h = '<div class="acts">';
  const t = key && S.sel ? navTarget(key) : null, part = key ? partFor(key) : null;
  if (t && t.how === 'in') h += `<button class="ui-btn glow" type="button" data-act="in"><svg class="ico" aria-hidden="true"><use href="#i-zoom"/></svg>Zoom into ${esc(crumbName(t.stop, t.focus))}</button>`;
  if (S.scene === 'pkg' && chip.stops.stack && STACK_VIEW[part]) h += '<button class="ui-btn' + (t ? '' : ' glow') + '" type="button" data-act="stack"><svg class="ico" aria-hidden="true"><use href="#i-layers"/></svg>See it in the stack view</button>';
  if (S.sel) h += '<button class="ui-btn" type="button" data-act="clear"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg>Clear selection</button>';
  return h + '</div>';
}
// "See it in the stack view": the stack view opens on the same thing, with it lit, cut where it shows best.
const STACK_VIEW = { stack: {}, edge: { cut: 'phy' }, phy: { sel: 'phy', cut: 'phy' }, phyx: { sel: 'phyx', cut: 'phy' }, wires: { sel: 'wires', cut: 'phy' },
  base: { sel: 'base', layer: 'base' }, tsv: { sel: 'tsv', cut: 'tsv' }, core: { sel: 'core' } };
function openStack(part) { const v = STACK_VIEW[part] || {}; go('stack', null, { cut: v.cut, layer: v.layer, sel: v.sel, ex: 0 }); }
function bindActs() {
  $('.in-body').querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'clear') pickKey(null);
    else if (a === 'stack') openStack(partFor(S.sel || st.focus || ''));
    else { const t = navTarget(S.sel); if (t) go(t.stop, t.focus); }
  });
}
// Parts in this view. A pick lights every one of that part.
function partsList() {
  const seen = [], add = (part, key) => { if (part && P(part) && !seen.some(s => s[0] === part)) seen.push([part, key]); };
  if (S.scene === 'stack') E.leaderKeys().forEach(k => add(k, k));
  else {
    const f = st.focus, sd = SD(st.stop);
    E.blocks().forEach(b => { if (!f || isDesc(b, f)) add(b.part, b.key); });
    if (!f || (sd.labels || []).length || sd.kind !== 'top') E.leaderKeys().forEach(k => add(E.partOf(k), k));
  }
  $('#legn').textContent = Math.min(40, seen.length) || '';
  $('#parts').innerHTML = seen.slice(0, 40).map(([part, key]) =>
    `<button type="button" class="ui-chip" data-part="${esc(part)}" aria-pressed="false" style="--c:${E.colorOf(key)}">${esc(P(part).n)}</button>`).join('');
  listState();
}
function listState() {
  const sp = S.sel ? partFor(S.sel) : null;
  [...$('#parts').children].forEach(b => { const on = b.dataset.part === sp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
$('#parts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const part = b.dataset.part;
  E.setHover(null);
  if (S.sel && partFor(S.sel) === part) return pickKey(null);
  if (S.scene === 'stack') {
    if (!E.keyPeeled(part)) setSeg('layer', 'all');
    if (part === 'mold' && st.ex) setSeg('ex', '0');
    return pickKey(part, true);
  }
  pickKey('part:' + part, true);
});
// Two-way highlight: a key lights its part in the model, and a part under the pointer lights its key.
function partKeys(part) {
  if (S.scene === 'stack') return [part];
  const f = st.focus; let keys = E.allKeys().filter(k => E.partOf(k) === part);
  if (f) { const inside = keys.filter(k => { const b = B(k); return !b || isDesc(b, f); }); if (inside.length) keys = inside; }
  return keys;
}
$('#parts').addEventListener('pointerover', e => {
  const b = e.target.closest('button[data-part]'); if (!b || e.pointerType === 'touch') return;
  const keys = partKeys(b.dataset.part); if (!keys.length) return;
  S.alias['hover:' + b.dataset.part] = keys; E.setHover('hover:' + b.dataset.part); keyHov(b.dataset.part);
});
$('#parts').addEventListener('pointerleave', () => { E.setHover(null); keyHov(null); });
function keyHov(part) { [...$('#parts').children].forEach(b => b.classList.toggle('hov', b.dataset.part === part)); }
S.onHover = id => keyHov(id ? partFor(id) : null);

/* ---------- Stops row: where you are, and where you can go ---------- */
function renderNav() {
  const p = path(), sib = siblings(), i = sib.findIndex(b => b.key === st.focus);
  let h = '';
  p.forEach(([id, f], n) => {
    const cur = n === p.length - 1;
    h += (n ? '<svg class="ico sep" aria-hidden="true"><use href="#i-chev-r"/></svg>' : '') + `<button type="button" class="crumb${cur ? ' cur' : ''}" data-stop="${id}" data-focus="${esc(f || '')}"${cur ? ' aria-current="step"' : ''}>${esc(crumbName(id, f))}</button>`;
  });
  if (sib.length > 1) h += `<span class="sibs"><button type="button" class="ui-icon" data-step="-1" aria-label="Previous ${esc(SD(st.stop).name)}"><svg class="ico" aria-hidden="true"><use href="#i-chev-l"/></svg></button><span>${i + 1} of ${sib.length}</span><button type="button" class="ui-icon" data-step="1" aria-label="Next ${esc(SD(st.stop).name)}"><svg class="ico" aria-hidden="true"><use href="#i-chev-r"/></svg></button></span>`;
  $('#crumbs').innerHTML = h;
  const kids = kidsOf(st.stop);
  $('#kids').innerHTML = kids.length ? '<span class="ui-label">Zoom in to</span>' + kids.map(k => {
    const n = isStack(k) ? 0 : scopeBlocks(k, st.focus).length;
    return `<button type="button" class="ui-btn" data-kid="${k}">${esc(SD(k).name)}${n > 1 ? ` <small aria-label="${n} of them">×${n}</small>` : ''}</button>`;
  }).join('') : '';
  $('#back').disabled = !SD(st.stop).parent;
}
$('#crumbs').addEventListener('click', e => {
  const s = e.target.closest('[data-step]'); if (s) return step(+s.dataset.step);
  const b = e.target.closest('.crumb'); if (!b) return;
  if (b.classList.contains('cur')) return frameStop(false);
  go(b.dataset.stop, b.dataset.focus || null);
});
$('#kids').addEventListener('click', e => { const b = e.target.closest('[data-kid]'); if (b) go(b.dataset.kid, isStack(b.dataset.kid) ? null : defaultFocus(b.dataset.kid, st.focus)); });
$('#back').onclick = back;
$('#reset').onclick = () => { frameStop(false); $('#reset').hidden = true; };
S.onMove = () => { $('#reset').hidden = !E.didMove(); };

/* ---------- Controls that depend on the stop ---------- */
function segHtml(el, name, opts, value) {
  el.dataset.name = name;
  el.innerHTML = opts.map(([v, t, tip, pre]) => `<button value="${v}" aria-pressed="${v === value}"${tip ? ` title="${esc(tip)}"` : ''}>${pre ? `<span class="vd">${esc(pre)}</span> ` : ''}${esc(t)}</button>`).join('');
  mute = true; if (window.ui) window.ui.init(el.parentNode); mute = false;
}
function setSeg(name, value, quiet) {
  const b = document.querySelector(`.ui-seg[data-name="${name}"] > button[value="${value}"]`);
  if (quiet) mute = true;
  if (b && window.ui) b.click(); else if (!quiet) apply(name, value);
  mute = false;
}
function renderTools() {
  const stack = S.scene === 'stack', sd = SD(st.stop), top = sd.kind === 'top';
  const show = (id, on) => { $(id).hidden = !on; };
  show('#f-gen', stack && chip.gens.length > 1); show('#f-cut', stack); show('#f-layer', stack); show('#f-cam', stack);
  show('#f-pcut', !stack && !top && !!cutsNow.on); show('#f-pl', !stack && !!chip.layers);
  if (stack) {
    if (chip.gens.length > 1) segHtml($('#v-gen'), 'gen', chip.gens.map(k => [k, GEN[k].name]), st.gen);
    setSeg('cut', st.cut, true); setSeg('layer', st.layer, true); setSeg('cam', st.cam, true);
  } else {
    setSeg('pcut', st.cut, true);
    if (chip.layers) segHtml($('#v-pl'), 'pl', chip.layers, st.pl);
  }
  viewState();
  dispatchEvent(new Event('resize')); // the kit places its thumbs again
}
function modeText() {
  const a = [], d = st.cut !== 'off' && cutsNow[st.cut], sd = SD(st.stop);
  if (d) a.push(d.txt);
  if (S.scene === 'stack' && st.layer !== 'all') a.push({ core: 'Showing one core die and what is below it', base: 'Showing the base die and what is below it', interp: 'Showing the interposer and what is below it' }[st.layer]);
  if (S.scene === 'pkg' && st.pl !== 'all' && chip.layers) a.push(chip.layers.find(l => l[0] === st.pl)[1] + ' in full colour, the rest faded');
  $('#mode').textContent = a.join(' · ');
  const kind = S.scene === 'stack' ? 'stack' : sd.kind === 'top' ? 'top' : 'iso', zoomable = kidsOf(st.stop).length > 0;
  const tap = coarse ? 'Tap' : 'Click', zoom = coarse ? 'Pinch to zoom.' : 'Scroll or pinch to zoom.';
  const turn = coarse ? 'Two fingers turn.' : 'Right-drag turns.';
  const move = kind === 'stack' ? `Drag to pan. ${turn} ${zoom} ${tap} a part to read about it.`
    : `${tap} a block to ${zoomable ? 'zoom in' : 'read about it'}. Drag to pan. ${turn} ${zoom}`;
  $('#hint').textContent = move; $('#hint').classList.toggle('gone', hintSeen.has(kind)); hintKind = kind;
}
const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1).replace(/ · /g, '. ').replace(/\. ([a-z])/g, (m, c) => '. ' + c.toUpperCase());
// The hint of each kind of view shows until the model is first touched in that kind of view.
const coarse = matchMedia('(pointer: coarse)').matches, reduceMo = matchMedia('(prefers-reduced-motion: reduce)').matches;
let hintKind = null, hintSeen = new Set();
try { hintSeen = new Set(JSON.parse(localStorage.getItem('chipx-hints') || '[]')); } catch (e) {}
function hintDone() {
  if (!hintKind || hintSeen.has(hintKind)) return;
  hintSeen.add(hintKind); $('#hint').classList.add('gone');
  try { localStorage.setItem('chipx-hints', JSON.stringify([...hintSeen])); } catch (e) {}
}
function render() { renderNav(); renderTools(); modeText(); info(); partsList(); tourState(); }

function apply(name, value) {
  if (mute) return;
  if (name === 'theme') return setTheme(value);
  if (name === 'chip') return setChip(value);
  if (name === 'gen') { st.gen = value; return go('stack', null, { rebuild: true, keepTour: true }); }
  if (name === 'ex') { st.ex = +value; S.exT = st.ex; if (!E.didMove()) frameStop(false); }
  if (name === 'cut' || name === 'pcut') {
    st.cut = value; E.setCut(value === 'off' ? null : value);
    if (S.scene === 'stack') { st.cam = value === 'off' ? 'iso' : cutsNow[value].axis === 'z' ? 'front' : 'side'; setSeg('cam', st.cam, true); frameStop(false); }
  }
  if (name === 'layer') { st.layer = value; S.peel = PEEL[value]; E.applyVis(); if (S.sel && !E.keyPeeled(S.sel)) pickKey(null); }
  if (name === 'pl') { st.pl = value; setGhost(); E.restyle(); }
  if (name === 'cam') { st.cam = value; frameStop(false); }
  modeText(); writeHash();
}
document.addEventListener('ui:change', e => apply(e.detail.name, e.detail.value));

/* ---------- Guided path: how HBM connects ---------- */
function tourGo(i) {
  const steps = guideSteps(); if (!steps[i]) return;
  if (!tsOpen) setTourOpen(true, true);
  st.tour = i; const s = steps[i], stack = isStack(s.stop);
  go(s.stop, s.focus, { keepTour: true, ex: stack ? (s.ex != null ? s.ex : 0) : undefined, cut: s.cut, layer: s.layer, sel: s.sel });
}
// Guides: each chip has one or more, picked from a list at the top of the Guides panel. A chip file gives `guides`
// ([{ id, name, steps }]) or the older single `tour` with `tourName`.
const guidesOf = c => c.guides || (c.tour ? [{ id: 'main', name: c.tourName || 'How does HBM connect?', steps: c.tour }] : []);
const guideSteps = () => (guidesOf(chip)[st.guide] || { steps: [] }).steps;
const tourName = () => (guidesOf(chip)[st.guide] || {}).name || '';
function guideMenu() {
  const gs = guidesOf(chip), el = $('#guidepick');
  el.innerHTML = `<span class="ui-select"><select id="guidesel" aria-label="Guide">${gs.map((g, n) => `<option value="${n}"${n === st.guide ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select></span>`;
  if (window.ui) window.ui.init(el);
  $('#guidesel').addEventListener('change', e => { st.guide = +e.target.value; st.tour = -1; tourList(); writeHash(); });
}
// The guided path lives in a panel at the left of the model. It folds away; without it you are just exploring.
// The list of steps and the controls at its foot never move: only the text of the current step opens under its title.
function tourList() {
  const steps = guideSteps();
  guideMenu();
  $('#tsteps').innerHTML = steps.map((x, n) => `<li data-n="${n}"><button type="button" data-n="${n}">${esc(x.title)}</button><div class="ts-text"><div><p>${x.text}</p></div></div></li>`).join('');
  $('#tourrail').hidden = !steps.length;
  if (!steps.length) setTourOpen(false);
  tourState();
}
function tourState() {
  const steps = guideSteps(), i = st.tour, on = i >= 0;
  $('#tsteps').querySelectorAll('li').forEach(li => { const n = +li.dataset.n; li.classList.toggle('cur', n === i); li.classList.toggle('done', on && n < i); });
  $('#tcount').textContent = on ? `${i + 1} / ${steps.length}` : `${steps.length} steps`;
  $('#tprev').disabled = !on || i <= 0;
  // One button walks the guide: Start, then Next on each step, then End on the last one.
  $('#tgo').textContent = !on ? 'Start' : i >= steps.length - 1 ? 'End' : 'Next';
  showCur();
}
// Keep the whole current step in view. Its text opens over 0.32 s, so measure again when it has opened (transitionend below).
let curT = 0;
function showCur() {
  clearTimeout(curT);
  fitCur(true); curT = setTimeout(() => fitCur(true), 400);
}
function fitCur(smooth) {
  const cur = $('#tsteps').querySelector('li.cur'), list = $('#tsteps'); if (!cur || $('#tourside').hidden) return;
  const top = cur.offsetTop - list.offsetTop - 8, bot = top + cur.offsetHeight + 16, h = list.clientHeight;
  let y = list.scrollTop;
  if (bot - top > h || top < y) y = top; else if (bot > y + h) y = bot - h;
  if (Math.abs(y - list.scrollTop) > 1) list.scrollTo({ top: Math.max(0, y), behavior: smooth && !reduceMo ? 'smooth' : 'auto' });
}
$('#tsteps').addEventListener('transitionend', e => { if (e.propertyName === 'grid-template-rows' && e.target.closest('li.cur')) fitCur(true); });
function tourEnd() { st.tour = -1; tourState(); writeHash(); }
let tsOpen = false;
function setTourOpen(on, quiet) {
  tsOpen = on; const ts = $('#tourside'), stg = $('#stage');
  $('#tourrail').setAttribute('aria-expanded', on);
  if (on) { ts.hidden = false; ts.classList.add('opening'); requestAnimationFrame(() => requestAnimationFrame(() => ts.classList.remove('opening'))); stg.classList.add('ts-open'); }
  else { stg.classList.remove('ts-open'); if (quiet || reduceMo) ts.hidden = true; else { ts.classList.add('closing'); setTimeout(() => { if (!tsOpen) ts.hidden = true; ts.classList.remove('closing'); }, 280); } }
  insets();
  if (!quiet) { try { localStorage.setItem('chipx-ts', on ? '1' : '0'); } catch (e) {} }
}
$('#tourrail').onclick = () => setTourOpen(true);
$('#tourfold').onclick = () => setTourOpen(false);
$('#tgo').onclick = () => { const n = guideSteps().length; if (st.tour < 0) tourGo(0); else if (st.tour >= n - 1) tourEnd(); else tourGo(st.tour + 1); };
$('#tprev').onclick = () => tourGo(st.tour - 1);
$('#tsteps').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) tourGo(+b.dataset.n); });

/* ---------- Chip ---------- */
function setChip(id, o) {
  if (!CHIPS[id]) id = CHIP_ORDER[0];
  chip = CHIPS[id]; st.chip = id; st.gen = (o && chip.gens.includes(o.gen) && o.gen) || chip.gens[0]; st.tour = -1; st.guide = 0; st.stop = null; st.focus = null;
  if (o && o.guide) { const gi = guidesOf(chip).findIndex(g => g.id === o.guide); if (gi > 0) st.guide = gi; }
  sceneKind = null; lastFocus = {}; lastPkg = null; st.ex = 0; S.ghost = () => false;
  $('#srclink').href = 'sources.html#' + id;
  tourList();
  document.title = chip.name + ' · Chip explorer';
  const stop = o && SD(o.stop) ? o.stop : chip.start || chip.order[0]; // a chip opens on its package
  if (isStack(stop)) { buildScene('pkg'); lastPkg = { stop: SD(stop).parent, focus: null }; const pf = SD(lastPkg.stop).multi ? defaultFocus(lastPkg.stop) : SD(lastPkg.stop).focus || null; lastPkg.focus = pf; }
  go(stop, o && o.focus, Object.assign({ instant: true, keepTour: true }, o || {}));
}

/* ---------- Theme ---------- */
const mqLight = matchMedia('(prefers-color-scheme: light)');
let themePref = window.__themePref || 'auto';
function setTheme(p) {
  themePref = p; try { localStorage.setItem('chipx-theme', p); } catch (e) {}
  const dark = p === 'dark' || (p === 'auto' && !mqLight.matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  if (chip) { E.restyle(); partsList(); }
}
mqLight.addEventListener('change', () => { if (themePref === 'auto') setTheme('auto'); });

/* ---------- Deep links: #chip/stop/focus?sel=..&cut=..&ex=..&layer=..&pl=..&gen=..&tour=n ---------- */
function writeHash() {
  if (!st.stop) return;
  const q = [];
  if (st.tour >= 0) { if (st.guide) q.push('guide=' + guidesOf(chip)[st.guide].id); q.push('tour=' + (st.tour + 1)); }
  else {
    if (S.scene === 'stack' && st.gen !== chip.gens[0]) q.push('gen=' + st.gen);
    if (st.cut !== 'off') q.push('cut=' + st.cut);
    if (st.layer !== 'all') q.push('layer=' + st.layer);
    if (S.sel && !S.sel.startsWith('hover:')) q.push('sel=' + encodeURIComponent(S.sel));
  }
  const h = '#' + [st.chip, st.stop].concat(st.focus ? [encodeURIComponent(st.focus)] : []).join('/') + (q.length ? '?' + q.join('&') : '');
  // A new place (chip, stop or block) is a new history entry, so Back and Forward walk the stops. Anything else edits the entry in place.
  const place = h.split('?')[0], url = location.pathname + location.search + h;
  if (h === location.hash) return;
  if (place !== location.hash.split('?')[0] && !restoring && location.hash) history.pushState(null, '', url); else history.replaceState(null, '', url);
}
function readHash() {
  const [a, q] = location.hash.slice(1).split('?'), [c, stop, ...fs] = a.split('/').map(decodeURIComponent), o = { stop, focus: fs.length ? fs.join('/') : undefined }; // a nested focus such as d42/c120 may arrive with plain slashes
  new URLSearchParams(q || '').forEach((v, k) => { o[k] = v; });
  if (o.ex != null) o.ex = +o.ex;
  return [c, o];
}
function fromHash() {
  const [c, o] = readHash(), tour = +o.tour;
  setChip(c || CHIP_ORDER[0], o);
  setSeg('chip', st.chip, true);
  if (tour > 0) tourGo(tour - 1);
  else if (o.part) pickKey('part:' + o.part, true);
}
// Back and Forward (or an edited link): a stop in the same chip eases there; a new chip loads at once.
let restoring = false;
function restore() {
  const [c, o] = readHash(); restoring = true;
  try {
    if (c !== st.chip) fromHash();
    else if ((o.stop && o.stop !== st.stop) || (o.focus || null) !== (st.focus || null)) { if (+o.tour > 0) tourGo(+o.tour - 1); else go(o.stop || chip.start || chip.order[0], o.focus, o); }
    else if ((o.sel || null) !== (S.sel || null)) pickKey(o.sel || null, true);
  } finally { restoring = false; }
}
addEventListener('popstate', restore);
addEventListener('hashchange', restore);

// A click or touch on the model takes the keyboard back from whichever control had it, so the arrow keys move in the model again.
$('#fig').addEventListener('pointerdown', e => { hintDone(); const a = document.activeElement; if (a && a !== document.body && a.blur && !$('#fig').contains(a)) a.blur(); }, true);

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !chip) return;
  const t = e.target;
  const k = e.key, onBtn = t.tagName === 'BUTTON' || t.tagName === 'A';
  if (t.closest && t.closest('input, select, textarea, dialog, [contenteditable]')) return;
  // A segmented control keeps its own arrow keys. Esc and Backspace still go back from there, so they work right after a chip switch.
  if (t.closest && t.closest('.ui-seg') && k !== 'Escape' && k !== 'Backspace') return;
  if (st.tour >= 0 && (k === 'ArrowRight' || k === 'ArrowLeft' || (k === ' ' && !onBtn))) { tourGo(st.tour + (k === 'ArrowLeft' ? -1 : 1)); e.preventDefault(); return; }
  if (k === 'Escape') { if (S.sel) pickKey(null); else if (st.tour >= 0) tourEnd(); else back(); }
  else if (k === 'f' || k === 'F') toggleFs();
  else if (k === 'Backspace') back();
  else if (k === 'ArrowLeft') step(-1);
  else if (k === 'ArrowRight') step(1);
  else if (k === 'ArrowUp') back();
  else if (k === 'ArrowDown' || (k === 'Enter' && !onBtn)) deeper();
  else if (k === '+' || k === '=') E.nudge(0, 0, 1);
  else if (k === '-' || k === '_') E.nudge(0, 0, -1);
  else if (k === 'r' || k === 'R' || k === '0') frameStop(false);
  else return;
  e.preventDefault();
});

/* ---------- Panels over the model ---------- */
// The view controls of a stop (section, layers, camera) sit behind one View button, so they never cover the model unasked.
let viewOpen = false;
function viewState() {
  const any = [...$('#tools').children].some(c => !c.hidden);
  $('#viewbtn').hidden = !any; if (!any) viewOpen = false;
  $('#tools').hidden = !viewOpen; $('#viewbtn').setAttribute('aria-expanded', viewOpen);
  if (viewOpen) dispatchEvent(new Event('resize')); // the kit places its thumbs again
}
$('#viewbtn').onclick = () => { viewOpen = !viewOpen; viewState(); };
$('#fig').addEventListener('pointerdown', () => { if (viewOpen) { viewOpen = false; viewState(); } });
// The inspector folds to its tab strip. A tab click opens it on that tab.
let inOpen = true, inTab = 'content';
function inspOpen(on, tab, quiet) {
  inOpen = on; if (tab) inTab = tab;
  $('#insp').classList.toggle('folded', !on);
  $('#inspfold').setAttribute('aria-expanded', on); $('#inspfold').setAttribute('aria-label', on ? 'Fold the panel' : 'Open the panel'); $('#inspfold').title = on ? 'Fold the panel' : 'Open the panel';
  document.querySelectorAll('.in-tabs [role="tab"]').forEach(b => b.setAttribute('aria-selected', on && b.dataset.tab === inTab));
  document.querySelectorAll('.in-tab').forEach(sec => { sec.hidden = sec.dataset.tab !== inTab; });
  if (!quiet) { try { localStorage.setItem('chipx-in', on ? '1' : '0'); } catch (e) {} }
  insets();
}
document.querySelector('.in-tabs').addEventListener('click', e => { const b = e.target.closest('[role="tab"]'); if (b) inspOpen(true, b.dataset.tab); });
$('#inspfold').onclick = () => inspOpen(!inOpen);
function insets() {
  const stg = $('#stage'), r = stg.getBoundingClientRect(); if (!r.width) return;
  const nav = $('#nav').getBoundingClientRect(), ip = $('#insp').getBoundingClientRect();
  const sheet = r.width <= 900, tsw = tsOpen && !sheet ? 16.5 * 16 + 10 : 0;
  // Wide: the inspector takes the right edge (only its tab strip when folded). Narrow: it is a bottom sheet, and so are the guides.
  const ins = { l: tsw, r: !sheet && inOpen ? ip.width + 10 : 0, t: nav.bottom - r.top, b: 0 };
  if (!inOpen && !sheet) ins.t = Math.max(ins.t, ip.bottom - r.top);
  if (sheet) ins.b = r.bottom - (tsOpen ? $('#tourside') : $('#insp')).getBoundingClientRect().top;
  stg.style.setProperty('--drh', Math.round(sheet ? ins.b - 10 : 0) + 'px');
  const moved = !lastIns || ['l', 'r', 't', 'b'].some(k => Math.abs(ins[k] - lastIns[k]) > 8);
  E.setInsets(ins);
  if (moved) { lastIns = ins; if (st.stop && !E.didMove()) { clearTimeout(insets.t); insets.t = setTimeout(() => frameStop(false), 60); } }
}
let lastIns = null;
new ResizeObserver(insets).observe($('#insp'));
new ResizeObserver(insets).observe($('#tourside'));

// Full screen: the stage alone fills the screen. Where the browser has no element full screen (iPhone), the stage covers the page.
function toggleFs() {
  const stg = $('#stage'), fe = document.fullscreenElement || document.webkitFullscreenElement;
  if (fe) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  if (stg.classList.contains('fs')) { stg.classList.remove('fs'); return fsState(); }
  const req = stg.requestFullscreen || stg.webkitRequestFullscreen;
  if (req) { const p = req.call(stg); if (p && p.catch) p.catch(() => { stg.classList.add('fs'); fsState(); }); }
  else { stg.classList.add('fs'); fsState(); }
}
function fsState() { const on = !!(document.fullscreenElement || document.webkitFullscreenElement) || $('#stage').classList.contains('fs'); $('#fsbtn').setAttribute('aria-pressed', on); $('#fsbtn').querySelector('use').setAttribute('href', on ? '#i-min' : '#i-max'); $('#fsbtn').setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); }
$('#fsbtn').onclick = toggleFs;
document.addEventListener('fullscreenchange', fsState); document.addEventListener('webkitfullscreenchange', fsState);

/* ---------- Boot ---------- */
// The stage fills what is left of the window under the header, so the model and its panels are on one screen.
function fitStage() { const s = $('#stage'); s.style.setProperty('--head', Math.round(s.getBoundingClientRect().top + scrollY) + 'px'); insets(); }
addEventListener('resize', fitStage);
$('#fig').addEventListener('wheel', hintDone, { passive: true });
if (!E.init($('#fig'))) { $('#nogl').style.display = 'grid'; }
else {
  segHtml($('#v-chip'), 'chip', CHIP_ORDER.map(k => [k, CHIPS[k].short, CHIPS[k].vendor + ' ' + CHIPS[k].name + ' · ' + CHIPS[k].blurb, CHIPS[k].vendor]), CHIP_ORDER[0]);
  setSeg('theme', themePref, true);
  let tsPref = null, inPref = null; try { tsPref = localStorage.getItem('chipx-ts'); inPref = localStorage.getItem('chipx-in'); } catch (e) {}
  setTourOpen(tsPref ? tsPref === '1' : innerWidth >= 1200 && !coarse, true);
  inspOpen(inPref ? inPref === '1' : !(coarse && innerWidth <= 900), 'content', true);
  fromHash(); fitStage(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStage);
  window.__chipx = { E, st, go, pickKey, probe: E.probe, cam: E.camState }; // for checks from the console
}
