# Chip explorer

An interactive explorer of how AI accelerators are laid out. Eight chips: NVIDIA H100 (SXM5), NVIDIA GB200 (Blackwell GPU), AMD MI300X, OpenAI Jalapeño, Google TPU7x (Ironwood), AWS Trainium3, Groq LPU (the 14 nm TSP), Cerebras WSE-3. Each chip has a set of zoom stops, from the package, node or wafer down to one compute unit. The six chips that use HBM also have a stack view of one HBM stack. Groq and Cerebras have no HBM, so they have no stack view, and their guided path is "Where is the memory?". Every block opens an explanation. Every number is tagged vendor, derived or approximate, with its source.

It is a plain static site. There is no build step.

## Serve it

Any static file server works. From this folder:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. Opening `index.html` from disk does not work, because browsers do not load ES modules from `file://`.

## Deploy it

Copy the folder to any static host, at the root or under any subpath. All URLs in the site are relative. Nothing is fetched from another host: three.js, the font and the UI kit are in the folder.

What to copy: `index.html`, `sources.html`, `css/`, `js/`, `fonts/`, `vendor/`. The `review/` folder and this README are not needed on the host.

## Files

```
index.html            the explorer
sources.html          the ledger: every fact, its status, its source
css/ui.css            hadsed.com UI kit, an unedited copy
css/site.css          page layout, model frame, labels, panel
js/ui.js              hadsed.com UI kit, an unedited copy
js/engine.js          the 3D engine: scene, section cuts, selection, picking, labels, camera stops
js/hbm.js             what all chips share: HBM generations, the stack view, shared parts and their sources
js/pkg.js             builds a package scene from a chip file's geometry
js/app.js             the page: chip switcher, stops, click to zoom or explain, panel, guided path, deep links
js/sources.js         fills sources.html from the chip files
js/chips/index.js     the list of chips
js/chips/<chip>.js    one file per chip: geometry, blocks, text, facts, stops
fonts/                Petrona (SIL Open Font License), self-hosted
vendor/three-0.128.0/ three.js r128 (MIT), pinned: three.module.min.js and OrbitControls.js
review/               ledger.md (the builder's audit), review2.md (the second review), design-review.md and design/ (the design review, with before and after screenshots),
                      ledger-new-chips.md and new-chips/ (the audit and screenshots of Ironwood, Trainium3, Groq LPU and WSE-3)
```

three.js is pinned at 0.128.0, the version the first HBM model was built and audited on. `three.module.min.js` is the npm package's `build/three.module.js`, minified with esbuild. `OrbitControls.js` is the npm package's `examples/jsm/controls/OrbitControls.js` with its import pointed at the local file.

## How to move around

- The row above the model is the path of stops. Click a crumb to go back up. "Zoom in to" lists the stops one level down.
- Click a block that has a deeper stop to zoom into it. Click a small block to select it and read what it is. The name at the pointer says which of the two a click will do.
- Inside a stop you can pan, zoom and tilt, within tight limits. The stops are the zoom. If the wheel keeps turning at a limit, the view steps one stop in (to the block under the pointer) or one stop out. "Reset view" shows once you have moved, and returns to the stop.
- The panel shows a short summary and the first four numbers. "Read more" and "more numbers" open the rest. An opened section stays open from part to part.
- A hint on the model says how to move. It leaves on the first touch. The ? button on the model brings it back, with the keys.
- Keys: Esc or Backspace goes back, also right after a chip switch. A click on the model gives it the keyboard. Left and right step to the next block of the same kind. Down zooms in. Plus and minus zoom. R resets.
- "How does HBM connect?" walks the path of one byte: stack, base-die PHY, interposer wires, die PHY, memory controller, cache, compute unit.
- The address bar holds the place: `#chip/stop/focus`, for example `#h100/sm/g1.t1.s1`. Extra parameters: `?cut=on`, `?ex=0`, `?layer=base`, `?gen=hbm3e12`, `?tour=3`. `?theme=light` before the `#` forces a theme. A nested focus can be written with plain slashes: `#wse3/core/d42/c120`.

## Rules for facts

1. First-party sources only: the vendor's own page, paper or slide. Press text is not a source.
2. Every number carries a status. `v` vendor: the source states it. `d` derived: arithmetic on vendor numbers, and the arithmetic is shown. `a` approximate: the vendor does not state it, and the drawing is a stand-in.
3. Do not draw internal blocks a vendor never showed.
4. Anything approximate says so on screen, in the panel, and in `sources.html`.
5. Page text: plain, short sentences.

`review/ledger.md` lists every block and number with a verdict and the evidence. `review/review2.md` is a second, independent pass against the vendor material. Where the two differ, review2 is the later one. `review/ledger-new-chips.md` does the same for Ironwood, Trainium3, the Groq LPU and WSE-3, with open questions per chip. `review/review-new-chips.md` is the independent review of those four chips against the vendor material, with what it changed. Where it differs from `ledger-new-chips.md`, the review is the later one. Its screenshots are in `review/new-chips2/`.

## Add a chip

1. Copy `js/chips/jalapeno.js` (the smallest one) to `js/chips/<id>.js`.
2. List it in `js/chips/index.js`: import it, add it to `CHIPS` and to `CHIP_ORDER`.
3. Fill in the default export:

| Field | What it is |
| --- | --- |
| `id`, `name`, `short`, `vendor`, `year`, `blurb` | Names. `short` goes on the chip switcher. |
| `gens`, `genNote` | Keys of `GEN` in `hbm.js` for the stack view. The first is the default. A chip with no HBM sets `gens: []`, has no `stacks` and no stop with `scene: 'stack'`. |
| `genOver` | Optional. `{ genKey: { nSt, cap, capSt, pin, pinSt } }` overrides rows of the stack view for this chip, so a die count the vendor does not state is not tagged vendor. |
| `hatchNote` | Optional. What a hatched block means on this chip. Shown in the caption of the top views. Leave it out when nothing is hatched. |
| `parts` | `{ partId: { n, t, k(ctx), s, f } }`. `n` name, `t` text, `k` returns rows `[label, value, status]`, `s` list of `[title, url]`, `f` figure name. A part id missing here falls back to the shared `PARTS` in `hbm.js`. |
| `facts` | Rows `[fact, value, status, source html]` for `sources.html`. |
| `stops`, `order` | The zoom stops. See below. |
| `geometry()` | Returns `{ packages, dies, blocks, stacks, tokens, labels, cut, extra }`. See below. |
| `detail(block)` | Optional. Returns the blocks inside one unit. They are built only while a stop with `detail: true` is focused on that unit. Keys must start with `block.key + '/'`. Details nest: a block returned by `detail` can itself be the focus of a deeper `detail: true` stop (WSE-3: die `d42`, core `d42/c120`). The app builds one detail per `/` level of the focus key. |
| `nameOf(key, block)`, `crumb(key, block)` | Names of single instances, for labels and for the stops row. |
| `layers`, `ghost(layer, key, part)` | Optional layer filter, for stacked dies. |
| `legend`, `notes`, `tour` | Colour legend, the notes under the model, and the steps of the guided path. |
| `tourName`, `tourTitle` | Optional. The name on the guided path button and its tooltip. Default: "How does HBM connect?". |
| `ownNotes` | Optional. `true` hides the shared notes about HBM under the model, for a chip without HBM. |
| `isoNote`, `topNote` | Optional. Replace the caption under the angled views and the top views. |

### Geometry

All sizes are millimetres. x runs right, z runs down the screen in a top view. `R(x0, z0, w, d)` from `pkg.js` makes a rect.

- `packages`: `[{ sub: { w, d }, interp: { w, d }, cx, cz }]`. Substrate and interposer.
- `dies`: `[{ key, part, color, cx, cz, w, d, h, lift, up, lab }]`. A glass body on bumps. `up` names the block that a click on the body leads to. `lift` raises a die that sits on another die.
- `blocks`: floor plan tiles on the bottom face of a die. `{ key, part, color, label, die, parent, depth, stop, off, cap, minPx, nomesh, at, grid }` plus the rect.
  - `label` is a list of texts, longest first. The first one that fits is shown.
  - `parent` and `depth` make the hierarchy. A deeper block appears when it is large enough on screen.
  - `stop` names the stop that a click on this block leads to.
  - `off: true` hatches a unit that is not enabled.
  - `nomesh: true` makes a group with no tile of its own, for example the whole die.
  - `at: ['stopId', ...]` shows the block's label only on those stops. Use it when a label would crowd another view.
  - `plate: true` gives the label a plain dark backing, for a label on a busy tile. A block with `grid` gets it too.
  - `grid: [nx, nz]` draws a lattice of nx by nz cells on the tile, as a texture. It stands for units too many to build one by one (WSE-3: the cores of a die).
- `stacks`: `[{ key, n, die, cx, cz, face, on, gen }]`. `face` is the side of the stack that faces the die: `x+`, `x-`, `z+` or `z-`. The builder adds the base die, both PHYs, the wires, and a group block `edge:<key>` that the HBM edge stop focuses on.
- `tokens`: thin bars for links, in the interposer wiring layer or on a die.
- `cut`: one section plane for the package stop.
- `extra`: a function `({ root, upOf, dies })` for anything else in the scene, such as the Groq node's cards or the WSE-3 wafer slab. What it draws must follow the same rules for facts.

### Stops

`stops` is `{ id: { name, parent, kind, multi, focus, part, rect, h, margin, labels, detail, layer } }`, and `order` lists the ids.

- `kind: 'iso'` is an angled view. `kind: 'top'` is a top-down floor plan, where a drag pans.
- `multi: true` means the stop has many instances, one per block whose `stop` is this id. Otherwise `focus` names the one block, or `rect` gives the frame.
- `frame: block => rect` frames only a piece of the focus block when the stop opens, for a block far wider than the view (Groq: a superlane is 25 × 1.2 mm, and the stop opens on its west half). Pan and zoom still reach the whole block.
- `parent` builds the tree. A click on a block goes to the stop whose `parent` is the current stop.
- `scene: 'stack'` marks the stack view.

Then write the chip's rows in `review/ledger.md` or `review/ledger-new-chips.md`, and check each one against the vendor's own material before it goes in.
