# Review: Ironwood, Trainium3, Groq LPU, WSE-3

An independent pass over the four chips added after the first four. The builder's `ledger-new-chips.md` was not used as evidence. Every source was fetched again on 2026-12-15 and read: text, tables and figures. The figures were opened as images.

Verdicts: **ok** (the source says it), **wrong** (the source says otherwise or the citation does not hold), **unsourced** (stated as fact, but no vendor says it), **overstated** (the source says less), **hidden** (vendor pages disagree and the page showed one side), **visual**.

## What was read

| Vendor | Source | Got it? |
| --- | --- | --- |
| Google | docs.cloud.google.com/tpu/docs/tpu7x: text, spec table, `ironwood-architecture.png` | yes |
| Google | docs.cloud.google.com/tpu/docs/system-architecture-tpu-vm | yes |
| Google | Jouppi et al., arXiv 2606.15870, 13 pages: text, Table 1, Fig. 2, Fig. 3 (the package photo, cropped and enlarged) | yes |
| AWS | Neuron docs: Trainium3 architecture and its diagram, NeuronCore-v4 and its diagram, Trainium3 guide for NKI and its device diagram, base NKI guide, Trn3 architecture | yes |
| AWS | Trn3 UltraServers announcement (aws.amazon.com, 2 Dec 2025) | yes |
| Groq | ISC 2020 workshop deck (mlhardware.github.io), 23 slides. Slides 7, 8, 12 and 19 opened as images | yes |
| Groq | ISCA 2020 and ISCA 2022 abstracts (publisher text, read through the Semantic Scholar API) | yes |
| Groq | groq.com LPU blog post | yes |
| Groq | Body of the ISCA 2020 and ISCA 2022 papers | **no**. groq.com gives 404 on every known path, ACM gives 403, IEEE is closed, the web archive did not answer |
| Cerebras | Hot Chips 2024 deck on hotchips.org, 71 pages. Pages 3, 29, 30, 31, 32, 34, 35, 36 read. 29, 30 and 36 opened as images | yes |

Not checked again here: the HBM facts that all six HBM chips share (1,024 data wires, the 11 × 11 mm footprint, 36 GB for a 12-high HBM3E stack). They come from `hbm.js` and were reviewed in `review2.md`.

## Counts

| Chip | Fact rows and panel claims checked | Errors of fact, tag or citation fixed | Visual or engine faults fixed | Left open |
| --- | --- | --- | --- | --- |
| Ironwood | 30 fact rows, 25 panels | 7 | 2 | 6 |
| Trainium3 | 23 fact rows, 16 panels | 5 | 2 | 5 |
| Groq LPU | 26 fact rows, 12 panels | 6 | 3 | 6 |
| WSE-3 | 21 fact rows, 11 panels | 6 | 4 | 4 |

No error was found in the drawn geometry of any of the four: die and package outlines, counts, what sits beside what, and which face is down all match the vendor figures, or are tagged approximate where no vendor figure exists. The errors were in text, tags and citations, and in how the engine drew outlines.

## TPU7x (Ironwood)

### Geometry against the sources

| Item | What the site showed | Verdict | Evidence |
| --- | --- | --- | --- |
| Package contents | 2 logic chiplets, 1 SerDes chiplet, 8 stacks | ok | Diagram key: Logic Chiplet, SerDes Chiplet, Chip Package. Fig. 3 caption: 8 stacks, two compute dies |
| Stacks left and right, four a side | drawn | ok | Fig. 3 photo and caption |
| Two dies one above the other | drawn, tagged approximate | ok | Photo: one line across the middle column. My measure with an 11 mm stack as ruler: column about 29 mm wide, upper die about 24 mm, lower about 24.7 mm. Drawn 30 × 23.5 |
| Strip above the upper die as SerDes chiplet | drawn, tagged "my reading" | ok as tagged | Photo: a strip about 5.4 mm tall and as wide as the dies. Drawn 27 × 5. Nothing says it is the SerDes chiplet |
| Blocks per logic chiplet | 1 TensorCore (TCS, 2 XLU, VPU + Vmem, 2 MXU), band, 2 SparseCores, 4 HBM3 Ctrl | ok | Diagram |
| Host PCIe and Chip Manager on one chiplet, SerDes link on the other | drawn so | ok | Diagram: left chiplet has the PCIe ports, right chiplet has the arrow to ICI |
| SerDes chiplet contents | ICR Router, 6× Link stack, six octal tiles | ok | Diagram: "6×112G SerDes octals + PCS" |
| Dies face down, PHY on bottom faces | drawn | see finding 1 | Not stated by Google |

### Findings

| # | Item | What the site showed | Verdict | Evidence | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Logic chiplet panel | "It sits face down on micro-bumps." | unsourced | No Google page describes the package | Now "drawn face down, like the other chips with HBM here. Google does not describe the package". New row tagged approximate. New row in sources |
| 2 | Interposer | Label on the model and panel title "Silicon interposer", text "a slab of silicon" | unsourced | The chip's own note said the technology is not named | Label is now "Interposer (type not stated)". The chip has its own interposer panel, tagged approximate |
| 3 | SparseCore | "Each has 16 compute tiles", "2.5 MiB", tagged vendor for Ironwood | overstated | The paper gives these in its general description, which it says is derived from the TPU v4 paper. It also says SparseCores "became more general purpose" per generation | Panel and sources say where the numbers come from and that they are not restated for Ironwood. Added the paper's 2.4× figure against TPU v5p |
| 4 | SerDes octal, link stack | "one group per ICI link", "one for each ICI link" | unsourced | The diagram gives six of each. It does not pair them with links | Tagged as my reading, with the arithmetic (8 × 112 Gbit/s = 112 GB/s) |
| 5 | MXU operations per cycle | Not shown. The ledger noted it as an open question | hidden | System architecture page: "128K" for 256 × 256 and "16K" for 128 × 128. Paper: 32,768 for 128 × 128. 256 × 256 is 65,536 | New row in the MXU panel and in sources |
| 6 | MXU 1 to 4 | Numbers on the tiles, untagged | unsourced | Google numbers chiplets 0 and 1 only | Tagged "mine" |
| 7 | Two small pieces in the photo | Mentioned only on the sources page | hidden | Fig. 3: two small pieces beside the top strip | Added to the note under the model |
| 8 | MXU cells | Tiles nearly the colour of the MXU | visual | Screenshot | Tiles are dark green on the MXU green. Legend entry added |
| 9 | Legend | No entry for the green link tokens to the SerDes chiplet | visual | Screenshot | Entry added |

Checked and right: 192 GiB, 96 GiB per chiplet, 7.37 TB/s (text) with 7,380 and 7,300 shown beside it, 2,307 and 4,614 TFLOPS, 2 TensorCores, 4 SparseCores, 4 MXUs of 256 × 256 or 512 × 512, redundant row, FBIST, 128 MiB Vmem, 16 × 256 vector registers, 4 ALUs per lane, hardware replay, 6 ICI links at 100 GB/s each way (200 both ways, both shown), D2D 6× one ICI link, 9,216 chips, 1.77 PB, 4 TPUs per host, liquid cooling, 8-hi HBM3E, 2025.

### Open

- No floor plan and no die size from Google. Every block place is a stand-in after the diagram.
- The SerDes chiplet's place is a guess from one photo. The strip in the photo is about as wide as the dies. It is drawn 27 mm, a little narrower.
- The photo does not say which way is up or which die is chiplet 0.
- TCS and XLU are not spelled out by Google.
- The D2D and SerDes link tokens cross the nearest die edges. The diagram says only which bands they join.
- HBM bandwidth is 7.37, 7.38 or 7.3 TB/s depending on the page. All three are in sources.

## Trainium3

### Geometry against the sources

| Item | What the site showed | Verdict | Evidence |
| --- | --- | --- | --- |
| 8 NeuronCore-v4, two columns of four | drawn | ok | Trainium3 diagram |
| HBM: two blocks each side, each beside two rows of cores | drawn | ok | Trainium3 diagram |
| DMA (×128), CC-Core (×20), Host PCIe, 4 NeuronLink-v4 below | drawn | ok | Trainium3 diagram |
| Inside a core: SRAM, Tensor, Vector, Scalar, GPSIMD | all five drawn, order differs from AWS's picture | ok as tagged | NeuronCore-v4 diagram puts SRAM and Tensor on top, Vector and Scalar below, GPSIMD at the bottom. The site says its order is a stand-in |
| One outline for the compute silicon | drawn, die count tagged not stated | ok | No AWS page gives the die count |

### Findings

| # | Item | What the site showed | Verdict | Evidence | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Interposer | "Silicon interposer" as fact | unsourced | AWS names no package technology | Same fix as Ironwood |
| 2 | NeuronLink-v4 | "2.56 TB/s per device" | overstated | Trn3 page footnote: all NeuronLink-v4 numbers are the sum of both directions | Said in three panels and in sources, with the footnote quoted |
| 3 | UltraServer | "joined all to all by NeuronSwitch-v1" | overstated | Trn3 page: switches plus direct chip-to-chip and peer-to-peer links | Text and sources row changed |
| 4 | On-chip SRAM | 32 MiB SBUF and 2 MiB PSUM. The other AWS figure was on the sources page only. Text said "There is no cache" | hidden, unsourced | NeuronCore-v4 page: "a total of 32MiB". AWS says "software-managed", not "no cache" | New row in the panel. Wording follows AWS |
| 5 | HBM bandwidth on the package panel | 4.9 TB/s only | hidden | NKI guide: 4.7 TB/s | Both on the panel |
| 6 | Engine colours | Tensor, Vector and Scalar all green | visual | Screenshot | Vector orange, Scalar magenta. Legend updated |
| 7 | Tensor Engine tiles | Tiles nearly the colour of the engine | visual | Screenshot | Dark green tiles. Legend entry added |

Checked and right: 8 cores, 4 stacks, 144 GiB, 128 DMA engines, 2,517 / 671 / 183 TFLOPS, 315 / 79 / 20 TFLOPS per Tensor Engine, 128 × 128 elements at 2.4 GHz, four multiplies per element for MX inputs, Vector 512 and Scalar 256 elements per cycle at 1.2 GHz, 1.2 TFLOPS each, eight 512-bit GPSIMD processors, 256 MiB SBUF per device, 128 partitions, 3 nm, HBM3e, 64 and 144 chip UltraServers, CC-Cores 20 and 16 both shown.

### Open

- One die or several. No AWS statement.
- CC-Cores: 20 (diagram, NKI guide) or 16 (table).
- HBM die count. 12-high is drawn and tagged approximate.
- The implied 9.6 Gbps per pin uses 4.9 TB/s. With 4.7 it is 9.2.
- The order of the blocks inside a core does not follow AWS's picture. It could be redrawn to match. It is tagged a stand-in.

## Groq LPU (the TSP)

### Geometry against the sources

| Item | What the site showed | Verdict | Evidence |
| --- | --- | --- | --- |
| Die 25 × 29 mm, 14 nm, 900 MHz | shown | ok | ISCA 2020 abstract |
| Column order MXM, MXM, SXM, MEM, VXM, MEM, SXM, MXM, MXM | drawn | ok | Slide 7 die photo labels |
| 20 superlanes, 19 at the top, 0 at the bottom | drawn | ok | Slide 7 |
| C2C x4 blocks: 5 + 5 on the top edge, 1 + 5 on the bottom | drawn, 16 | ok | Slide 7 |
| PCIe Gen4 bottom left, ICU strip under the array | drawn | ok | Slide 7 |
| 44 memory slices per hemisphere, 220 MiB | drawn in the superlane view | ok | Slides 7, 8, 12 |
| No HBM | none drawn | ok | Slides 5 and 8, blog |
| Eight cards per node | drawn flat, two rows of four | see finding 2 | Slide 19 |

### Findings

| # | Item | What the site showed | Verdict | Evidence | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | ICU counts | "MXM 6, SXM 14, MEM 44 each side, VXM 16", sum 144 | hidden | Slide 8's row reads 3, 6, 14, 44, 16, 44, 14, 6, 3. That is 150. The two 3s sit under the C2C boxes. The slide also says 144 | Panel and sources give the full row, both sums, and say it is not settled |
| 2 | Node layout | "The slides give the count only" | wrong | Slide 19 has a photo of the open chassis: cards on edge in slots, two groups of four | Text, tag row, note and sources say so. The flat layout stays as a schematic and says why |
| 3 | C2C | "Sixteen blocks of four lanes" | unsourced | The photo says "x4". No slide says what it counts | Reworded. New row tagged approximate |
| 4 | Memory slice | "44 instruction queues on each side, one for each slice" | unsourced | Slide 8 gives the number only | "the same number as slices" |
| 5 | Slide 12 | One reading shown | hidden | The slide prints shape [N, 2, 44, 2, 4096], "Address offset (0..8191)", and "2.560 MiBytes per slice". 8,192 × 16 × 20 bytes is 2.5 MiB | New sources row. Panel row quotes the slide's 2.560 |
| 6 | C2C place | Photo followed, the other figure not mentioned | hidden | Slide 8 draws a C2C box at each end of a superlane. The photo has them on the top and bottom edges | Said in the panel and sources. The photo stays the basis |
| 7 | Superlane stop | Framed the whole die. The focus outline was half a pixel wide | visual | Screenshot | New `frame` option on a stop. The stop opens on the west half and the VXM, where the 44 slices can be told apart. Pan and zoom reach the rest. The outline width now also scales with the long side |
| 8 | Column names on the die | Sat on the gap between two rows. Swatches in the panel were grey | visual | Screenshot | Names sit on one row. Swatches take the tile colour |
| 9 | SXM | "Transposer, Permutor & Shifters" | ok, incomplete | Slide 8 adds "PCIe & IO" in the same box | Added |

Checked and right: 220 MiB, 88 slices, two banks, 2.5 MiB per slice, 320-element vectors, 16 lanes per superlane, 64 streams, 16 ALUs per lane and 5,120 operations per cycle, 320 × 320 and 409,600 weights, about 750 TeraOps, more than 1 TeraOp/s per mm², 480 GB/s, 8 TSP 100 cards in 4U, 240 GB/s bisection, 10,440 TSPs and over 2 TB, 14 nm in the blog.

### Open

- The body of both ISCA papers could not be read. Sizes and the ICU count would be settled there.
- Which face of the die is up, and the package. Not stated.
- That today's LPU is this die. Groq says 14 nm and on-chip memory. It does not name the TSP.
- The width of the ICU strip. The photo's label covers the middle of the die. The strip is drawn wider.
- What "x4" counts, and how the 16 blocks map to links between cards.
- Which end of a hemisphere is slice 0.

## Cerebras WSE-3

### Geometry against the sources

| Item | What the site showed | Verdict | Evidence |
| --- | --- | --- | --- |
| Square wafer, 46,225 mm², 215 mm a side | drawn | ok | Page 3. √46,225 = 215 |
| 84 dies, 12 across and 7 down | drawn | ok | Page 30 drawing, counted |
| 10.7k cores per die, lattice 80 × 134 | drawn, lattice tagged a stand-in | ok | Page 30 |
| Core: Fabric, SRAM 48 kB, Cache 512 B, 16 and 48 registers, 8 and 16 SIMD units | drawn in that order | ok | Page 29 block diagram |
| Links across die boundaries | token bars | ok as tagged | Pages 31, 36 |
| No HBM | none drawn | ok | Pages 3, 32 |

### Findings

| # | Item | What the site showed | Verdict | Evidence | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Citations | Per-die and per-wafer numbers and "under 1 mm" cited to slide 34 | wrong | Page 34 has only the H100 columns. 255 TB/s, 2,880 GB/s, 480 × 24 Gb/s, 1.1 W, 242 TB/s are on page 35. "Connect <1mm on silicon" is on page 36 | Four citations moved. A line says slide numbers are PDF pages |
| 2 | Core text | "a few microns from its own arithmetic" | unsourced | No such number. A core is about 0.23 mm across by the site's own arithmetic | "inside the core, next to its own arithmetic" |
| 3 | Mesh | "Spare links route around cores that do not work", "wired to its four neighbours", "Data arrives over the fabric and triggers work" | overstated | Page 31: 2D mesh, "Built-in redundancy to route around failures". Page 29 lists "Fine-grained dataflow scheduling" and no more | Text follows the slides. New sources row: neighbours per core not stated |
| 4 | Guided path | "no package" | unsourced | Not in these slides | "The wafer is not cut into dies" |
| 5 | Die shape | 17.9 × 30.7 mm with no caveat on the panel | hidden | Page 30 draws one die about 1 to 2.3. 215 ÷ 12 by 215 ÷ 7 is 1 to 1.7. The wafer drawing has a border and gaps | Said in the die panel, the note and sources |
| 6 | Scale note | "The other chips here are 26 to 33 mm" | wrong | Ironwood's dies are drawn 23.5 mm deep, the Groq die is 25 mm wide | "23 to 33 mm" |
| 7 | Outlines | Focus and selection outlines striped over the lattice | visual | Screenshot. The outline was one inside-out box whose faces lay in the plane of the tiles | Outlines of tiles are now four flat bars above the tile. Width is relative to the tile |
| 8 | Labels on the lattice | "Die 42" and "256 cores drawn one by one" hard to read | visual | Screenshot | Labels on a lattice get a plain dark backing (`plate`) |
| 9 | Deep link | `#wse3/core/d42/c120` opened Die 1, core 1 | visual | The hash was split on every slash | A nested focus is read whole. The encoded form still works |
| 10 | Swatch | "Core" swatch grey on the die stop | visual | Screenshot | Fixed by block order |

Checked and right: 4 trillion transistors, 900,000 cores, 125 petaflops, 44 GB, 21 PB/s, 214 Pbit/s, TSMC 5 nm, 3 TB/s for an H100 on page 32, 84 × 10.7k = 899k, 900,000 × 48 kB = 43 GB.

### Open

- Die size. Cerebras gives no number. The pitch assumes 84 dies fill a 215 mm square.
- Rows and columns of cores on a die.
- What holds, powers and cools the wafer. Not drawn.
- The die drawing on page 30 has strips along its edges. They are not drawn, because nothing names them.

## Engine and shared files changed

- `js/engine.js`: outline of a focused or selected floor plan tile (four bars, no coplanar faces). `plate` label option. Stack parts keep the old outline.
- `js/app.js`: `frame` option on a stop. Nested focus in the address bar.
- `css/site.css`: one rule, `.fpl.plate`.
- `css/ui.css` and `js/ui.js`: not touched.

## Regression

After the last change: 98 page loads with no console error. Every stop of all eight chips (42), every guided path step of all eight (55), and `sources.html`. The new focus outline was looked at on H100 (`new-chips2/old-h100-sm.png`). The GB200, MI300X and Jalapeño images in `new-chips2/old-*.png` loaded clean but were not read.

Screenshots in `new-chips2/`: dark at 1400 px for the changed views, `light-*` for the light theme, `phone-*` at 390 px. All loaded with no console error. Not every image was read one by one. Read after the fixes: Ironwood package section and MXU, Trainium3 NeuronCore and Tensor Engine (light), Groq die and superlane (dark and phone), WSE-3 die (light and phone), core and core with a selection, H100 SM. Read before the fixes only: Ironwood plan and HBM edge, Trainium3 plan, Groq node, WSE-3 grid. Not read: Ironwood TensorCore, WSE-3 wafer, the other light and phone images. A few images were taken before the last change to the outline width and show a slightly thicker outline than the site now draws.
