// Pointing benchmark figures, rendered into the article's own DOM.
// Embedded from the draft as ![[pointing-figures/widgets.js|<name>]], where <name> is one of
//   explorer · results-single-shot (both datasets) · results-single-part · results-workbench · results-harness-workbench
//   and the static figures above the tables: goal · drone · task · answers · grading
//   open-weights-degradation (the degradation figure on the open-weights models)
//   surface-examples (a carousel of questions where a click close in pixels is far along the surface)
//   and the discussion figures: progress · misses · misses-overlap · degradation · open-weights (one question at a time) · open-weights-table
//   carbon-argon (Gemini 4 Carbon and Argon only, large view change: grading classes and the misses overlap in one figure)
//   results-models (single-shot table with a models switch: smartest, open weights, both)
//   architecture (the Molmo 3 architecture card, arch-molmo3.svg)
//   training-data (the appendix table: reads the Markdown table under the embed, adds thumbnails and a modal)
//   variance (the variance study: per-question mean pairwise click distance across repeats, from data-variance.json)
// The post is single-shot only (2026-11-30): the explorer shows no harness switch unless its slices are listed in SLICES.
// The site turns each embed into <div class="widget-mount" data-widget="<name>"> and loads this module once.
// Everything is drawn with the figure kit (hadsed.com/design-system: ui.css + ui.js), which the page loads:
// .ui-fig frame, .ui-bar / .ui-seg / .ui-select / .ui-step controls, .ui-table with sort and column details,
// .ui-drawer rows, .ui-tiles, a .ui-modal <dialog>, .ui-badge for the grading classes, .ui-state for loading and failure.
// Data and images sit next to this file: data-<slice>.json and img/*.webp (built by figure-build/).
const BASE = new URL(".", import.meta.url);
// the page loads this script as widgets.js?v=<hash>; data files get the same tag so a new build skips stale caches
const VER = new URL(import.meta.url).search;
const SLICES = {explorer: ["zs_v1", "zs_wb"], "results-single-part": ["zs_v1"], "results-single-shot": ["zs_v1", "zs_wb"],
                "results-workbench": ["zs_wb"], "results-harness-workbench": ["h_wb"],
                task: ["zs_v1", "zs_wb"], answers: ["zs_wb"], grading: ["zs_v1", "zs_wb"], goal: [], drone: [],
                progress: ["zs_v1", "zs_wb"], misses: ["zs_v1", "zs_wb"], "misses-overlap": ["zs_v1", "zs_wb"], degradation: ["zs_v1", "zs_wb"], "open-weights": ["zs_v1", "zs_wb"], "open-weights-table": ["zs_v1", "zs_wb"], "surface-examples": ["zs_v1", "zs_wb"], "open-weights-degradation": ["zs_v1", "zs_wb"], "carbon-argon": ["zs_v1", "zs_wb"], variance: ["zs_v1", "zs_wb"]};
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const R6 = 6.7, RINGS = [R6, 2 * R6, 3 * R6], RING_COL = ["#22c55e", "#eab308", "#ef4444"], ANSWER = "#3b82f6";
const PIXEL = new Set(["same_image", "exact_2d", "view_roll"]);
const LABEL = {same_image: "Same image", exact_2d: "Exact 2D transform", view20: "Small view change", view60: "Large view change",
               view_roll: "Camera roll", view_small: "Small view change", view_large: "Large view change"};
// table heads stay short; the column details card (data-info) carries the full name
// toggle labels: lowercase, like every other toggle
const TOG = {same_image: "same image", exact_2d: "exact 2D", view20: "small view", view60: "large view", view_roll: "roll", view_small: "small view", view_large: "large view"};
const SHORT = {same_image: "Same image", exact_2d: "Exact 2D", view20: "Small view", view60: "Large view", view_roll: "Roll", view_small: "Small view", view_large: "Large view"};
const CLS_NAME = {precise: "precise", near: "near", mid: "mid", wrong_region: "wrong place", background: "off the part",
                  wrong_part: "wrong object", off_canvas: "off canvas", undecodable: "no answer"};
const CLS_COL = {precise: "#2a9d8f", near: "#8bbf5a", mid: "#5b8fb9", wrong_region: "#d08a2e", background: "#d9534f",
                 wrong_part: "#c0397a", off_canvas: "#a33", undecodable: "#7d8590"};
const CLS_ORDER = Object.keys(CLS_COL);
const GROUP_ORDER = {company: ["OpenAI", "Anthropic", "Google", "Meta", "Alibaba", "DeepSeek", "Moonshot", "Mistral", "NVIDIA", "Zhipu", "Ai2", "Reference"],
                     tier: ["smartest", "mid", "small", "open weights", "reference"],
                     access: ["closed API", "open weights", "reference"]};
const GROUP_NAME = {"closed API": "Closed API", smartest: "Smartest", mid: "Mid", small: "Small", "open weights": "Open weights", reference: "Reference"};
// grading class -> the kit's badge tone (ui.css .ui-badge[data-tone])
const TONE = {precise: "precise", near: "near", mid: "mid", wrong_region: "wrong", background: "off", wrong_part: "object", off_canvas: "off", undecodable: "none"};
const badge = (c, n) => `<span class="ui-badge" data-tone="${TONE[c] || "none"}">${esc(CLS_NAME[c] || c)}${n != null ? ` <b>${n}</b>` : ""}</span>`;
const img = (p) => new URL("img/" + p.replace(/\//g, "-").replace(/\.png$/, ".webp"), BASE).href;
const fmt = (x, d) => x == null || isNaN(x) ? "—" : Number(x).toFixed(d);
// a loss is stored as a ratio from 0 to 1 (pixel: of the image diagonal; surface: of the part's geodesic diameter).
// Shown in its own units: pixel loss back in pixels (times the 512 × 512 image's diagonal), surface loss as a percent.
const DIAG = Math.hypot(512, 512);
const lossStr = (x, unit) => x == null || isNaN(x) ? "—" : unit === "px" ? (x * DIAG).toFixed(1) + " px"
  : (x * 100 < 1 ? (x * 100).toFixed(2) : (x * 100).toFixed(1)) + "%";
// the unit of a column's numbers under a loss mode: pixels, or % where surface loss exists (the camera moves)
const unitOf = (c, m) => m === "px" || PIXEL.has(c) ? "px" : "surf";
const short = (stem) => stem.replace(/_s\d+$/, "").replace(/^workbench_/, "");
const famName = (stem) => short(stem).replace(/_\d+$/, "").replace(/_/g, " ");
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
// one colour per model, used by every widget: each maker keeps its hue family (OpenAI blues, Anthropic pinks, Google
// oranges), and the models a figure compares side by side (the progress chains) differ in both hue and lightness
const MODEL_COL = {"gpt-5.5": "#22d3ee", "gpt": "#2563eb", "gpt-6.2-astra": "#8b5cf6", "gpt-6.2-sol": "#60a5fa", "gpt-6.1-terra": "#0891b2", "gpt-6-luna": "#7dd3fc",
  "opus-5": "#f472b6", "claude-fable-5": "#d946ef", "fable-5.2": "#9f1239", "opus-5.5": "#a855f7",
  "gemini": "#ca8a04", "gemini-robotics": "#9a3412", "gemini-4-neon": "#fb923c", "gemini-4-carbon": "#f59e0b", "gemini-4-argon": "#facc15", "gemini-4-hydrogen": "#65a30d", "gemma4-31b": "#a16207",
  "muse-spark-open": "#cbd5e1", "muse-glimmer-30b": "#94a3b8", "muse-wonder": "#64748b", "qwen3-vl-235b": "#2dd4bf",
  "molmo3-8b": "#16a34a", "molmo3-4b": "#86efac"};
async function slice(k) {
  if (!cache[k]) cache[k] = getJSON(new URL(`data-${k}.json${VER}`, BASE)).then((d) => {
    const R = d.rows.map((a) => { const o = {}; d.cols.forEach((c, i) => { o[c] = a[i]; }); return o; });
    for (const r of R) { r.sysA = d.systems[r.sys].alias; r.condK = d.conds[r.cond]; r.stemK = d.stems[r.stem]; r.key = k; }
    for (const x of d.systems) if (MODEL_COL[x.alias]) x.colour = MODEL_COL[x.alias];
    return Object.assign(d, {R: bestOfReps(fillUnanswered(R, d, k), d.systems), key: k});
  });
  return cache[k];
}
// A question a model never answered (no row at all, e.g. the call failed) counts as a miss, like an answer that did
// not parse: full pixel and surface loss, class "no answer" (Had, 2026-12-05). The questions of a condition are the
// ones any non-reference model answered; the reference rows (human, DINOv2) are left as they are.
function fillUnanswered(R, d, k) {
  const ref = new Set(d.systems.map((s, i) => s.company === "Reference" ? i : -1).filter((i) => i >= 0));
  const qs = new Map(), have = new Set();
  for (const r of R) {
    have.add(r.sys + ":" + r.cond + ":" + r.stem);
    if (!ref.has(r.sys)) { if (!qs.has(r.cond)) qs.set(r.cond, new Set()); qs.get(r.cond).add(r.stem); }
  }
  const out = R.slice();
  d.systems.forEach((s, i) => {
    if (ref.has(i)) return;
    for (const [cond, stems] of qs) for (const stem of stems) {
      if (have.has(i + ":" + cond + ":" + stem)) continue;
      const condK = d.conds[cond], stemK = d.stems[stem];
      out.push({sys: i, cond, stem, rep: 0, pred: null, err: null, lpx: 1, lsurf: PIXEL.has(condK) ? null : 1, cls: "undecodable",
        family: d.bundles[stemK].family, cost: null, wall: null, sysA: s.alias, condK, stemK, key: k, unanswered: true});
    }
  });
  return out;
}
// Some models ran 3 to 5 answers per question; every model is scored on its best one.
// One rule: per question keep the whole attempt with the lowest pixel loss (a miss counts as worst).
// Its dot, class, pixel loss and surface loss all come from that one attempt, whatever the toggle shows.
// Every model with repeats (Had, 2026-12-04): one answer per question, everywhere.
function bestOfReps(R, systems) {
  const by = new Map();
  for (const r of R) { const id = r.sys + ":" + r.cond + ":" + r.stem; if (!by.has(id)) by.set(id, []); by.get(id).push(r); }
  const lo = (v) => v == null ? Infinity : v, out = [];
  for (const rs of by.values()) {
    if (rs.length === 1) { out.push(rs[0]); continue; }
    const b = rs.reduce((x, y) => lo(y.lpx) < lo(x.lpx) ? y : x);
    // cost and time stay per answer: the mean over every attempt, so picking the best one does not pick its price
    const avgOf = (k) => { const v = rs.map((r) => r[k]).filter((x) => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : b[k]; };
    out.push({...b, rep: 0, nrep: rs.length, cost: avgOf("cost"), wall: avgOf("wall")});
  }
  return out;
}
// two losses, as the draft defines them: pixel, and surface where the camera moves. Where it does not (same image,
// exact 2D, roll) there is no surface loss, so the surface view shows pixel loss in those columns.
const LOSSES = ["px", "surf"];
const lossOf = (r, mode) => mode === "px" || PIXEL.has(r.condK) ? r.lpx : r.lsurf;
// one line for a column's details card: which loss the numbers are, for this condition, and in what unit
const lossLine = (c, m) => m === "px" || PIXEL.has(c)
  ? `Pixel loss · Distance in the target image, in pixels (capped at the 724 px diagonal)${m === "surf" ? " · No surface loss here: the camera does not move" : ""}`
  : "Surface loss · Distance along the part's surface, as % of its geodesic diameter";
// the loss toggle every table shares: pixel or surface; pixel is the default (Had, 2026-12-04)
const lossSeg = (name = "loss") => `<span class="ui-field"><span class="ui-label">loss</span><span class="ui-seg" data-name="${name}"><button value="px" aria-pressed="true">pixel</button><button value="surf">surface</button></span></span>`;
// a cell's or a group's loss: mean over part families of the mean over that family's answers
// stat: "mean" (the default) or "median" over the part families; repeats are already reduced to the best answer (bestOfReps)
function famMean(rs, mode, stat = "mean") {
  const by = new Map();
  for (const r of rs) { const v = lossOf(r, mode); if (v == null) continue; if (!by.has(r.family)) by.set(r.family, []); by.get(r.family).push(v); }
  if (!by.size) return null;
  const fs = [...by.values()].map((a) => a.reduce((x, y) => x + y, 0) / a.length);
  return stat === "median" ? median(fs) : fs.reduce((x, y) => x + y, 0) / fs.length;
}
// the per-family losses themselves (repeats reduced to their mean), for the histograms
function famVals(rs, mode) {
  const by = new Map();
  for (const r of rs) { const v = lossOf(r, mode); if (v == null) continue; if (!by.has(r.family)) by.set(r.family, []); by.get(r.family).push(v); }
  return [...by.values()].map((a) => a.reduce((x, y) => x + y, 0) / a.length);
}
const STATS = ["mean", "median"];
const statSeg = (name = "stat", def = "mean") => `<span class="ui-field"><span class="ui-label">metric</span><span class="ui-seg" data-name="${name}"><button value="mean" aria-pressed="${def === "mean"}">mean</button><button value="median" aria-pressed="${def === "median"}">median</button></span></span>`;
const STAT_LINE = {mean: "Mean over part families", median: "Median over part families"};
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
// the other cell chart: the share of a cell's answers in each grading class, one bar per class in CLS_ORDER
// (full height = every answer). Kit: a second .spark with class "alt", shown when the figure has data-spark="alt".
function classBar(rs) {
  if (rs.length < 3) return "";
  const w = 80, h = 12, n = {}, bw = w / CLS_ORDER.length;
  for (const r of rs) n[r.cls] = (n[r.cls] || 0) + 1;
  return `<svg class="spark alt" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="grading classes">` + CLS_ORDER.map((c, i) => {
    const k = n[c] || 0, bh = k ? Math.max(1, Math.round(h * k / rs.length)) : 0;
    return `<rect x="${(i * bw).toFixed(1)}" y="${h - bh}" width="${(bw - 1).toFixed(1)}" height="${bh}" fill="${CLS_COL[c]}"><title>${esc(CLS_NAME[c])}: ${k} of ${rs.length}</title></rect>`;
  }).join("") + `</svg>`;
}
// the cell chart toggle: the spread of single-answer losses, or the grading classes (classBar)
const ccSeg = (name = "cc") => `<span class="ui-field"><span class="ui-label">cell chart</span><span class="ui-seg" data-name="${name}"><button value="dist" aria-pressed="true">distribution</button><button value="cls">grading class</button></span></span>`;
const ccSet = (fig, v) => { if (v === "cls") fig.dataset.spark = "alt"; else delete fig.dataset.spark; };

const counts = (rs) => { const n = {}; for (const r of rs) n[r.cls] = (n[r.cls] || 0) + 1; return CLS_ORDER.filter((c) => n[c]).map((c) => badge(c, n[c])).join(" "); };
const offBy = (r) => r.err == null ? "no answer" : fmt(r.err, 1) + " px";

// ---------- modal: one kit <dialog> per figure, its slides written just before it opens ----------
function dialogFor(root) {
  let dlg = root.querySelector("dialog.ui-modal");
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "ui-modal"; dlg.id = `ptw-m-${root.dataset.n}`; dlg.setAttribute("aria-label", "answers");
    dlg.innerHTML = `<div class="ui-modal-head"><span class="tt"><span class="t"></span><span class="ui-muted" data-sub></span></span>
      <span class="ctl"><span class="ui-modal-count"></span><button class="ui-icon" data-modal-step="-1" aria-label="previous">←</button><button class="ui-icon" data-modal-step="1" aria-label="next">→</button><button class="ui-icon" data-modal-close aria-label="close">✕</button></span></div>
      <div class="ui-modal-body"></div><p class="ui-modal-foot" hidden></p>`;
    root.append(dlg);
  }
  return dlg;
}
const SCEN = (k) => k.endsWith("wb") ? "workbench" : "single part";
const subOf = (sl, cond, who) => [who, SCEN(sl.key), LABEL[cond].toLowerCase()].filter(Boolean).join(" · ");
function fillModal(root, sl, list, who) {
  const dlg = dialogFor(root);
  dlg.querySelector(".ui-modal-foot").hidden = true;
  dlg.querySelector(".ui-modal-body").innerHTML = list.map((r) => {
    const b = sl.bundles[r.stemK], cv = b.conds[r.condK];
    return `<div class="ui-slide" data-title="${esc(famName(r.stemK))}" data-sub="${esc(subOf(sl, r.condK, who))}" hidden>
      <div class="ui-pair"><div><p class="h">source</p>${fullView(b.src)}</div><div><p class="h">target</p>${fullView(cv.img, cv.tgt, r.pred)}</div></div>
      <div class="ui-kv"><div><span>answer</span><span class="ui-mono">${r.pred ? r.pred.map(Math.round).join(", ") : "none"}</span></div>
        <div><span>truth</span><span class="ui-mono">${cv.tgt.map(Math.round).join(", ")}</span></div>
        <div><span>off by</span><span class="ui-mono">${offBy(r)}</span></div><div>${badge(r.cls)}</div>
        <div><span>loss</span><span class="ui-mono">pixel ${lossStr(r.lpx, "px")}${r.lsurf != null ? ` · surface ${lossStr(r.lsurf, "surf")}` : ""}</span></div>
        <div><span>family</span>${esc(b.family.replace(/_/g, " "))}</div></div></div>`;
  }).join("");
  return dlg.id;
}

// ---------- results table ----------
// host: the figure that holds the controls, when the table sits inside a larger figure (results-single-shot)
async function table(root, key, harness, host, keep) {
  const H = host || root;
  const sl = await slice(key), conds = sl.conds, n = root.dataset.n;
  const nOf = (c) => new Set(sl.R.filter((r) => r.condK === c).map((r) => r.stemK)).size;
  const hasSurf = conds.some((c) => !PIXEL.has(c));
  // the gold square: the best model in each column, per loss; the reference rows (human, DINOv2) do not compete
  // keep (optional): (system, models switch value) -> shown; the Molmo 3 follow-up's results-models figure
  const best = {};
  let shownSys, systems;
  const pick = (which) => {
    shownSys = sl.systems.filter((s) => !keep || keep(s, which)); systems = shownSys.slice();
    for (const m of LOSSES) for (const t of STATS) for (const c of conds) best[m + t + c] = Math.min(...shownSys.filter((s) => s.tier !== "reference").map((s) => famMean(cellRows(sl, s.alias, c), m, t) ?? Infinity));
  };
  pick("both");
  const val = (rs, m, t, c) => { const v = famMean(rs, m, t); return `<span class="v${v != null && Math.abs(v - best[m + t + c]) < 1e-12 ? " best" : ""}">${lossStr(v, unitOf(c, m))}</span>${spark(rs.map((r) => lossOf(r, m)).filter((x) => x != null))}`; };
  // the details card follows the loss and statistic toggles (rewritten on each change below)
  const info = (c, m, t = "mean") => `${LABEL[c]} · ${lossLine(c, m)} · ${STAT_LINE[t]}; lower is better · N = ${nOf(c)} questions`;
  const head = `<tr><th data-sort data-resize="model" data-w="9rem">model</th>` + (harness ? `<th data-sort data-info="Harness · The coding agent the model runs inside">harness</th><th data-sort data-info="Effort · The model's reasoning effort setting inside the harness">effort</th>` : "") + conds.map((c) => `<th class="num" data-sort data-c="${c}" data-info="${esc(info(c, "px"))}">${esc(SHORT[c] || LABEL[c])}</th>`).join("")
    + (harness ? `<th class="num" data-sort data-info="Precise · Answers within r = 6.7 px · one answer per question">precise</th><th class="num" data-sort data-info="Cost · Mean dollars per question">$ / question</th><th class="num" data-sort data-info="Time · Median wall time per question">time</th>` : "") + `</tr>`;
  const ncol = 1 + conds.length + (harness ? 5 : 0);
  // harness rows carry "Harness · model · effort" as one label; the table shows model and harness as their own columns
  if (harness) for (const s of sl.systems) if (!s.hname) { const [h, m, e] = s.label.split(" · "); Object.assign(s, {hname: h, model: m, effort: e}); }
  if (harness) systems.sort((a, b) => famMean(cellRows(sl, a.alias, conds[0]), "px") - famMean(cellRows(sl, b.alias, conds[0]), "px"));
  const rowOf = (s) => {
    const si = sl.systems.indexOf(s);
    let h = harness
      ? `<tr data-s="${si}"><td class="key"><i class="ui-swatch" style="--c:${esc(s.colour)}"></i><span class="ui-clip">${esc(s.model)}</span></td><td>${esc(s.hname)}</td><td>${esc(s.effort)}</td>`
      : `<tr data-s="${si}"><td class="key"><i class="ui-swatch" style="--c:${esc(s.colour)}"></i><span class="ui-clip">${esc(s.label)}</span></td>`;
    for (const c of conds) {
      const rs = cellRows(sl, s.alias, c);
      if (!rs.length) { h += `<td class="num na">—</td>`; continue; }
      // one number per loss and statistic; the toggles show one (shown() below)
      const inner = LOSSES.flatMap((m) => STATS.map((t) => `<span data-lm="${m}" data-lt="${t}"${m === "px" && t === "mean" ? "" : " hidden"}>${val(rs, m, t, c)}</span>`)).join("");
      h += `<td class="num" data-drawer="ptw-${n}-${si}-${c}" data-a="${esc(s.alias)}" data-c="${c}">${inner}${classBar(rs)}</td>`;
    }
    if (harness) {
      const rs = cellRows(sl, s.alias, conds[0]);
      const cost = rs.map((r) => r.cost).filter((x) => x != null), wall = rs.map((r) => r.wall).filter((x) => x != null);
      const p = rs.filter((r) => r.cls === "precise").length;
      h += `<td class="num" data-v="${p}">${p} / ${rs.length}</td><td class="num" data-v="${cost.length ? cost.reduce((a, b) => a + b, 0) / cost.length : ""}">${cost.length ? "$" + fmt(cost.reduce((a, b) => a + b, 0) / cost.length, 2) : "—"}</td><td class="num" data-v="${wall.length ? median(wall) : ""}">${wall.length ? Math.round(median(wall)) + " s" : "—"}</td>`;
    }
    return h + `</tr>`;
  };
  // grouping: by maker or by class (smartest, mid, small, ...); inside a group, best first by mean loss over the columns
  const canGroup = harness || systems.every((s) => s.company && s.tier && s.access);
  const avg = (s) => { const v = conds.map((c) => famMean(cellRows(sl, s.alias, c), "px")).filter((x) => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : Infinity; };
  const body = (by) => {
    if (!canGroup || by === "none") return systems.map(rowOf).join("");
    const key = by, order = GROUP_ORDER[key] || [];
    const names = [...new Set(systems.map((s) => s[key]))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return names.map((g) => { const ms = systems.filter((s) => s[key] === g).sort((a, b) => avg(a) - avg(b));
      return `<tr class="ui-group"><th colspan="${ncol}" scope="rowgroup">${esc(GROUP_NAME[g] || g)}<span class="n">${ms.length}</span></th></tr>` + ms.map(rowOf).join(""); }).join("");
  };
  const grouper = !canGroup ? "" : harness
    ? `<span class="ui-field"><span class="ui-label">group</span><span class="ui-seg" data-name="group"><button value="model" aria-pressed="true">model</button><button value="hname">harness</button></span></span>`
    : `<span class="ui-field"><span class="ui-label">group</span><span class="ui-seg" data-name="group"><button value="company" aria-pressed="true">maker</button><button value="tier">class</button><button value="access">open / closed</button></span></span>`;
  const rows = body(!canGroup ? "none" : harness ? "model" : "company");
  const toggle = (hasSurf ? lossSeg() : "") + statSeg() + ccSeg();
  root.innerHTML = host ? `<div class="ui-table"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>` : `<figure class="ui-fig" data-ui-scope>
    ${toggle || grouper ? `<div class="ui-bar">${grouper}${toggle}</div>` : ""}
    <div class="ui-table"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>
    <figcaption>Loss over part families, <em>lower is better</em>; the bars under each number are the spread of single answers from 0 to 1, or their grading classes. Click a cell for its answers.</figcaption></figure>`;
  const mode = () => H.querySelector('.ui-seg[data-name="loss"]')?.dataset.value || "px";
  const stat = () => H.querySelector('.ui-seg[data-name="stat"]')?.dataset.value || "mean";
  const shown = () => { const m = mode(), t = stat(); for (const el of root.querySelectorAll("tbody [data-lm]")) el.hidden = el.dataset.lm !== m || el.dataset.lt !== t; };
  // a new grouping redraws the body; ui.js then re-applies any column sort inside the groups.
  // A new loss or statistic swaps the shown numbers and rewrites the column details to name them.
  H.addEventListener("ui:change", (e) => {
    if (e.detail.name === "cc") { if (!host) ccSet(root.querySelector("figure"), e.detail.value); return; }
    if (e.detail.name === "loss" || e.detail.name === "stat") { shown(); for (const th of root.querySelectorAll("th[data-c]")) th.dataset.info = info(th.dataset.c, mode(), stat()); return; }
    if (e.detail.name === "models") pick(e.detail.value); else if (e.detail.name !== "group") return;
    const by = H.querySelector('.ui-seg[data-name="group"]')?.dataset.value || "company";
    const tb = root.querySelector("tbody"); tb.innerHTML = body(e.detail.name === "group" ? e.detail.value : by); shown();
  });
  // A cell's drawer row is written on its first click, just before ui.js opens it (this listener runs first).
  root.addEventListener("click", (e) => {
    const td = e.target.closest("td[data-drawer]");
    if (td && !document.getElementById(td.dataset.drawer)) {
      const m = mode(), s = sl.systems.find((x) => x.alias === td.dataset.a), c = td.dataset.c;
      const list = cellRows(sl, s.alias, c).slice().sort((a, b) => (lossOf(a, m) ?? 2) - (lossOf(b, m) ?? 2) || (a.err ?? 1e9) - (b.err ?? 1e9));
      const tr = document.createElement("tr"); tr.className = "ui-drawer"; tr.id = td.dataset.drawer; tr.hidden = true;
      tr._list = list; tr._sub = s.label;
      tr.innerHTML = `<td class="ui-drawer-cell" colspan="${ncol}"><div class="ui-drawer-in">
        <div class="ui-drawer-head"><span class="t">${esc(s.label)}</span><span>${counts(list)}</span>
        <button class="ui-icon" data-drawer-close aria-label="close">✕</button></div>
        <div class="ui-tiles scroll">${list.map((r, i) => { const cv = sl.bundles[r.stemK].conds[r.condK];
          return `<button class="ui-tile" data-modal="" data-slide="${i}" aria-label="answer ${i + 1}, ${esc(CLS_NAME[r.cls])}">${zoomSvg(cv.img, cv.tgt, r.pred, 110)}<span class="cap"><span style="color:var(--tone-${TONE[r.cls]})">●</span><span>${r.err == null ? "—" : fmt(r.err, 1) + " px"}</span></span></button>`; }).join("")}</div></div></td>`;
      td.parentNode.after(tr);
    }
    const tile = e.target.closest(".ui-tile[data-modal]");
    if (tile) { const tr = tile.closest("tr.ui-drawer"); tile.dataset.modal = fillModal(root, sl, tr._list, tr._sub); }
  });
}

// ---------- single-shot results: both datasets in one figure ----------
// First line picks the dataset; the second groups the rows and picks the loss. Each dataset is its own table
// (its own columns), shown one at a time; both follow the shared controls.
const modelsSeg = `<span class="ui-field"><span class="ui-label">models</span><span class="ui-seg" data-name="models"><button value="smartest">smartest</button><button value="open">open weights</button><button value="both" aria-pressed="true">both</button></span></span>`;
async function singleShot(root, keep) {
  await Promise.all([slice("zs_v1"), slice("zs_wb")]);
  const n = root.dataset.n;
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope>
    <div class="ui-bar"><span class="ui-field"><span class="ui-label">scenario</span><span class="ui-seg" data-name="ds"><button value="v1">single part</button><button value="wb" aria-pressed="true">workbench</button></span></span>${keep ? modelsSeg : ""}</div>
    <div class="ui-bar"><span class="ui-field"><span class="ui-label">group</span><span class="ui-seg" data-name="group"><button value="company" aria-pressed="true">maker</button><button value="tier">class</button><button value="access">open / closed</button></span></span>
      ${lossSeg()}${statSeg()}${ccSeg()}</div>
    <div data-for="ds" data-when="v1" data-n="${n}a" hidden></div><div data-for="ds" data-when="wb" data-n="${n}b"></div>
</figure>`;
  const fig = root.querySelector("figure");
  fig.addEventListener("ui:change", (e) => { if (e.detail.name === "cc") ccSet(fig, e.detail.value); });
  await table(root.querySelector('[data-when="v1"]'), "zs_v1", false, fig, keep);
  await table(root.querySelector('[data-when="wb"]'), "zs_wb", false, fig, keep);
}

// ---------- explorer ----------
// One question at a time: every answer the chosen models gave to it sits on the same target image,
// each model's crosses in its own color. The model filter (.ui-filter) picks the models.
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
  const ex = {mode: "zs", ds: "wb", cond: null, qi: 0, qs: [], sel: new Set()};
  const cur = () => S[(ex.mode === "zs" ? "zs_" : "h_") + (ex.ds === "v1" ? "v1" : "wb")];
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope>
    <div class="ui-bar">${S.h_v1 ? `<span class="ui-seg" data-name="xm"><button value="zs" aria-pressed="true">single-shot</button><button value="h">harness</button></span>` : ""}
      <span class="ui-field"><span class="ui-label">scenario</span><span class="ui-seg" data-name="xd"><button value="v1">single part</button><button value="wb" aria-pressed="true">workbench</button></span></span></div>
    <div data-pick></div><div data-body></div></figure>`;
  const pick = root.querySelector("[data-pick]"), body = root.querySelector("[data-body]");
  const sysOf = (sl, a) => sl.systems.find((s) => s.alias === a);
  // the chosen models' answers to the current question, grouped by model in the filter's order
  const answers = () => {
    const sl = cur(), stem = ex.qs[ex.qi];
    return sl.systems.filter((s) => ex.sel.has(s.alias)).map((s) => ({s, rs: sl.R.filter((r) => r.sysA === s.alias && r.condK === ex.cond && r.stem === stem)}));
  };
  function controls() {
    const sl = cur();
    const keep = sl.systems.filter((s) => ex.sel.has(s.alias)).map((s) => s.alias);
    if (!keep.length) {
      const want = DEFAULT_SYS[ex.mode].filter((a) => sysOf(sl, a));
      (want.length ? want : sl.systems.slice(0, 3).map((s) => s.alias)).forEach((a) => keep.push(a));
    }
    ex.sel = new Set(keep);
    if (!sl.conds.includes(ex.cond)) ex.cond = sl.conds.find((c) => LARGE.has(c)) || sl.conds[sl.conds.length - 1];
    ex.qs = [...new Set(sl.R.filter((r) => r.condK === ex.cond).map((r) => r.stem))].sort((a, b) => a - b);
    ex.qi = 0;
    const nn = Math.max(1, ex.qs.length);
    pick.innerHTML = `<div class="ui-bar">
        <span class="ui-field"><span class="ui-label">view</span><span class="ui-seg fit" data-name="xcond">${sl.conds.map((c) => `<button value="${c}" aria-pressed="${c === ex.cond}">${esc(TOG[c])}</button>`).join("")}</span></span>
        <span class="ui-gap"></span>
        <span class="ui-step" data-name="q" data-total="${nn}" data-value="${ex.qi + 1}"><button class="ui-icon" data-step="-1" aria-label="previous question">←</button><output>${ex.qi + 1} / ${nn}</output><button class="ui-icon" data-step="1" aria-label="next question">→</button></span></div>`;
    window.ui.init(pick);

    draw();
  }
  function draw() {
    const sl = cur(), stem = ex.qs[ex.qi];
    ex.open = !!body.querySelector(".ui-table[data-pick].is-open"); // the reader unfolded the table: keep it open
    if (stem == null) { body.innerHTML = `<div class="ui-state">No questions stored here.</div>`; return; }
    const b = sl.bundles[sl.stems[stem]], cv = b.conds[ex.cond], groups = answers();
    const sets = groups.flatMap(({s, rs}) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: s.colour})));
    const pane = (h, inner, which) => `<div><p class="ui-eyebrow">${h}</p><div class="ui-tile" data-modal="" data-slide="0" data-which="${which}" role="button" tabindex="0" aria-label="open ${h} full size">${inner}</div></div>`;
    const all = sl.systems.map((s) => ({s, rs: sl.R.filter((r) => r.sysA === s.alias && r.condK === ex.cond && r.stem === stem)}));
    const check = (s) => `<td class="check"><button class="ui-check" aria-pressed="${ex.sel.has(s.alias)}" aria-label="show ${esc(s.label)}"></button></td>`;
    const name = (s) => `<i class="ui-swatch" style="--c:${esc(s.colour)}"></i><span class="ui-clip">${esc(s.label)}</span>`;
    const rows = all.map(({s, rs}) => {
      if (!rs.length) return `<tr data-value="${esc(s.alias)}">${check(s)}<td class="key">${name(s)}</td><td class="num na" data-v="0">0</td><td class="num na" colspan="2">not run here</td><td class="ui-wide-only"></td></tr>`;
      const e = rs.map((r) => r.err).filter((x) => x != null), ls = rs.map((r) => r.lsurf).filter((x) => x != null);
      const n = {}; for (const r of rs) n[r.cls] = (n[r.cls] || 0) + 1;
      const tags = CLS_ORDER.filter((c) => n[c]).map((c) => badge(c, rs.length > 1 ? n[c] : null)).join(" ");
      return `<tr data-value="${esc(s.alias)}">${check(s)}<td class="key">${name(s)}<div class="ui-narrow-only">${tags}</div></td><td class="num">${rs.length}</td>
        <td class="num" data-v="${e.length ? mean(e) : ""}">${e.length ? fmt(mean(e), 1) + " px" : "—"}</td>
        <td class="num" data-v="${ls.length ? mean(ls) : ""}">${ls.length ? lossStr(mean(ls), "surf") : "—"}</td><td class="tags ui-wide-only">${tags}</td></tr>`;
    }).join("");
    body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:0.9rem">
      ${pane("source", fullSvg(b.src), "src")}${pane("target", fullSvg(cv.img), "tgt")}${pane("target zoomed", zoomMany(cv.img, cv.tgt, sets), "ans")}</div>
      <p class="ui-eyebrow" style="margin:1rem 0 0.35rem">error</p><div class="ui-table compact airy${ex.open ? " is-open" : ""}" data-pick="xsys" style="box-shadow:none"><table><thead><tr><th class="check"></th><th data-sort data-resize="model">model</th><th class="num" data-sort data-info="Samples · This model's answers to this question">samples</th>
        <th class="num" data-sort data-info="Pixel error · Distance from the answer to the truth in the target image, in pixels">pixel</th>
        <th class="num" data-sort data-info="Surface loss · From the answer to the truth, walking along the part's surface · As % of the part's size measured the same way (its geodesic diameter), capped at 100%">surface</th>
        <th class="ui-wide-only">class</th></tr></thead><tbody>${rows}</tbody></table></div>`;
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
  // a click on an image opens that image alone, full size
  root.addEventListener("click", (e) => {
    const t = e.target.closest(".ui-tile[data-which]");
    if (!t) return;
    const sl = cur(), dlg = dialogFor(root), stem = ex.qs[ex.qi], b = sl.bundles[sl.stems[stem]], cv = b.conds[ex.cond];
    const sets = answers().flatMap(({s, rs}) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: s.colour})));
    const which = t.dataset.which, title = {src: "source", tgt: "target", ans: "target zoomed"}[which];
    const view = which === "src" ? fullView(b.src) : which === "tgt" ? fullView(cv.img) : fullMany(cv.img, cv.tgt, sets);
    dlg.querySelector("[data-sub]").textContent = `${LABEL[ex.cond]} · question ${ex.qi + 1} of ${ex.qs.length}`;
    const foot = dlg.querySelector(".ui-modal-foot");
    foot.hidden = true;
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

// ---------- static figures above the tables: task, answers, grading, goal ----------
// One question per scenario shows the task; the workbench grease nipple's small view change shows every model's answer.
// Neither question is on the dropped list (figure-build/dropped.json).
const TASK_STEM = {zs_v1: "twisted_bracket_013623_s20260505", zs_wb: "workbench_grease_nipple_006956_s20260505"};
const TASK_NOTE = {same_image: "The target is the same as the source image.",
  exact_2d: "The source image rotated 20°, scaled to 0.85 and shifted 41 px.",
  view20: "The camera orbits 20° about the part's vertical axis.", view60: "The camera orbits 60° about the part's vertical axis.",
  view_roll: "The camera rolls 20° about its axis, moves 15% closer and shifts.",
  view_small: "A new camera, 25 to 40° across the front of the bench.", view_large: "A new camera, 50 to 80° across the front of the bench."};
// the rings and the answer cross, each key in its own box (kit .ui-legend.boxed)
const RING_LEGEND = (ans) => `<div class="ui-legend boxed" style="margin-top:0.8rem"><span><i class="ui-swatch dash" style="--c:#22c55e"></i>r = 6.7 px</span><span><i class="ui-swatch dash" style="--c:#eab308"></i>2r</span><span><i class="ui-swatch dash" style="--c:#ef4444"></i>3r</span>${ans ? `<span><b style="color:${ans};margin-right:0.4em">✕</b>answer</span>` : ""}</div>`;
const truthMark = (tgt, k) => `<circle cx="${tgt[0]}" cy="${tgt[1]}" r="${R6 * 1.6}" fill="none" stroke="#22c55e" stroke-width="${1.6 * k}"/><circle cx="${tgt[0]}" cy="${tgt[1]}" r="${2 * k}" fill="#22c55e"/>`;
async function taskFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  const st = {ds: "zs_wb", cond: "view_large"};
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">
      <span class="ui-field"><span class="ui-label">scenario</span><span class="ui-seg" data-name="td"><button value="zs_v1">single part</button><button value="zs_wb" aria-pressed="true">workbench</button></span></span>
    </div><div class="ui-bar" data-conds></div><div data-body></div></figure>`;
  const condBar = root.querySelector("[data-conds]"), body = root.querySelector("[data-body]");
  function conds() {
    const sl = S[st.ds];
    if (!sl.conds.includes(st.cond)) st.cond = sl.conds[sl.conds.length - 1];
    // its own line under the scenario: four options, wrapping inside their buttons on a phone (kit .ui-seg.fit)
    condBar.innerHTML = `<span class="ui-field"><span class="ui-label">view</span><span class="ui-seg fit" data-name="tc">${sl.conds.map((c) =>
      `<button value="${c}" aria-pressed="${c === st.cond}">${esc(TOG[c])}</button>`).join("")}</span></span>`;
    window.ui.init(condBar); draw();
  }
  function draw() {
    const sl = S[st.ds], b = sl.bundles[TASK_STEM[st.ds]], cv = b.conds[st.cond];
    body.innerHTML = `<div class="ui-panels" style="--n:2;--n-phone:2">
      <figure><p class="ui-eyebrow">source</p>${fullSvg(b.src)}</figure>
      <figure><p class="ui-eyebrow">target</p><svg viewBox="0 0 512 512"><image href="${esc(img(cv.img))}" width="512" height="512"/>${truthMark(cv.tgt, 1.6)}</svg></figure></div>
      <p class="ui-cap" style="margin:0.6rem 0 0">${esc(TASK_NOTE[st.cond])}</p>`;
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    if (name === "td" && value !== st.ds) { st.ds = value; conds(); }
    else if (name === "tc" && value !== st.cond) { st.cond = value; draw(); }
  });
  conds();
}

const TIER_NAME = {smartest: "smartest", mid: "mid", small: "small", "open weights": "open weights"};
async function answersFig(root) {
  const sl = await slice("zs_wb"), stem = TASK_STEM.zs_wb, cond = "view_small";
  const b = sl.bundles[stem], cv = b.conds[cond], si = sl.stems.indexOf(stem);
  const rows = sl.R.filter((r) => r.stem === si && r.condK === cond);
  const syss = sl.systems.filter((s) => TIER_NAME[s.tier] && rows.some((r) => r.sysA === s.alias));
  const tiers = Object.keys(TIER_NAME).filter((t) => syss.some((s) => s.tier === t));
  let tier = tiers[0];
  // one zoom window for every tier, so the picture holds still when the toggle changes
  const allP = rows.filter((r) => r.pred && Math.hypot(r.pred[0] - cv.tgt[0], r.pred[1] - cv.tgt[1]) < 120).map((r) => r.pred);
  const xs = [cv.tgt[0], ...allP.map((p) => p[0])], ys = [cv.tgt[1], ...allP.map((p) => p[1])];
  const s = Math.min(512, Math.max(110, 1.15 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 24));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const x0 = Math.max(0, Math.min(512 - s, cx - s / 2)), y0 = Math.max(0, Math.min(512 - s, cy - s / 2)), k = s / 200;
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar"><span class="ui-seg" data-name="at" aria-label="model class">${tiers.map((t) => `<button value="${esc(t)}" aria-pressed="${t === tier}">${esc(TIER_NAME[t])}</button>`).join("")}</span></div><div data-body></div></figure>`;
  const body = root.querySelector("[data-body]");
  function draw() {
    const mine = syss.filter((x) => x.tier === tier).map((x) => {
      const rs = rows.filter((r) => r.sysA === x.alias), e = rs.map((r) => r.err).filter((v) => v != null);
      return {x, rs, e: e.length ? mean(e) : null};
    }).sort((a, b) => (a.e == null) - (b.e == null) || a.e - b.e);
    const sets = mine.flatMap(({x, rs}) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: x.colour})));
    const box = `<rect x="${x0}" y="${y0}" width="${s}" height="${s}" fill="none" stroke="#fff" stroke-width="2.4"/>`;
    body.innerHTML = `<div class="ui-panels" style="--n:3;--n-phone:2">
      <figure><p class="ui-eyebrow">the marked point</p>${fullSvg(b.src)}</figure>
      <figure><p class="ui-eyebrow">another camera</p><svg viewBox="0 0 512 512"><image href="${esc(img(cv.img))}" width="512" height="512"/>${box}</svg></figure>
      <figure class="span-phone"><p class="ui-eyebrow">where each model put it</p><svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}"><image href="${esc(img(cv.img))}" width="512" height="512"/>${ringsAt(cv.tgt, k)}${crosses(sets, k)}</svg></figure></div>
      ${RING_LEGEND()}
      <div class="ui-legend boxed">${mine.map(({x, rs, e}) => `<span><i class="ui-swatch" style="--c:${esc(x.colour)}"></i>${esc(x.label)}<span class="ui-muted">${e == null ? "no answer" : fmt(e, 1) + " px" + (rs.length > 1 ? ` · ${rs.length} answers` : "")}</span></span>`).join("")}</div>`;
  }
  root.addEventListener("ui:change", (e) => { if (e.detail.name === "at" && e.detail.value !== tier) { tier = e.detail.value; draw(); } });
  draw();
}

// one real test answer per grading class: [slice, model, question, condition, answer #]
const GRADE_PICKS = [
  ["precise", "within r of the marked pixel", "zs_v1", "gpt-6.1-terra", "twisted_bracket_013623_s20260505", "view20", 0],
  ["near", "between r and 2r", "zs_v1", "gemini-4-hydrogen", "f_bracket_014000_s20260505", "view60", 0],
  ["mid", "between 2r and 3r", "zs_v1", "qwen3-vl-235b", "propeller_018416_s20260505", "view20", 0],
  ["wrong_region", "beyond 3r: the right object, the wrong place on it", "zs_v1", "qwen3-vl-8b", "pcb_standoff_plate_002686_s20260505", "view20", 0],
  ["background", "the ray met no part of the object", "zs_v1", "qwen3-vl-8b", "t_slot_rail_019540_s20260505", "view20", 0],
  ["wrong_part", "the ray landed on another object in the scene", "zs_wb", "molmopoint-8b", "workbench_slotted_plate_009753_s20260505", "view_small", 0]];
async function gradingFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  const cells = GRADE_PICKS.map(([cls, why, k, alias, stem, cond, rep]) => {
    const sl = S[k], si = sl.stems.indexOf(stem), r = sl.R.find((x) => x.sysA === alias && x.stem === si && x.condK === cond);
    if (!r || !r.pred) return "";
    const cv = sl.bundles[stem].conds[cond], tgt = cv.tgt, pred = r.pred;
    let s = Math.max(110, 2.3 * Math.hypot(pred[0] - tgt[0], pred[1] - tgt[1]));
    if (!["precise", "near", "mid"].includes(cls)) s = Math.max(s, 240);
    s = Math.min(s, 512);
    const cx = (tgt[0] + pred[0]) / 2, cy = (tgt[1] + pred[1]) / 2;
    const x0 = Math.max(0, Math.min(512 - s, cx - s / 2)), y0 = Math.max(0, Math.min(512 - s, cy - s / 2));
    return `<figure><svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}"><image href="${esc(img(cv.img))}" width="512" height="512"/>${marks(tgt, pred, s / 200)}</svg>
      <figcaption class="cap"><b style="--tone:var(--tone-${TONE[cls]})">${esc(CLS_NAME[cls])}</b>${esc(why)}</figcaption></figure>`;
  }).join("");
  root.innerHTML = `<figure class="ui-fig boxed"><div class="ui-panels cards compact" style="--n:3;--n-phone:2">${cells}</div>
    ${RING_LEGEND(ANSWER)}</figure>`;
}

// A goal seen by two cameras: the same physical points, matched across views, are what pose estimation solves from.
// World in metres: x along the goal line, y into the pitch, z up. FIFA sizes: goal 7.32 × 2.44 m, goal area 18.32 × 5.5 m,
// penalty area 40.32 × 16.5 m, penalty spot 11 m out, penalty arc r = 9.15 m about the spot. Grass is mown in 5.5 m bands.
function goalFig(root) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
  const P = 3.66, T = 2.44, ND = 2.0, NT = 2.0;  // post half-gap, crossbar height, net depth at the ground and at the top (a box goal, as in the photo)
  const g = (x, y) => [x, y, 0];
  // chalk: polylines on the ground
  const arcY = Math.sqrt(9.15 ** 2 - 5.5 ** 2), arcA = Math.atan2(5.5, arcY);
  const arc = []; for (let k = 0; k <= 24; k++) { const a = -arcA + (2 * arcA * k) / 24; arc.push(g(9.15 * Math.sin(a), 11 + 9.15 * Math.cos(a))); }
  const halfway = 52.5;  // a 105 m pitch: the halfway line and centre circle, mostly out of frame, give scale in the plan
  const chalk = [[g(-34, 0), g(34, 0)], [g(-20.16, 0), g(-20.16, 16.5), g(20.16, 16.5), g(20.16, 0)], [g(-9.16, 0), g(-9.16, 5.5), g(9.16, 5.5), g(9.16, 0)], arc,
    [g(-34, 0), g(-34, halfway)], [g(34, 0), g(34, halfway)]];
  const spot = g(0, 11);
  // goal frame and net
  const frame = [[[-P, 0, 0], [-P, 0, T], [P, 0, T], [P, 0, 0]]];
  const net = [];
  for (let k = 0; k <= 12; k++) { const x = -P + (2 * P * k) / 12; net.push([[x, 0, T], [x, -NT, T], [x, -ND, 0]]); }
  for (let k = 1; k <= 4; k++) { const t = k / 4; net.push([[-P, -NT - (ND - NT) * t, T * (1 - t)], [P, -NT - (ND - NT) * t, T * (1 - t)]]); }
  for (const sx of [-P, P]) { for (let k = 0; k <= 4; k++) { const z = (T * k) / 4; net.push([[sx, 0, z], [sx, -NT - (ND - NT) * (1 - z / T), z]]); } }
  net.push([[-P, -NT, T], [P, -NT, T]]);
  // grass: one big plane, then the lighter mown bands across it
  const grass = [g(-70, -12), g(70, -12), g(70, 80), g(-70, 80)];
  const bands = []; for (let y = -11; y < 80; y += 11) bands.push([g(-70, y), g(70, y), g(70, y + 5.5), g(-70, y + 5.5)]);
  // the six points marked on Had's photo (img/goal-photo.webp, 2560 × 1706 px), in the same order there and here:
  // goal-area corner, goal-area line on the goal line, top of the near post, its foot, back of the frame on the ground, and above it
  const KP = [g(9.16, 5.5), g(9.16, 0), [P, 0, T], [P, 0, 0], [P, -ND, 0], [P, -NT, T]];
  const KPX = [[753, 419], [1994, 433], [2125, 490], [2096, 1031], [2540, 1036], [2541, 553]];
  const RED = "#e5383b", KC = KP.map(() => RED);
  // A: the photo's camera, fitted to the six points (figure-build/goal_fit.py; a telephoto, about 11° wide, high in the
  // stand and looking along the goal line). B: a phone at head height in front of the goal.
  const CAMS = {A: {pos: [-45, 5.3, 27.8], look: [13.2, 3.0, -4.5], fov: 11}, B: {pos: [19, 21, 1.7], look: [5.6, 1.2, 0.9], fov: 34}};
  const W = 320, H = 200, f2 = (v) => v.toFixed(1);
  const view = (cam) => {
    const fw = unit(sub(cam.look, cam.pos)), rt = unit(cross3(fw, [0, 0, 1])), up = cross3(rt, fw);
    const F = (W / 2) / Math.tan((cam.fov * Math.PI) / 360), NEAR = 0.2;
    const toCam = (p) => { const d = sub(p, cam.pos); return [dot(d, rt), dot(d, up), dot(d, fw)]; };
    const pr = (c) => [W / 2 + (F * c[0]) / c[2], H / 2 - (F * c[1]) / c[2]];
    const cut = (A, B) => { const t = (NEAR - A[2]) / (B[2] - A[2]); return A.map((v, i) => v + t * (B[i] - v)); };
    const line = (pts) => { // a polyline as segments, each cut where it passes behind the camera
      let d = "";
      for (let k = 1; k < pts.length; k++) {
        let A = toCam(pts[k - 1]), B = toCam(pts[k]);
        if (A[2] < NEAR && B[2] < NEAR) continue;
        if (A[2] < NEAR) A = cut(A, B); else if (B[2] < NEAR) B = cut(B, A);
        const a = pr(A), b = pr(B); d += `M${f2(a[0])} ${f2(a[1])}L${f2(b[0])} ${f2(b[1])}`;
      }
      return d;
    };
    const poly = (pts) => { // Sutherland–Hodgman against the near plane, then project
      const C = pts.map(toCam), out = [];
      for (let k = 0; k < C.length; k++) { const A = C[k], B = C[(k + 1) % C.length], ia = A[2] >= NEAR, ib = B[2] >= NEAR;
        if (ia) out.push(A); if (ia !== ib) out.push(cut(A, B)); }
      return out.length < 3 ? "" : "M" + out.map((c) => pr(c).map(f2).join(" ")).join("L") + "Z";
    };
    const sp = pr(toCam(spot)), dist = Math.hypot(...sub(spot, cam.pos)), sr = Math.max(1.2, (F * 0.22) / dist);
    const pts = KP.map((p, i) => { const q = pr(toCam(p)); return `<circle cx="${f2(q[0])}" cy="${f2(q[1])}" r="3.2" style="fill:${KC[i]};stroke:#fff;stroke-width:0.9"/>`; }).join("");
    return `<svg class="ui-diagram" viewBox="0 0 ${W} ${H}" role="img" aria-label="the goal and penalty area from one camera"><rect class="frame" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="3"/>
      <path class="grass" d="${poly(grass)}"/><path class="grass-band" d="${bands.map(poly).join("")}"/>
      <path class="chalk" d="${chalk.map(line).join("")}"/><circle cx="${f2(sp[0])}" cy="${f2(sp[1])}" r="${f2(sr)}" style="fill:var(--chalk)"/>
      <path class="net" d="${net.map(line).join("")}"/><path class="post" d="${frame.map(line).join("")}"/>${pts}
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="3" fill="none" stroke="var(--ui-line-strong)"/></svg>`;
  };
  // plan: the penalty area from above, goal at the top, both cameras and what they see
  const PW = 320, PH = 200;
  const plan = (() => {
    const xs = [-48, 22], ys = [-5, 26], pad = 6;
    const sc = Math.min((PW - 2 * pad) / (xs[1] - xs[0]), (PH - 2 * pad) / (ys[1] - ys[0]));
    // seen from above with the goal at the top, +x runs to the left (a right-handed world, not a mirror image)
    const ox = PW / 2 + sc * (xs[0] + xs[1]) / 2, oy = pad - sc * ys[0], m = ([x, y]) => [ox - sc * x, oy + sc * y];
    const path = (pts, close) => "M" + pts.map((p) => m(p).map(f2).join(" ")).join("L") + (close ? "Z" : "");
    const cams = Object.entries(CAMS).map(([name, c]) => {
      const p = m(c.pos), q = m(c.look), a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = (c.fov * Math.PI) / 360, L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const l = [p[0] + L * Math.cos(a - w), p[1] + L * Math.sin(a - w)], r = [p[0] + L * Math.cos(a + w), p[1] + L * Math.sin(a + w)];
      return `<path d="M${f2(p[0])} ${f2(p[1])}L${f2(l[0])} ${f2(l[1])}L${f2(r[0])} ${f2(r[1])}Z" style="fill:color-mix(in srgb, var(--glow) 26%, transparent);stroke:var(--glow);stroke-width:0.8"/>
        <circle cx="${f2(p[0])}" cy="${f2(p[1])}" r="7" style="fill:var(--glow);stroke:#0e131b;stroke-width:1.2"/><text class="pt-n" x="${f2(p[0])}" y="${f2(p[1])}">${name}</text>`;
    }).join("");
    const bandsP = []; for (let y = -11; y < 50; y += 11) bandsP.push(path([[-70, y], [70, y], [70, y + 5.5], [-70, y + 5.5]], true));
    // 3 and 6 stand straight above 4 and 5, so from above only the ground points show
    const pts = KP.map((p, i) => p[2] > 0 ? "" : (() => { const q = m(p); return `<circle cx="${f2(q[0])}" cy="${f2(q[1])}" r="3.2" style="fill:${RED};stroke:#fff;stroke-width:0.9"/>`; })()).join("");
    const sp = m(spot);
    return `<svg class="ui-diagram" viewBox="0 0 ${PW} ${PH}" role="img" aria-label="plan of the goal area with both cameras"><rect x="0" y="0" width="${PW}" height="${PH}" rx="3" class="grass"/>
      <path class="grass-band" d="${bandsP.join("")}"/>
      <path class="chalk" d="${chalk.map((c) => path(c)).join("")}"/><circle cx="${f2(sp[0])}" cy="${f2(sp[1])}" r="1.4" style="fill:var(--chalk)"/>
      <path class="net" d="${path([[-P, 0], [-P, -ND], [P, -ND], [P, 0]])}"/><path class="post" style="stroke-width:2" d="${path([[-P, 0], [P, 0]])}"/>${pts}${cams}
      <rect x="0.5" y="0.5" width="${PW - 1}" height="${PH - 1}" rx="3" fill="none" stroke="var(--ui-line-strong)"/></svg>`;
  })();
  const photo = `<svg viewBox="0 0 2560 1706" style="aspect-ratio:auto" role="img" aria-label="camera A's photo with the six points"><image href="${esc(img("goal/photo.png"))}" width="2560" height="1706"/>
    <g class="ui-diagram">${KPX.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="17" style="fill:${RED};stroke:#fff;stroke-width:4"/>`).join("")}</g></svg>`;
  root.innerHTML = `<figure class="ui-fig boxed"><div class="ui-panels" style="--n:2;--n-phone:1">
    <figure class="span"><p class="ui-eyebrow">Camera A</p>${photo}</figure>
    <figure><p class="ui-eyebrow">Top-down</p>${plan}</figure><figure><p class="ui-eyebrow">Camera B, reconstructed</p>${view(CAMS.B)}</figure></div></figure>`;
  return Promise.resolve();
}

// ---------- drone: the motivating assembly ----------
// The X650 quadcopter from the Subassembler project (applied-realities prototypes/subassembly-cutter, app/data/x650:
// geometry baked from the STEP file). One propulsion arm is coloured by part; renders and anchors from figure-build/drone3d.
// Anchors are the projected centres of each part, in the 1024 px render frame.
const DRONE_PARTS = [
  ["motor", "brushless motor", "#e76f51", [833, 423]],
  ["mount", "motor mount", "#2a9d8f", [842, 521]],
  ["tube", "carbon fiber arm tube", "#3b82f6", [516, 522]],
  ["clamp", "tube clamp", "#e9c46a", [232, 470]],
  ["nut", "folding lock sleeve", "#ef476f", [150, 522]],
  ["hinge", "folding hinge seat", "#9b5de5", [70, 545]],
  ["screws", "M2 to M3 cap screws", "#22d3ee", [300, 600]]];
function droneFig(root) {
  const pt = ([x, y], i, c) => `<circle class="pt" cx="${x}" cy="${y}" r="30" fill="${c}" style="stroke-width:3"/><text class="pt-n" x="${x}" y="${y + 1}" style="font-size:34px">${i + 1}</text>`;
  root.innerHTML = `<figure class="ui-fig boxed"><div class="ui-panels" style="--n:2;--n-phone:1">
      <figure><p class="ui-eyebrow">Quadcopter</p><svg viewBox="0 0 1024 1024" style="border:1px solid var(--ui-line)"><image href="${esc(img("drone/whole.png"))}" width="1024" height="1024"/></svg></figure>
      <figure><p class="ui-eyebrow">Propulsion arm</p><svg viewBox="0 0 1024 1024" style="border:1px solid var(--ui-line)"><image href="${esc(img("drone/arm.png"))}" width="1024" height="1024"/>
        <g class="ui-diagram">${DRONE_PARTS.map(([, , c, a], i) => pt(a, i, c)).join("")}</g></svg></figure></div>
    <ol class="ui-legend" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:0.3rem 1.2rem;margin:0.8rem 0 0;padding:0;list-style:none">${DRONE_PARTS.map(([, name, c], i) => `<li><i class="ui-swatch" style="--c:${c}"></i><span class="ui-mono" style="margin-right:0.35em">(${i + 1})</span>${esc(name)}</li>`).join("")}</ol></figure>`;
  return Promise.resolve();
}

// ---------- discussion: progression inside each maker ----------
// Three questions per maker and scenario where the oldest model of the chain misses and the newest lands within r.
// Picked by figure-build/discussion_picks.py (CHAINS there must match PROGRESS_CHAINS here).
const PROGRESS_CHAINS = {OpenAI: ["gpt-5.5", "gpt", "gpt-6.2-astra"], Anthropic: ["opus-5", "claude-fable-5", "fable-5.2"],
                         Google: ["gemini", "gemini-robotics", "gemini-4-argon", "gemini-4-neon"]};
const PROGRESS_PICKS = {"OpenAI": {"zs_v1": [["mesh_panel_013785_s20260505", "view60"], ["waffle_plate_017837_s20260505", "view20"], ["f_bracket_014000_s20260505", "view60"]], "zs_wb": [["workbench_battery_holder_000098_s20260506", "view_large"], ["workbench_t_slot_rail_019540_s20260505", "view_large"], ["workbench_wing_nut_002526_s20260505", "view_small"]]}, "Anthropic": {"zs_v1": [["keyhole_plate_007416_s20260505", "view60"], ["mesh_panel_013785_s20260505", "view20"], ["connector_faceplate_017282_s20260505", "view20"]], "zs_wb": [["workbench_bearing_retainer_cap_002669_s20260505", "view_large"], ["workbench_keyhole_plate_007416_s20260505", "view_small"]]}, "Google": {"zs_v1": [["battery_holder_000098_s20260506", "view20"], ["mesh_panel_013785_s20260505", "view20"], ["hinge_001555_s20260506", "view60"]], "zs_wb": [["workbench_sprocket_001611_s20260505", "view_large"], ["workbench_f_bracket_014000_s20260505", "view_large"], ["workbench_grease_nipple_006956_s20260505", "view_small"]]}};
const VIEWS = {zs_v1: ["view20", "view60"], zs_wb: ["view_small", "view_large"]};
// defaults (Had, 2026-12-04): workbench, large view, pixel loss
const LARGE = new Set(["view60", "view_large"]);
const scenarioSeg = (name) => `<span class="ui-field"><span class="ui-label">scenario</span><span class="ui-seg" data-name="${name}"><button value="zs_v1">single part</button><button value="zs_wb" aria-pressed="true">workbench</button></span></span>`;
// a modal of whole questions: the marked source beside the target with every listed answer, in its model's colour
function fillQuestionModal(root, sl, qs) {
  const dlg = dialogFor(root);
  dlg.querySelector(".ui-modal-foot").hidden = true;
  dlg.querySelector(".ui-modal-body").innerHTML = qs.map(({stem, cond, sets, legend}) => {
    const b = sl.bundles[stem], cv = b.conds[cond];
    return `<div class="ui-slide" data-title="${esc(famName(stem))}" data-sub="${esc(subOf(sl, cond))}" hidden>
      <div class="ui-pair"><div><p class="h">source</p>${fullView(b.src)}</div><div><p class="h">target</p>${fullMany(cv.img, cv.tgt, sets)}</div></div>
      ${legend}</div>`;
  }).join("");
  return dlg.id;
}
async function progressFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  const st = {maker: "OpenAI", k: "zs_wb", t: "mean"};
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">
      <span class="ui-field"><span class="ui-label">maker</span><span class="ui-seg" data-name="pm">${Object.keys(PROGRESS_CHAINS).map((m, i) => `<button value="${m}" aria-pressed="${!i}">${m.toLowerCase()}</button>`).join("")}</span></span>
      ${scenarioSeg("pk")}${statSeg("pt")}</div><div data-body></div></figure>`;
  const body = root.querySelector("[data-body]");
  let qs = [];
  function draw() {
    const sl = S[st.k], chain = PROGRESS_CHAINS[st.maker].map((a) => sl.systems.find((s) => s.alias === a));
    const err = (rs) => { const e = rs.map((r) => r.err).filter((x) => x != null); return e.length ? median(e) : null; };
    qs = PROGRESS_PICKS[st.maker][st.k].map(([stem, cond]) => {
      const si = sl.stems.indexOf(stem), per = chain.map((s) => sl.R.filter((r) => r.sysA === s.alias && r.stem === si && r.condK === cond));
      const sets = per.flatMap((rs, g) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: chain[g].colour})));
      const legend = `<div class="ui-table compact airy" style="margin-top:0.85rem;box-shadow:none"><table><thead><tr><th>model</th><th class="num">pixel error</th></tr></thead><tbody>${chain.map((s, g) =>
        `<tr><td class="key"><i class="ui-swatch" style="--c:${chain[g].colour}"></i><span class="ui-clip">${esc(s.label)}</span></td><td class="num">${err(per[g]) == null ? "no answer" : fmt(err(per[g]), 1) + " px"}</td></tr>`).join("")}</tbody></table></div>`;
      return {stem, cond, sets, per, legend};
    });
    const cards = qs.map(({stem, cond, sets, per}, i) => {
      const cv = sl.bundles[stem].conds[cond];
      return `<figure><div class="ui-tile" data-modal="" data-slide="${i}" aria-label="open ${esc(famName(stem))} full size">${zoomMany(cv.img, cv.tgt, sets)}</div>
        <figcaption class="cap">${esc(famName(stem))}</figcaption></figure>`;
    }).join("");
    // the chain's loss on the view changes of this scenario: the same numbers as the results table
    const views = VIEWS[st.k];
    const top = Object.fromEntries(views.map((c) => [c, Math.min(...chain.map((s) => famMean(cellRows(sl, s.alias, c), "surf", st.t) ?? Infinity))]));
    const rows = chain.map((s, g) => {
      const cells = views.map((c) => { const rs = cellRows(sl, s.alias, c), v = famMean(rs, "surf", st.t); return `<td class="num" style="white-space:nowrap"><span${v != null && v === top[c] ? ` class="best"` : ""}>${lossStr(v, "surf")}</span> <span class="ui-muted">${rs.filter((r) => r.cls === "precise").length}/${rs.length}</span></td>`; }).join("");
      return `<tr><td class="key"><i class="ui-swatch" style="--c:${chain[g].colour}"></i><span class="ui-clip">${esc(s.label)}</span></td>${cells}</tr>`;
    }).join("");
    body.innerHTML = `<div class="ui-panels cards compact" style="--n:3;--n-phone:3">${cards}</div>
      <div class="ui-table compact airy" style="margin-top:0.9rem;box-shadow:none"><table><thead><tr><th data-resize="model" data-w="9rem">model</th>${views.map((c) =>
        `<th class="num" data-info="${esc(LABEL[c])} · ${esc(lossLine(c, "surf"))} · ${STAT_LINE[st.t]}; lower is better · Then the answers within r, of all answers">${esc(SHORT[c])}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    if (name === "pm" && value !== st.maker) { st.maker = value; draw(); }
    else if (name === "pk" && value !== st.k) { st.k = value; draw(); }
    else if (name === "pt" && value !== st.t) { st.t = value; draw(); }
  });
  root.addEventListener("click", (e) => {
    const t = e.target.closest(".ui-tile[data-modal]");
    if (t) t.dataset.modal = fillQuestionModal(root, S[st.k], qs);
  });
  draw();
}

// ---------- discussion: the best model of each maker, every answer it got wrong ----------
// "Wrong" is every graded answer outside r (not precise), largest pixel error first. Each model's row pages
// through them five at a time; a card opens the row's whole list in the modal.
// Google's best differs by scenario: Neon on the single part, Argon on the workbench
const MISS_BY = {zs_v1: ["gpt-6.2-astra", "fable-5.2", "gemini-4-neon"], zs_wb: ["gpt-6.2-astra", "fable-5.2", "gemini-4-neon"]};
const missesOf = (sl, a) => sl.R.filter((r) => r.sysA === a && r.err != null && r.cls !== "precise").sort((x, y) => y.err - x.err);
const shortName = (sl, a) => sl.systems.find((x) => x.alias === a).label.replace(/^claude-/, "");
async function missesFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  let k = "zs_wb", lists = [], page = [];
  const PER = 5;
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("mk")}</div><div data-body></div></figure>`;
  const body = root.querySelector("[data-body]");
  const card = (sl, r, m, i) => {
    const cv = sl.bundles[r.stemK].conds[r.condK], tgt = cv.tgt, pred = r.pred;
    const s0 = Math.min(512, Math.max(110, 2.3 * Math.hypot(pred[0] - tgt[0], pred[1] - tgt[1])));
    const cx = (tgt[0] + pred[0]) / 2, cy = (tgt[1] + pred[1]) / 2;
    const x0 = Math.max(0, Math.min(512 - s0, cx - s0 / 2)), y0 = Math.max(0, Math.min(512 - s0, cy - s0 / 2));
    return `<figure><div class="ui-tile" data-modal="" data-row="${m}" data-slide="${i}" aria-label="open ${esc(famName(r.stemK))} full size"><svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${s0.toFixed(1)} ${s0.toFixed(1)}"><image href="${esc(img(cv.img))}" width="512" height="512"/>${marks(tgt, pred, s0 / 200)}</svg></div>
      <figcaption class="cap">${esc(famName(r.stemK))}</figcaption></figure>`;
  };
  // empty cards keep the row's height and columns when the last page is short
  const blank = `<figure aria-hidden="true" style="visibility:hidden"><svg viewBox="0 0 1 1"></svg><figcaption class="cap">&nbsp;</figcaption></figure>`;
  const rowCards = (m) => { const sl = S[k], l = lists[m], p = page[m];
    return l.slice(p * PER, p * PER + PER).map((r, j) => card(sl, r, m, p * PER + j)).join("") + blank.repeat(Math.max(0, PER - (l.length - p * PER))); };
  function draw() {
    const sl = S[k];
    lists = MISS_BY[k].map((a) => missesOf(sl, a)); page = MISS_BY[k].map(() => 0);
    body.innerHTML = MISS_BY[k].map((a, m) => { const n = lists[m].length, pages = Math.max(1, Math.ceil(n / PER));
      return `<div class="ui-bar" style="margin:${m ? "1rem" : "0.2rem"} 0 0.45rem"><p class="ui-eyebrow" style="margin:0">${esc(shortName(sl, a))}</p><span class="ui-muted" style="font-size:0.78rem">${n} wrong</span>
          <span class="ui-gap"></span><span class="ui-step" data-name="mp${m}" data-total="${pages}" data-value="1"><button class="ui-icon" data-step="-1" aria-label="previous five">←</button><output>1 / ${pages}</output><button class="ui-icon" data-step="1" aria-label="next five">→</button></span></div>
        <div class="ui-panels cards compact" data-row="${m}" style="--n:5;--n-phone:3">${rowCards(m)}</div>`; }).join("") + RING_LEGEND(ANSWER);
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    if (name === "mk" && value !== k) { k = value; draw(); return; }
    const mm = /^mp(\d)$/.exec(name || "");
    if (mm) { const m = Number(mm[1]), p = Number(value) - 1; if (p === page[m]) return; page[m] = p; body.querySelector(`.ui-panels[data-row="${m}"]`).innerHTML = rowCards(m); }
  });
  root.addEventListener("click", (e) => {
    const t = e.target.closest(".ui-tile[data-modal]");
    if (t) { const m = Number(t.dataset.row); t.dataset.modal = fillModal(root, S[k], lists[m], shortName(S[k], MISS_BY[k][m])); }
  });
  draw();
}

// ---------- discussion: where the best models' misses overlap ----------
// One column per question that at least one of them got wrong, one row per model; each square is that model's
// grading class on the question. Columns: most models wrong first. A square opens the question.
// by: {slice: [aliases]}, the rows per scenario (MISS_BY by default; the Carbon vs Argon figure passes its pair)
// opt.bare: no frame or scenario toggle and only the large view change; the parent figure sets the scenario with root.setK(k)
async function overlapFig(root, by = MISS_BY, opt = {}) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  let k = "zs_wb", qs = [];
  root.innerHTML = opt.bare ? `<div data-body></div>` : `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("ovk")}</div><div data-body></div></figure>`;
  const body = root.querySelector("[data-body]");
  const SEV = {precise: 0, near: 1, mid: 2, wrong_region: 3, background: 4, wrong_part: 5, off_canvas: 6, undecodable: 7};
  function draw() {
    const sl = S[k], sys = by[k].map((a) => sl.systems.find((s) => s.alias === a));
    const qm = new Map();
    for (const r of sl.R) { const m = by[k].indexOf(r.sysA); if (m < 0 || (opt.bare && r.condK !== VIEWS[k][VIEWS[k].length - 1])) continue; const key = r.stem + ":" + r.condK;
      if (!qm.has(key)) qm.set(key, {stem: r.stemK, cond: r.condK, rs: by[k].map(() => null)}); const q = qm.get(key); if (!q.rs[m]) q.rs[m] = r; }
    const wrong = (r) => r && r.cls !== "precise";
    qs = [...qm.values()].filter((q) => q.rs.some(wrong)).map((q) => ({...q, n: q.rs.filter(wrong).length, sev: q.rs.reduce((a, r) => a + (r ? SEV[r.cls] ?? 7 : 0), 0)}));
    qs.sort((a, b) => b.n - a.n || b.rs.map((r) => wrong(r) ? 1 : 0).join("").localeCompare(a.rs.map((r) => wrong(r) ? 1 : 0).join("")) || b.sev - a.sev);
    const cols = qs.length;
    const cell = (q, m, i) => { const r = q.rs[m];
      return r ? `<button class="cell" style="--c:var(--tone-${TONE[r.cls]})" data-modal="" data-slide="${i}" title="${esc(famName(q.stem))} · ${esc(LABEL[q.cond].toLowerCase())} · ${esc(CLS_NAME[r.cls])}" aria-label="${esc(famName(q.stem))}, ${esc(CLS_NAME[r.cls])}"></button>` : `<span class="cell none"></span>`; };
    const used = CLS_ORDER.filter((c) => qs.some((q) => q.rs.some((r) => r && r.cls === c)));
    body.innerHTML = `<div class="ui-heat" style="--cols:${opt.bare ? Math.max(cols, 32) : cols};margin-top:0.3rem">
        ${sys.map((s, m) => `<span class="lbl">${esc(shortName(sl, s.alias))}</span><span class="cells">${qs.map((q, i) => cell(q, m, i)).join("")}</span>`).join("")}</div>
      ${opt.bare ? "" : `<div class="ui-legend boxed" style="margin-top:0.9rem">${used.map((c) => `<span><i class="ui-swatch" style="--c:var(--tone-${TONE[c]})"></i>${esc(CLS_NAME[c])}</span>`).join("")}</div>`}`;
  }
  root.addEventListener("ui:change", (e) => { if (e.detail.name === "ovk" && e.detail.value !== k) { k = e.detail.value; draw(); } });
  root.setK = (v) => { if (v !== k) { k = v; draw(); } };
  root.addEventListener("click", (e) => {
    const t = e.target.closest(".ui-heat .cell[data-modal]");
    if (!t) return;
    const sl = S[k], sys = by[k].map((a) => sl.systems.find((s) => s.alias === a));
    t.dataset.modal = fillQuestionModal(root, sl, qs.map((q) => ({stem: q.stem, cond: q.cond,
      sets: q.rs.flatMap((r, m) => r && r.pred ? [{p: r.pred, c: sys[m].colour}] : []),
      legend: `<div class="ui-table compact airy" style="margin-top:0.85rem;box-shadow:none"><table><thead><tr><th>model</th><th class="num">pixel error</th><th>class</th></tr></thead><tbody>${q.rs.map((r, m) =>
        `<tr><td class="key"><i class="ui-swatch" style="--c:${esc(sys[m].colour)}"></i><span class="ui-clip">${esc(shortName(sl, sys[m].alias))}</span></td><td class="num">${r && r.err != null ? fmt(r.err, 1) + " px" : "no answer"}</td><td>${r ? badge(r.cls) : ""}</td></tr>`).join("")}</tbody></table></div>`})));
  });
  draw();
}

// ---------- discussion: Gemini 4 Carbon against Argon, the model it is built on ----------
// the same two figures as above (misses overlap, degradation), on just the pair, to look for a regression
const CA = ["gemini-4-carbon", "gemini-4-argon"], CA_BY = {zs_v1: CA, zs_wb: CA}, CA_GROUPS = {Google: CA};
// one figure, one scenario toggle, large view change only: the grading-class table, then every question either got wrong
async function caFig(root) {
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("cak")}</div><div data-deg></div><div data-ov style="margin-top:1.1rem"></div></figure>`;
  const deg = root.querySelector("[data-deg]"), ov = root.querySelector("[data-ov]");
  await Promise.all([degradeFig(deg, CA_GROUPS, [], null, {bare: true}), overlapFig(ov, CA_BY, {bare: true})]);
  // one legend for both, under the heatmap: the table's legend moves to the end of the figure
  const fig = root.querySelector("figure"), legend = () => { const lg = deg.querySelector(".ui-legend"); if (!lg) return; fig.querySelector(":scope > .ui-legend")?.remove(); fig.appendChild(lg); };
  legend();
  root.addEventListener("ui:change", (e) => { if (e.detail.name === "cak") { deg.setK(e.detail.value); ov.setK(e.detail.value); legend(); } });
}

// ---------- discussion: degradation across the frontier ----------
// Each maker's current models, from its largest class to its smallest (the class is the maker's own: smartest, mid,
// small), and how their answers on a view change spread over the grading classes.
const DEGRADE = {OpenAI: ["gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"], Anthropic: ["fable-5.2", "opus-5.5"],
                 Google: ["gemini-4-carbon", "gemini-4-argon", "gemini-4-neon", "gemini-4-hydrogen"],
                 Meta: ["muse-wonder", "muse-spark-open", "muse-glimmer-30b"]};
// groups: {maker: [aliases]}; ref: aliases shown for reference that do not compete for the gold
// pick: the models checked at the start, when the rows are a picker table (unchecked rows fold away)
// opt.bare: no frame, scenario or view toggle, large view change only; the parent figure sets the scenario with root.setK(k)
async function degradeFig(root, groups = DEGRADE, ref = [], pick = null, opt = {}) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  const st = {k: "zs_wb", cond: "view_large", sel: pick && new Set(pick), open: false};
  root.innerHTML = opt.bare ? `<div data-conds hidden></div><div data-body></div>` : `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("dk")}</div><div class="ui-bar" data-conds></div><div data-body></div></figure>`;
  const condBar = root.querySelector("[data-conds]"), body = root.querySelector("[data-body]");
  function conds() {
    const vs = VIEWS[st.k]; if (!vs.includes(st.cond) || opt.bare) st.cond = vs[vs.length - 1];
    if (opt.bare) { draw(); return; }
    condBar.innerHTML = `<span class="ui-field"><span class="ui-label">view</span><span class="ui-seg" data-name="dc">${vs.map((c) => `<button value="${c}" aria-pressed="${c === st.cond}">${esc(TOG[c])}</button>`).join("")}</span></span>`;
    window.ui.init(condBar); draw();
  }
  function draw() {
    const sl = S[st.k], c = st.cond;
    const used = new Set(), has = (a) => sl.systems.some((x) => x.alias === a);
    // one class column only when the rows' classes differ (the open-weights rows are all "open weights")
    const showTier = new Set(Object.values(groups).flat().filter((a) => has(a) && !ref.includes(a)).map((a) => sl.systems.find((x) => x.alias === a).tier)).size > 1;
    // the gold: the lowest loss and the most precise answers among the competing models
    if (pick) st.open = !!body.querySelector(".ui-table[data-pick].is-open");
    const listed = Object.values(groups).flat().filter((a) => has(a) && !ref.includes(a) && (!pick || st.sel.has(a))).map((a) => cellRows(sl, a, c));
    const topLoss = Math.min(...listed.map((rs) => famMean(rs, "px") ?? Infinity)), topP = Math.max(...listed.map((rs) => rs.filter((r) => r.cls === "precise").length / rs.length));
    const row = (a) => { const s = sl.systems.find((x) => x.alias === a); if (!s) return "";
      const rs = cellRows(sl, a, c), n = {}; for (const r of rs) n[r.cls] = (n[r.cls] || 0) + 1;
      const segs = CLS_ORDER.filter((k) => n[k]).map((k) => { used.add(k); const w = (100 * n[k]) / rs.length;
        return `<i style="--c:var(--tone-${TONE[k]});--w:${w.toFixed(2)}%" title="${esc(CLS_NAME[k])} ${n[k]} of ${rs.length}"></i>`; }).join("");
      const p = n.precise || 0, v = famMean(rs, "px"), comp = !ref.includes(a) && (!pick || st.sel.has(a));
      const check = !pick ? "" : ref.includes(a) ? `<td class="check"></td>` : `<td class="check"><button class="ui-check" aria-pressed="${st.sel.has(a)}" aria-label="show ${esc(shortName(sl, a))}"></button></td>`;
      return `<tr${pick && !ref.includes(a) ? ` data-value="${esc(a)}"` : ""}>${check}<td class="key"><span class="ui-clip">${esc(shortName(sl, a))}</span></td>${showTier ? `<td class="ui-muted">${esc(s.tier)}</td>` : ""}<td style="width:42%"><span class="ui-stack">${segs}</span></td>
        <td class="num${comp && p / rs.length === topP ? " is-best" : ""}" data-v="${p / rs.length}">${Math.round((100 * p) / rs.length)}%</td><td class="num${comp && v === topLoss ? " is-best" : ""}">${lossStr(v, "px")}</td></tr>`; };
    const ncol = (showTier ? 5 : 4) + (pick ? 1 : 0);
    // a picker lists its rows flat (a group head would be left empty when its models are folded away), the reference last
    const rows = pick ? Object.values(groups).flat().sort((x, y) => ref.includes(x) - ref.includes(y)).map(row).join("")
      : Object.entries(groups).map(([mk, as]) => `<tr class="ui-group"><th colspan="${ncol}" scope="rowgroup">${esc(mk)}</th></tr>` + as.map(row).join("")).join("");
    body.innerHTML = `<div class="ui-table${st.open ? " is-open" : ""}"${pick ? ` data-pick="dsys"` : ""}><table><thead><tr>${pick ? `<th class="check"></th>` : ""}<th data-resize="model" data-w="8rem">model</th>${showTier ? "<th>class</th>" : ""}<th>answers by grading class</th>
        <th class="num" data-info="Precise · Answers within r, of all answers">precise</th><th class="num" data-info="Pixel loss · Distance in the target image, in pixels (capped at the 724 px diagonal) · Mean over part families; lower is better">pixel loss</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="ui-legend boxed" style="margin-top:0.8rem">${CLS_ORDER.filter((k) => used.has(k)).map((k) => `<span><i class="ui-swatch" style="--c:var(--tone-${TONE[k]})"></i>${esc(CLS_NAME[k])}</span>`).join("")}</div>`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    if (name === "dk" && value !== st.k) { st.k = value; conds(); }
    else if (name === "dc" && value !== st.cond) { st.cond = value; draw(); }
    else if (name === "dsys" && pick) { st.sel = new Set(value ? value.split(",") : []); draw(); }
  });
  root.setK = (v) => { if (v !== st.k) { st.k = v; conds(); } };
  conds();
}

// ---------- discussion: the cost frontier ----------
// One dot per model on one view change: mean billed dollars per answer (log) against pixel or surface loss (log). A model is on
// the frontier when no cheaper model has a lower loss; the dashed staircase joins them. Self-hosted MolmoPoint (no
// billed cost) and the reference rows are left out.
async function frontierFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  const st = {k: "zs_wb", cond: "view_large", acc: "all", m: "px"};
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("fk")}<span class="ui-field"><span class="ui-label">models</span><span class="ui-seg" data-name="fa"><button value="all" aria-pressed="true">all</button><button value="closed API">closed</button><button value="open weights">open weights</button></span></span></div><div class="ui-bar" data-conds></div><div data-body></div>
</figure>`;
  const condBar = root.querySelector("[data-conds]"), body = root.querySelector("[data-body]");
  function conds() {
    const vs = VIEWS[st.k]; if (!vs.includes(st.cond)) st.cond = vs[vs.length - 1];
    condBar.innerHTML = `<span class="ui-field"><span class="ui-label">view</span><span class="ui-seg" data-name="fc">${vs.map((c) => `<button value="${c}" aria-pressed="${c === st.cond}">${esc(TOG[c])}</button>`).join("")}</span></span>
      <span class="ui-field"><span class="ui-label">loss</span><span class="ui-seg" data-name="fl">${[["px", "pixel"], ["surf", "surface"]].map(([v, t]) => `<button value="${v}" aria-pressed="${v === st.m}">${t}</button>`).join("")}</span></span>`;
    window.ui.init(condBar); draw();
  }
  function draw() {
    const sl = S[st.k], c = st.cond;
    const pts = sl.systems.filter((s) => s.company !== "Reference" && (st.acc === "all" || s.access === st.acc)).map((s) => {
      const rs = cellRows(sl, s.alias, c), cs = rs.map((r) => r.cost).filter((x) => x != null);
      const cost = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 0, loss = famMean(rs, st.m);
      const r0 = rs.filter((r) => !r.rep);
      return {s, cost, loss, prec: r0.filter((r) => r.cls === "precise").length, n: r0.length};
    }).filter((p) => p.cost > 0 && p.loss != null && p.loss > 0);
    pts.sort((a, b) => a.cost - b.cost || a.loss - b.loss);
    let best = Infinity; for (const p of pts) { p.on = p.loss < best; if (p.on) best = p.loss; }
    // one SVG unit to one CSS pixel, so labels keep their size on a phone
    const W = Math.round(Math.max(300, Math.min(640, body.clientWidth || 640))), H = Math.round(W * 0.52 + 40), L = 52, R = 14, T = 12, B = 40;
    const lx = (v) => Math.log10(v), pad = 0.15;
    const x0 = lx(Math.min(...pts.map((p) => p.cost))) - pad, x1 = lx(Math.max(...pts.map((p) => p.cost))) + pad;
    // the loss axis runs in the shown unit (pixels or %), so its ticks land on round numbers of that unit
    const k = st.m === "px" ? DIAG : 100, unit = st.m === "px" ? " px" : "%";
    const y0 = lx(Math.min(...pts.map((p) => p.loss * k))) - pad, y1 = lx(Math.max(...pts.map((p) => p.loss * k))) + pad;
    const X = (v) => L + ((lx(v) - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + (1 - (lx(v * k) - y0) / (y1 - y0)) * (H - T - B);
    // ticks at 1, 2 and 5 times a power of ten inside the range (1 and 3 when the range is wide)
    const dec = (a, b) => { const m = W < 460 ? [1] : b - a > 2.5 ? [1, 3] : [1, 2, 5], out = [];
      for (let e = Math.floor(a); e <= Math.ceil(b); e++) for (const k of m) { const v = k * 10 ** e; if (lx(v) >= a && lx(v) <= b) out.push(v); } return out; };
    const money = (v) => v >= 0.01 ? "$" + +v.toFixed(2) : "$" + +v.toPrecision(1);
    const grid = dec(x0, x1).map((v) => `<line class="grid" x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - B}"/><text class="tick" x="${X(v)}" y="${H - B + 14}" text-anchor="middle">${money(v)}</text>`).join("")
      + dec(y0, y1).map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v / k)}" y2="${Y(v / k)}"/><text class="tick" x="${L - 6}" y="${Y(v / k) + 3}" text-anchor="end">${+v.toPrecision(2)}${unit}</text>`).join("");
    const on = pts.filter((p) => p.on);
    const path = on.map((p, i) => (i ? `H${X(p.cost).toFixed(1)}V${Y(p.loss).toFixed(1)}` : `M${X(p.cost).toFixed(1)} ${Y(p.loss).toFixed(1)}`)).join("");
    const tip = (p) => `${shortName(sl, p.s.alias)} · ${money(p.cost)} per answer · loss ${lossStr(p.loss, st.m)}`;
    const dots = pts.filter((p) => !p.on).map((p) => `<circle class="dot" cx="${X(p.cost).toFixed(1)}" cy="${Y(p.loss).toFixed(1)}" r="5" style="--c:${esc(p.s.colour)}" data-tip="${esc(tip(p))}"></circle>`).join("")
      // each frontier label takes the first of eight spots around its dot that overlaps no placed label and no dot
      + (() => { const boxes = [], hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        const dotBoxes = pts.map((p) => ({x: X(p.cost) - 6, y: Y(p.loss) - 6, w: 12, h: 12}));
        return on.map((p) => { const x = X(p.cost), y = Y(p.loss), name = shortName(sl, p.s.alias), w = name.length * 6.1, h = 11;
          const spots = [[9, -14], [9, 4], [-9 - w, -14], [-9 - w, 4], [-w / 2, -22], [-w / 2, 10], [14, -5], [-14 - w, -5]]
            .map(([dx, dy]) => ({x: x + dx, y: y + dy, w, h})).filter((b) => b.x >= L && b.x + b.w <= W - 2 && b.y >= 0 && b.y + b.h <= H - B);
          // no free spot (a crowded phone plot): the dot goes unlabelled; the table below names it
          const b = spots.find((c) => !boxes.some((o) => hit(c, o)) && !dotBoxes.some((o) => hit(c, o)));
          if (b) boxes.push(b);
          return `<circle class="dot on" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" style="--c:${esc(p.s.colour)}" data-tip="${esc(tip(p))}"></circle>` + (b ? `<text class="dot-lbl" x="${b.x.toFixed(1)}" y="${(b.y + 9).toFixed(1)}">${esc(name)}</text>` : ""); }).join(""); })();
    const axes = `<line class="axis" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/><line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>
      <text class="ax-lbl" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">$ per answer (log)</text><text class="ax-lbl" transform="translate(12 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">${st.m === "px" ? "pixel loss, px" : "surface loss, %"} (log)</text>`;
    body.innerHTML = `<svg class="ui-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="cost against ${st.m === "px" ? "pixel" : "surface"} loss, one dot per model">${grid}${axes}<path class="front" d="${path}"/>${dots}</svg>`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    if (name === "fk" && value !== st.k) { st.k = value; conds(); }
    else if (name === "fc" && value !== st.cond) { st.cond = value; draw(); }
    else if (name === "fa" && value !== st.acc) { st.acc = value; draw(); }
    else if (name === "fl" && value !== st.m) { st.m = value; draw(); }
  });
  conds();
}

// ---------- discussion: open weights and Meta ----------
// Every open-weights model, grouped by its maker (all of them publish weights); the best closed model is a reference row.
// colors: one hue family per maker, bright enough to read on the grey renders; inside a maker each model gets its own
// shade (and a small hue step), so the crosses tell apart. The reference model is not drawn: a plain grey key in the table.
const OPEN_GROUPS = [["Alibaba", ["qwen3.8-27b", "qwen3.8-flash", "qwen3-vl-235b", "qwen3-vl-8b"], ["#22d3ee", "#a5f3fc", "#3b82f6", "#14b8a6"]],
                     ["Meta", ["muse-spark-open", "muse-glimmer-30b"], ["#e879f9", "#a21caf"]],
                     ["Google", ["gemma4-31b"], ["#facc15"]],
                     ["Ai2", ["molmo3-8b", "molmo3-4b", "molmopoint-8b"], ["#4ade80", "#059669", "#a3e635"]]];
// the models the open-weights explorer and degradation figures start with; the reader can check the others back on
const OPEN_DEFAULT = ["muse-spark-open", "qwen3-vl-235b", "gemma4-31b", "qwen3.8-flash"];
const OPEN_REF = "gpt-6.2-astra", OPEN_REF_COL = "#8b949e";
const openKey = (a, c0) => `<i class="ui-swatch" style="--c:${c0}"></i>`;
// the view each scenario opens on (the first view change); the question stems are from figure-build/discussion_picks.py
const OPEN_PICK = {"zs_v1": ["grease_nipple_006956_s20260505", "view60"], "zs_wb": ["workbench_t_pipe_fitting_000436_s20260505", "view_large"]};
const OPEN_ROWS = () => [...OPEN_GROUPS.flatMap(([g, as, cs]) => as.map((a, i) => ({a, g, c0: cs[i]}))), {a: OPEN_REF, g: "Reference", c0: OPEN_REF_COL}];
// one question at a time: source, target, and every open-weights and reference answer on the target, zoomed;
// a table of each model's error on that question below. ← → (or the flipper) step through the scenario's questions.
async function openFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  // sel: the models whose crosses are drawn, picked in the table (every one to start); the reference has no cross
  const st = {k: "zs_wb", cond: OPEN_PICK.zs_wb[1], qi: 0, qs: [], sel: new Set(OPEN_DEFAULT), open: false};
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("ok")}</div><div data-pick></div><div data-body></div></figure>`;
  const pick = root.querySelector("[data-pick]"), body = root.querySelector("[data-body]");
  function controls() {
    const sl = S[st.k];
    if (!sl.conds.includes(st.cond)) st.cond = OPEN_PICK[st.k][1];
    // questions every listed model answered in this view, in question order
    const rowsOf = sl.R.filter((r) => r.condK === st.cond), al = OPEN_ROWS().map((x) => x.a);
    st.qs = [...new Set(rowsOf.map((r) => r.stem))].filter((q) => al.every((a) => rowsOf.some((r) => r.stem === q && r.sysA === a))).sort((x, y) => x - y);
    st.qi = 0; // every scenario and view opens on its first question
    const nn = Math.max(1, st.qs.length);
    pick.innerHTML = `<div class="ui-bar"><span class="ui-field"><span class="ui-label">view</span><span class="ui-seg fit" data-name="ov">${sl.conds.filter((c) => !PIXEL.has(c)).map((c) => `<button value="${c}" aria-pressed="${c === st.cond}">${esc(TOG[c])}</button>`).join("")}</span></span>
      <span class="ui-gap"></span><span class="ui-step" data-name="oq" data-total="${nn}" data-value="${st.qi + 1}"><button class="ui-icon" data-step="-1" aria-label="previous question">←</button><output>${st.qi + 1} / ${nn}</output><button class="ui-icon" data-step="1" aria-label="next question">→</button></span></div>`;
    window.ui.init(pick); draw();
  }
  function draw() {
    const sl = S[st.k], stem = st.qs[st.qi];
    if (stem == null) { body.innerHTML = `<div class="ui-state">No question here that every model answered.</div>`; return; }
    const b = sl.bundles[sl.stems[stem]], cv = b.conds[st.cond], sys = (a) => sl.systems.find((s) => s.alias === a);
    const per = OPEN_ROWS().map((x) => ({...x, rs: sl.R.filter((r) => r.sysA === x.a && r.stem === stem && r.condK === st.cond)}));
    st.open = !!body.querySelector(".ui-table[data-pick].is-open"); // the reader unfolded the table: keep it open
    const sets = per.filter(({a}) => st.sel.has(a)).flatMap(({c0, rs}) => rs.filter((r) => r.pred).map((r) => ({p: r.pred, c: c0})));
    const rows = per.map(({a, g, c0, rs}) => { const e = rs.map((r) => r.err).filter((x) => x != null), m = e.length ? median(e) : null;
      const ref = a === OPEN_REF, check = ref ? `<td class="check"></td>` : `<td class="check"><button class="ui-check" aria-pressed="${st.sel.has(a)}" aria-label="show ${esc(sys(a).label)}"></button></td>`;
      return `<tr${ref ? "" : ` data-value="${esc(a)}"`}>${check}<td class="key">${openKey(a, c0)}<span class="ui-clip">${esc(sys(a).label)}</span></td><td>${esc(g === "Reference" ? "best closed" : g)}</td><td class="num" data-v="${m ?? ""}">${m == null ? "no answer" : fmt(m, 1) + " px"}</td><td class="tags">${rs[0] ? badge(rs[0].cls) : ""}</td></tr>`; }).join("");
    body.innerHTML = `<p class="ui-eyebrow" style="margin:0.2rem 0 0.5rem;color:var(--text)">${esc(famName(sl.stems[stem]))}</p>
      <div class="ui-panels" style="--n:3;--n-phone:2">
        <figure><p class="ui-eyebrow">source</p>${fullSvg(b.src)}</figure>
        <figure><p class="ui-eyebrow">target</p>${fullSvg(cv.img)}</figure>
        <figure class="span-phone"><p class="ui-eyebrow">target zoomed</p>${zoomMany(cv.img, cv.tgt, sets)}</figure></div>
      ${RING_LEGEND()}
      <div class="ui-table compact airy${st.open ? " is-open" : ""}" data-pick="osys" style="margin-top:0.9rem;box-shadow:none"><table><thead><tr><th class="check"></th><th data-sort data-resize="model" data-w="9rem">model</th><th data-sort>maker</th><th class="num" data-sort data-info="Pixel error · From the answer to the truth in the target image">pixel error</th><th>class</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    const {name, value} = e.detail;
    if (name === "ok" && value !== st.k) { st.k = value; st.cond = OPEN_PICK[value][1]; controls(); }
    else if (name === "ov" && value !== st.cond) { st.cond = value; controls(); }
    else if (name === "oq" && Number(value) - 1 !== st.qi) { st.qi = Number(value) - 1; draw(); }
    else if (name === "osys") { st.sel = new Set(value ? value.split(",") : []); draw(); }
  });
  root.addEventListener("pointerenter", () => { activeExplorer = root; });
  root.addEventListener("focusin", () => { activeExplorer = root; });
  controls();
}
// the loss of every open-weights and Meta model, and the best closed model for reference, on every condition
async function openTable(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  let k = "zs_wb", m = "px", t = "mean";
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("otk")}</div><div class="ui-bar">${lossSeg("otl")}${statSeg("ott")}${ccSeg("otc")}</div><div data-body></div></figure>`;
  const body = root.querySelector("[data-body]");
  function draw() {
    const sl = S[k], conds = sl.conds, sys = (a) => sl.systems.find((s) => s.alias === a);
    const R0 = sl.R;
    const cell = (a, c) => R0.filter((r) => r.sysA === a && r.condK === c);
    const tb = t;
    const avg = (a) => { const v = conds.map((c) => famMean(cell(a, c), m, tb)).filter((x) => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : Infinity; };
    // the gold square: the best open-weights model in each column (the closed reference does not compete)
    const best = Object.fromEntries(conds.map((c) => [c, Math.min(...OPEN_GROUPS.flatMap(([, as]) => as).map((a) => famMean(cell(a, c), m, tb) ?? Infinity))]));
    const row = (a, c0) => {
      const s = sys(a);
      return `<tr><td class="key">${openKey(a, c0)}<span class="ui-clip">${esc(s.label)}</span></td>${conds.map((c) => { const rs = cell(a, c), v = famMean(rs, m, tb), vs = famVals(rs, m), u = unitOf(c, m);
        // the number, and under it the spread of the per-question losses from 0 to 1 (as in the results table)
        return `<td class="num" data-v="${v ?? ""}"><span class="v${a !== OPEN_REF && v != null && v === best[c] ? " best" : ""}">${lossStr(v, u)}</span>${spark(vs)}${classBar(rs)}</td>`; }).join("")}</tr>`;
    };
    const ncol = conds.length + 1;
    const groups = OPEN_GROUPS.map(([g, as, cs]) => `<tr class="ui-group"><th colspan="${ncol}" scope="rowgroup">${esc(g)}<span class="n">${as.length}</span></th></tr>` + as.slice().sort((x, y) => avg(x) - avg(y)).map((a) => row(a, cs[as.indexOf(a)])).join("")).join("")
      + `<tr class="ui-group"><th colspan="${ncol}" scope="rowgroup">Reference: best closed model</th></tr>` + row(OPEN_REF, OPEN_REF_COL);
    body.innerHTML = `<div class="ui-table"><table><thead><tr><th data-resize="model" data-w="9rem">model</th>${conds.map((c) =>
        `<th class="num" data-info="${esc(LABEL[c])} · ${esc(lossLine(c, m))} · ${STAT_LINE[t]}; lower is better">${esc(SHORT[c])}</th>`).join("")}</tr></thead><tbody>${groups}</tbody></table></div>`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    if (e.detail.name === "otk" && e.detail.value !== k) { k = e.detail.value; draw(); }
    else if (e.detail.name === "otl" && e.detail.value !== m) { m = e.detail.value; draw(); }
    else if (e.detail.name === "ott" && e.detail.value !== t) { t = e.detail.value; draw(); }
    else if (e.detail.name === "otc") ccSet(root.querySelector("figure"), e.detail.value);
  });
  draw();
}

// ---------- surface loss: where pixel and surface loss disagree ----------
// The seven questions with the most precise answers (within r) that land over 5% of the part away along its surface,
// worst first (the "Pixel vs surface loss" review page). Source and target side by side, the truth ringed, no answers.
const SURF_EXAMPLES = [["zs_wb", "workbench_pulley_018120_s20260505", "view_large"], ["zs_wb", "workbench_twisted_bracket_013623_s20260505", "view_large"],
  ["zs_wb", "workbench_connector_faceplate_017282_s20260505", "view_large"], ["zs_wb", "workbench_i_beam_004508_s20260505", "view_small"],
  ["zs_wb", "workbench_waffle_plate_017837_s20260505", "view_small"], ["zs_v1", "duct_elbow_014821_s20260505", "view20"],
  ["zs_wb", "workbench_handwheel_010334_s20260505", "view_large"]];
async function surfaceFig(root) {
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")}, n = SURF_EXAMPLES.length;
  const slides = SURF_EXAMPLES.map(([k, stem, cond]) => { const b = S[k].bundles[stem], cv = b.conds[cond];
    return `<figure><div class="ui-panels" style="--n:2;--n-phone:2"><figure><p class="ui-eyebrow">source</p>${fullView(b.src)}</figure>
      <figure><p class="ui-eyebrow">target</p>${fullView(cv.img, cv.tgt, null)}</figure></div>
      <figcaption class="ui-muted" style="margin-top:0.45rem;font-size:0.8rem">${esc(famName(stem))} · ${esc(SCEN(k))} · ${esc(LABEL[cond].toLowerCase())}</figcaption></figure>`; }).join("");
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar"><span class="ui-gap"></span><span class="ui-step" data-name="se" data-total="${n}" data-value="1"><button class="ui-icon" data-step="-1" aria-label="previous question">←</button><output>1 / ${n}</output><button class="ui-icon" data-step="1" aria-label="next question">→</button></span></div>
    <div class="ui-carousel" data-name="se" aria-label="questions">${slides}</div>${RING_LEGEND()}</figure>`;
}

// ---------- variance study (2026-12-05) ----------
// Every model answered 8 questions per cell (2 per difficulty quartile) several times: the main run's answers
// plus extra ones from the variance run (figure-build/variance.py writes data-variance.json). The main tables are
// unchanged. One measure: for each question, the mean pairwise click distance (the pixel distance between every pair
// of its clicks, averaged), in px. It is spread only; target error stays separate (the drawer shows each click's loss).
// A cell shows the median (default) or mean of that over its questions, and a histogram of the per-question values.
const VAR_BINS = [1, 3, 10, 30, 100, 300, Infinity], VAR_BIN_NAME = ["under 1 px", "1–3 px", "3–10 px", "10–30 px", "30–100 px", "100–300 px", "300 px or more"];
const VAR_COL = ["#2a9d8f", "#2a9d8f", "#5b8fb9", "#5b8fb9", "#d08a2e", "#d9534f", "#d9534f"];
function varHist(pw) {
  if (pw.length < 3) return "";
  const w = 80, h = 12, n = VAR_BINS.map(() => 0), bw = w / VAR_BINS.length;
  for (const v of pw) n[VAR_BINS.findIndex((b) => v < b)]++;
  const top = Math.max(...n) || 1;
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="per-question spread">` + n.map((k, i) => {
    const bh = k ? Math.max(1, Math.round(h * k / top)) : 0;
    return `<rect x="${(i * bw).toFixed(1)}" y="${h - bh}" width="${(bw - 1).toFixed(1)}" height="${bh}" fill="${VAR_COL[i]}"><title>${VAR_BIN_NAME[i]}: ${k} of ${pw.length} questions</title></rect>`;
  }).join("") + `</svg>`;
}
async function varianceFig(root) {
  const [V] = await Promise.all([getJSON(new URL(`data-variance.json${VER}`, BASE)), slice("zs_v1"), slice("zs_wb")]);
  const S = {zs_v1: await slice("zs_v1"), zs_wb: await slice("zs_wb")};
  let k = "zs_wb", t = "median", by = "company";
  const n = root.dataset.n;
  // grouping as in the results table: by maker, by class (smartest, mid, ...) or open / closed
  const grouper = `<span class="ui-field"><span class="ui-label">group</span><span class="ui-seg" data-name="vg"><button value="company" aria-pressed="true">maker</button><button value="tier">class</button><button value="access">open / closed</button></span></span>`;
  root.innerHTML = `<figure class="ui-fig boxed" data-ui-scope><div class="ui-bar">${scenarioSeg("vk")}</div><div class="ui-bar">${grouper}${statSeg("vt", "median")}</div><div data-body></div></figure>`;
  const body = root.querySelector("[data-body]");
  const txt = (v) => v == null ? "—" : fmt(v, v < 10 ? 1 : 0) + " px";
  function draw() {
    const sl = S[k], D = V[k], conds = D.conds;
    const systems = sl.systems.filter((s) => D.models[s.alias]);
    const avg = (s) => { const v = conds.map((c) => D.models[s.alias][c]?.[t]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : Infinity; };
    const row = (s) => `<tr><td class="key"><i class="ui-swatch" style="--c:${esc(s.colour)}"></i><span class="ui-clip">${esc(s.label)}</span></td>${conds.map((c) => {
      const x = D.models[s.alias][c], v = x?.[t];
      return `<td class="num" data-v="${v ?? ""}"${x ? ` data-drawer="var-${n}-${k}-${esc(s.alias)}-${c}" data-a="${esc(s.alias)}" data-c="${c}" title="${x.k}+ clicks per question on ${x.nq} questions; click for the answers"` : ""}><span class="v">${txt(v)}</span>${x ? varHist(x.pw) : ""}</td>`; }).join("")}</tr>`;
    const order = GROUP_ORDER[by] || [], ncol = conds.length + 1;
    const groups = [...new Set(systems.map((s) => s[by]))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const rows = groups.map((g) => { const ms = systems.filter((s) => s[by] === g).sort((a, b) => avg(a) - avg(b));
      return `<tr class="ui-group"><th colspan="${ncol}" scope="rowgroup">${esc(GROUP_NAME[g] || g)}<span class="n">${ms.length}</span></th></tr>` + ms.map(row).join(""); }).join("");
    body.innerHTML = `<div class="ui-table"><table><thead><tr><th data-sort data-resize="model" data-w="9rem">model</th>${conds.map((c) =>
      `<th class="num" data-sort data-info="${esc(LABEL[c])} · Per question: mean pixel distance between every pair of repeated clicks (5 clicks give 10 pairs) · ${t === "mean" ? "Mean" : "Median"} over 8 questions; lower means more repeatable. Spread only: clicks can agree on a wrong spot">${esc(SHORT[c])}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
    window.ui.init(body);
  }
  root.addEventListener("ui:change", (e) => {
    if (e.detail.name === "vk" && e.detail.value !== k) { k = e.detail.value; draw(); }
    else if (e.detail.name === "vt" && e.detail.value !== t) { t = e.detail.value; draw(); }
    else if (e.detail.name === "vg" && e.detail.value !== by) { by = e.detail.value; draw(); }
  });
  // A cell's drawer is written on its first click, just before ui.js opens it (as in the results table):
  // one tile per question, every answer of that model drawn on the target, colour = answer number.
  root.addEventListener("click", (e) => {
    const td = e.target.closest("td[data-drawer]");
    if (td && !document.getElementById(td.dataset.drawer)) {
      const sl = S[k], s = sl.systems.find((x) => x.alias === td.dataset.a), c = td.dataset.c, x = V[k].models[s.alias][c];
      const list = x.qs.map((q, i) => ({...q, pw: x.pw[i]})).sort((a, b) => b.pw - a.pw);
      const ncol = V[k].conds.length + 1;
      const tr = document.createElement("tr"); tr.className = "ui-drawer"; tr.id = td.dataset.drawer; tr.hidden = true;
      tr._list = list; tr._sub = `${s.label} · ${LABEL[c]}`; tr._c = c;
      tr.innerHTML = `<td class="ui-drawer-cell" colspan="${ncol}"><div class="ui-drawer-in">
        <div class="ui-drawer-head"><span class="t">${esc(s.label)}</span><span>${varKey(Math.max(...list.map((q) => q.pred.length)))}</span>
        <button class="ui-icon" data-drawer-close aria-label="close">✕</button></div>
        <div class="ui-tiles scroll">${list.map((q, i) => { const cv = sl.bundles[q.stem].conds[c];
          return `<button class="ui-tile" data-modal="" data-slide="${i}" aria-label="${esc(famName(q.stem))}, clicks ${fmt(q.pw, 1)} px apart on average">${zoomMany(cv.img, cv.tgt, varSets(q))}<span class="cap"><span>${fmt(q.pw, q.pw < 10 ? 1 : 0)} px</span><span class="ui-muted">${q.pred.length}×</span></span></button>`; }).join("")}</div></div></td>`;
      td.parentNode.after(tr);
    }
    const tile = e.target.closest(".ui-tile[data-modal]");
    if (tile) { const tr = tile.closest("tr.ui-drawer"); tile.dataset.modal = fillVarModal(root, S[k], tr._list, tr._c, tr._sub); }
  });
  draw();
}
// the answers of one question: a colour per answer number, so the same try is the same colour on every tile
const VAR_ANS = ["#3b82f6", "#f59e0b", "#ec4899", "#a855f7", "#14b8a6"];
const varSets = (q) => q.pred.map((p, i) => p && {p, c: VAR_ANS[i % VAR_ANS.length]}).filter(Boolean);
const varKey = (m) => VAR_ANS.slice(0, m).map((c, i) => `<span style="color:${c}">✕</span> ${i + 1}`).join(" &nbsp;");
function fillVarModal(root, sl, list, c, sub) {
  const dlg = dialogFor(root);
  dlg.querySelector(".ui-modal-foot").hidden = true;
  dlg.querySelector(".ui-modal-body").innerHTML = list.map((q) => {
    const b = sl.bundles[q.stem], cv = b.conds[c];
    return `<div class="ui-slide" data-title="${esc(famName(q.stem))}" data-sub="${esc(sub)}" hidden>
      <div class="ui-pair"><div><p class="h">source</p>${fullView(b.src)}</div><div><p class="h">target, every answer</p>${fullMany(cv.img, cv.tgt, varSets(q))}</div></div>
      <div class="ui-kv"><div><span>spread</span><span class="ui-mono">clicks ${fmt(q.pw, 1)} px apart on average (every pair of ${q.pred.filter(Boolean).length} clicks)</span></div>
        ${q.pred.map((p, i) => `<div><span style="color:${VAR_ANS[i % VAR_ANS.length]}">answer ${i + 1}</span><span class="ui-mono">${p ? p.map(Math.round).join(", ") : "none"} · pixel loss ${fmt(q.px[i], 1)} px</span></div>`).join("")}
        <div><span>truth</span><span class="ui-mono">${cv.tgt.map(Math.round).join(", ")}</span></div></div></div>`;
  }).join("");
  return dlg.id;
}

// Molmo 3 follow-up: the results-single-shot table with a models switch. Smartest = each maker's current smartest
// models (OpenAI, Anthropic, Google) next to Molmo3-8B; open weights = every open-weights model; both = all of them.
const SMARTEST_NOW = new Set(["gpt-6.2-astra", "fable-5.2", "gemini-4-carbon", "gemini-4-argon", "molmo3-8b"]);
const RESULTS_MODELS = (s, which) => (which !== "open" && SMARTEST_NOW.has(s.alias)) || (which !== "smartest" && s.access === "open weights");

// the draft's "Caption:" paragraph under an embed becomes the figure's caption
function takeCaption(root) {
  let next = root.nextElementSibling;
  while (next && next.tagName === "SCRIPT") next = next.nextElementSibling;
  if (next && next.tagName === "P" && /^\s*Caption:/.test(next.textContent)) {
    root._cap = next.innerHTML.replace(/^\s*Caption:\s*/, ""); next.remove();
  }
  return root._cap || "";
}

// Molmo 3 architecture card (kit .ui-arch): the SVG is built by figure-build/arch_molmo3.py into arch-molmo3.svg.
// Every part links to its line in huggingface/transformers at a pinned commit; every number to the Molmo3-8B config.
async function archFig(root) {
  // the caption is written in the draft, in Obsidian: the paragraph right under the embed that starts with "Caption:"
  // (the site renders it as a normal <p>; it moves into the figure here, before the fetch, and is kept for a retry)
  const cap = takeCaption(root);
  const r = await fetch(new URL(`arch-molmo3.svg${VER}`, BASE));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const svg = await r.text();
  // the column is narrow for a card this dense: the corner icon opens it in the kit's modal, where labels read at ~14 px
  const id = `m3arch-${root.dataset.n}`;
  const n = root.dataset.n, EXPAND = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>`;
  root.innerHTML = `<figure class="ui-fig" data-ui-scope><div class="ui-arch-frame">
      <div class="ui-arch-tools"><span class="ui-seg sm" data-name="arch-theme-${n}" aria-label="card colors"><button value="auto" aria-pressed="true" aria-label="auto: follow the page" title="Auto"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path class="fill" d="M12 4a8 8 0 0 1 0 16z"/></svg></button><button value="light" aria-label="light" title="Light"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg></button><button value="dark" aria-label="dark" title="Dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg></button></span>
        <button class="ui-icon" data-modal="${id}" data-slide="0" aria-label="Full size" title="Full size">${EXPAND}</button></div>
      <div class="ui-arch" data-zoom>${svg}</div></div>
    ${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>
    <dialog class="ui-modal" id="${id}"><div class="ui-modal-head"><span class="tt"><span class="t"></span></span>
      <span class="ctl"><button class="ui-icon" data-modal-close aria-label="close">✕</button></span></div>
      <div class="ui-modal-body"><div class="ui-slide" data-title="Molmo 3 (8B) architecture"><div class="ui-arch-frame"><div class="ui-arch">${svg}</div></div></div></div></dialog>`;
  // auto follows the page (data-theme on <html>); light or dark pins the card, here and in the full-size copy
  const frames = root.querySelectorAll(".ui-arch-frame");
  root.addEventListener("ui:change", (e) => {
    if (e.detail.name !== `arch-theme-${n}`) return;
    for (const f of frames) { if (e.detail.value === "auto") delete f.dataset.arch; else f.dataset.arch = e.detail.value; }
  });
  // a click on the card that is not on a part (or a drag to scroll it sideways) opens the full-size copy
  const card = root.querySelector(".ui-arch[data-zoom]"), open = root.querySelector(`.ui-icon[data-modal]`);
  card.addEventListener("click", (e) => { if (!e.target.closest("a.part") && !getSelection().toString()) open.click(); });
}

// ---------- appendix: the pointing training data table ----------
// The words live in the draft, in Obsidian: the Markdown table right under the embed. This adds a thumbnail to each row
// whose dataset is listed here, and a modal with that sample full size. A row with only a bold first cell is a group head.
// Pictures and their marks: figure-build/data_samples.py. key: [thumbnail, label (one string a line), pictures [file, w, h, head]]
const DATA_SAMPLES = {
  "PixMo-Points": ["pixmo-points", ["shoes on top rack"], [["pixmo-points", 558, 501]]],
  "PixMo-Count": ["pixmo-count", ["cats (10)"], [["pixmo-count", 416, 479]]],
  "CoSyn-point": ["cosyn", ["Identify all APIs with error rates above 3%."], [["cosyn", 1200, 800]]],
  "MolmoPoint-GUISyn": ["guisyn", ["Select Well Done as the cook preference for the burger"], [["guisyn", 1024, 600]]],
  "COCO, LVIS": ["coco", ["donut"], [["coco", 640, 480]]],
  "Molmo3-MultiViewPoints": ["multiview", ["Point to the box's front edge across all views."],
    [["multiview-0", 161, 107, "reference"], ["multiview-1", 161, 107, "view 2"], ["multiview-2", 161, 107, "view 3"], ["multiview-3", 161, 107, "not visible"]]],
  "CrossPoint-378K": ["crosspoint", ["Which point in image2 corresponds to the position [286, 316] given in image1?"],
    [["crosspoint-a", 924, 616, "image 1"], ["crosspoint-b", 924, 616, "image 2"]]],
  "Molmo3-ObjectAffordance": ["hova", ["measuring cup (from HOVA-500K, cropped)"], [["hova", 960, 720]]],
  "Molmo3-DoPoints": ["dopoints", ["How can I wash the cutting board using dish soap?", "A. Grasp the sponge from the sink organizer rack",
    "B. Press down on the soap dispenser nozzle to dispense soap onto the sponge", "C. Lift the faucet handle to turn on the water flow",
    "D. Scrub the surface of the cutting board with the sponge"], [["dopoints", 1216, 910]]],
  "Point-to-point": ["p2p", ["four points (our drawing)"], [["p2p", 1008, 756]]]};
// browsers keep a picture for a day: raise the number whenever data_samples.py changes one
const sampleImg = (f) => img(`data/${f}.png`) + "?v=4";
// the marks drawn on the pictures, for the legend: ours are blue (MARK in data_samples.py), Ai2's own are pink and red
const BLUE = "#0052ff", PINK = "#ff4fa8";
const MARKS = {
  point: [BLUE, '<circle cx="8" cy="8" r="5.5"/>'], mask: [BLUE, '<path d="M4 3l7-1 3 6-3 6-7-1-2-5z"/>'],
  dot: ["#e6237f", '<circle cx="8" cy="8" r="6" fill="var(--c)"/>'],
  arrow: [PINK, '<path d="M8 14.5V2M4 6l4-4 4 4"/>'], press: [PINK, '<circle cx="8" cy="8" r="6"/><path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6"/>'],
  box: ["#ff5a50", '<path d="M2 3h12v10H2z"/>'] };
const MARKS_OF = { "COCO, LVIS": [["mask", "object mask"]], "Molmo3-MultiViewPoints": [["dot", "point"]], "Molmo3-ObjectAffordance": [["point", "contact point"]],
  "Molmo3-DoPoints": [["point", "point"], ["arrow", "direction of motion"], ["press", "press in"], ["box", "area for step D"]] };
const legend = (key) => `<span class="ui-marks">${(MARKS_OF[key] || [["point", "point"]]).map(([m, t]) => `<span><svg viewBox="0 0 16 16" aria-hidden="true" style="--c:${MARKS[m][0]}"><g class="edge">${MARKS[m][1]}</g>${MARKS[m][1]}</svg>${t}</span>`).join("")}</span>`;
function trainingData(root) {
  if (!root._table) {
    let next = root.nextElementSibling;
    while (next && next.tagName === "SCRIPT") next = next.nextElementSibling;
    const t = next && (next.tagName === "TABLE" ? next : next.querySelector("table"));
    if (!t) return Promise.reject(new Error("no table under the embed"));
    root._table = [...t.rows].map((r) => [...r.cells].map((c) => c.innerHTML.trim()));
    next.remove();
  }
  const cap = takeCaption(root), [head, ...rows] = root._table, dlg = `m3data-${root.dataset.n}`;
  const plain = (h) => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim(); };
  const slides = [];
  const body = rows.map(([name, size, what]) => {
    if (!size && !what) return `<tr class="ui-group"><th colspan="4" scope="rowgroup">${esc(plain(name))}</th></tr>`;
    const key = plain(name).replace(/\s*\(.*$/, ""), s = DATA_SAMPLES[key];
    if (s) slides.push([key, s, what]);
    return `<tr${s ? ' class="ui-row"' : ""}><td class="thumb">${s ? `<button class="ui-thumb" data-modal="${dlg}" data-slide="${slides.length - 1}" aria-label="${esc(key)} sample, full size"><img src="${esc(sampleImg(s[0] + "-t"))}" width="384" height="288" alt="" loading="lazy"></button>` : ""}</td>
      <td>${name}${size ? `<div class="ui-narrow-only ui-muted">${size}</div>` : ""}</td><td class="ui-wide-only">${size}</td><td>${what}</td></tr>`; }).join("");
  root.innerHTML = `<figure class="ui-fig"><div class="ui-table no-col"><table><thead><tr><th class="thumb" aria-label="sample"></th><th>${head[0]}</th><th class="ui-wide-only">${head[1]}</th><th>${head[2]}</th></tr></thead><tbody>${body}</tbody></table></div>
    ${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>
    <dialog class="ui-modal" id="${dlg}" aria-label="training samples"><div class="ui-modal-head"><span class="t" tabindex="-1" autofocus></span>
      <span class="ctl"><button class="ui-icon" data-modal-close aria-label="close">✕</button></span></div>
      <div class="ui-modal-body"></div></dialog>`;
  // the full-size pictures load on the first open; this listener runs before the kit's, which sits on the document
  root.addEventListener("click", (e) => {
    const box = root.querySelector(".ui-modal-body");
    if (box.childElementCount || !e.target.closest("[data-modal]")) return;
    box.innerHTML = slides.map(([key, [, label, pics], what]) => {
      const task = (plain(what).match(/^.*?\.(?= |$)/) || [plain(what)])[0]; // the first sentence of the table's description
      const rows = [["label", label.map(esc).join("<br>")], ["legend", legend(key)], ["task description", esc(task)]];
      // rem of the slide that is not picture (head, box, picture heads), so the slide fits a laptop screen
      const many = pics.length > 2, above = (many ? 19 : 14.8) + 1.35 * (label.length - 1);
      const pic = ([f, w, h, hd]) => `<figure style="--ar:${w}/${h}">${hd ? `<p class="ui-head">${esc(hd)}</p>` : ""}<img src="${esc(sampleImg(f))}" width="${w}" height="${h}" alt="${esc([key, hd].filter(Boolean).join(", "))}"></figure>`;
      return `<div class="ui-slide" data-title="${esc(key)}" hidden>
        <div class="ui-kv rows boxed">${rows.map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join("")}</div>
        <div class="ui-panels fit" style="--n:${Math.min(pics.length, 2)};--n-phone:${many ? 2 : 1};--max-h:max(${many ? 9 : 16}rem, calc((100dvh - ${above}rem) / ${many ? 2 : 1}))">${pics.map(pic).join("")}</div></div>`; }).join("");
  });
  return Promise.resolve();
}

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
      : name === "results-single-shot" ? singleShot(el)
      : name === "results-models" ? singleShot(el, RESULTS_MODELS)
      : name === "architecture" ? archFig(el)
      : name === "training-data" ? trainingData(el)
      : name === "task" ? taskFig(el) : name === "answers" ? answersFig(el) : name === "grading" ? gradingFig(el) : name === "goal" ? goalFig(el)
      : name === "drone" ? droneFig(el) : name === "progress" ? progressFig(el) : name === "misses" ? missesFig(el) : name === "misses-overlap" ? overlapFig(el) : name === "frontier" ? frontierFig(el) : name === "degradation" ? degradeFig(el) : name === "carbon-argon" ? caFig(el) : name === "open-weights" ? openFig(el) : name === "open-weights-table" ? openTable(el) : name === "surface-examples" ? surfaceFig(el) : name === "variance" ? varianceFig(el)
      : name === "open-weights-degradation" ? degradeFig(el, {...Object.fromEntries(OPEN_GROUPS.map(([g, as]) => [g, as])), "Reference: best closed model": [OPEN_REF]}, [OPEN_REF], OPEN_DEFAULT)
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
