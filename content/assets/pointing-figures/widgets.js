// Pointing benchmark figures, rendered into the article's own DOM.
// Embedded from the draft as ![[pointing-figures/widgets.js|<name>]], where <name> is one of
//   explorer · results-single-part · results-workbench · results-harness-workbench
// The site turns each embed into <div class="widget-mount" data-widget="<name>"> and loads this module once.
// Everything is drawn with the figure kit (hadsed.com/design-system: ui.css + ui.js), which the page loads:
// .ui-fig frame, .ui-bar / .ui-seg / .ui-select / .ui-step controls, .ui-table with sort and column details,
// .ui-drawer rows, .ui-tiles, a .ui-modal <dialog>, .ui-badge for the grading classes, .ui-state for loading and failure.
// Data and images sit next to this file: data-<slice>.json and img/*.webp (built by figure-build/).
const BASE = new URL(".", import.meta.url);
// the page loads this script as widgets.js?v=<hash>; data files get the same tag so a new build skips stale caches
const VER = new URL(import.meta.url).search;
const SLICES = {explorer: ["zs_v1", "zs_wb", "h_v1", "h_wb"], "results-single-part": ["zs_v1"],
                "results-workbench": ["zs_wb"], "results-harness-workbench": ["h_wb"]};
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const R6 = 6.7, RINGS = [R6, 2 * R6, 3 * R6], RING_COL = ["#22c55e", "#eab308", "#ef4444"], ANSWER = "#3b82f6";
const PIXEL = new Set(["same_image", "exact_2d", "view_roll"]);
const LABEL = {same_image: "Same image", exact_2d: "Exact 2D transform", view20: "Small view change", view60: "Large view change",
               view_roll: "Camera roll", view_small: "Small view change", view_large: "Large view change"};
// table heads stay short; the column details card (data-info) carries the full name
const SHORT = {same_image: "Same image", exact_2d: "Exact 2D", view20: "Small view", view60: "Large view", view_roll: "Roll", view_small: "Small view", view_large: "Large view"};
const CLS_NAME = {precise: "precise", near: "near", mid: "mid", wrong_region: "wrong place", background: "off the part",
                  wrong_part: "wrong object", off_canvas: "off canvas", undecodable: "no answer"};
const CLS_COL = {precise: "#2a9d8f", near: "#8bbf5a", mid: "#5b8fb9", wrong_region: "#d08a2e", background: "#d9534f",
                 wrong_part: "#c0397a", off_canvas: "#a33", undecodable: "#7d8590"};
const CLS_ORDER = Object.keys(CLS_COL);
// grading class -> the kit's badge tone (ui.css .ui-badge[data-tone])
const TONE = {precise: "precise", near: "near", mid: "mid", wrong_region: "wrong", background: "off", wrong_part: "object", off_canvas: "off", undecodable: "none"};
const badge = (c, n) => `<span class="ui-badge" data-tone="${TONE[c] || "none"}">${esc(CLS_NAME[c] || c)}${n != null ? ` <b>${n}</b>` : ""}</span>`;
const img = (p) => new URL("img/" + p.replace(/\//g, "-").replace(/\.png$/, ".webp"), BASE).href;
const fmt = (x, d) => x == null || isNaN(x) ? "—" : Number(x).toFixed(d);
// a loss as a percent: surface loss of the part's geodesic diameter, pixel loss of the image diagonal
const pct = (x) => x == null || isNaN(x) ? "—" : (x * 100 < 1 ? (x * 100).toFixed(2) : (x * 100).toFixed(1)) + "%";
const short = (stem) => stem.replace(/_s\d+$/, "").replace(/^workbench_/, "");
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// ---------- data ----------
const cache = {};
// a flaky connection (plane wifi) gets four tries with backoff before the figure gives up
async function getJSON(url, tries = 4) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, i ? { cache: "reload" } : undefined); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); }
    catch (e) { if (i + 1 >= tries) throw e; await new Promise((ok) => setTimeout(ok, 800 * 2 ** i)); }
  }
}
async function slice(k) {
  if (!cache[k]) cache[k] = getJSON(new URL(`data-${k}.json${VER}`, BASE)).then((d) => {
    const R = d.rows.map((a) => { const o = {}; d.cols.forEach((c, i) => { o[c] = a[i]; }); return o; });
    for (const r of R) { r.sysA = d.systems[r.sys].alias; r.condK = d.conds[r.cond]; r.stemK = d.stems[r.stem]; r.key = k; }
    return Object.assign(d, {R, key: k});
  });
  return cache[k];
}
const lossOf = (r, mode) => (PIXEL.has(r.condK) || mode === "px") ? r.lpx : r.lsurf;
// the draft's total loss: mean over part families of the mean over that family's answers
function famMean(rs, mode) {
  const by = new Map();
  for (const r of rs) { const v = lossOf(r, mode); if (v == null) continue; if (!by.has(r.family)) by.set(r.family, []); by.get(r.family).push(v); }
  if (!by.size) return null;
  let s = 0; for (const a of by.values()) s += a.reduce((x, y) => x + y, 0) / a.length;
  return s / by.size;
}
const cellRows = (sl, alias, cond) => sl.R.filter((r) => r.sysA === alias && r.condK === cond);

// ---------- drawing ----------
function marks(tgt, pred, k) {
  const rings = RINGS.map((rr, i) => `<circle cx="${tgt[0]}" cy="${tgt[1]}" r="${rr}" fill="none" stroke="${RING_COL[i]}" stroke-width="${1.3 * k}" stroke-dasharray="${3 * k},${3 * k}"/>`).join("");
  const a = 7 * k, d = pred ? `M${pred[0] - a} ${pred[1] - a}L${pred[0] + a} ${pred[1] + a}M${pred[0] - a} ${pred[1] + a}L${pred[0] + a} ${pred[1] - a}` : "";
  const x = pred ? `<path d="${d}" stroke="rgba(6,12,8,.55)" stroke-width="${4.6 * k}" fill="none"/><path d="${d}" stroke="${ANSWER}" stroke-width="${2.6 * k}" fill="none"/>` : "";
  return rings + `<circle cx="${tgt[0]}" cy="${tgt[1]}" r="${1.6 * k}" fill="#22c55e"/>` + x;
}
function zoomSvg(path, tgt, pred, win) {
  const cx = pred ? (tgt[0] + pred[0]) / 2 : tgt[0], cy = pred ? (tgt[1] + pred[1]) / 2 : tgt[1];
  const need = pred ? 2.2 * Math.hypot(pred[0] - tgt[0], pred[1] - tgt[1]) : 0;
  const s = Math.min(Math.max(win || 120, need), 512);
  const x0 = Math.max(0, Math.min(512 - s, cx - s / 2)), y0 = Math.max(0, Math.min(512 - s, cy - s / 2));
  return `<svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}"><image href="${esc(img(path))}" width="512" height="512"/>${marks(tgt, pred, s / 200)}</svg>`;
}
// A full 512 view as a lazy <img> with the marks drawn over it, so a modal's hidden slides fetch nothing until shown.
const fullView = (path, tgt, pred) => `<div style="position:relative"><img src="${esc(img(path))}" alt="" loading="lazy" width="512" height="512" style="display:block;width:100%;height:auto;border-radius:3px">${tgt
  ? `<svg viewBox="0 0 512 512" aria-hidden="true" style="position:absolute;inset:0;background:none">${marks(tgt, pred, 1.6)}</svg>` : ""}</div>`;
const fullSvg = (path, tgt, pred) => `<svg viewBox="0 0 512 512"><image href="${esc(img(path))}" width="512" height="512"/>${tgt ? marks(tgt, pred, 1.6) : ""}</svg>`;
function spark(values) {
  if (values.length < 3) return "";
  const w = 80, h = 12, bins = 14, hist = new Array(bins).fill(0);
  for (const v of values) hist[Math.min(bins - 1, Math.max(0, Math.floor(v * bins)))]++;
  const top = Math.max(...hist) || 1, bw = w / bins;
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">` + hist.map((n, i) => {
    const bh = Math.max(n ? 1 : 0, Math.round(h * n / top)), t = i / (bins - 1);
    const col = t < 0.25 ? "#2a9d8f" : t < 0.5 ? "#5b8fb9" : t < 0.75 ? "#d08a2e" : "#d9534f";
    return `<rect x="${(i * bw).toFixed(1)}" y="${h - bh}" width="${(bw - 0.8).toFixed(1)}" height="${bh}" fill="${col}"/>`;
  }).join("") + `</svg>`;
}

const counts = (rs) => { const n = {}; for (const r of rs) n[r.cls] = (n[r.cls] || 0) + 1; return CLS_ORDER.filter((c) => n[c]).map((c) => badge(c, n[c])).join(" "); };
const offBy = (r) => r.err == null ? "no answer" : fmt(r.err, 1) + " px";

// ---------- modal: one kit <dialog> per figure, its slides written just before it opens ----------
function dialogFor(root) {
  let dlg = root.querySelector("dialog.ui-modal");
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "ui-modal"; dlg.id = `ptw-m-${root.dataset.n}`; dlg.setAttribute("aria-label", "answers");
    dlg.innerHTML = `<div class="ui-modal-head"><span class="t"></span><span class="ui-muted" data-sub></span>
      <span class="ctl"><span class="ui-modal-count"></span><button class="ui-icon" data-modal-step="-1" aria-label="previous">←</button><button class="ui-icon" data-modal-step="1" aria-label="next">→</button><button class="ui-icon" data-modal-close aria-label="close">✕</button></span></div>
      <div class="ui-modal-body"></div><p class="ui-modal-foot">Rings at r, 2r and 3r, r = 6.7 px; each cross is an answer. ← → step, Esc closes.</p>`;
    root.append(dlg);
  }
  return dlg;
}
function fillModal(root, sl, list, sub) {
  const dlg = dialogFor(root);
  const foot = dlg.querySelector(".ui-modal-foot"); foot.hidden = false; foot.textContent = "Rings at r, 2r and 3r, r = 6.7 px; each cross is an answer. ← → step, Esc closes.";
  dlg.querySelector("[data-sub]").textContent = sub;
  dlg.querySelector(".ui-modal-body").innerHTML = list.map((r) => {
    const b = sl.bundles[r.stemK], cv = b.conds[r.condK];
    return `<div class="ui-slide" data-title="${esc(short(r.stemK))}" hidden>
      <div class="ui-pair"><div><p class="h">given: the source, marked</p>${fullView(b.src)}</div><div><p class="h">returned: answer against truth</p>${fullView(cv.img, cv.tgt, r.pred)}</div></div>
      <div class="ui-kv"><div><span>answer</span><span class="ui-mono">${r.pred ? r.pred.map(Math.round).join(", ") : "none"}</span></div>
        <div><span>truth</span><span class="ui-mono">${cv.tgt.map(Math.round).join(", ")}</span></div>
        <div><span>off by</span><span class="ui-mono">${offBy(r)}</span></div><div>${badge(r.cls)}</div>
        <div><span>loss</span><span class="ui-mono">pixel ${pct(r.lpx)} of diagonal${r.lsurf != null ? ` · surface ${pct(r.lsurf)} of part` : ""}</span></div>
        <div><span>family</span>${esc(b.family.replace(/_/g, " "))}</div></div></div>`;
  }).join("");
  return dlg.id;
}

// ---------- results table ----------
async function table(root, key, harness) {
  const sl = await slice(key), conds = sl.conds, n = root.dataset.n;
  const nOf = (c) => new Set(sl.R.filter((r) => r.condK === c).map((r) => r.stemK)).size;
  const hasSurf = conds.some((c) => !PIXEL.has(c));
  const best = {};
  for (const m of ["px", "surf"]) for (const c of conds) best[m + c] = Math.min(...sl.systems.map((s) => famMean(cellRows(sl, s.alias, c), m) ?? Infinity));
  const val = (rs, m, c) => { const v = famMean(rs, m); return `<span class="v${Math.abs(v - best[m + c]) < 1e-12 ? " best" : ""}">${pct(v)}</span>${spark(rs.map((r) => lossOf(r, m)).filter((x) => x != null))}`; };
  const info = (c) => `${LABEL[c]} · ${PIXEL.has(c) ? "Pixel loss, as % of the image diagonal, since the view does not change" : "Surface loss, as % of the part's size along its surface; pixel loss with the toggle above"} · Mean over part families; lower is better · N = ${nOf(c)} questions`;
  const head = `<tr><th data-sort>system</th>` + conds.map((c) => `<th class="num" data-sort data-info="${esc(info(c))}">${esc(SHORT[c] || LABEL[c])}</th>`).join("")
    + (harness ? `<th class="num" data-sort data-info="Precise · Answers within r = 6.7 px · one answer per question">precise</th><th class="num" data-sort data-info="Cost · Mean dollars per question">$ / question</th><th class="num" data-sort data-info="Time · Median wall time per question">time</th>` : "") + `</tr>`;
  const ncol = 1 + conds.length + (harness ? 3 : 0);
  let systems = sl.systems.slice();
  if (harness) systems.sort((a, b) => famMean(cellRows(sl, a.alias, conds[0]), "surf") - famMean(cellRows(sl, b.alias, conds[0]), "surf"));
  const rows = systems.map((s, si) => {
    let h = `<tr data-s="${si}"><td class="key"><i class="ui-swatch" style="--c:${esc(s.colour)}"></i>${esc(s.label)}</td>`;
    for (const c of conds) {
      const rs = cellRows(sl, s.alias, c);
      if (!rs.length) { h += `<td class="num na">—</td>`; continue; }
      const inner = PIXEL.has(c) ? val(rs, "px", c) : `<span data-for="loss" data-when="surf">${val(rs, "surf", c)}</span><span data-for="loss" data-when="px" hidden>${val(rs, "px", c)}</span>`;
      h += `<td class="num" data-drawer="ptw-${n}-${si}-${c}" data-a="${esc(s.alias)}" data-c="${c}">${inner}</td>`;
    }
    if (harness) {
      const rs = cellRows(sl, s.alias, conds[0]);
      const cost = rs.map((r) => r.cost).filter((x) => x != null), wall = rs.map((r) => r.wall).filter((x) => x != null);
      const p = rs.filter((r) => r.cls === "precise").length;
      h += `<td class="num" data-v="${p}">${p} / ${rs.length}</td><td class="num" data-v="${cost.length ? cost.reduce((a, b) => a + b, 0) / cost.length : ""}">${cost.length ? "$" + fmt(cost.reduce((a, b) => a + b, 0) / cost.length, 2) : "—"}</td><td class="num" data-v="${wall.length ? median(wall) : ""}">${wall.length ? Math.round(median(wall)) + " s" : "—"}</td>`;
    }
    return h + `</tr>`;
  }).join("");
  const toggle = hasSurf ? `<span class="ui-field"><span class="ui-label">loss</span><span class="ui-seg sm" data-name="loss"><button value="px">pixel</button><button value="surf" aria-pressed="true">surface</button></span></span>` : "";
  root.innerHTML = `<figure class="ui-fig" data-ui-scope>
    ${toggle ? `<div class="ui-bar">${toggle}</div>` : ""}
    <div class="ui-table"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>
    <figcaption>Mean loss over part families, <em>lower is better</em>; the bars under each number are the spread of single answers from 0 to 1. Click a cell for its answers.</figcaption></figure>`;
  const mode = () => root.querySelector('.ui-seg[data-name="loss"]')?.dataset.value || "surf";
  // A cell's drawer row is written on its first click, just before ui.js opens it (this listener runs first).
  root.addEventListener("click", (e) => {
    const td = e.target.closest("td[data-drawer]");
    if (td && !document.getElementById(td.dataset.drawer)) {
      const m = mode(), s = sl.systems.find((x) => x.alias === td.dataset.a), c = td.dataset.c;
      const list = cellRows(sl, s.alias, c).slice().sort((a, b) => (lossOf(a, m) ?? 2) - (lossOf(b, m) ?? 2) || (a.err ?? 1e9) - (b.err ?? 1e9));
      const tr = document.createElement("tr"); tr.className = "ui-drawer"; tr.id = td.dataset.drawer; tr.hidden = true;
      tr._list = list; tr._sub = `${s.label} · ${LABEL[c]}`;
      tr.innerHTML = `<td class="ui-drawer-cell" colspan="${ncol}"><div class="ui-drawer-in">
        <div class="ui-drawer-head"><span class="t">${esc(s.label)}</span><span class="ui-muted">${esc(LABEL[c])} · ${list.length} answers, best first</span><span>${counts(list)}</span>
        <button class="ui-icon" data-drawer-close aria-label="close">✕</button></div>
        <div class="ui-tiles scroll">${list.map((r, i) => { const cv = sl.bundles[r.stemK].conds[r.condK];
          return `<button class="ui-tile" data-modal="" data-slide="${i}" aria-label="answer ${i + 1}, ${esc(CLS_NAME[r.cls])}">${zoomSvg(cv.img, cv.tgt, r.pred, 110)}<span class="cap"><span style="color:var(--tone-${TONE[r.cls]})">●</span><span>${r.err == null ? "—" : fmt(r.err, 1) + " px"}</span></span></button>`; }).join("")}</div></div></td>`;
      td.parentNode.after(tr);
    }
    const tile = e.target.closest(".ui-tile[data-modal]");
    if (tile) { const tr = tile.closest("tr.ui-drawer"); tile.dataset.modal = fillModal(root, sl, tr._list, tr._sub); }
  });
}

// ---------- explorer ----------
// One question at a time: every answer the chosen models gave to it sits on the same target image,
// each model's crosses in its own color. The model filter (.ui-filter) picks the models.
// PREVIEW ONLY: three model-picker designs to compare, switched from a small tweakpane at the bottom right.
// The pane shows on the preview host and on localhost, never on hadsed.com. Drop it once a design is chosen.
const PREVIEW = /\.pages\.dev$|^localhost$|^127\.0\.0\.1$/.test(new URL(import.meta.url).hostname);
const PICKERS = {edit: "Now: Edit", a: "A · chips + Add", b: "B · dropdown", c: "C · table"};
let picker = "edit";
try { picker = PREVIEW && PICKERS[localStorage.getItem("pt-picker")] ? localStorage.getItem("pt-picker") : "edit"; } catch {}
const explorers = new Set();
function tweakpane() {
  if (!PREVIEW || document.getElementById("pt-pane")) return;
  const st = document.createElement("style");
  st.textContent = `#pt-pane{position:fixed;right:12px;bottom:12px;z-index:80;padding:.55rem .65rem;border:1px solid var(--ui-line-strong);border-radius:8px;background:#141b27f2;box-shadow:0 10px 28px rgba(0,0,0,.45);font-size:.74rem;max-width:calc(100vw - 24px)}
#pt-pane .h{display:flex;justify-content:space-between;gap:1rem;color:var(--muted);letter-spacing:.12em;text-transform:uppercase;font-size:.62rem;margin-bottom:.4rem}
#pt-pane .h button{all:unset;cursor:pointer;color:var(--muted)} #pt-pane .o{display:grid;gap:.25rem} #pt-pane.min .o{display:none}
#pt-pane .o button{text-align:left;font-size:.74rem;padding:.2rem .55rem}`;
  document.head.append(st);
  const el = document.createElement("div"); el.id = "pt-pane";
  el.innerHTML = `<div class="h"><span>model picker · preview</span><button aria-label="fold">–</button></div><div class="o">${Object.entries(PICKERS).map(([k, v]) => `<button class="ui-btn" value="${k}" aria-pressed="${k === picker}">${v}</button>`).join("")}</div>`;
  el.querySelector(".h button").addEventListener("click", () => el.classList.toggle("min"));
  el.querySelector(".o").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    picker = b.value; try { localStorage.setItem("pt-picker", picker); } catch {}
    for (const x of el.querySelectorAll(".o button")) x.setAttribute("aria-pressed", x === b);
    for (const f of explorers) f();
  });
  if (innerWidth < 600) el.classList.add("min"); // folded on a phone: tap – to open
  document.body.append(el);
}
const PK_CSS = `.pk-x{margin-left:.1rem;color:var(--muted);font-size:.85em}.ui-chip:hover .pk-x{color:var(--bright)}
.pk-wrap{position:relative;display:inline-flex}.pk-wrap .ui-btn{font-size:.72rem;padding:.12rem .55rem;line-height:1.45}
.pk-menu{min-width:17rem}.pk-opt{display:flex;align-items:center;gap:.55rem;width:100%;padding:.3rem .6rem .3rem .5rem;border:0;border-radius:var(--ui-radius);background:none;color:var(--text);font:inherit;text-align:left;cursor:pointer;white-space:nowrap}
.pk-opt:hover{background:var(--ui-hover);color:var(--bright)}.pk-opt .ui-swatch{margin:0}.pk-opt .nm{flex:1}.pk-opt .e{color:var(--muted);font-family:var(--ui-mono);font-size:.92em}
.pk-box{width:.95rem;height:.95rem;border:1.5px solid var(--muted);border-radius:3px;display:inline-grid;place-items:center;font-size:.68rem;line-height:1;flex:none;color:transparent;background:none;padding:0;cursor:pointer}
[aria-pressed="true"]>.pk-box,.pk-box[aria-pressed="true"]{background:var(--glow);border-color:var(--glow);color:#141b27}
.pk-menu .pk-top{display:flex;gap:.4rem;padding:.2rem .4rem .45rem;margin-bottom:.3rem;border-bottom:1px solid var(--ui-line)}
tr.pk-off>td:not(.pk-c){opacity:.42} td.pk-c{width:1.3rem;padding-right:.4rem!important} tr.pk-more td{color:var(--glow);cursor:pointer}
tr.pk-row td.key{cursor:pointer}.pk-bbtn{font-size:.8rem!important;padding:.22rem .65rem!important}.pk-bbtn[aria-expanded="true"]{border-color:var(--ui-on-line);color:var(--bright)}`;
const DEFAULT_SYS = {zs: ["claude-fable-5", "gpt", "gemini"], h: ["codex-astra-low", "claude-code-fable-high", "codex-gpt-low"]};
function crosses(sets, k) {
  // sets: [{p:[x,y], c:"#hex"}]; a dark halo under each so light colors read on the grey renders
  const a = 6 * k;
  return sets.map(({p, c}) => { const d = `M${p[0] - a} ${p[1] - a}L${p[0] + a} ${p[1] + a}M${p[0] - a} ${p[1] + a}L${p[0] + a} ${p[1] - a}`;
    return `<g opacity="0.78"><path d="${d}" stroke="rgba(6,12,8,.6)" stroke-width="${4.2 * k}" fill="none"/><path d="${d}" stroke="${c}" stroke-width="${2.3 * k}" fill="none"/></g>`; }).join("");
}
function ringsAt(tgt, k) {
  return RINGS.map((rr, i) => `<circle cx="${tgt[0]}" cy="${tgt[1]}" r="${rr}" fill="none" stroke="${RING_COL[i]}" stroke-width="${1.3 * k}" stroke-dasharray="${3 * k},${3 * k}"/>`).join("")
    + `<circle cx="${tgt[0]}" cy="${tgt[1]}" r="${1.6 * k}" fill="#22c55e"/>`;
}
// zoomed on the truth, wide enough to hold every answer (up to the whole image)
function zoomMany(path, tgt, sets) {
  const xs = [tgt[0], ...sets.map((s) => s.p[0])], ys = [tgt[1], ...sets.map((s) => s.p[1])];
  const x0b = Math.min(...xs), x1b = Math.max(...xs), y0b = Math.min(...ys), y1b = Math.max(...ys);
  const s = Math.min(512, Math.max(150, 1.25 * Math.max(x1b - x0b, y1b - y0b) + 40));
  const cx = (x0b + x1b) / 2, cy = (y0b + y1b) / 2;
  const x0 = Math.max(0, Math.min(512 - s, cx - s / 2)), y0 = Math.max(0, Math.min(512 - s, cy - s / 2));
  return `<svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}"><image href="${esc(img(path))}" width="512" height="512"/>${ringsAt(tgt, s / 200)}${crosses(sets, s / 200)}</svg>`;
}
const fullMany = (path, tgt, sets) => `<div style="position:relative"><img src="${esc(img(path))}" alt="" loading="lazy" width="512" height="512" style="display:block;width:100%;height:auto;border-radius:3px"><svg viewBox="0 0 512 512" aria-hidden="true" style="position:absolute;inset:0;background:none">${ringsAt(tgt, 1.6)}${crosses(sets, 1.6)}</svg></div>`;
const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

async function explorer(root) {
  const S = {};
  for (const k of SLICES.explorer) S[k] = await slice(k);
  const ex = {mode: "zs", ds: "v1", cond: null, qi: 0, qs: [], sel: new Set()};
  const cur = () => S[(ex.mode === "zs" ? "zs_" : "h_") + (ex.ds === "v1" ? "v1" : "wb")];
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope>
    <div class="ui-bar"><span class="ui-seg" data-name="xm"><button value="zs" aria-pressed="true">single-shot</button><button value="h">harness</button></span>
      <span class="ui-seg" data-name="xd"><button value="v1" aria-pressed="true">single part</button><button value="wb">workbench</button></span></div>
    <div data-pick></div><div data-body></div></figure>`;
  const pick = root.querySelector("[data-pick]"), body = root.querySelector("[data-body]");
  if (PREVIEW && !document.getElementById("pk-css")) { const st = document.createElement("style"); st.id = "pk-css"; st.textContent = PK_CSS; document.head.append(st); }
  explorers.add(() => controls(true)); tweakpane();
  // the model's error on the current question: its answers' mean pixel distance
  const errText = (sl, a) => {
    const rs = sl.R.filter((r) => r.sysA === a && r.condK === ex.cond && r.stem === ex.qs[ex.qi]), e = rs.map((r) => r.err).filter((x) => x != null);
    return !rs.length ? "—" : e.length ? fmt(mean(e), 1) + " px" : "no answer";
  };
  const setSel = (a, on) => { if (on) ex.sel.add(a); else ex.sel.delete(a); const sl = cur(); ex.sel = new Set(sl.systems.map((s) => s.alias).filter((x) => ex.sel.has(x))); };
  const sysOf = (sl, a) => sl.systems.find((s) => s.alias === a);
  // the chosen models' answers to the current question, grouped by model in the filter's order
  const answers = () => {
    const sl = cur(), stem = ex.qs[ex.qi];
    return sl.systems.filter((s) => ex.sel.has(s.alias)).map((s) => ({s, rs: sl.R.filter((r) => r.sysA === s.alias && r.condK === ex.cond && r.stem === stem)}));
  };
  function controls(keepQ) {
    const sl = cur(), qi = ex.qi;
    const keep = sl.systems.filter((s) => ex.sel.has(s.alias)).map((s) => s.alias);
    if (!keep.length) {
      const want = DEFAULT_SYS[ex.mode].filter((a) => sysOf(sl, a));
      (want.length ? want : sl.systems.slice(0, 3).map((s) => s.alias)).forEach((a) => keep.push(a));
    }
    ex.sel = new Set(keep);
    if (!sl.conds.includes(ex.cond)) ex.cond = sl.conds[Math.min(2, sl.conds.length - 1)];
    ex.qs = [...new Set(sl.R.filter((r) => r.condK === ex.cond).map((r) => r.stem))].sort((a, b) => a - b);
    ex.qi = keepQ ? Math.min(qi, Math.max(0, ex.qs.length - 1)) : 0;
    const nn = Math.max(1, ex.qs.length);
    const bField = picker === "b" ? `<span class="ui-field"><span class="ui-label">models</span><span class="pk-wrap"><button class="ui-btn pk-bbtn" type="button" data-pk-b aria-expanded="false"></button><div class="ui-menu pk-menu" hidden></div></span></span>` : "";
    const filt = picker === "edit" ? `<div class="ui-filter" data-name="xsys" data-max="4">
        <div class="ui-filter-head"><span class="ui-label">models</span></div>
        <div class="ui-filter-list">${sl.systems.map((s) => `<button class="ui-chip" value="${esc(s.alias)}" style="--c:${esc(s.colour)}" aria-pressed="${ex.sel.has(s.alias)}"><span class="nm">${esc(s.label)}</span><b></b></button>`).join("")}<button class="ui-btn" data-filter-toggle aria-expanded="false">Edit</button><button class="ui-btn" data-filter-all>All</button><button class="ui-btn" data-filter-none>None</button></div></div>`
      : picker === "a" ? `<div class="ui-filter"><div class="ui-filter-head"><span class="ui-label">models</span></div><div class="ui-filter-list" data-pk-a></div></div>` : "";
    pick.innerHTML = `<div class="ui-bar">
        <span class="ui-field"><span class="ui-label">view</span><span class="ui-select"><select name="xcond" aria-label="view change"${sl.conds.length < 2 ? " disabled" : ""}>${sl.conds.map((c) => `<option value="${c}"${c === ex.cond ? " selected" : ""}>${esc(LABEL[c])}</option>`).join("")}</select></span></span>
        ${bField}<span class="ui-gap"></span>
        <span class="ui-step" data-name="q" data-total="${nn}" data-value="${ex.qi + 1}"><button class="ui-icon" data-step="-1" aria-label="previous question">←</button><output>${ex.qi + 1} / ${nn}</output><button class="ui-icon" data-step="1" aria-label="next question">→</button></span></div>
      ${filt}`;
    window.ui.init(pick);

    draw();
  }
  function draw() {
    const sl = cur(), stem = ex.qs[ex.qi];
    // each chip notes that model's error on this question: its answers' mean pixel distance
    if (picker === "edit") for (const chip of pick.querySelectorAll(".ui-filter-list > .ui-chip")) chip.querySelector("b").textContent = errText(sl, chip.value);
    const opt = (s, box) => `<button type="button" class="pk-opt" value="${esc(s.alias)}" aria-pressed="${ex.sel.has(s.alias)}">${box ? `<span class="pk-box">✓</span>` : ""}<i class="ui-swatch" style="--c:${esc(s.colour)}"></i><span class="nm">${esc(s.label)}</span><span class="e">${errText(sl, s.alias)}</span></button>`;
    const pa = pick.querySelector("[data-pk-a]");
    if (pa) {
      const open = pa.querySelector(".pk-menu:not([hidden])") != null, rest = sl.systems.filter((s) => !ex.sel.has(s.alias));
      pa.innerHTML = sl.systems.filter((s) => ex.sel.has(s.alias)).map((s) => `<button class="ui-chip" type="button" data-pk-rm value="${esc(s.alias)}" style="--c:${esc(s.colour)}" aria-pressed="true" aria-label="remove ${esc(s.label)}"><span class="nm">${esc(s.label)}</span><b>${errText(sl, s.alias)}</b><span class="pk-x">✕</span></button>`).join("")
        + (rest.length ? `<span class="pk-wrap"><button class="ui-btn" type="button" data-pk-add aria-expanded="${open}">+ Add model</button><div class="ui-menu pk-menu"${open ? "" : " hidden"}>${rest.map((s) => opt(s, false)).join("")}</div></span>` : "");
    }
    const pb = pick.querySelector("[data-pk-b]");
    if (pb) {
      const n = ex.sel.size, menu = pb.nextElementSibling;
      pb.textContent = (n === sl.systems.length ? `All ${n} models` : n === 1 ? sl.systems.find((s) => ex.sel.has(s.alias)).label : `${n} models`) + " ▾";
      menu.innerHTML = `<div class="pk-top"><button class="ui-btn" type="button" data-pk-all>All</button><button class="ui-btn" type="button" data-pk-none>None</button></div>${sl.systems.map((s) => opt(s, true)).join("")}`;
    }
    if (stem == null) { body.innerHTML = `<div class="ui-state">No questions stored here.</div>`; return; }
    const b = sl.bundles[sl.stems[stem]], cv = b.conds[ex.cond], groups = answers();
    const sets = groups.flatMap(({s, rs}) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: s.colour})));
    const pane = (h, inner, which) => `<div><p class="ui-eyebrow">${h}</p><div class="ui-tile" data-modal="" data-slide="0" data-which="${which}" role="button" tabindex="0" aria-label="open ${h} full size">${inner}</div></div>`;
    const C = picker === "c";
    const listed = !C ? groups : sl.systems.filter((s) => ex.cOpen || ex.sel.has(s.alias)).map((s) => ({s, rs: sl.R.filter((r) => r.sysA === s.alias && r.condK === ex.cond && r.stem === stem)}));
    const box = (s) => C ? `<td class="pk-c"><button type="button" class="pk-box" data-pk-t value="${esc(s.alias)}" aria-pressed="${ex.sel.has(s.alias)}" aria-label="show ${esc(s.label)}">✓</button></td>` : "";
    const rowTag = (s) => C ? ` class="pk-row${ex.sel.has(s.alias) ? "" : " pk-off"}" data-a="${esc(s.alias)}"` : "";
    const nHidden = C ? sl.systems.length - ex.sel.size : 0;
    const rows = listed.map(({s, rs}) => {
      if (!rs.length) return `<tr${rowTag(s)}>${box(s)}<td class="key"><i class="ui-swatch" style="--c:${esc(s.colour)}"></i>${esc(s.label)}</td><td class="num na" data-v="0">0</td><td class="num na" colspan="2">not run here</td><td class="ui-wide-only"></td></tr>`;
      const e = rs.map((r) => r.err).filter((x) => x != null), ls = rs.map((r) => r.lsurf).filter((x) => x != null);
      const n = {}; for (const r of rs) n[r.cls] = (n[r.cls] || 0) + 1;
      const tags = CLS_ORDER.filter((c) => n[c]).map((c) => badge(c, rs.length > 1 ? n[c] : null)).join(" ");
      return `<tr${rowTag(s)}>${box(s)}<td class="key"><i class="ui-swatch" style="--c:${esc(s.colour)}"></i>${esc(s.label)}<div class="ui-narrow-only">${tags}</div></td><td class="num">${rs.length}</td>
        <td class="num" data-v="${e.length ? mean(e) : ""}">${e.length ? fmt(mean(e), 1) + " px" : "—"}</td>
        <td class="num" data-v="${ls.length ? mean(ls) : ""}">${ls.length ? pct(mean(ls)) : "—"}</td><td class="tags ui-wide-only">${tags}</td></tr>`;
    }).join("") + (C && nHidden > 0 ? `<tr class="pk-more" data-pk-more><td></td><td colspan="5">${ex.cOpen ? "Show only the chosen models ▴" : `Show ${nHidden} more model${nHidden > 1 ? "s" : ""} ▾`}</td></tr>` : C && ex.cOpen ? `<tr class="pk-more" data-pk-more><td></td><td colspan="5">Show only the chosen models ▴</td></tr>` : "");
    const reps = Math.max(0, ...groups.map((g) => g.rs.length));
    body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:0.9rem">
      ${pane("source image", fullSvg(b.src), "src")}${pane("target image", fullSvg(cv.img), "tgt")}${pane("answers vs truth", zoomMany(cv.img, cv.tgt, sets), "ans")}</div>
      ${groups.length || C ? `<p class="ui-eyebrow" style="margin:1rem 0 0.35rem">error</p><div class="ui-table compact airy" style="box-shadow:none"><table><thead><tr>${C ? `<th class="pk-c"></th>` : ""}<th data-sort>model</th><th class="num" data-sort data-info="Samples · This model's answers to this question">samples</th>
        <th class="num" data-sort data-info="Pixel error · Distance from the answer to the truth in the target image, in pixels${reps > 1 ? " · Mean over this model's answers" : ""}">pixel</th>
        <th class="num" data-sort data-info="Surface distance · From the answer to the truth, walking along the part's surface · As % of the part's size measured the same way (its geodesic diameter), capped at 100%${reps > 1 ? " · Mean over this model's answers" : ""}">surface</th>
        <th class="ui-wide-only">class</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="ui-state" style="min-height:4rem;margin-top:0.9rem">Choose a model to see its answers.</div>`}`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    // ui.init repeats each control's current value; only a real change redraws (else init -> redraw -> init loops)
    if (name === "xm" && value !== ex.mode) { ex.mode = value; controls(); }
    else if (name === "xd" && value !== ex.ds) { ex.ds = value; ex.cond = null; controls(); }
    else if (name === "xcond" && value !== ex.cond) { ex.cond = value; controls(); }
    else if (name === "xsys") { ex.sel = new Set(value ? value.split(",") : []); draw(); }
    else if (name === "q" && Number(value) - 1 !== ex.qi) { ex.qi = Number(value) - 1; draw(); }
  });
  // PREVIEW: picker clicks (A chips and add menu, B dropdown, C table checkboxes)
  root.addEventListener("click", (e) => {
    const t = e.target;
    const rm = t.closest("[data-pk-rm]"); if (rm) { setSel(rm.value, false); return draw(); }
    const add = t.closest("[data-pk-add]"); if (add) { const m = add.nextElementSibling; m.hidden = !m.hidden; add.setAttribute("aria-expanded", !m.hidden); return; }
    const o = t.closest(".pk-opt");
    if (o && o.closest("[data-pk-a]")) { setSel(o.value, true); draw(); const m = pick.querySelector("[data-pk-a] .pk-menu"); if (m) m.hidden = true; return; }
    if (o) { setSel(o.value, !ex.sel.has(o.value)); return draw(); }
    const bb = t.closest("[data-pk-b]"); if (bb) { const m = bb.nextElementSibling; m.hidden = !m.hidden; bb.setAttribute("aria-expanded", !m.hidden); return; }
    if (t.closest("[data-pk-all]")) { ex.sel = new Set(cur().systems.map((s) => s.alias)); return draw(); }
    if (t.closest("[data-pk-none]")) { ex.sel = new Set(); return draw(); }
    const tg = t.closest("[data-pk-t]") || (t.closest("tr.pk-row td.key") && t.closest("tr.pk-row"));
    if (tg) { const a = tg.value || tg.dataset.a; setSel(a, !ex.sel.has(a)); return draw(); }
    if (t.closest("[data-pk-more]")) { ex.cOpen = !ex.cOpen; return draw(); }
  });
  // a click outside closes an open picker menu
  document.addEventListener("click", (e) => {
    if (e.composedPath().some((n) => n.classList && n.classList.contains("pk-wrap"))) return;
    for (const m of root.querySelectorAll(".pk-menu:not([hidden])")) { m.hidden = true; m.previousElementSibling.setAttribute("aria-expanded", "false"); }
  });
  // a click on an image opens that image alone, full size
  root.addEventListener("click", (e) => {
    const t = e.target.closest(".ui-tile[data-which]");
    if (!t) return;
    const sl = cur(), dlg = dialogFor(root), stem = ex.qs[ex.qi], b = sl.bundles[sl.stems[stem]], cv = b.conds[ex.cond];
    const sets = answers().flatMap(({s, rs}) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: s.colour})));
    const which = t.dataset.which, title = {src: "Source image", tgt: "Target image", ans: "Answers vs truth"}[which];
    const view = which === "src" ? fullView(b.src) : which === "tgt" ? fullView(cv.img) : fullMany(cv.img, cv.tgt, sets);
    dlg.querySelector("[data-sub]").textContent = `${LABEL[ex.cond]} · question ${ex.qi + 1} of ${ex.qs.length}`;
    const foot = dlg.querySelector(".ui-modal-foot");
    foot.hidden = which !== "ans"; foot.textContent = "Rings at r, 2r and 3r, r = 6.7 px; each cross is an answer, in its model's color. Esc closes.";
    dlg.querySelector(".ui-modal-body").innerHTML = `<div class="ui-slide" data-title="${title}" hidden><div style="max-width:min(100%, calc(100dvh - 10rem));margin:0 auto">${view}</div></div>`;
    t.dataset.modal = dlg.id;
  });
  // ← → step the explorer under the pointer, unless a menu or the modal has the keys
  root.addEventListener("pointerenter", () => { activeExplorer = root; });
  root.addEventListener("focusin", () => { activeExplorer = root; });
  controls();
}
let activeExplorer = null;
document.addEventListener("keydown", (e) => {
  if (!activeExplorer || (e.key !== "ArrowRight" && e.key !== "ArrowLeft") || document.querySelector("dialog.ui-modal[open]")) return;
  if (e.target.closest && e.target.closest(".ui-seg, .ui-select, .ui-filter, input, textarea")) return;
  activeExplorer.querySelector(`.ui-step [data-step="${e.key === "ArrowRight" ? 1 : -1}"]`)?.click();
});

// ---------- mount ----------
let count = 0;
function mountAll() {
  for (const el of document.querySelectorAll(".widget-mount[data-widget-src]")) {
    // resolved against this module's own URL: the first page of a visit is served inside the sky wrapper as
    // about:srcdoc, where location.href is no base for a relative path
    if (new URL(el.dataset.widgetSrc, import.meta.url).pathname !== new URL(import.meta.url).pathname || el.dataset.mounted) continue;
    el.dataset.mounted = "1"; el.dataset.n = el.dataset.n || String(++count);
    const name = el.dataset.widget;
    el.innerHTML = `<div class="ui-state" role="status"><span class="ui-loader" data-kind="rings"></span>Loading the figure…</div>`;
    const run = !window.ui ? Promise.reject(new Error("the figure kit (ui.js) is not on this page"))
      : name === "explorer" ? explorer(el) : name === "results-harness-workbench" ? table(el, "h_wb", true)
      : SLICES[name] ? table(el, SLICES[name][0], false) : Promise.reject(new Error(`no widget named "${name}"`));
    run.then(() => window.ui.init(el)).catch((e) => {
      for (const k of SLICES[name] || []) delete cache[k];
      el.innerHTML = `<div class="ui-state error" role="alert"><span>The figure's data did not load.</span><span class="why">${esc(e.message)}</span><button class="ui-btn glow">Try again</button></div>`;
      el.querySelector(".ui-btn").addEventListener("click", () => { delete el.dataset.mounted; mountAll(); });
    });
  }
}
// ui.js is a classic deferred script and this a module: both run after parsing, ui.js first, but wait for it to be safe
if (window.ui) mountAll(); else addEventListener("DOMContentLoaded", mountAll);
