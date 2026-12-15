// The explorer page: chip switcher, zoom stops, click to zoom or explain, the panel, the guided path, deep links.
import * as E from './engine.js';
import { GEN, PARTS, ST, A, buildStack } from './hbm.js';
import { buildPackage, addBlock, grow } from './pkg.js';
import { CHIPS, CHIP_ORDER } from './chips/index.js';

const $ = s => document.querySelector(s), S = E.S;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PEEL = { all: 3, core: 2, base: 1, interp: 0 };

const st = { chip: null, stop: null, focus: null, gen: null, ex: 1, cut: 'off', layer: 'all', pl: 'all', cam: 'iso', tour: -1 };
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
  if (o.ex != null) st.ex = o.ex;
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
  S.glassK = top ? 0.2 : 1; S.dimK = top ? 0 : 0.8; S.fpDepth = top ? 99 : 0;
  S.showCls = new Set(kind === 'stack' ? ['phy'] : sd.labels || []);
  st.pl = o.pl || sd.layer || 'all'; setGhost();
  st.layer = kind === 'stack' ? (o.layer || 'all') : 'all'; S.peel = PEEL[st.layer];
  st.cut = o.cut && cutsNow[o.cut] && !top ? o.cut : 'off';
  st.cam = kind === 'stack' && st.cut !== 'off' ? (cutsNow[st.cut].axis === 'z' ? 'front' : 'side') : 'iso';
  S.exT = kind === 'stack' ? st.ex : 0;
  E.focusRim(kind === 'pkg' && sd.multi ? focus : null);
  E.applyVis(); E.setCut(st.cut === 'off' ? null : st.cut, fresh || o.instant);
  frameStop(o.instant || fresh);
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
  info(); listState();
}
S.onPick = (id, anchor) => {
  if (!id) { E.select(null); info(); listState(); return; }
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
function info() {
  const el = $('#info'), g = genOf(), sd = SD(st.stop);
  const key = S.sel || (S.scene === 'pkg' ? st.focus : null);
  let part = key ? partFor(key) : sd.part, p = part && P(part), h = '';
  if (!p && S.scene === 'stack') {
    const rows = [...PARTS.core.k({ g }).slice(0, 3), PARTS.base.k({ g })[0], PARTS.mold.k({ g })[0]];
    el.innerHTML = `<p class="kind">${esc(chip.name)} · stack view</p><h3>${g.name}</h3>` + textHtml(`One HBM stack next to the edge of the processor die. ${chip.genNote || ''}`) + `<p class="how">Click a part to see where it sits. The rest fades. Use Section and Layers to look inside.</p>` + dl(rows);
    bindMore(); return;
  }
  if (!p) { el.innerHTML = `<h3>${esc(key ? S.nameOf(key) : sd.name)}</h3><p class="how">No explanation is written for this part yet.</p>` + acts(key); bindActs(); return; }
  const blk = key && !key.startsWith('part:') ? B(key) || B(built.upOf && built.upOf[key]) : null;
  const name = key ? S.nameOf(key) : p.n, many = key && S.alias[key] && key.startsWith('part:') ? S.alias[key].length : 0;
  h += `<p class="kind${S.sel ? ' on' : ''}">${S.sel ? 'Selected · ' : ''}${esc(chip.name)} · ${esc(sd.name)}</p><h3>${esc(name)}</h3>`;
  if (name !== p.n) h += `<p class="what">${esc(p.n)}</p>`;
  if (many) h += `<p class="what">${many} highlighted in this view</p>`;
  h += textHtml(p.t) + acts(key) + dl(p.k ? p.k({ g, chip, scene: S.scene, block: blk }) : []) + srcLine(p);
  el.innerHTML = h; bindActs(); bindMore(); $('.panel').scrollTop = 0;
}
// An opened section stays open from part to part, until it is closed again.
function bindMore() { $('#info').querySelectorAll('details[data-more]').forEach(d => d.addEventListener('toggle', () => { moreOpen[d.dataset.more] = d.open; })); }
function acts(key) {
  let h = '<div class="acts">';
  const t = key && S.sel ? navTarget(key) : null, part = key ? partFor(key) : null;
  if (t && t.how === 'in') h += `<button class="ui-btn glow" type="button" data-act="in">Zoom in: ${esc(crumbName(t.stop, t.focus))}</button>`;
  if (S.scene === 'pkg' && chip.stops.stack && ['stack', 'edge', 'phy', 'phyx', 'wires', 'base'].includes(part)) h += '<button class="ui-btn' + (t ? '' : ' glow') + '" type="button" data-act="stack">Open the stack view</button>';
  if (S.sel) h += '<button class="ui-btn" type="button" data-act="clear">Clear selection</button>';
  return h + '</div>';
}
function bindActs() {
  $('#info').querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'clear') pickKey(null);
    else if (a === 'stack') go('stack');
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
  $('#parts').innerHTML = seen.slice(0, 28).map(([part, key]) =>
    `<button type="button" data-part="${esc(part)}" aria-pressed="false"><i class="ui-swatch" style="--c:${E.colorOf(key)}"></i>${esc(P(part).n)}</button>`).join('');
  listState();
}
function listState() {
  const sp = S.sel ? partFor(S.sel) : null;
  [...$('#parts').children].forEach(b => { const on = b.dataset.part === sp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
$('#parts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const part = b.dataset.part;
  if (S.sel && partFor(S.sel) === part) return pickKey(null);
  if (S.scene === 'stack') {
    if (!E.keyPeeled(part)) setSeg('layer', 'all');
    if (part === 'mold' && st.ex) setSeg('ex', '0');
    return pickKey(part, true);
  }
  pickKey('part:' + part, true);
  if ($('#info').getBoundingClientRect().top < 0) $('#info').scrollIntoView({ block: 'start' });
});

/* ---------- Stops row: where you are, and where you can go ---------- */
function renderNav() {
  const p = path(), sib = siblings(), i = sib.findIndex(b => b.key === st.focus);
  let h = '';
  p.forEach(([id, f], n) => {
    const cur = n === p.length - 1;
    h += (n ? '<span class="sep" aria-hidden="true">›</span>' : '') + `<button type="button" class="crumb${cur ? ' cur' : ''}" data-stop="${id}" data-focus="${esc(f || '')}"${cur ? ' aria-current="step"' : ''}>${esc(crumbName(id, f))}</button>`;
  });
  if (sib.length > 1) h += `<span class="sibs"><button type="button" class="ui-btn sq" data-step="-1" aria-label="Previous ${esc(SD(st.stop).name)}">‹</button><span>${i + 1} of ${sib.length}</span><button type="button" class="ui-btn sq" data-step="1" aria-label="Next ${esc(SD(st.stop).name)}">›</button></span>`;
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
  el.innerHTML = opts.map(([v, t]) => `<button value="${v}" aria-pressed="${v === value}">${esc(t)}</button>`).join('');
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
  show('#f-gen', stack && chip.gens.length > 1); show('#f-ex', stack); show('#f-cut', stack); show('#f-layer', stack); show('#f-cam', stack);
  show('#f-pcut', !stack && !top && !!cutsNow.on); show('#f-pl', !stack && !!chip.layers);
  if (stack) {
    if (chip.gens.length > 1) segHtml($('#v-gen'), 'gen', chip.gens.map(k => [k, GEN[k].name]), st.gen);
    setSeg('ex', String(st.ex), true); setSeg('cut', st.cut, true); setSeg('layer', st.layer, true); setSeg('cam', st.cam, true);
  } else {
    setSeg('pcut', st.cut, true);
    if (chip.layers) segHtml($('#v-pl'), 'pl', chip.layers, st.pl);
  }
  $('#tools').hidden = ![...$('#tools').children].some(c => !c.hidden);
  dispatchEvent(new Event('resize')); // the kit places its thumbs again
}
function modeText() {
  const a = [], d = st.cut !== 'off' && cutsNow[st.cut], sd = SD(st.stop);
  if (d) a.push(d.txt);
  if (S.scene === 'stack' && st.layer !== 'all') a.push({ core: 'Showing one core die and what is below it', base: 'Showing the base die and what is below it', interp: 'Showing the interposer and what is below it' }[st.layer]);
  if (S.scene === 'pkg' && st.pl !== 'all' && chip.layers) a.push(chip.layers.find(l => l[0] === st.pl)[1] + ' in full colour, the rest faded');
  $('#mode').textContent = a.join(' · ');
  $('#scale').textContent = S.scene === 'stack' ? cap1(built.scale) + '.' : sd.kind === 'top' ? (chip.topNote || 'Top view, through the back of the die.') + (chip.hatchNote ? ' ' + cap1(chip.hatchNote) + '.' : '') : chip.isoNote || 'Heights drawn 4× real. Dies on bumps drawn as glass.';
  $('#legend').hidden = S.scene === 'stack'; // the stack view has its own parts, listed in the panel
  const kind = S.scene === 'stack' ? 'stack' : sd.kind === 'top' ? 'top' : 'iso', zoomable = kidsOf(st.stop).length > 0;
  const tap = coarse ? 'Tap' : 'Click', zoom = coarse ? 'Pinch to zoom.' : 'Scroll to zoom.';
  const move = kind === 'stack' ? `Drag to turn. ${zoom} ${tap} a part to read about it.`
    : `${tap} a block to ${zoomable ? 'zoom in' : 'read about it'}. Drag to ${kind === 'top' ? 'pan' : 'turn'}. ${zoom}`;
  $('#helpmove').textContent = move + (S.scene === 'pkg' ? ' A stop limits how far you can move. To go deeper, pick a block or a "Zoom in to" button. To go back, use Back or the path of stops.' + (coarse ? '' : ' Scrolling on past the limit also steps one stop in or out.') : '');
  $('#hint').textContent = move; $('#hint').classList.toggle('gone', hintSeen.has(kind)); hintKind = kind;
}
const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1).replace(/ · /g, '. ').replace(/\. ([a-z])/g, (m, c) => '. ' + c.toUpperCase());
// The hint of each kind of view shows until the model is first touched in that kind of view.
const coarse = matchMedia('(pointer: coarse)').matches;
let hintKind = null, hintSeen = new Set();
try { hintSeen = new Set(JSON.parse(localStorage.getItem('chipx-hints') || '[]')); } catch (e) {}
function hintDone() {
  if (!hintKind || hintSeen.has(hintKind)) return;
  hintSeen.add(hintKind); $('#hint').classList.add('gone');
  try { localStorage.setItem('chipx-hints', JSON.stringify([...hintSeen])); } catch (e) {}
}
function setHelp(on) { $('#help').hidden = !on; $('#helpbtn').setAttribute('aria-expanded', on); }
$('#helpbtn').onclick = () => setHelp($('#help').hidden);
function render() { renderNav(); renderTools(); modeText(); info(); partsList(); tourCard(); }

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
  const steps = chip.tour || []; if (!steps[i]) return;
  st.tour = i; const s = steps[i], stack = isStack(s.stop);
  go(s.stop, s.focus, { keepTour: true, ex: stack ? (s.ex != null ? s.ex : 1) : undefined, cut: s.cut, layer: s.layer, sel: s.sel });
}
const tourName = () => chip.tourName || 'How does HBM connect?';
function tourCard() {
  const el = $('#tour'), steps = chip.tour || [], i = st.tour;
  el.hidden = i < 0; $('#tourbtn').setAttribute('aria-pressed', i >= 0);
  if (i < 0) return;
  const s = steps[i];
  el.innerHTML = `<div class="steps" aria-hidden="true">${steps.map((x, n) => `<i${n <= i ? ' class="on"' : ''}></i>`).join('')}</div><p class="kind">${esc(tourName())} · step ${i + 1} of ${steps.length}</p><h3>${esc(s.title)}</h3><p>${s.text}</p>
    <div class="acts"><button class="ui-btn" type="button" data-t="-1"${i ? '' : ' disabled'}>Back</button><button class="ui-btn glow" type="button" data-t="1"${i < steps.length - 1 ? '' : ' disabled'}>Next</button><button class="ui-btn" type="button" data-t="0">End the path</button></div>`;
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const d = +b.dataset.t; if (!d) { st.tour = -1; tourCard(); writeHash(); } else tourGo(i + d); });
}
$('#tourbtn').onclick = () => { if (st.tour >= 0) { st.tour = -1; tourCard(); writeHash(); } else tourGo(0); };

/* ---------- Chip ---------- */
function setChip(id, o) {
  if (!CHIPS[id]) id = CHIP_ORDER[0];
  chip = CHIPS[id]; st.chip = id; st.gen = (o && chip.gens.includes(o.gen) && o.gen) || chip.gens[0]; st.tour = -1; st.stop = null; st.focus = null;
  sceneKind = null; lastFocus = {}; lastPkg = null; st.ex = 1; S.ghost = () => false;
  $('#blurb').textContent = chip.vendor + ' · ' + chip.blurb;
  $('#legend').innerHTML = chip.legend.map(([c, t]) => `<span><i${c === 'off' ? ' class="off"' : ''} style="background:${E.hex(E.C[c])}"></i>${esc(t)}</span>`).join('');
  $('#notes').innerHTML = chip.notes.map(n => `<li>${n}</li>`).join('');
  $('#srclink').href = 'sources.html#' + id;
  $('#tourname').textContent = tourName(); $('#tourbtn').title = chip.tourTitle || 'A guided path in ' + (chip.tour || []).length + ' steps, from an HBM stack to a compute unit';
  $('#notes2').hidden = !!chip.ownNotes; // the shared notes are about face-down dies on bumps and HBM stacks
  document.title = chip.name + ' · Chip explorer';
  const stop = o && SD(o.stop) ? o.stop : chip.order[0];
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
  if (st.tour >= 0) q.push('tour=' + (st.tour + 1));
  else {
    if (S.scene === 'stack' && st.gen !== chip.gens[0]) q.push('gen=' + st.gen);
    if (S.scene === 'stack' && !st.ex) q.push('ex=0');
    if (st.cut !== 'off') q.push('cut=' + st.cut);
    if (st.layer !== 'all') q.push('layer=' + st.layer);
  }
  const h = '#' + [st.chip, st.stop].concat(st.focus ? [encodeURIComponent(st.focus)] : []).join('/') + (q.length ? '?' + q.join('&') : '');
  if (h !== location.hash) history.replaceState(null, '', location.pathname + location.search + h);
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
addEventListener('hashchange', () => { const [c, o] = readHash(); if (c !== st.chip || (o.stop && o.stop !== st.stop) || (o.focus || null) !== (st.focus || null)) fromHash(); });

// A click or touch on the model takes the keyboard back from whichever control had it, so the arrow keys move in the model again.
$('#fig').addEventListener('pointerdown', e => { if (!e.target.closest('.figtools, .help')) { hintDone(); setHelp(false); } const a = document.activeElement; if (a && a !== document.body && a.blur && !$('#fig').contains(a)) a.blur(); }, true);

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !chip) return;
  const t = e.target;
  const k = e.key, onBtn = t.tagName === 'BUTTON' || t.tagName === 'A';
  if (t.closest && t.closest('input, select, textarea, dialog, [contenteditable]')) return;
  // A segmented control keeps its own arrow keys. Esc and Backspace still go back from there, so they work right after a chip switch.
  if (t.closest && t.closest('.ui-seg') && k !== 'Escape' && k !== 'Backspace') return;
  if (k === 'Escape') { if (!$('#help').hidden) setHelp(false); else if (S.sel) pickKey(null); else if (st.tour >= 0) { st.tour = -1; tourCard(); } else back(); }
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

/* ---------- Boot ---------- */
// The stage fills what is left of the window under the header, so the model, its controls and its caption are on one screen.
function fitStage() { const s = $('#stage'); s.style.setProperty('--head', Math.round(s.getBoundingClientRect().top + scrollY + 14) + 'px'); }
addEventListener('resize', fitStage);
$('#fig').addEventListener('wheel', hintDone, { passive: true });
if (!E.init($('#fig'))) { $('#nogl').style.display = 'grid'; }
else {
  segHtml($('#v-chip'), 'chip', CHIP_ORDER.map(k => [k, CHIPS[k].short]), CHIP_ORDER[0]);
  setSeg('theme', themePref, true);
  fromHash(); fitStage(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStage);
  window.__chipx = { E, st, go, pickKey, probe: E.probe, cam: E.camState }; // for checks from the console
}
