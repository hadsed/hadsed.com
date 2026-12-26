# Chip explorer: second review

An independent pass over the site against the vendors' own material. The builder's `ledger.md` was not used as evidence. It is now out of date wherever this file disagrees with it.

Sources read for this pass:

- NVIDIA Hopper architecture blog: text, Fig. 1 (SXM5 render), Fig. 3 (GH100 block diagram), Fig. 4 (SM).
- NVIDIA Blackwell Ultra blog: text, tables, Fig. 1 (floor plan over a die photo), Fig. 2 (SM), Fig. 7 (superchip render). NVIDIA Blackwell page and GB200 NVL72 page.
- AMD CDNA 3 white paper: full text, Fig. 1, 2, 3, 4, 6. ROCm MI300 microarchitecture page.
- OpenAI Jalapeño slides 23, 24, 25, 30, 32 (the copies in the vault).
- SK hynix and Samsung Hot Chips 2026 slides, as recorded in the vault note "HBM to core sources".

Method: every stop of every chip was opened in a browser (dark, light, 390 px phone), every panel and tour step was read, and the model was clicked through. Block places were compared with the vendor figure, for Blackwell by measuring the figure at 27.45 px per mm.

Verdicts: **wrong** (contradicts the source), **overstated** (tagged vendor or stated as fact without a source), **bug** (the site misbehaved), **pass**.

## Counts

| Chip | Errors found | Fixed | Left open |
|---|---|---|---|
| H100 | 10 | 10 | 0 |
| GB200 | 5 | 5 | 0 |
| MI300X | 8 | 8 | 0 |
| Jalapeño | 7 | 7 | 0 |
| Shared (engine, navigation) | 6 | 6 | 0 |
| **Total** | **36** | **36** | 0 |

Three small things were seen and left as they are. They are listed under "Seen and not changed".

## H100

| Item | What the site showed | Verdict | Evidence | Fix |
|---|---|---|---|---|
| Lower GPC row | Drawn the same way up as the upper row | wrong | Hopper Fig. 3 mirrors the lower row: GPC and TPC captions at the bottom | Lower row mirrored. A "Lower row" line added to the panel |
| Stack view, "8-high" | Tagged vendor | overstated | NVIDIA gives 80 GB and 5 stacks, no die count. 8 = 16 GB ÷ 16 Gb dies | Tagged derived, arithmetic shown (`genOver`) |
| Tensor core data types | A partial list | wrong | Blog: FP8, FP16, BF16, TF32, FP64, INT8 | Full list |
| SM text | Data "must" be copied to shared memory | overstated | The blog says the Tensor Memory Accelerator "can transfer" blocks from global memory to shared memory | Reworded, NVIDIA quoted |
| Tour step 7 | Block copied "from L2" | overstated | Blog says "from global memory" | Reworded |
| Tour step 6 | "Each half serves the four GPCs next to it" | overstated | Blog: the L2 caches for "SMs in GPCs directly connected to the partition". No count per partition | NVIDIA quoted instead |
| Controllers per stack | "2 × 512-bit", vendor | overstated | Blog gives 12 controllers and 6 sites. 2 is 12 ÷ 6 | Tagged derived, arithmetic shown |
| Tour step 3 | Wires "are a few millimetres long" | overstated | No vendor gives the length. The gap is a placeholder | "As drawn", and says no vendor gives it |
| Off TPCs and SMs | Hatched, panel rows did not say stand-in everywhere | overstated | Blog gives 132 of 144 SMs, not which | Stand-in wording on those rows |
| PCIe row | Lane wording unclear | wrong (minor) | Blog: PCIe Gen 5, x16, 128 GB/s | "x16 lanes" |
| Counts: 8 GPC, 72 TPC, 144 SM; SXM5 66 TPC, 132 SM, 5 stacks, 10 controllers | as stated | pass | Blog tables | none |
| 814 mm², 80 billion, TSMC 4N, L2 50 MB (60 MB full), 700 W, over 3 TB/s and 3.35 TB/s | as stated | pass | Blog text and tables | none |
| NVLink 18 links, 900 GB/s; PCIe 128 GB/s | as stated | pass | Blog | none |
| SM: 64 warps, 256 KB register file, 256 KB L1 and shared, up to 228 KB shared, four partitions | as stated | pass | Blog and Fig. 4 | none |
| Three stacks on each long edge, PHY on the bottom face | as drawn | pass | Fig. 1 render. Flip chip | none |
| Which site and which SMs are off | Hatched, tagged approximate | pass | Not published | none |

## GB200

| Item | What the site showed | Verdict | Evidence | Fix |
|---|---|---|---|---|
| HBM edge stop title | "How a stack connects" for every edge | bug | `nameOf` did not match `edge:` keys | Title is now "HBM edge, stack N, GPU n" |
| Stops row, GPU number | Wrong GPU on some edge stops | bug | Same key test | Fixed |
| GPC panel | TMEM credited to Blackwell | overstated | It is in Fig. 2 of the Blackwell Ultra blog | Credited to Blackwell Ultra Fig. 2 |
| Stack view, "8-high" | Tagged vendor | overstated | NVIDIA states eight 12-Hi stacks for Ultra (288 GB). For Blackwell it gives 192 GB only | Tagged derived |
| Caption on top views | "hatched: not enabled" | wrong | Nothing on GB200 is hatched | Caption text is now per chip (`hatchNote`) |
| Floor plan: GPC, L2, HBM CTRL, GigaThread, DEC, PCIe, NVLink, C2C, NV-HBI places | as drawn | pass | Fig. 1, each block re-measured, within about 1 mm | none |
| Board: four stacks each side of the die pair, LPDDR5X 2 × 4 each side of Grace | as drawn, tagged schematic | pass | Fig. 7 | none |
| 208 billion, 4NP, NV-HBI 10 TB/s, 192 GB and 8 TB/s, 16 × 512-bit, NVLink 18 × 100 GB/s, C2C 900 GB/s, 1,200 W | as stated | pass | Ultra blog tables, Blackwell page | none |
| GB200: 372 GB, 16 TB/s, 3.6 TB/s, 72 cores, 480 GB LPDDR5X, 36 CPUs and 72 GPUs per rack | as stated | pass | GB200 NVL72 page | none |
| Blackwell laid out like Blackwell Ultra | Tagged approximate | pass | Not stated by NVIDIA | none |

## MI300X

| Item | What the site showed | Verdict | Evidence | Fix |
|---|---|---|---|---|
| Infinity Cache place | A block under the XCDs | wrong | CDNA 3 Fig. 6 draws it as a strip on the IOD between the HBM and the XCDs | Strip between the controllers and the XCDs, not covered |
| L2 place in an XCD | On the outer edge | wrong | Fig. 6 draws the two L2s where the XCDs of a pair meet | L2 strip on the edge that faces the sibling XCD |
| XCD numbers | Rows across | wrong | Fig. 2: XCD 1 to 4 on the left, 5 to 8 on the right | Renumbered. Tagged approximate, since which XCD sits on which IOD is not published |
| XCD stop framing | Bottom of the XCD cut off | bug | Camera height taken from the wrong object | Fixed in `poseOf` |
| Fig. 1 | Described as a render of the MI300X | wrong | Fig. 1 is the MI300 Series render and shows CCDs | Text and notes say so. Places stay approximate |
| Stack view, "12-high" | Tagged vendor | overstated | AMD gives 24 GB per stack, no die count | Tagged approximate |
| Pin speed | 5.6 Gbps (the SK hynix ceiling) | wrong | Paper p. 11: the bus runs at 5.2 Gbps | 5.2 Gbps (AMD) |
| L2 text | "lowest cache kept coherent automatically" | overstated | Paper wording is narrower | Paper quoted |
| 8 XCD, 4 IOD, 40 CUs with 38 active, 304; 4 MB 16-way L2; 256 MB Infinity Cache, 17.2 TB/s; 24 GB, 192 GB, 5.3 TB/s; links; 750 W; 64 KB LDS; 32 KB L1 | as stated | pass | Paper text, Fig. 3, 4, 6, tables | none |
| CU38 and CU39 hatched | Tagged stand-in | pass | Paper: "2 disabled for yield management", not which | none |
| Die sizes, IOD arrangement, stack places, interposer, HBM3 interface blocks | Tagged approximate | pass | Not published | none |

## Jalapeño

| Item | What the site showed | Verdict | Evidence | Fix |
|---|---|---|---|---|
| Die length | 31 mm. The die-side PHY of the top stacks stuck out past the die corner | wrong | Slide 32 draws each stack across from its own edge block, inside the edge | Die drawn 33 mm, tagged approximate with the reason |
| Core slice numbers | Shown rotated 90 degrees | bug | Label rule turned text in wide blocks | Rotated only for clearly tall blocks |
| Core slice layout | 2 × 32 strips, not tagged on the plan panel | overstated | Slide 25 gives 64 slices. Slide 32 shows about 15 bands on each side of the spine (pixel profile: period about 13 px over about 195 px) | Panel, caption and note say stand-in |
| max_ss block | Grey on grey, not in the legend | wrong (readability) | Screenshot | Own colour, in the legend |
| Stack view | "12-high", "36 GB", "8 Gbps", all vendor | overstated | OpenAI gives 216 GiB and 15.4 TB/s over 6 stacks. No die count, no pin speed | 12-high approximate. 36 GiB derived (216 ÷ 6). About 10 Gbps derived (2.57 TB/s × 8 ÷ 2,048) |
| Stack orientation | Tagged vendor | overstated | It follows from Samsung's base-die drawing, not from OpenAI | Tagged derived |
| Tour step 2 | "The HBM4 PHY is over 8 × 4 mm" as a Jalapeño fact | overstated | The figure is Samsung's. OpenAI does not name its HBM4 supplier | Credited to Samsung, and says so |
| 6 stacks, 216 GiB, 15.4 TB/s, 700 W, PFLOP/s by format, 64 core and 64 HBM slices, network numbers | as stated | pass | Slides 23, 25, 30 | none |
| IO chiplet labels PM_0 to PM_3, pcie_ss, max_ss, spine, edge blocks | Placed as on the slide, meaning tagged as not stated | pass | Slide 32 | none |

## Shared: engine and navigation

| Item | What the site showed | Verdict | Evidence | Fix |
|---|---|---|---|---|
| Keys after a chip switch | Esc, Backspace and arrows did nothing until focus left the chip switcher | bug | Scripted walk: six Esc presses, no change | Esc and Backspace work from the switcher. A click on the model takes the keyboard |
| Chip switch from MI300X | From a layer view of MI300X, picking another chip threw "chip.ghost is not a function" and left a dead page | bug | Scripted switch from `mi300x/cu`, `mi300x/dies?pl=iod` | Layer filter reset on chip change |
| Leader labels | Pinned to the frame edge when their part was off screen, so they pointed at nothing | wrong | Screenshots of deep stops | Hidden when the anchor is off the frame |
| Floor plan labels in tilted views | Overlapped each other and the leader labels | wrong (readability) | H100 package: "High-speed hub" over "GPC 6" | The first label keeps its place, an overlapping one is left out |
| Label fit | Text touched or crossed block edges | wrong (readability) | Screenshots | Measured in the page font, with slack |
| PHY panel, pin speed tag | Always vendor | overstated | See Jalapeño | Tag comes from the chip |
| Walk of every stop, Back, Esc, crumbs, left and right, zoom clamp, pan clamp, all four tours | as built | pass after the fixes | Scripted walk, no console errors | none |
| Light theme, 390 px phone, sources page | Readable, nothing clipped | pass | Screenshots in `shots2/` | none |
| Em dashes | none in page text, sources page or README | pass | Text scan | none |

## Seen and not changed

- The shared label "PHY on the processor" is also used on MI300X, where that PHY is on the I/O die. The panel and the tour say so.
- The stack view tags the 720 µm height approximate for the 8-high stack and vendor for the 12-high one. The SK hynix slide lists it for 12-high.
- On the Jalapeño plan the top two "HBM4 interface" blocks show no label at the default zoom. The other four do.

## Open questions no first-party source settles

H100
- Which face of the die Fig. 3 looks at. It may be mirrored left to right against the real die.
- Which HBM site and which 6 TPCs are off on SXM5.
- Die outline. Only the 814 mm² area is given.
- Package type and size. Where the PHY is and how big.

GB200
- Whether Blackwell (GB200) has the floor plan NVIDIA drew for Blackwell Ultra.
- Which of the two dies faces Grace on the board.
- How NV-HBI crosses the seam and how C2C is routed.
- Die count per HBM3E stack on Blackwell.
- An NVIDIA blog correction note mentions "12 HBM stacks". It does not fit the other numbers and is not used.

MI300X
- Every die size. How the four IODs are arranged. Where the eight stacks sit: Fig. 1 shows the MI300 Series with CCDs, not the MI300X.
- Which XCD sits on which IOD. How the XCDs are bonded and which way the IOD faces.
- Which two CUs per XCD are off.
- Die count per stack. What the layer under the dies is.

Jalapeño
- Die size. The slide's proportions (width to height about 0.85) with 11 mm stacks point to a die wider than 26 mm.
- Where one core slice ends. What an HBM slice is, since 64 does not divide by 6. Cores per slice.
- What PM_0 to PM_3, max_ss, the spine and the dark edge blocks are.
- HBM4 supplier, die count and pin speed.
- The slides are OpenAI's but were read from ServeTheHome's copies. hotchips.org has not posted the deck.

All chips
- The SK hynix and Samsung Hot Chips slides were also reached through press-hosted copies of the slide images. The slides are the vendors' own. Press text was not used.
