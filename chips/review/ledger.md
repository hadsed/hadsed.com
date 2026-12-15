# Ledger

Every block the explorer draws and every number it shows, per chip, with a verdict and the evidence. The tables are generated from the chip files of the running site, so they match what is on screen.

## Method

- Sources are first-party only: NVIDIA's Hopper and Blackwell Ultra blogs and product pages, AMD's CDNA 3 white paper and ROCm docs, and the vendors' own Hot Chips 2026 slides (OpenAI, SK hynix, Samsung). The slide decks are linked through ServeTheHome and Chips and Cheese, which host copies of the slides. Their article text is not used.
- Status `vendor`: the source states the value. `derived`: arithmetic on vendor values, with the arithmetic shown. `approximate`: the vendor does not state it. The drawing is a stand-in and says so on screen.
- Text facts were checked by search in the fetched source text. Section "Text checks" at the end lists the quotes. Figure facts were checked by reading the figure image: Hopper blog Fig. 1, 3 and 4, Blackwell Ultra blog Fig. 1, 2 and 7, CDNA 3 white paper Fig. 1, 3, 4 and 6, OpenAI slides 23, 25, 30 and 32, SK hynix slides 5 and 10.
- Block counts were checked by counting what the site builds (see each "Blocks drawn" table).
- A vendor figure that is a block diagram gives which blocks exist, how many, and which edge they sit on. It does not give sizes. All block sizes are approximate, and each chip has one fact row that says so.

## NVIDIA H100 (SXM5)

Stops: Package (angled) > Die floor plan (top-down) > GPC (top-down) > SM (top-down); also HBM edge (top-down); also HBM stack (stack view).

HBM sites drawn: 6, 1 hatched as not used. Guided path: The stack, The PHY on the base die, Wires in the interposer, The PHY on the GPU die, The memory controllers, The L2 cache, The SM.

Checks on the H100 description that came with the task:

| Claim | Verdict | Evidence |
| --- | --- | --- |
| One GH100 die, 814 mm², TSMC 4N, 80 billion transistors | Holds | Hopper blog text |
| Full die: 8 GPCs, 72 TPCs, 144 SMs. SXM5: 66 TPCs, 132 SMs | Holds | Hopper blog text |
| 6 HBM sites, 12 × 512-bit controllers on the full die. SXM5: 5 stacks, 80 GB, 10 controllers | Holds | Hopper blog text |
| L2 cache 50 MB | Holds for H100. The full GH100 has 60 MB | Hopper blog text gives both. Both are shown |
| Memory controllers on the two edges that face the stacks, L2 in the middle, PCIe at the top, NVLink at the bottom | Holds as a block diagram | Hopper blog Fig. 3 |
| The package is CoWoS-S | Not verified. Not used | The word CoWoS does not appear in the Hopper blog. The package type is tagged approximate |
| Beachfront is one reason Blackwell splits into two dies | Not verified. Not used | No NVIDIA source read here says it. The word "beachfront" is kept only in the shared PHY text, which says the word is not from the sources |
| GigaThread engine, high-speed hub | Exist as labels in Fig. 3 only | Neither is described in the Hopper blog text. The panel says so |

One conflict, resolved as approximate: Fig. 3 is about 2.2 to 1 with the HBM blocks on its short sides. An 814 mm² die with three 11 mm stacks on each stack-facing edge cannot have that shape. NVIDIA's Fig. 1 render shows three blocks along each of two opposite long edges. The die is drawn 24.7 × 33 mm with the stacks on the long edges. Inside each GPC the nine TPCs are a 3 × 3 grid, so that an SM keeps the shape of Fig. 4. Fig. 3 draws them nine in a row.


### Blocks drawn

Count is what the model builds, counted from the running site. Units inside a focused SM, CU or core slice are counted for one unit.

| Block | Drawn | Figure it comes from | Key numbers shown in the panel |
| --- | --- | --- | --- |
| H100 package | group or view | see rows | HBM3 on SXM5: 80 GB, 5 stacks [vendor]; Sites on the full GH100: 6 (HBM3 or HBM2e) [vendor]; Memory bandwidth: over 3 TB/s (3.35 TB/s in NVIDIA's later table) [vendor]; Power (TDP): 700 W [vendor]; Package type and size: not stated in the Hopper blog [approximate] |
| GH100 die | 1 | see rows | Process: TSMC 4N [vendor]; Transistors: 80 billion [vendor]; Area: 814 mm² [vendor]; Outline: 24.7 × 33 mm drawn [approximate]; Long edges face the stacks: three 11 mm stacks need 33 mm of edge; 814 ÷ 33 = 24.7 [derived]; Which way the figure faces: not stated; drawn as seen from above, through the die [approximate] |
| GPC (GPU processing cluster) | 8 | NVIDIA Hopper blog, Fig. 3 | GPCs: 8 [vendor]; TPCs per GPC: 9 on the full die [vendor]; SMs per GPC: 18 (9 × 2) [derived]; Arrangement of the 8: 4 over 4, L2 between, as in Fig. 3 [vendor]; TPCs inside a GPC: 3 × 3 grid here; Fig. 3 draws 9 in a row and is not to scale [approximate]; Numbering: mine [approximate] |
| TPC (texture processing cluster) | 72 (6 hatched) | NVIDIA Hopper blog, Fig. 3 | SMs per TPC: 2 [vendor]; TPCs on the full die: 72 [vendor]; TPCs enabled on SXM5: 66 [vendor]; Which six are off: not published; six are hatched as a stand-in [approximate]; Graphics-capable TPCs: 2 [vendor] |
| SM (streaming multiprocessor) | 144 (12 hatched) | NVIDIA Hopper blog, Fig. 4 | SMs on the full die: 144 (8 × 9 × 2) [vendor]; SMs enabled on SXM5: 132 [vendor]; FP32 CUDA cores per SM: 128 [vendor]; Max warps per SM: 64, of 32 threads [vendor]; Register file per SM: 256 KB (4 × 16,384 × 32-bit) [vendor]; L1 data cache + shared memory: 256 KB, up to 228 KB as shared memory [vendor]; Layout inside the SM: follows Fig. 4, a block diagram [approximate] |
| SM partition | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Partitions per SM: 4 [vendor] |
| L1 instruction cache | 1 in one unit | NVIDIA Hopper blog, Fig. 4 | Size: not given [approximate] |
| L0 instruction cache | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Size: not given [approximate] |
| Warp scheduler | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Rate: 32 threads per clock [vendor]; Threads per warp: 32 [vendor] |
| Dispatch unit | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Rate: 32 threads per clock [vendor] |
| Register file | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Size per partition: 16,384 × 32-bit [vendor]; Per SM: 256 KB [vendor] |
| INT32 unit | 64 in one unit | NVIDIA Hopper blog, Fig. 4 | Per partition: 16 drawn in Fig. 4 [vendor] |
| FP32 unit | 128 in one unit | NVIDIA Hopper blog, Fig. 4 | Per partition: 32 drawn in Fig. 4 [vendor]; Per SM: 128 [vendor] |
| FP64 unit | 64 in one unit | NVIDIA Hopper blog, Fig. 4 | Per partition: 16 drawn in Fig. 4 [vendor] |
| Tensor core, 4th generation | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Per SM: 4 [vendor]; Formats in NVIDIA's table: FP8, FP16, BF16, TF32 [vendor] |
| LD/ST unit | 32 in one unit | NVIDIA Hopper blog, Fig. 4 | Per partition: 8 drawn in Fig. 4 [vendor] |
| SFU (special function unit) | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Per partition: 1 drawn in Fig. 4 [vendor] |
| Tensor Memory Accelerator (TMA) | 1 in one unit | NVIDIA Hopper blog, Fig. 4 | Per SM: 1, shared by the four partitions [vendor] |
| L1 data cache / shared memory | 1 in one unit | NVIDIA Hopper blog, Fig. 4 | Size: 256 KB per SM [vendor]; As shared memory: configurable up to 228 KB [vendor] |
| Texture unit | 4 in one unit | NVIDIA Hopper blog, Fig. 4 | Texture units, SXM5: 528 (4 × 132) [vendor] |
| L2 cache | 2 | NVIDIA Hopper blog, Fig. 3 | Size on H100: 50 MB [vendor]; Size on the full GH100: 60 MB [vendor]; Halves: 2, as drawn in Fig. 3 [vendor]; Size of the blocks: approximate [approximate] |
| Link between the L2 halves | 1 | NVIDIA Hopper blog, Fig. 3 | Shown as: two arrows in Fig. 3 [vendor]; Width and place: approximate [approximate] |
| Memory controller | 12 (2 hatched) | NVIDIA Hopper blog, Fig. 3 | On the full GH100: 12 × 512-bit, 2 for each stack [vendor]; Enabled on SXM5: 10 [vendor]; Memory interface: 5,120-bit HBM3 (10 × 512) [vendor]; Place: on the edge, facing its stack, as in Fig. 3 [vendor]; Size: approximate [approximate] |
| How a stack connects | group or view | see rows | Data wires per stack: 1,024 [vendor]; Controllers per stack: 2 × 512-bit [vendor]; Capacity per stack: 16 GB (80 GB ÷ 5) [derived]; Bandwidth per stack: about 670 GB/s (3.35 TB/s ÷ 5) [derived]; Die PHY: NVIDIA does not draw one; a 1.2 mm strip is drawn at the edge [approximate] |
| HBM3 stack | group or view | see rows | Stacks on SXM5: 5 of 6 sites, 80 GB [vendor]; Per stack: 16 GB (80 ÷ 5) [derived]; Dies: 8-high (16 GB ÷ 16 Gb dies) [derived]; Footprint: 11 × 11 mm (SK hynix HBM3) [vendor]; Height: 720 µm drawn [approximate] |
| PCI Express 5.0 host interface | 1 | NVIDIA Hopper blog, Fig. 3 | Width: x16, Gen 5 [vendor]; Bandwidth: 128 GB/s total, 64 each way [vendor]; Size of the block: approximate [approximate] |
| GigaThread engine with MIG control | 1 | NVIDIA Hopper blog, Fig. 3 | Shown in: Fig. 3, as one bar [vendor]; Size: approximate [approximate] |
| High-speed hub | 1 | NVIDIA Hopper blog, Fig. 3 | Shown in: Fig. 3, as one bar [vendor]; Size: approximate [approximate] |
| NVLink | 18 | NVIDIA Hopper blog, Fig. 3 | Links: 18 [vendor]; Per link: 25 GB/s each way [vendor]; Total: 900 GB/s [vendor]; Size of the blocks: approximate [approximate] |

### Facts

| # | Fact | Value | Status | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | GH100 die | TSMC 4N, 80 billion transistors, 814 mm² | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 2 | Die outline | 24.7 × 33 mm drawn | approximate | Not a vendor fact. Tagged approximate on screen | NVIDIA gives the area only. Three 11 mm HBM3 stacks ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) sit along each stack-facing edge in NVIDIA's render ([Hopper blog, Fig. 1](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/)), so that edge is drawn 33 mm and the other 814 ÷ 33 = 24.7 mm |
| 3 | Full GH100 units | 8 GPCs, 72 TPCs (9 per GPC), 2 SMs per TPC, 144 SMs | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 4 | H100 SXM5 units | 8 GPCs, 66 TPCs, 132 SMs, 128 FP32 CUDA cores per SM | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 5 | Which TPCs are off on SXM5 | six TPCs hatched: the last TPC of GPCs 1, 2, 3, 6, 7, 8 | approximate | Not a vendor fact. Tagged approximate on screen | Not published. A stand-in, so that 132 of 144 SMs show as enabled |
| 6 | Arrangement of the GPCs | 4 over 4 with the L2 cache between | vendor | Holds. The source states it | [Hopper blog, Fig. 3](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) (a block diagram) |
| 7 | TPCs inside a GPC | 3 × 3 grid, each TPC a column of 2 SMs | approximate | Not a vendor fact. Tagged approximate on screen | Fig. 3 draws 9 TPCs in a row. It is not to scale: its outline is 2.2 to 1 with the stacks on the short sides, which a 814 mm² die with three 11 mm stacks per side cannot be. The grid is my layout. The counts are NVIDIA's |
| 8 | HBM on the full GH100 | 6 HBM3 or HBM2e stacks, 12 × 512-bit memory controllers | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 9 | HBM on H100 SXM5 | 80 GB HBM3, 5 stacks, 10 × 512-bit memory controllers, 5,120-bit interface | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 10 | Which site is unused on SXM5 | bottom right site hatched | approximate | Not a vendor fact. Tagged approximate on screen | Not published. NVIDIA's render shows six blocks. What sits at the sixth site is not stated |
| 11 | Memory bandwidth | over 3 TB/s; 3.35 TB/s | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) ("over 3 TB/sec"), [Blackwell Ultra blog, table 2](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/) (3.35 TB/s) |
| 12 | Per stack | 16 GB, about 670 GB/s, 8-high | derived | Holds. Arithmetic on vendor numbers, shown | 80 GB ÷ 5 and 3.35 TB/s ÷ 5. 16 GB ÷ 16 Gb dies ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) = 8 dies |
| 13 | Stacks along the long edges, three per side | left and right of the die | vendor | Holds. The source states it | [Hopper blog, Fig. 1](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) (render: three blocks on each of two opposite edges), Fig. 3 (three HBM3 blocks per side) |
| 14 | L2 cache | 50 MB on H100, 60 MB on the full GH100, "partitioned crossbar structure", two halves in Fig. 3 | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 15 | Memory controllers on the stack-facing edges | 6 per edge, 2 per stack | vendor | Holds. The source states it | [Hopper blog, Fig. 3](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 16 | Die PHY | a 1.2 mm strip at the die edge, in front of the controllers | approximate | Not a vendor fact. Tagged approximate on screen | NVIDIA draws no PHY. Samsung slide 13 draws a PHY at the edge of a generic xPU with the controller behind it |
| 17 | PCIe | Gen 5 x16, 128 GB/s total; along the top edge in Fig. 3 | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 18 | NVLink | 18 fourth-generation links, 25 GB/s each way per link, 900 GB/s total; along the bottom edge in Fig. 3 | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 19 | GigaThread engine, high-speed hub | bars in Fig. 3; not described in the Hopper blog | vendor | Holds. The source states it | [Hopper blog, Fig. 3](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 20 | Top bars stop at the controller columns | PCIe and GigaThread drawn between the two controller columns | approximate | Not a vendor fact. Tagged approximate on screen | Fig. 3 runs them across the full width. Changed so that each controller pair lines up with its stack |
| 21 | SM contents | 4 partitions, each with L0 instruction cache, warp scheduler and dispatch unit (32 thread/clk), 16,384 × 32-bit register file, 16 INT32, 32 FP32, 16 FP64, one 4th-generation tensor core, 8 LD/ST, SFU; shared: L1 instruction cache, TMA, 256 KB L1 data cache / shared memory, 4 Tex | vendor | Holds. The source states it | [Hopper blog, Fig. 4](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 22 | SM limits | 64 warps of 32 threads, shared memory up to 228 KB, register file 256 KB per SM | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/), tables 1 and 3 |
| 23 | Graphics-capable TPCs | 2 | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) |
| 24 | Power | 700 W TDP | vendor | Holds. The source states it | [NVIDIA Hopper blog](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/), table 3 |
| 25 | Package technology and size | silicon interposer drawn; substrate 60 × 48 mm drawn | approximate | Not a vendor fact. Tagged approximate on screen | The Hopper blog does not name the package or give its size |
| 26 | Block sizes and exact positions on the floor plan | drawn to fit the outline | approximate | Not a vendor fact. Tagged approximate on screen | Fig. 3 and Fig. 4 are block diagrams without dimensions |
| 27 | Mirror | floor plan drawn as Fig. 3 reads, seen from above through the back of the die | approximate | Not a vendor fact. Tagged approximate on screen | NVIDIA does not say which face Fig. 3 looks at |

## NVIDIA GB200 (Blackwell GPU)

Stops: Superchip (angled) > GPU package (angled) > Dies, top view (top-down) > GPC (top-down); also HBM edge (top-down); also HBM stack (stack view).

HBM sites drawn: 16. Guided path: The stack, The PHY on the base die, Wires in the interposer, The PHY on the GPU die, HBM CTRL, The L2 cache, The GPC.

The floor plan is NVIDIA's Fig. 1 of the Blackwell Ultra blog. NVIDIA drew its labels over a die photo, so block places are NVIDIA's, measured off the figure at 27.45 px per mm. Assumption, tagged approximate: Blackwell (GB200) is laid out like Blackwell Ultra (GB300). Nothing is drawn inside a GPC, because NVIDIA does not show it. A sentence that said why the stacks spread over several edges was removed during review: no source states a reason.


### Blocks drawn

Count is what the model builds, counted from the running site. Units inside a focused SM, CU or core slice are counted for one unit.

| Block | Drawn | Figure it comes from | Key numbers shown in the panel |
| --- | --- | --- | --- |
| GB200 superchip | group or view | NVIDIA Blackwell Ultra blog, Fig. 7 | Parts: 1 Grace CPU, 2 Blackwell GPUs [vendor]; HBM3E: 372 GB, 16 TB/s [vendor]; NVLink: 3.6 TB/s [vendor]; Superchips per NVL72 rack: 36 [derived]; Board layout: schematic [approximate] |
| Blackwell GPU package | 2 | see rows | Dies: 2, "reticle-limited" [vendor]; Transistors: 208 billion [vendor]; Process: TSMC 4NP [vendor]; HBM3E: up to 192 GB, 8 TB/s [vendor]; On GB200: 186 GB per GPU (372 ÷ 2) [derived]; Stacks: 8 [derived]; Max power: up to 1,200 W [vendor] |
| Dies, from above | 2 | NVIDIA Blackwell Ultra blog, Fig. 1 | Die size: 26 × 33 mm drawn (the reticle field) [approximate]; Block places: read off Fig. 1 [vendor]; Blackwell same as Ultra: assumed [approximate]; Stack on each HBM CTRL block: Fig. 1 has 8 blocks; Fig. 7 shows four stacks on each side [derived] |
| Blackwell GPU die | group or view | see rows | Size: 26 × 33 mm drawn [approximate]; Transistors, both dies: 208 billion [vendor]; Process: TSMC 4NP [vendor] |
| GPC (graphics processor cluster) | 16 | NVIDIA Blackwell Ultra blog, Fig. 1 | GPCs: 8, four on each die [vendor]; SMs on Blackwell Ultra: up to 160, so 20 per GPC [derived]; SMs on Blackwell (GB200): not stated in these sources [approximate]; Per SM (Ultra): 128 CUDA cores, 4 tensor cores, 256 KB TMEM [vendor]; Inside a GPC: not shown by NVIDIA; not drawn [approximate] |
| L2 cache | 8 | NVIDIA Blackwell Ultra blog, Fig. 1 | Blocks in Fig. 1: 4, two on each die [vendor]; Size: not stated in these sources [approximate] |
| HBM CTRL (memory controllers) | 16 | NVIDIA Blackwell Ultra blog, Fig. 1 | Blocks in Fig. 1: 8 [vendor]; Controllers (Ultra): 16 × 512-bit, 8,192 bits [vendor]; Per block: 2 controllers (16 ÷ 8) [derived]; Split into PHY and controller: mine [approximate] |
| How a stack connects | group or view | NVIDIA Blackwell Ultra blog, Fig. 1 | Data wires per stack: 1,024 [vendor]; Per stack: 1 TB/s (8 TB/s ÷ 8), 24 GB (192 GB ÷ 8) [derived]; Stack type: HBM3E, 11 × 11 mm [vendor]; Die PHY: not drawn by NVIDIA; a 1.2 mm strip here [approximate] |
| HBM3E stack | group or view | see rows | Type: HBM3E, 11 × 11 mm [vendor]; Per stack: 24 GB (192 ÷ 8) [derived]; Blackwell Ultra: eight 12-high stacks, 288 GB [vendor]; Height: 720 µm drawn [approximate] |
| NV-HBI (die-to-die link) | 4 | NVIDIA Blackwell Ultra blog, Fig. 1 | Bandwidth: 10 TB/s [vendor]; Place: the seam edge of each die, as in Fig. 1 [vendor]; Route across the seam: not published [approximate] |
| NVLink-C2C | 2 | NVIDIA Blackwell Ultra blog, Fig. 1 | Bandwidth: 900 GB/s per GPU [vendor]; Kind: coherent CPU-GPU interface [vendor]; Route: not drawn [approximate] |
| NVLink | 2 | NVIDIA Blackwell Ultra blog, Fig. 1 | Links: 18 × 100 GB/s [vendor]; Per GPU: 1.8 TB/s [vendor]; Place: as in Fig. 1 [vendor] |
| PCIe Gen 6 | 2 | NVIDIA Blackwell Ultra blog, Fig. 1 | Width: x16, Gen 6 [vendor]; Bandwidth: 256 GB/s [vendor] |
| GigaThread engine with MIG control | 4 | NVIDIA Blackwell Ultra blog, Fig. 1 | Place: across the middle of each die, as in Fig. 1 [vendor] |
| NVDEC | 4 | NVIDIA Blackwell Ultra blog, Fig. 1 | Codecs: AV1, HEVC, H.264 [vendor]; Place: as in Fig. 1 [vendor] |
| Grace CPU | group or view | see rows | Cores: 72 Arm Neoverse V2 [vendor]; LPDDR5X: up to 480 GB, up to 512 GB/s [vendor] |
| LPDDR5X | group or view | NVIDIA Blackwell Ultra blog, Fig. 7 | Capacity: up to 480 GB [vendor]; Bandwidth: up to 512 GB/s [vendor] |

### Facts

| # | Fact | Value | Status | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | Blackwell GPU | two reticle-limited dies, 10 TB/s die to die, 208B transistors, TSMC 4NP | vendor | Holds. The source states it | [NVIDIA Blackwell page](https://www.nvidia.com/en-us/data-center/technologies/blackwell-architecture/) |
| 2 | Blackwell die size | 26 × 33 mm | approximate | Not a vendor fact. Tagged approximate on screen | The reticle field. NVIDIA says only "reticle-limited". [Samsung slide 9](https://www.servethehome.com/samsung-evolving-hbm-base-die-at-hot-chips-2026/) draws a 26 × 33 mm xPU, and the dies in NVIDIA's floor plan have that shape |
| 3 | Floor plan blocks | per die: 4 GPCs, 2 L2 blocks, GigaThread bar, NVDEC, 4 HBM CTRL blocks, NV-HBI strip. Left die: PCIe Gen 6 and NVLink. Right die: NVLink-C2C | vendor | Holds. The source states it | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/), Fig. 1 (labels drawn over a die photo of Blackwell Ultra) |
| 4 | Block places and sizes | read off Fig. 1 at 27.45 px per mm | derived | Holds. Arithmetic on vendor numbers, shown | The frame of Fig. 1 is 1,450 × 906 px for 52.8 × 33 mm. Each block is placed to about a millimetre |
| 5 | Blackwell laid out like Blackwell Ultra | assumed | approximate | Not a vendor fact. Tagged approximate on screen | NVIDIA publishes the floor plan for Ultra only. Both have two dies, 208B transistors and 8 TB/s |
| 6 | HBM3E stacks per Blackwell GPU | 8 | derived | Holds. Arithmetic on vendor numbers, shown | Blackwell Ultra has "Eight 12-Hi stacks, 16 × 512-bit controllers (8,192-bit total width)" ([Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/)). Blackwell has the same 8 TB/s: 8 × 1,024 GB/s |
| 7 | Stack placement | 2 stacks at each short edge of each die | derived | Holds. Arithmetic on vendor numbers, shown | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/): Fig. 1 has two HBM CTRL blocks on each short edge of each die, Fig. 7 shows four stacks on each side of the die pair |
| 8 | HBM CTRL split into PHY and controller | PHY strip 1.2 mm at the edge, controllers behind | approximate | Not a vendor fact. Tagged approximate on screen | Fig. 1 draws one HBM CTRL block about 2.5 mm deep that reaches the die edge |
| 9 | Controllers per HBM CTRL block | 2 | derived | Holds. Arithmetic on vendor numbers, shown | 16 controllers ÷ 8 blocks ([Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/)) |
| 10 | NV-HBI | a strip down the seam edge of each die, 10 TB/s | vendor | Holds. The source states it | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/), Fig. 1; [Blackwell page](https://www.nvidia.com/en-us/data-center/technologies/blackwell-architecture/) |
| 11 | NV-HBI route across the seam | token lines in the interposer | approximate | Not a vendor fact. Tagged approximate on screen | Not published |
| 12 | Blackwell memory | up to 192 GB HBM3E, 8 TB/s | vendor | Holds. The source states it | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/), table 2 |
| 13 | Blackwell Ultra | up to 160 SMs in 8 GPCs, 640 tensor cores, 288 GB, 128 CUDA cores and 256 KB TMEM per SM | vendor | Holds. The source states it | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/) |
| 14 | SMs per GPC (Ultra) | 20 | derived | Holds. Arithmetic on vendor numbers, shown | 160 ÷ 8 |
| 15 | Inside a GPC | not drawn | approximate | Not a vendor fact. Tagged approximate on screen | NVIDIA does not show it. SM count for Blackwell (non-Ultra) is not in these sources |
| 16 | Interconnect | NVLink 5: 18 × 100 GB/s = 1.8 TB/s. PCIe Gen 6 x16, 256 GB/s. NVLink-C2C 900 GB/s | vendor | Holds. The source states it | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/), table 1 and Fig. 1 |
| 17 | GB200 superchip | 1 Grace + 2 Blackwell GPUs, 372 GB HBM3E, 16 TB/s, 3.6 TB/s NVLink, 72 Neoverse V2 cores, up to 480 GB LPDDR5X at up to 512 GB/s | vendor | Holds. The source states it | [NVIDIA GB200 NVL72 page](https://www.nvidia.com/en-us/data-center/gb200-nvl72/) |
| 18 | HBM3E per Blackwell GPU on GB200 | 186 GB | derived | Holds. Arithmetic on vendor numbers, shown | 372 GB ÷ 2 GPUs ([GB200 NVL72 page](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)) |
| 19 | HBM3E per stack | 24 GB, 8-high drawn | derived | Holds. Arithmetic on vendor numbers, shown | 192 GB ÷ 8 stacks. 8 dies × 24 Gb ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) |
| 20 | Which die carries NVLink-C2C toward Grace | the right die, placed nearer to Grace | approximate | Not a vendor fact. Tagged approximate on screen | Fig. 1 puts NVLink-C2C on one die. That this die is the one nearer Grace is my inference |
| 21 | GB200 board layout | two GPUs one above the other, Grace to the right, LPDDR5X above and below Grace | approximate | Not a vendor fact. Tagged approximate on screen | Schematic, after the superchip render in the [Blackwell Ultra blog, Fig. 7](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/) (GB300), turned a quarter turn. Sizes and counts are not NVIDIA numbers |
| 22 | Max power | up to 1,200 W (Blackwell) | vendor | Holds. The source states it | [Blackwell Ultra blog](https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/), table 2 |
| 23 | Package technology and size | silicon interposer drawn; substrate 90 × 76 mm drawn | approximate | Not a vendor fact. Tagged approximate on screen | Not stated in these sources |

## AMD MI300X

Stops: Package (angled) > Dies, top view (top-down) > XCD (top-down) > CU (top-down); also HBM edge (top-down); also HBM stack (stack view).

HBM sites drawn: 8. Guided path: The stack, The PHY on the base die, Wires in the package, The HBM3 interface on the IOD, The memory controller, The Infinity Cache, The L2 of an XCD, The compute unit.

AMD publishes no floor plan. Die counts, stacking and what each die holds are from the white paper text. Die sizes and places are read off the Fig. 1 render. Blocks inside an XCD and a CU follow Fig. 3 and Fig. 4, which AMD calls conceptual. Their places are tagged approximate. Fig. 6's legend says 51.6 TB/s for L2 to XCD where the text says 34.4 TB/s. The text value is shown and the difference is noted.


### Blocks drawn

Count is what the model builds, counted from the running site. Units inside a focused SM, CU or core slice are counted for one unit.

| Block | Drawn | Figure it comes from | Key numbers shown in the panel |
| --- | --- | --- | --- |
| MI300X package | group or view | AMD CDNA 3 white paper, Fig. 1 | XCDs: 8 [vendor]; IODs: 4 [vendor]; HBM3: 8 stacks, 192 GB, 5.3 TB/s [vendor]; Compute units: 304 active (8 × 38) [vendor]; Die sizes and places: approximate [approximate] |
| Dies, from above | 1 | AMD CDNA 3 white paper, Fig. 1 | IOD process: TSMC 6 nm [vendor]; XCD process: TSMC 5 nm [vendor]; Stacks per IOD: 2 [vendor]; Four stacks per side: my reading of the Fig. 1 render [approximate] |
| I/O die (IOD) | group or view | see rows | Count: 4 [vendor]; Process: TSMC 6 nm [vendor]; Stacks per IOD: 2 [vendor]; Inter-package links per IOD: 2 × 16 lanes [vendor]; Size: 13.6 × 23.2 mm drawn [approximate] |
| XCD (accelerator complex die) | 8 | AMD CDNA 3 white paper, Fig. 3 | Count: 8, two on each IOD [vendor]; Process: TSMC 5 nm [vendor]; Compute units: 40, 38 active [vendor]; L2: 4 MB [vendor]; Size: 10.6 × 10 mm drawn [approximate]; Places of the blocks inside: conceptual [approximate] |
| CU (compute unit) | 320 (16 hatched) | AMD CDNA 3 white paper, Fig. 3 | Per XCD: 40, 38 active, "2 disabled for yield management" [vendor]; Which two are off: not published; CU38 and CU39 are hatched as a stand-in [approximate]; L1 data cache: 32 KB [vendor]; Local data share: 64 KB [vendor]; Grid of 5 × 8: my layout; Fig. 3 draws CU0 to CU39 in a row [approximate] |
| Scheduler (in a CU) | 1 in one unit | AMD CDNA 3 white paper, Fig. 4 | Shown in: Fig. 4 [vendor]; Size: not given [approximate] |
| Local data share (LDS) | 1 in one unit | AMD CDNA 3 white paper, Fig. 4 | Size: 64 KB per CU [vendor] |
| Matrix core unit | 1 in one unit | AMD CDNA 3 white paper, Fig. 4 | Matrix FP16 or BF16: 2,048 FLOPS per clock per CU [vendor]; Matrix FP8 or INT8: 4,096 per clock per CU [vendor]; Matrix cores on MI300X: 1,216 [vendor] |
| Shader core | 1 in one unit | AMD CDNA 3 white paper, Fig. 4 | Vector FP32: 256 FLOPS per clock per CU [vendor]; Stream cores on MI300X: 19,456 [vendor] |
| L1 cache (in a CU) | 1 in one unit | AMD CDNA 3 white paper, Fig. 4 | Size: 32 KB [vendor]; Line size: 128 B [vendor] |
| Global resources | 8 | AMD CDNA 3 white paper, Fig. 3 | Shown in: Fig. 3 [vendor] |
| HWS (hardware scheduler) | 8 | AMD CDNA 3 white paper, Fig. 3 | Shown in: Fig. 3 [vendor] |
| Unified compute system | 8 | AMD CDNA 3 white paper, Fig. 3 | Shown in: Fig. 3 [vendor] |
| ACE (asynchronous compute engine) | 32 | AMD CDNA 3 white paper, Fig. 3 | Per XCD: 4 [vendor] |
| HQD0-7 (hardware queues) | 32 | AMD CDNA 3 white paper, Fig. 3 | Per ACE: 8 (HQD0 to HQD7) [vendor] |
| L2 cache (in an XCD) | 8 | AMD CDNA 3 white paper, Fig. 3 | Size: 4 MB, 16-way, 16 channels of 256 KB [vendor]; Read bandwidth, all XCDs: up to 34.4 TB/s [vendor]; Fig. 6 legend: says 51.6 TB/s; the paper does not explain the gap [vendor]; To the IOD: 16 channels × 64 bytes [vendor] |
| AMD Infinity Cache (LLC) | 4 | AMD CDNA 3 white paper, Fig. 6 | Size: 256 MB in total, 128 channels of 2 MB [vendor]; Per IOD: 64 MB (2 stacks × 16 × 2 MB) [derived]; Peak bandwidth: 17.2 TB/s [vendor]; Place on the IOD: toward the HBM, as in Fig. 6; size approximate [approximate] |
| HBM3 memory controller | 8 | see rows | Bus speed: 5.2 Gbps [vendor]; Size and place: approximate [approximate] |
| Inter-package link | 8 | see rows | Per IOD: 2 × 16 lanes, up to 32 Gbps [vendor]; MI300X in total: 7 × x16 Infinity Fabric + 1 × x16 PCIe Gen 5 [vendor]; Place on the IOD: approximate [approximate] |
| Infinity Fabric between IODs | group or view | see rows | Route: not published [approximate] |
| How a stack connects | group or view | AMD CDNA 3 white paper, Fig. 6 | Data wires per stack: 1,024 [vendor]; Bus speed: 5.2 Gbps [vendor]; Per stack: 665.6 GB/s (1,024 × 5.2 ÷ 8) [derived]; Capacity per stack: 24 GB [vendor]; Interleave: the paper shows stacks interleaved every 4 KiB for MI300A [vendor] |
| HBM3 stack | group or view | see rows | Stacks: 8 × HBM3, 24 GB each [vendor]; Capacity: 192 GB [vendor]; Bandwidth: 5.3 TB/s [vendor]; Footprint: 11 × 11 mm (SK hynix HBM3) [approximate]; Dies: 12-high drawn (24 GB ÷ 16 Gb dies, SK hynix slide 5) [approximate] |

### Facts

| # | Fact | Value | Status | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | MI300X dies | 8 XCDs and 4 IODs, 8 HBM3 stacks, tied together by Infinity Fabric | vendor | Holds. The source states it | [CDNA 3 white paper, p. 3](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf), [ROCm MI300 docs](https://rocm.docs.amd.com/en/docs-7.14.1/reference/gpu-arch/mi300.html) |
| 2 | Processes | XCD on TSMC 5 nm, IOD on TSMC 6 nm | vendor | Holds. The source states it | [CDNA 3 white paper, pp. 5 and 10](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 3 | XCD contents | 40 CUs (38 active, "2 disabled for yield management"), 32 KB L1 per CU, unified compute system, ACE0 to ACE3 each with HQD0-7, HWS hardware scheduler, global resources, 4 MB L2 | vendor | Holds. The source states it | [CDNA 3 white paper, Fig. 3 and p. 5](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf), [ROCm MI300 docs](https://rocm.docs.amd.com/en/docs-7.14.1/reference/gpu-arch/mi300.html) |
| 4 | Compute units in total | 304 active | vendor | Holds. The source states it | [CDNA 3 white paper, p. 5](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 5 | Which CUs are disabled | CU38 and CU39 hatched on every XCD | approximate | Not a vendor fact. Tagged approximate on screen | Not published. A stand-in |
| 6 | XCD block places | CUs in a 5 × 8 grid, L2 down one side, scheduler on the other | approximate | Not a vendor fact. Tagged approximate on screen | Fig. 3 is a "conceptual block diagram". AMD publishes no XCD floor plan |
| 7 | CU contents | scheduler, local data share (64 KB), matrix core unit, shader core, L1 cache (32 KB, 128 B lines); instruction cache shared by two CUs | vendor | Holds. The source states it | [CDNA 3 white paper, Fig. 4, pp. 8 and 9](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 8 | XCD L2 | 4 MB, 16-way, 16 channels of 256 KB, up to 34.4 TB/s aggregate read. Fig. 6 legend says 51.6 TB/s | vendor | Holds. The source states it | [CDNA 3 white paper, p. 10 and Fig. 6](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 9 | IOD | under a pair of XCDs ("vertically stacked"), holds the Infinity Cache and the HBM3 interface | vendor | Holds. The source states it | [CDNA 3 white paper, p. 10](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 10 | Infinity Cache | 256 MB, 16-way, 128 channels of 2 MB, 16 channels per stack, 17.2 TB/s peak, memory-side | vendor | Holds. The source states it | [CDNA 3 white paper, pp. 10 and 11](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 11 | Infinity Cache per IOD | 64 MB | derived | Holds. Arithmetic on vendor numbers, shown | 2 stacks × 16 channels × 2 MB |
| 12 | Infinity Cache place | a strip on each IOD, on the side toward its stacks | approximate | Not a vendor fact. Tagged approximate on screen | [CDNA 3 white paper, Fig. 6](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) draws it there. Size is my choice |
| 13 | MI300X memory | 8 HBM3 stacks of 24 GB, 192 GB, bus at 5.2 Gbps, 5.3 TB/s | vendor | Holds. The source states it | [CDNA 3 white paper, p. 11](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf), [ROCm MI300 docs](https://rocm.docs.amd.com/en/docs-7.14.1/reference/gpu-arch/mi300.html) |
| 14 | Bandwidth per stack | 665.6 GB/s | derived | Holds. Arithmetic on vendor numbers, shown | 1,024 bits × 5.2 Gbps ÷ 8 |
| 15 | Stacks per IOD | "each IOD fans out through the package to two stacks of memory" | vendor | Holds. The source states it | [CDNA 3 white paper, p. 11](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 16 | Stack places | four on each side of the IOD block | approximate | Not a vendor fact. Tagged approximate on screen | My reading of the [CDNA 3 white paper, Fig. 1](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) render |
| 17 | HBM3 die count and height | 12-high, 720 µm drawn | approximate | Not a vendor fact. Tagged approximate on screen | AMD does not state them. 24 GB ÷ 16 Gb dies = 12 ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) |
| 18 | Inter-package links | each IOD has two 16-lane links, up to 32 Gbps; one can act as x16 PCIe Gen 5. MI300X: 7 × x16 Infinity Fabric and 1 × x16 PCIe Gen 5 to the host | vendor | Holds. The source states it | [CDNA 3 white paper, p. 15 and the specification table](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |
| 19 | Link block places | two blocks on the outer short edge of each IOD | approximate | Not a vendor fact. Tagged approximate on screen | AMD does not draw them |
| 20 | HBM3 interface on the IOD | a PHY strip at the edge and one controller block per stack | approximate | Not a vendor fact. Tagged approximate on screen | AMD names "the HBM3 interface" and "memory controllers" and draws neither |
| 21 | MI300X die sizes, places, bond and IOD face | IOD 13.6 × 23.2 mm, XCD 10.6 × 10 mm drawn | approximate | Not a vendor fact. Tagged approximate on screen | [CDNA 3 white paper, Fig. 1](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) has no dimensions. The paper says "vertically stacked" and does not describe the bond or which way the IOD faces |
| 22 | Interposer | drawn like the others | approximate | Not a vendor fact. Tagged approximate on screen | [CDNA 3 white paper, Fig. 1](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) shows a slab under the dies and stacks and does not name it |
| 23 | Infinity Fabric between IODs | token lines across the gaps | approximate | Not a vendor fact. Tagged approximate on screen | AMD does not draw the route |
| 24 | Power | 750 W | vendor | Holds. The source states it | [CDNA 3 white paper, footnote MI300-15](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf) |

## OpenAI Jalapeño

Stops: Package (angled) > Floor plan (top-down) > Core slice (top-down); also HBM edge (top-down); also HBM stack (stack view).

HBM sites drawn: 6. Guided path: The stack, The PHY on the base die, Wires in the package, The PHY on the compute die, The interface block, No big shared cache, The core slice.

Everything about the layout comes from one small floor plan on slide 32, without dimensions. Which parts exist and where they sit are vendor facts. Every size is approximate. The labels PM_0 to PM_3, pcie_ss and max_ss are printed on the slide and not explained. They are drawn with those labels, and the panel says the meaning is not stated. The six dark edge blocks and the centre spine are unlabeled on the slide. They are drawn, and what they are is tagged approximate.


### Blocks drawn

Count is what the model builds, counted from the running site. Units inside a focused SM, CU or core slice are counted for one unit.

| Block | Drawn | Figure it comes from | Key numbers shown in the panel |
| --- | --- | --- | --- |
| Jalapeño package | group or view | OpenAI Hot Chips 2026, slide 32 | HBM4 stacks: 6, three on each side [vendor]; Memory: 15.4 TB/s, 216 GiB [vendor]; Matrix compute: 3.4, 6.7 or 13.4 PFLOP/s by format [vendor]; Power: 700 W [vendor]; Scale-up network: 128 ASICs at 600 GB/s local, 2,048 at 200 GB/s global [vendor]; Package type and size: not stated [approximate] |
| Package floor plan | 1 | OpenAI Hot Chips 2026, slide 32 | Parts and their places: as on slide 32 [vendor]; Sizes: read off the slide: die 26 × 31 mm, IO chiplet 26 × 9 mm [approximate]; Ruler: the 11 mm side of an HBM4 stack [approximate] |
| Compute die | group or view | OpenAI Hot Chips 2026, slide 32 | Count: 1 [vendor]; Size: 26 × 31 mm drawn [approximate]; Process: not stated on these slides [approximate] |
| IO chiplet | group or view | OpenAI Hot Chips 2026, slide 32 | Count: 1 [vendor]; Size: 26 × 9 mm drawn [approximate]; Link to the compute die: not shown [approximate] |
| Core slice | 64 | OpenAI Hot Chips 2026, slide 25 | Core slices: 64 [vendor]; HBM slices: 64, one for each core slice [vendor]; Place on the die: two columns of 32; my layout [approximate]; Cores per slice: not stated [approximate]; Numbering: mine [approximate] |
| Fast local view | 1 in one unit | OpenAI Hot Chips 2026, slide 30 | Shown on: slides 25 and 30 [vendor]; Place and size: conceptual [approximate] |
| L1 | 1 in one unit | OpenAI Hot Chips 2026, slide 30 | Size: not stated [approximate]; Place: conceptual [approximate] |
| Tensor engine | 1 in one unit | OpenAI Hot Chips 2026, slide 30 | mxfp8 × mxfp8: 3.4 PFLOP/s [vendor]; mxfp8 × mxfp4: 6.7 PFLOP/s [vendor]; mxfp4 × mxfp4: 13.4 PFLOP/s [vendor]; Place and size: conceptual [approximate] |
| SIMD engine | 1 in one unit | OpenAI Hot Chips 2026, slide 30 | Place and size: conceptual [approximate] |
| Scalar engine | 1 in one unit | OpenAI Hot Chips 2026, slide 30 | Place and size: conceptual [approximate] |
| Centre spine | 1 | OpenAI Hot Chips 2026, slide 32 | Shown on: slide 32, unlabeled [vendor]; What it is: not stated [approximate] |
| HBM4 interface block | 6 | OpenAI Hot Chips 2026, slide 32 | Shown on: slide 32, unlabeled [vendor]; Count: 6, one across from each stack [vendor]; What it is: my reading [approximate]; Size: the dark block is about 2.3 × 7.9 mm on the slide. Drawn as a 1.2 mm PHY strip and a 0.9 mm block behind it [approximate] |
| How a stack connects | group or view | OpenAI Hot Chips 2026, slide 32 | Data wires per stack: 2,048 (HBM4) [vendor]; Per stack: 2.57 TB/s (15.4 ÷ 6), 36 GiB (216 ÷ 6) [derived]; Implied pin speed: about 10 Gbps (2.57 TB/s × 8 ÷ 2,048) [derived]; SK hynix HBM4 baseline: 8 Gbps, 2,048 GB/s [vendor]; Stack footprint: 11 × 12.8 mm (SK hynix, Samsung) [vendor] |
| HBM4 stack | group or view | see rows | Stacks: 6 [vendor]; Per stack: 36 GiB (216 ÷ 6) [derived]; Dies: 12-high drawn (36 GB ÷ 24 Gb dies, SK hynix slide 5) [approximate]; Footprint: 11 × 12.8 mm, long side away from the die as on slide 32 [vendor] |
| PM_0 to PM_3 | 4 | OpenAI Hot Chips 2026, slide 32 | Labels: as printed on slide 32 [vendor]; Meaning: not stated [approximate] |
| pcie_ss | 1 | OpenAI Hot Chips 2026, slide 32 | Label: as printed on slide 32 [vendor]; Meaning: not stated [approximate] |
| max_ss | 1 | OpenAI Hot Chips 2026, slide 32 | Label: as printed on slide 32 [vendor]; Meaning: not stated [approximate] |

### Facts

| # | Fact | Value | Status | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | Package floor plan | one compute die, one IO chiplet above it, six HBM4 stacks, three per side | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 2 | Specifications | matrix compute 3.4 / 6.7 / 13.4 PFLOP/s (mxfp8×mxfp8, mxfp8×mxfp4, mxfp4×mxfp4), memory 15.4 TB/s and 216 GiB, 700 W | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 3 | Scale-up network | local: 128 ASICs at 600 GB/s. Global: 2,048 ASICs at 200 GB/s | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 4 | System of 2,048 ASICs | 27 EFLOP/s (mxfp4×mxfp4), 32 PB/s, 432 TiB | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 5 | Per stack | 2.57 TB/s and 36 GiB | derived | Holds. Arithmetic on vendor numbers, shown | 15.4 TB/s ÷ 6 and 216 GiB ÷ 6 |
| 6 | Implied pin speed | about 10 Gbps | derived | Holds. Arithmetic on vendor numbers, shown | 2.57 TB/s × 8 ÷ 2,048 IO. SK hynix's HBM4 baseline is 8 Gbps ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) |
| 7 | HBM4 die count and height | 12-high, 775 µm drawn | approximate | Not a vendor fact. Tagged approximate on screen | OpenAI does not state them. 36 GB ÷ 24 Gb dies = 12 ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) |
| 8 | Compute die size | 26 × 31 mm drawn | approximate | Not a vendor fact. Tagged approximate on screen | Read off [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/), with the 11 mm side of an HBM4 stack as the ruler. The slide has no dimensions |
| 9 | IO chiplet size and place | 26 × 9 mm, above the compute die | approximate | Not a vendor fact. Tagged approximate on screen | Place as on [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/). Size read off the slide |
| 10 | Stack orientation | 12.8 mm side away from the die, 11 mm side along the die edge | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) draws each HBM4 site wider than tall |
| 11 | Dark edge blocks | six blocks on the compute die edges, one across from each stack | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) (unlabeled) |
| 12 | Dark edge blocks are the HBM4 interface | drawn as an interface block behind a PHY strip | approximate | Not a vendor fact. Tagged approximate on screen | My reading. The slide does not label them |
| 13 | Core slices and HBM slices | 64 of each, paired one to one through a "local view" | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 25](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 14 | Core slice layout | two columns of 32 rows, each side of a centre spine | approximate | Not a vendor fact. Tagged approximate on screen | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) shows a grid with a spine. The count per column is my layout |
| 15 | Shared fabrics | collective network (high bandwidth, low latency), general NoC (lower bandwidth, higher latency, more flexible), scale-up Ethernet bridge | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 25](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 16 | Centre spine | drawn and named, not identified | approximate | Not a vendor fact. Tagged approximate on screen | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) shows it without a label |
| 17 | Core contents | tensor, SIMD and scalar engines, an L1, a fast local view | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 30](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 18 | Layout inside a core slice | five blocks in a row | approximate | Not a vendor fact. Tagged approximate on screen | [OpenAI, Hot Chips 2026, slide 30](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) is a concept drawing. Cores per slice is not stated |
| 19 | IO chiplet labels | PM_3, PM_2, PM_1, PM_0, pcie_ss, max_ss | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 32](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 20 | 128-chip aggregate | 1+ PB/s of HBM4 bandwidth | vendor | Holds. The source states it | [OpenAI, Hot Chips 2026, slide 23](https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/) |
| 21 | Package technology, interposer, substrate size | silicon interposer drawn; substrate 62 × 50 mm drawn | approximate | Not a vendor fact. Tagged approximate on screen | Not stated on these slides |
| 22 | Provenance | slide copies from ServeTheHome | vendor | Holds. The source states it | The slides are OpenAI's own. hotchips.org has not posted the deck |

## Carried over: HBM stacks and the package, all chips

These rows come from the audited HBM model (the earlier audit of 77 claims). The stack view is a port of that model. Nothing in these rows was changed, except that chip-specific rows moved to the chip sections above.

| # | Fact | Value | Status | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | HBM3 footprint | 11 × 11 mm | vendor | Holds. The source states it | [SK hynix, Hot Chips 2026, slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 2 | HBM3 per stack | 1,024 IO, up to 5.6 Gbps, 717 GB/s, 16 Gb dies, up to 24 GB | vendor | Holds. The source states it | [SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 3 | HBM3E footprint | 11 × 11 mm | vendor | Holds. The source states it | [SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 4 | HBM3E per stack | 1,024 IO, 8 Gbps, 1,024 GB/s, up to 36 GB (slide 17 of the same talk says 1.18 TB/s) | vendor | Holds. The source states it | [SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 5 | HBM3E 8-high capacity | 24 GB | derived | Holds. Arithmetic on vendor numbers, shown | 8 dies × 24 Gb ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) ÷ 8 bits per byte |
| 6 | Stack height, 12-high HBM3 and HBM3E | 720 µm | vendor | Holds. The source states it | [SK hynix slide 10](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 7 | Stack height, 8-high HBM3 | 720 µm drawn | approximate | Not a vendor fact. Tagged approximate on screen | [SK hynix slide 10](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) draws 8-high (HBM2E) and 12-high (HBM3) at the same 720 µm. It does not show an 8-high HBM3 |
| 8 | Stack height, HBM4 | 775 µm | vendor | Holds. The source states it | [SK hynix slides 6 and 10](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 9 | 12-high to 16-high | gap height 0.5×, chip thickness 0.9×, bump pitch 0.9× | vendor | Holds. The source states it | [SK hynix slide 10](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 10 | Die and gap thickness | HBM3 8-high: about 70 and 12 µm. HBM3 12-high: about 43 and 12 µm. HBM3E 8-high: about 70 and 12 µm. HBM3E 12-high: about 43 and 12 µm. HBM4 12-high: about 48 and 12 µm. HBM4 16-high: about 39 and 6 µm | approximate | Not a vendor fact. Tagged approximate on screen | My split: (height − 60 µm base die − gaps) ÷ dies, all core dies equal. A 12 µm gap is the value that meets slide 10 (39 ÷ 43 = 0.9, 6 ÷ 12 = 0.5). It also fits "40% thinner" for 12-layer against 8-layer HBM3 dies ([SK hynix newsroom](https://news.skhynix.com/rulebreaker-revolutions-mr-muf-unlocks-hbm-heat-control/)): 43 ÷ 70 = 0.61. The one vendor gap number is Samsung's 7 µm for HBM3E 12H ([Samsung newsroom](https://news.samsung.com/global/samsung-develops-industry-first-36gb-hbm3e-12h-dram)) |
| 11 | HBM4 footprint | 11 × 12.8 mm (SK hynix slide 5 says 12.4) | vendor | Holds. The source states it | [SK hynix slide 6](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/), [Samsung slide 10](https://chipsandcheese.com/p/hot-chips-2026-samsung-and-hbm-base) |
| 12 | HBM4 per stack | 2,048 IO, 8 Gbps, 2,048 GB/s, 36 GB, up to 48 GB (16-high, "under qual"), 16,148 base micro-bumps, over 20K TSVs | vendor | Holds. The source states it | [SK hynix slides 5 and 6](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 13 | HBM3 PHY on the base die | 8 × 3 mm, reaching 4.5 mm in from the die edge ("CH depth") | vendor | Holds. The source states it | [Samsung, Hot Chips 2026, slide 11](https://www.servethehome.com/samsung-evolving-hbm-base-die-at-hot-chips-2026/) |
| 14 | HBM4 PHY on the base die | over 8 × 4 mm, reaching 5.5 mm in from the die edge | vendor | Holds. The source states it | [Samsung slide 10](https://chipsandcheese.com/p/hot-chips-2026-samsung-and-hbm-base), [slide 11](https://www.servethehome.com/samsung-evolving-hbm-base-die-at-hot-chips-2026/) |
| 15 | PHY set back from the die edge | 1.5 mm | derived | Holds. Arithmetic on vendor numbers, shown | 4.5 − 3 mm (HBM3) and 5.5 − 4 mm (HBM4), from the two rows above |
| 16 | HBM3E PHY size | drawn as HBM3: 8 × 3 mm | approximate | Not a vendor fact. Tagged approximate on screen | No vendor number for HBM3E found |
| 17 | Base-die bands | PHY, then TSV area, then test (DA, MBIST) | vendor | Holds. The source states it | [Samsung slide 10](https://chipsandcheese.com/p/hot-chips-2026-samsung-and-hbm-base) (die photo and floor plan), [SK hynix slide 2](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 18 | Width of the TSV area and test bands | about 2 mm each on HBM4 | approximate | Not a vendor fact. Tagged approximate on screen | Read off the floor plan drawing on [Samsung slide 10](https://chipsandcheese.com/p/hot-chips-2026-samsung-and-hbm-base). Same layout assumed for HBM3 and HBM3E |
| 19 | Circuit face of the base die | down, toward the interposer bumps | vendor | Holds. The source states it | [SK hynix slide 18](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) draws the PHY on the bottom of the logic die, over its bumps. Slide 13 draws each die with its front side down |
| 20 | Circuit face of the processor | down, toward its micro-bumps | vendor | Holds. The source states it | [SK hynix slide 2](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) draws the processor's wiring layers at the bottom of the die. No chip vendor here states it for its own die. All are drawn the same way |
| 21 | PHY and controller on the processor | PHY at the die edge, HBM controller behind it | vendor | Holds. The source states it | [Samsung slide 13](https://www.servethehome.com/samsung-evolving-hbm-base-die-at-hot-chips-2026/) (a generic xPU) |
| 22 | Processor PHY size and setback | stack view: the size of the HBM PHY, 0.5 mm from the edge. Floor plans: a 1.2 mm strip at the edge | approximate | Not a vendor fact. Tagged approximate on screen | No vendor number |
| 23 | Data TSVs on a core die | one strip across the middle, banks on both sides | vendor | Holds. The source states it | [Samsung slide 22](https://chipsandcheese.com/p/hot-chips-2026-samsung-and-hbm-base) |
| 24 | Power TSVs | spread over the whole die from HBM3E on, "75% PDN improvement" | vendor | Holds. The source states it | [SK hynix slide 18](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 25 | Bumps between dies | under the TSVs, plus thermal dummy bumps (up to 4× more with MR-MUF) | vendor | Holds. The source states it | [SK hynix newsroom](https://news.skhynix.com/rulebreaker-revolutions-mr-muf-unlocks-hbm-heat-control/) |
| 26 | Mold | on the sides and in the gaps. The top is bare silicon | vendor | Holds. The source states it | [SK hynix slide 6](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) ("Side Mold", "Topside Si") |
| 27 | Core dies smaller than the base die | side mold drawn 0.3 mm wide | approximate | Not a vendor fact. Tagged approximate on screen | [SK hynix slides 18 and 19](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) draw a wider base die. No width is given |
| 28 | Interposer build | wiring layers (RDL) on top, TSVs through the silicon, C4 bumps to the substrate | vendor | Holds. The source states it | [SK hynix slide 2](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| 29 | Interposer, wiring layer, C4 and substrate thickness. Gap from stack to processor | 100, 20, 80 and 300 µm. 1 mm | approximate | Not a vendor fact. Tagged approximate on screen | Placeholders. No vendor number used |

## Audit fixes kept from the HBM model

| Fix from the earlier audit | Kept | Where |
| --- | --- | --- |
| PHY, controller and test logic are thin tiles on the bottom (bump) face of face-down dies | Yes | Stack view and every package view. Floor plan blocks are built the same way |
| Dies on bumps are drawn as glass, so the bottom-face circuits show | Yes | All views. On top-down stops the glass is made clearer |
| PHY set back 1.5 mm from the base-die edge, sized 8 × 3 mm (HBM3) or over 8 × 4 mm (HBM4) | Yes | Stack view and package views |
| Core dies inset 0.3 mm with side mold. Top of the stack is bare silicon | Yes | Stack view |
| Wires drawn inside the glass wiring layer of the interposer | Yes | Stack view and package views |
| Section cuts with solid caps. A tap on the cut face selects the part under it | Yes | Stack view (PHY to PHY, TSV strip) and package stops |
| Leader labels hide when another part covers their anchor | Yes | All angled views |
| HBM3E 8-high capacity is derived. 8-high HBM3 height is approximate | Yes | Shared rows above |
| "Beachfront" is not from the sources, and the text says so | Yes | Shared PHY text |

## Text checks

Quotes found by search in the fetched source text on 2026-12-15.

| Chip | Claim | Quote |
| --- | --- | --- |
| H100 | Die | "fabricated using the TSMC 4N process customized for NVIDIA, with 80 billion transistors, a die size of 814 mm2" |
| H100 | Full die units | "8 GPCs, 72 TPCs (9 TPCs/GPC), 2 SMs/TPC, 144 SMs per full GPU" |
| H100 | SXM5 units | "8 GPCs, 66 TPCs, 2 SMs/TPC, 132 SMs per GPU" |
| H100 | Full die memory | "6 HBM3 or HBM2e stacks, 12 512-bit memory controllers", "60 MB L2 cache" |
| H100 | SXM5 memory | "80 GB HBM3, 5 HBM3 stacks, 10 512-bit memory controllers", "50 MB L2 cache" |
| H100 | Bandwidth | "delivering over 3 TB/sec of memory bandwidth". Blackwell Ultra blog: "H100 (3.35 TB/s)" |
| H100 | GPC | "A GPC is a group of SMs in the hardware hierarchy that are always physically close together." |
| H100 | L2 | "Using a partitioned crossbar structure, the L2 cache localizes and caches data for memory accesses" |
| H100 | NVLink | "18 fourth-generation NVLink links to provide 900 GB/sec total bandwidth", "only two high-speed differential pairs in each direction to form a single link, also delivering 25 GB/sec" |
| H100 | PCIe | "PCIe Gen 5 provides 128 GB/sec total bandwidth (64 GB/sec in each direction)" |
| H100 | Graphics | "Only two TPCs in both the SXM5 and PCIe H100 GPUs are graphics-capable" (start of the sentence as found) |
| H100 | Tables | "Max warps / SM 64", "Configurable up to 228 KB", "Register File Size / SM 256 KB", "TDP 700 Watts", "Memory Interface 5120-bit HBM3", "Texture Units 528" |
| H100 | Not found | "CoWoS", "GigaThread", "High-speed hub" do not occur in the Hopper blog text. The last two are labels in Fig. 3 |
| GB200 | Dies | "two reticle-limited dies connected by a 10 terabytes per second (TB/s)" (Blackwell page). "208B transistors manufactured on TSMC 4NP" |
| GB200 | SMs | "640 fifth-generation Tensor Cores across 160 Streaming Multiprocessors" (Blackwell Ultra) |
| GB200 | HBM | "Eight 12-Hi stacks, 16 × 512-bit controllers (8,192-bit total width)", "8 TB/s per GPU". Table 2: Blackwell 192 GB HBM3E, up to 1,200W |
| GB200 | L2 | "Shared L2 cache with fully coherent memory accesses" |
| GB200 | Links | "NVLink 5 provides 1.8 TB/s bidirectional", "Gen6 × 16 lanes (256 GB/s bidirectional)", "NVLink-C2C enables 900 GB/s" |
| GB200 | Superchip | "372 GB HBM3E / 16 TB/s", "NVLink Bandwidth 3.6 TB/s", "72 Arm Neoverse V2 cores", "Up to 480 GB LPDDR5X / Up to 512 GB/s", "36 Grace CPUs and 72 Blackwell GPUs" (GB200 NVL72 page) |
| MI300X | Dies | "up to 8 vertically stacked accelerator complex dies (XCD) and 4 I/O dies (IOD)", "manufactured on TSMC's 6nm process and vertically stacked beneath a pair of XCDs", "fabricated on TSMC's 5nm process" |
| MI300X | CUs | "only 38 CUs active, with 2 disabled for yield management. The 38 CUs all share a 4MB L2 cache" |
| MI300X | Infinity Cache | "eight stacks of HBM across the four IODs, for 128 channels or 256MB of data", "LLC to XCD 17.2 TB/s (Aggregate)" |
| MI300X | HBM | "each IOD fans out through the package to two stacks of memory", "a bus that operates at 5.2 Gbps and each stack contains 24GB on Instinct MI300X", "192GB on Instinct MI300X", "5.3 TB/s (Aggregate)" |
| MI300X | L2 | "16 channels that are each 256KB", "up to 34.4 TB/s aggregate read bandwidth". Fig. 6 legend: "L2 to XCD 51.6 TB/s (Aggregate)" |
| MI300X | Links | "operate at up to 32Gbps", "can be configured to act as a x16 PCIe Gen 5", "seven high-bandwidth and low-latency AMD Infinity Fabric links to form a fully connected 8-GPU system" |
| MI300X | Table | Compute units 304, stream processors 19,456, matrix cores 1,216, max power 750W |

## Site checks

| Check | Result |
| --- | --- |
| Console errors, all chips and stops, desktop and phone, both themes | None (Playwright run over 27 pages, plus the interaction run) |
| Click to zoom: package > die > GPC > SM, then a click inside the SM selects a block | Works |
| Esc clears the selection, then goes back one stop. Left and right step to the next block. Down zooms in | Works |
| "In this view" index lights every unit of a kind (144 SMs on the die stop) | Works |
| HBM edge > "Open the stack view" > Back returns to the same HBM edge | Works |
| Guided path, 7 steps on H100, each lands on the right stop with the right part selected | Works |
| Block counts match the vendor counts | H100: 8 GPCs, 72 TPCs (6 hatched), 144 SMs (12 hatched), 12 controllers (2 hatched), 18 NVLink, 6 sites (1 hatched). SM: 4 partitions, 64 INT32, 128 FP32, 64 FP64, 4 tensor cores, 32 LD/ST, 4 SFU, 4 Tex. GB200 per GPU: 8 GPCs, 4 L2, 8 HBM CTRL, 8 stacks. MI300X: 8 XCDs, 320 CUs (16 hatched, 304 active), 8 stacks. Jalapeño: 64 core slices, 6 stacks |
| External requests | None. three.js, the font and the kit are local |

Not checked: real GPU frame rates (the checks ran on a software renderer), Safari and Firefox, and touch gestures on a real phone.

## Open questions

1. H100 die shape. NVIDIA gives the area only. The 24.7 × 33 mm outline and the stacks on the long edges are my reading of Fig. 1 and of the stack size. A die photo with a scale would settle it.
2. H100 package. The Hopper blog does not name CoWoS-S. If Had has a first-party source for it, the tag can change to vendor.
3. Which H100 units are off. NVIDIA does not say which 6 TPCs and which HBM site are unused on SXM5, or what sits at the sixth site. The hatched ones are stand-ins.
4. Mirror. No vendor says which face its floor plan figure looks at. All floor plans are drawn as the figure reads.
5. Blackwell against Blackwell Ultra. The GB200 floor plan uses the Ultra figure. NVIDIA has not published one for Blackwell itself. SM count for Blackwell (GB200) is not in these sources.
6. GB200 board. A schematic, a quarter turn from NVIDIA's render.
7. MI300X. No floor plan exists. Die sizes come from a render. Which CUs are off is not published. The die count per HBM3 stack is not stated (12-high drawn for 24 GB).
8. Jalapeño. What PM_0 to PM_3, pcie_ss and max_ss are. What an HBM slice is, since 64 slices do not divide over 6 stacks. Whether the dark edge blocks are the HBM4 interface. How many cores a core slice holds. Die sizes. The package technology.
9. Jalapeño slides are hosted by ServeTheHome. hotchips.org has not posted the deck.
