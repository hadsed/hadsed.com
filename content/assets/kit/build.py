"""Builds index.html (the component mockup) and img/ from the pointing figures' real data.

    python3 build.py

Reads ../drafts/vlm-pointing-benchmark/assets/pointing-figures/ (data-zs_wb.json and img/).
The page links ui.css and ui.js next to it, so open index.html straight from the folder.
"""
import html, json, math, os, shutil
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
FIG = HERE.parent / "drafts/vlm-pointing-benchmark/assets/pointing-figures"
OUT_IMG = HERE / "img"
PIXEL = {"same_image", "exact_2d", "view_roll"}
LABEL = {"same_image": "Same image", "view_roll": "Camera roll", "view_small": "Small view change", "view_large": "Large view change"}
CLS = {  # lab class -> (tone, name)
    "precise": ("precise", "precise"), "near": ("near", "near"), "mid": ("mid", "mid"), "wrong_region": ("wrong", "wrong place"),
    "background": ("off", "off the part"), "wrong_part": ("object", "wrong object"), "off_canvas": ("off", "off canvas"),
    "undecodable": ("none", "no answer")}
CLS_ORDER = list(CLS)
R6 = 6.7
e = html.escape

d = json.load(open(FIG / "data-zs_wb.json"))
rows = [dict(zip(d["cols"], r)) for r in d["rows"]]
for r in rows:
    r["sysA"] = d["systems"][r["sys"]]["alias"]; r["condK"] = d["conds"][r["cond"]]; r["stemK"] = d["stems"][r["stem"]]
conds = d["conds"]


def loss(r, mode):
    return r["lpx"] if (r["condK"] in PIXEL or mode == "px") else r["lsurf"]


def fam_mean(rs, mode):
    by = {}
    for r in rs:
        v = loss(r, mode)
        if v is not None: by.setdefault(r["family"], []).append(v)
    return sum(sum(a) / len(a) for a in by.values()) / len(by) if by else None


def cell(alias, c):
    return [r for r in rows if r["sysA"] == alias and r["condK"] == c]


def spark(vals):
    if len(vals) < 3: return ""
    w, h, bins = 80, 12, 14
    hist = [0] * bins
    for v in vals: hist[min(bins - 1, max(0, int(v * bins)))] += 1
    top = max(hist) or 1; bw = w / bins; out = []
    for i, n in enumerate(hist):
        bh = max(1 if n else 0, round(h * n / top)); t = i / (bins - 1)
        col = "#2a9d8f" if t < .25 else "#5b8fb9" if t < .5 else "#d08a2e" if t < .75 else "#d9534f"
        out.append(f'<rect x="{i*bw:.1f}" y="{h-bh}" width="{bw-.8:.1f}" height="{bh}" fill="{col}"/>')
    return f'<svg class="spark" width="{w}" height="{h}" viewBox="0 0 {w} {h}" aria-hidden="true">{"".join(out)}</svg>'


# ---------- images ----------
if OUT_IMG.exists(): shutil.rmtree(OUT_IMG)
OUT_IMG.mkdir()
def img_name(p): return p.replace("/", "-").replace(".png", ".webp")
def full(p):
    n = img_name(p)
    if not (OUT_IMG / n).exists(): shutil.copy(FIG / "img" / n, OUT_IMG / n)
    return "img/" + n


def marks(tgt, pred, k):
    cols = ["#22c55e", "#eab308", "#ef4444"]
    s = "".join(f'<circle cx="{tgt[0]:.1f}" cy="{tgt[1]:.1f}" r="{R6*(i+1):.1f}" fill="none" stroke="{c}" stroke-width="{1.3*k:.2f}" stroke-dasharray="{3*k:.2f},{3*k:.2f}"/>' for i, c in enumerate(cols))
    s += f'<circle cx="{tgt[0]:.1f}" cy="{tgt[1]:.1f}" r="{1.6*k:.2f}" fill="#22c55e"/>'
    if pred:
        a = 7 * k; x, y = pred
        p = f"M{x-a:.1f} {y-a:.1f}L{x+a:.1f} {y+a:.1f}M{x-a:.1f} {y+a:.1f}L{x+a:.1f} {y-a:.1f}"
        s += f'<path d="{p}" stroke="rgba(6,12,8,.55)" stroke-width="{4.6*k:.2f}" fill="none"/><path d="{p}" stroke="#3b82f6" stroke-width="{2.6*k:.2f}" fill="none"/>'
    return s


def zoom_tile(path, tgt, pred, key, win=110):
    """A cropped webp plus an SVG that places it and draws the rings, in the image's own pixel frame."""
    cx, cy = ((tgt[0] + pred[0]) / 2, (tgt[1] + pred[1]) / 2) if pred else tgt
    need = 2.2 * math.hypot(pred[0] - tgt[0], pred[1] - tgt[1]) if pred else 0
    s = min(max(win, need), 512)
    x0 = max(0, min(512 - s, cx - s / 2)); y0 = max(0, min(512 - s, cy - s / 2))
    im = Image.open(FIG / "img" / img_name(path)).convert("RGB")
    sc = im.width / 512
    crop = im.crop((round(x0 * sc), round(y0 * sc), round((x0 + s) * sc), round((y0 + s) * sc))).resize((192, 192), Image.LANCZOS)
    n = f"tile-{key}.webp"; crop.save(OUT_IMG / n, "WEBP", quality=72)
    return (f'<svg viewBox="{x0:.1f} {y0:.1f} {s:.1f} {s:.1f}" aria-hidden="true"><image href="img/{n}" x="{x0:.1f}" y="{y0:.1f}" width="{s:.1f}" height="{s:.1f}"/>'
            f'{marks(tgt, pred, s/200)}</svg>')


def full_svg(path, tgt=None, pred=None):
    return f'<svg viewBox="0 0 512 512" role="img"><image href="{full(path)}" width="512" height="512"/>{marks(tgt, pred, 1.6) if tgt else ""}</svg>'


def badge(c, n=None):
    tone, name = CLS[c]
    return f'<span class="ui-badge" data-tone="{tone}">{e(name)}{f" <b>{n}</b>" if n is not None else ""}</span>'


def short(stem): return stem.replace("workbench_", "").rsplit("_s", 1)[0]
def fmt(x, nd=4): return "—" if x is None else f"{x:.{nd}f}"


# ---------- the results table ----------
systems = sorted(d["systems"], key=lambda s: fam_mean(cell(s["alias"], "view_large"), "surf") or 9)[:6]
if not any(s["alias"] == "claude-fable-5" for s in systems):
    systems[-1] = next(s for s in d["systems"] if s["alias"] == "claude-fable-5")
OPEN_SYS = "claude-fable-5"
# rows grouped by maker under .ui-group head rows, best first inside each group
MAKERS = ["OpenAI", "Anthropic", "Google", "Alibaba", "Ai2", "Reference"]
systems.sort(key=lambda s: (MAKERS.index(s.get("company", "Reference")), fam_mean(cell(s["alias"], "view_large"), "surf") or 9))
N_TILES = 8
nq = {c: len({r["stemK"] for r in rows if r["condK"] == c}) for c in conds}

best = {}
for mode in ("px", "surf"):
    for c in conds:
        vals = [fam_mean(cell(s["alias"], c), mode) for s in systems]
        best[(mode, c)] = min(v for v in vals if v is not None)

SHORT = {"same_image": "Same image", "view_roll": "Roll", "view_small": "Small view", "view_large": "Large view"}
def info(c):
    unit = "Pixel loss, since the view does not change" if c in PIXEL else "Surface loss, or pixel loss with the toggle above"
    return f"{LABEL[c]} · {unit} · Mean over part families; lower is better · N = {nq[c]} questions, test half"
CLS_COL = {"precise": "#2a9d8f", "near": "#8bbf5a", "mid": "#5b8fb9", "wrong_region": "#d08a2e", "background": "#d9534f",
           "wrong_part": "#c0397a", "off_canvas": "#a33", "undecodable": "#7d8590"}


def class_bar(rs):
    """The alternative cell chart (.spark.alt): share of the cell's answers in each grading class, as widgets.js classBar."""
    if len(rs) < 3: return ""
    w, h = 80, 12; bw = w / len(CLS_ORDER); n = {}
    for r in rs: n[r["cls"]] = n.get(r["cls"], 0) + 1
    out = []
    for i, c in enumerate(CLS_ORDER):
        k = n.get(c, 0); bh = max(1, round(h * k / len(rs))) if k else 0
        out.append(f'<rect x="{i*bw:.1f}" y="{h-bh}" width="{bw-1:.1f}" height="{bh}" fill="{CLS_COL[c]}"><title>{CLS[c][1]}: {k} of {len(rs)}</title></rect>')
    return f'<svg class="spark alt" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="grading classes">{"".join(out)}</svg>'


head = ('<tr><th data-sort>system</th>' + "".join(
    f'<th class="num" data-sort data-info="{e(info(c))}">{SHORT[c]}</th>' for c in conds) + '</tr>')

body, modals = [], []
for k, s in enumerate(systems):
    if k == 0 or s.get("company") != systems[k - 1].get("company"):
        n = sum(1 for x in systems if x.get("company") == s.get("company"))
        body.append(f'<tr class="ui-group"><th colspan="{1+len(conds)}" scope="rowgroup">{e(s.get("company", ""))}<span class="n">{n}</span></th></tr>')
    a = s["alias"]; tr = [f'<td class="key"><i class="ui-swatch" style="--c:{e(s["colour"])}"></i>{e(s["label"])}</td>']
    for c in conds:
        rs = cell(a, c)
        if not rs: tr.append('<td class="num na">—</td>'); continue
        def val(mode):
            v = fam_mean(rs, mode); cls = " best" if abs(v - best[(mode, c)]) < 1e-12 else ""
            return f'<span class="v{cls}">{fmt(v)}</span>{spark([x for x in (loss(r, mode) for r in rs) if x is not None])}'
        inner = val("surf") if c in PIXEL else f'<span data-for="loss" data-when="surf">{val("surf")}</span><span data-for="loss" data-when="px">{val("px")}</span>'
        attr = f' data-drawer="dr-{c}"' if a == OPEN_SYS else ""
        tr.append(f'<td class="num"{attr}>{inner}{class_bar(rs)}</td>')
    body.append(f'<tr>{"".join(tr)}</tr>')
    if a != OPEN_SYS: continue
    # drawer rows for this system: one per condition, the best answers first
    for c in conds:
        rs = sorted(cell(a, c), key=lambda r: ((loss(r, "surf") if loss(r, "surf") is not None else 2), r["err"] if r["err"] is not None else 1e9))
        counts = {}
        for r in rs: counts[r["cls"]] = counts.get(r["cls"], 0) + 1
        show = rs[:N_TILES]
        tiles, slides = [], []
        for i, r in enumerate(show):
            b = d["bundles"][r["stemK"]]; cv = b["conds"][c]
            tone = CLS[r["cls"]][0]
            err = "—" if r["err"] is None else f'{r["err"]:.1f} px'
            tiles.append(f'<button class="ui-tile" data-modal="m-{c}" data-slide="{i}" aria-label="answer {i+1}, {e(CLS[r["cls"]][1])}">'
                         f'{zoom_tile(cv["img"], cv["tgt"], r["pred"], f"{c}-{i}")}<span class="cap"><span style="color:var(--tone-{tone})">●</span><span>{err}</span></span></button>')
            pred = ", ".join(str(round(v)) for v in r["pred"]) if r["pred"] else "none"
            slides.append(f'''<div class="ui-slide" data-title="{e(short(r["stemK"]))}" hidden>
  <div class="ui-pair"><div><p class="h">given: the source, marked</p>{full_svg(b["src"])}</div>
  <div><p class="h">returned: answer against truth</p>{full_svg(cv["img"], cv["tgt"], r["pred"])}</div></div>
  <div class="ui-kv"><div><span>answer</span><span class="ui-mono">{pred}</span></div><div><span>truth</span><span class="ui-mono">{", ".join(str(round(v)) for v in cv["tgt"])}</span></div>
  <div><span>off by</span><span class="ui-mono">{err}</span></div><div>{badge(r["cls"])}</div><div><span>family</span>{e(b["family"].replace("_", " "))}</div></div>
</div>''')
        chips = "&ensp;".join(badge(k, counts[k]) for k in CLS_ORDER if k in counts)
        body.append(f'''<tr class="ui-drawer" id="dr-{c}" hidden><td class="ui-drawer-cell" colspan="{1+len(conds)}"><div class="ui-drawer-in">
  <div class="ui-drawer-head"><span class="t">{e(s["label"])}</span><span class="ui-muted">{LABEL[c]} · {len(rs)} answers, best {len(show)} shown</span><span>{chips}</span>
  <button class="ui-icon" data-drawer-close aria-label="close">✕</button></div>
  <div class="ui-tiles">{"".join(tiles)}</div></div></td></tr>''')
        modals.append(f'''<dialog class="ui-modal" id="m-{c}" aria-label="answers">
  <div class="ui-modal-head"><span class="tt"><span class="t"></span><span class="ui-muted" data-sub>{e(s["label"])} · {LABEL[c]}</span></span>
    <span class="ctl"><span class="ui-modal-count"></span><button class="ui-icon" data-modal-step="-1" aria-label="previous">←</button><button class="ui-icon" data-modal-step="1" aria-label="next">→</button><button class="ui-icon" data-modal-close aria-label="close">✕</button></span></div>
  <div class="ui-modal-body">{"".join(slides)}</div>
  <p class="ui-modal-foot">Rings at r, 2r and 3r, r = 6.7 px; the cross is the answer. ← → step, Esc closes.</p>
</dialog>''')

table_html = f'<div class="ui-table"><table><thead>{head}</thead><tbody>{"".join(body)}</tbody></table></div>'

# ---------- explorer panels for the stepper demo ----------
ex_rows = sorted(cell(OPEN_SYS, "view_small"), key=lambda r: (r["stem"], r["rep"]))[:4]
ex_panels = []
for i, r in enumerate(ex_rows):
    b = d["bundles"][r["stemK"]]; cv = b["conds"]["view_small"]
    err = "no answer" if r["err"] is None else f'{r["err"]:.1f} px'
    ex_panels.append(f'''<div data-for="answer" data-when="{i+1}"{"" if i == 0 else " hidden"}>
  <div class="ui-pair"><div><p class="h">given: the source, marked</p>{full_svg(b["src"])}</div><div><p class="h">returned: answer against truth</p>{full_svg(cv["img"], cv["tgt"], r["pred"])}</div></div>
  <div class="ui-kv"><div><span>sample</span><span class="ui-mono">{e(short(r["stemK"]))}</span></div><div><span>off by</span><span class="ui-mono">{err}</span></div><div>{badge(r["cls"])}</div></div></div>''')

all_counts = {}
for r in cell(OPEN_SYS, "view_large"): all_counts[r["cls"]] = all_counts.get(r["cls"], 0) + 1

n_all = sum(all_counts.values())
top2 = sorted(all_counts, key=lambda k: -all_counts[k])[:2]
SENT = (f"Of its {n_all} answers on the large view change, claude-fable-5 placed {all_counts[top2[0]]} as {badge(top2[0])}"
        f" and {all_counts[top2[1]]} as {badge(top2[1])}.")
T = (HERE / "page.html").read_text()
# ---------- panels (real renders: the workbench grease nipple, and three grading examples) ----------
def rings_svg(path, tgt, pred=None, win=None):
    if win: x0, y0, sz = win
    else: x0, y0, sz = 0, 0, 512
    k = sz / 200
    out = f'<svg viewBox="{x0:.1f} {y0:.1f} {sz:.1f} {sz:.1f}"><image href="{full(path)}" width="512" height="512"/>'
    for rr, c in [(R6, "#22c55e"), (2 * R6, "#eab308"), (3 * R6, "#ef4444")]:
        out += f'<circle cx="{tgt[0]}" cy="{tgt[1]}" r="{rr}" fill="none" stroke="{c}" stroke-width="{1.3*k}" stroke-dasharray="{3*k},{3*k}"/>'
    if pred:
        a = 7 * k; px, py = pred; dd = f"M{px-a} {py-a}L{px+a} {py+a}M{px-a} {py+a}L{px+a} {py-a}"
        out += f'<path d="{dd}" stroke="rgba(6,12,8,.55)" stroke-width="{4.6*k}" fill="none"/><path d="{dd}" stroke="#3b82f6" stroke-width="{2.6*k}" fill="none"/>'
    return out + "</svg>"
gb = d["bundles"]["workbench_grease_nipple_006956_s20260505"]; gc = gb["conds"]["view_small"]
gwin = (gc["tgt"][0] - 60, gc["tgt"][1] - 60, 120)
panels_html = (f'<div class="ui-panels" style="--n:3;--n-phone:2;max-width:40rem">'
    f'<figure><p class="ui-eyebrow">source</p><svg viewBox="0 0 512 512"><image href="{full(gb["src"])}" width="512" height="512"/></svg></figure>'
    f'<figure><p class="ui-eyebrow">target</p><svg viewBox="0 0 512 512"><image href="{full(gc["img"])}" width="512" height="512"/>'
    f'<rect x="{gwin[0]}" y="{gwin[1]}" width="120" height="120" fill="none" stroke="#fff" stroke-width="2.4"/></svg></figure>'
    f'<figure class="span-phone"><p class="ui-eyebrow">zoom</p>{rings_svg(gc["img"], gc["tgt"], None, gwin)}</figure></div>'
    '<div class="ui-legend" style="margin-top:0.8rem"><span><i class="ui-swatch dash" style="--c:#22c55e"></i>r = 6.7 px</span>'
    '<span><i class="ui-swatch dash" style="--c:#eab308"></i>2r</span><span><i class="ui-swatch dash" style="--c:#ef4444"></i>3r</span>'
    '<span><i class="ui-swatch" style="--c:#2563eb"></i>gpt-6.2-astra<span class="ui-muted">1.9 px</span></span></div>')
cards = []
for cls_k, why, rr in [("precise", "within r of the marked pixel", "precise"), ("mid", "between 2r and 3r", "mid"), ("wrong_region", "beyond 3r", "wrong_region")]:
    x = next(r for r in rows if r["cls"] == rr and r["pred"] and r["condK"] == "view_small")
    cv = d["bundles"][x["stemK"]]["conds"]["view_small"]; t, pr = cv["tgt"], x["pred"]
    sz = min(512, max(110, 2.3 * math.hypot(pr[0] - t[0], pr[1] - t[1]))); cx, cy = (t[0] + pr[0]) / 2, (t[1] + pr[1]) / 2
    win = (max(0, min(512 - sz, cx - sz / 2)), max(0, min(512 - sz, cy - sz / 2)), sz)
    tone, name = CLS[cls_k]
    cards.append(f'<figure>{rings_svg(cv["img"], t, pr, win)}<figcaption class="cap"><b style="--tone:var(--tone-{tone})">{name}</b>{why}</figcaption></figure>')
cards_html = f'<div class="ui-panels cards" style="--n:3;--n-phone:2;max-width:40rem">{"".join(cards)}</div>'

page = (T.replace("{{PANELS}}", panels_html).replace("{{CARDS}}", cards_html).replace("{{TABLE}}", table_html).replace("{{MODALS}}", "\n".join(modals))
         .replace("{{EXPLORER}}", "\n".join(ex_panels)).replace("{{EX_N}}", str(len(ex_rows)))
         .replace("{{COUNTS}}", "&ensp;".join(badge(k, all_counts[k]) for k in CLS_ORDER if k in all_counts))
         .replace("{{SENTENCE}}", SENT).replace("{{FABLE_SMALL}}", fmt(fam_mean(cell(OPEN_SYS, "view_small"), "surf")))
         .replace("{{ALL_CLASSES}}", "".join(f"<li>{badge(k)}</li>" for k in CLS_ORDER)))
(HERE / "index.html").write_text('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
                                  + page.replace("\n<div class=\"page\">", "\n</head>\n<body>\n<div class=\"page\">", 1) + "</body>\n</html>\n")
(HERE / ".artifact.html").write_text(page)  # the same page without the document wrapper, for publishing as an Artifact
print("wrote index.html,", len(os.listdir(OUT_IMG)), "images,", sum(f.stat().st_size for f in OUT_IMG.iterdir()) // 1024, "KB")
