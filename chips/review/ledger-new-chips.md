# Ledger: Ironwood, Trainium3, Groq LPU, WSE-3

> Reviewed on 2026-12-15 in `review-new-chips.md`. That review changed text, tags, citations and some drawing in the four chip files. The fact tables below are the builder's and were not regenerated. Where they differ from `sources.html` or from the review, the review and `sources.html` are right.

The audit of the four chips added after the first four. Same rules as `ledger.md`: first-party sources only, every number tagged vendor, derived or approximate. The fact tables below are generated from the `facts` arrays in the chip files, which also fill `sources.html`. Screenshots are in `new-chips/`.

Checked on 2026-12-15 with Playwright and Chrome: 101 page loads (every stop and every guided path step of all eight chips, plus nested deep links) with no console errors.

## TPU7x (Ironwood)

**Generation.** Ironwood, which Google's docs call TPU7x. It is the latest generation and the one Had asked for.

**Stops.** Package > Chiplets, top view > TensorCore (one per unit) > MXU (one per unit) > HBM edge (one per unit) > HBM stack.

**Guided path.** The stack, The PHY on the base die, Wires in the package, The PHY on the compute die, The HBM3 controller, Memory and DMA Interconnect, Vector memory, The systolic array.

### The characterisation in the brief

- Systolic array: Sourced. The Cloud TPU system architecture page describes the MXU, and gives 256 × 256 for TPU7x. The IEEE Micro paper lists "4 256x256 bf16, 4 512x512 fp8" MXUs.
- Uses HBM: Sourced. The TPU7x page says 192 GiB of HBM, 96 GiB per chiplet. The paper's table says HBM3E, 8 stacks. The architecture diagram labels each stack "8-hi HBM3E Stack".
- More than was asked: The TPU7x page has a section "Dual-chiplet architecture". The diagram also draws a separate "SerDes Chiplet". So the package is drawn as two logic chiplets, one SerDes chiplet and eight stacks.

### What the sources show

- TPU7x page, architecture diagram (ironwood-architecture.png): two boxes "Logic Chiplet". Each holds a TensorCore box (TCS, two XLU, VPU + Vmem, two MXU), a band "Memory and DMA Interconnect", two "Sparse Core" boxes, and four "HBM3 Ctrl" boxes next to four "8-hi HBM3E Stack" boxes. One chiplet also holds "PCIe Gen5 x16", "PCIe Gen2 x1" and "Chip Manager". A third box, "SerDes Chiplet", holds ICI ("ICR Router", "6x Link stack") and "6x112G SerDes octals + PCS".
- IEEE Micro paper, Fig. 3: a package photo. The caption says the HBM stacks are left and right of the compute dies, 8 for Ironwood, and that Ironwood uses two compute dies per package. This photo is the only basis for sizes and for where the SerDes chiplet sits.
- IEEE Micro paper, table of generations: HBM3E, 8 stacks, 192 GiB, 7300 GB/s, 2 TensorCores, 4 SparseCores, VMEM 128 MiB, 6 ICI links.

### Blocks drawn

Every block type on the floor plan, with its name on screen: `plan` Chiplets, top view, `tc` TensorCore, `tcs` TCS, `vpu` VPU + Vmem, `xlu` XLU, `mxu` MXU (matrix multiply unit), `dma` Memory and DMA Interconnect, `sc` SparseCore, `pcie5` PCIe Gen5 x16, `pcie2` PCIe Gen2 x1, `cm` Chip Manager, `hbmctrl` HBM3 Ctrl, `icr` ICR Router, `linkstack` 6× Link stack, `serdes` SerDes octal. Each name comes from the vendor figure listed above. No block is drawn that the vendor did not show.

### Facts

| Fact | Value | Verdict | Evidence |
| --- | --- | --- | --- |
| Package contents | 2 compute dies, 8 HBM3E stacks on the left and right of them | vendor | [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870), Fig. 3 caption: "8 for Ironwood. Ironwood uses two compute dies per package" |
| Chiplets | 2 logic chiplets and 1 SerDes chiplet in one chip package | vendor | [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) (key: Logic Chiplet, SerDes Chiplet, Chip Package) |
| Per logic chiplet | 1 TensorCore, 2 SparseCores, 96 GiB of HBM | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x), "Dual-chiplet architecture" |
| HBM | 192 GiB per chip, HBM3E, 8 stacks, 8-high | vendor | [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) (table) and [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) ("8-hi", "HBM3E Stack") |
| HBM bandwidth | about 7.37 TB/s (text), 7,380 GB/s (table), 7,300 GB/s (paper) | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x), [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| Per stack | 24 GiB and about 0.92 TB/s | derived | 192 GiB ÷ 8 and 7.37 TB/s ÷ 8 |
| Implied pin speed | about 7.2 Gbps | derived | 0.92 TB/s × 8 ÷ 1,024 IO. SK hynix lists 8 Gbps for HBM3E ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) |
| Peak compute per chip | 2,307 TFLOPS BF16, 4,614 TFLOPS FP8 | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x), [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| MXUs | 4 per TPU: 256 × 256 for BF16, or 512 × 512 for FP8. Two in each TensorCore | vendor | [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) (table), [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) |
| MXU cell | 256 × 256 multiply-accumulators in a systolic array. Accumulation in FP32 | vendor | [Google Cloud, TPU system architecture](https://docs.cloud.google.com/tpu/docs/system-architecture-tpu-vm) |
| MXU redundant row | 1 | vendor | [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| MXU drawing | 16 × 16 tiles, each for 16 × 16 cells. Redundant row at the bottom | approximate | A token. 65,536 cells are too many to draw |
| TensorCore blocks | TCS, 2 XLU, VPU + Vmem, 2 MXU | vendor | [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) |
| TCS and XLU | names not spelled out | approximate | [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) prints the short names only |
| Vmem | 128 MiB per TPU, 64 MiB per TensorCore | derived | [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) (table: 128 MiB). 128 ÷ 2 |
| VPU | 4 general-purpose ALUs per lane, 16 × 256 vector registers, hardware replay unit | vendor | [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| SparseCores | 4 per chip. 16 compute tiles each, about 5% of die area | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x), [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| HBM3 controllers | 4 on each logic chiplet | vendor | [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) |
| Host and management | PCIe Gen5 x16, PCIe Gen2 x1 and Chip Manager on one logic chiplet | vendor | [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) |
| SerDes chiplet | ICI (ICR Router, 6× Link stack), 6×112G SerDes octals + PCS | vendor | [Google Cloud, Ironwood architecture diagram](https://docs.cloud.google.com/tpu/docs/tpu7x) |
| Die-to-die link | 6× the speed of one ICI link | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x) |
| ICI | 6 links per chip, 200 GB/s each in both directions, 1,200 GB/s per chip, 3D torus | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x), [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| Pod | 9,216 chips, 1.77 PB of HBM, liquid cooled | vendor | [Google Cloud, TPU7x page](https://docs.cloud.google.com/tpu/docs/tpu7x), [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870) |
| Die floor plan | blocks placed after the architecture diagram | approximate | Google has not published a floor plan. Every block place and size on the dies is a stand-in |
| Die sizes | logic chiplets 30 × 23.5 mm, SerDes chiplet 27 × 5 mm | approximate | Read off the package photo in [Jouppi et al., IEEE Micro 2026](https://arxiv.org/abs/2606.15870), Fig. 3, with an 11 mm HBM3E stack ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) as the ruler. The photo is small and tilted |
| Dies one above the other | two compute dies in a column, stacks on both sides | approximate | The photo shows one line across the compute silicon. The caption gives two compute dies and stacks left and right |
| SerDes chiplet place | above the upper compute die | approximate | My reading of a strip in the photo. Google does not say where the chiplet sits. Two smaller pieces at the top corners of the photo are not drawn: I cannot tell what they are |
| Which chiplet has the host ports, which joins the SerDes chiplet | lower and upper, drawn | approximate | Not stated |
| HBM3 Ctrl place | behind the PHY strip on the edge that faces the stack | approximate | Not published. After the generic layout on [Samsung slide 13](https://www.servethehome.com/samsung-evolving-hbm-base-die-at-hot-chips-2026/) |
| Package technology, interposer, substrate size | silicon interposer drawn; substrate 76 × 76 mm drawn | approximate | Not stated in these sources |

### Approximate

- All die sizes (logic chiplets 30 × 23.5 mm, SerDes chiplet 27 × 5 mm), read off one small tilted photo.
- Where the SerDes chiplet sits (above the logic chiplets).
- Place and size of every block inside a chiplet. The diagram is a block diagram, not a floor plan. Counts and names are Google's.
- Which stack belongs to which chiplet (the nearest four).
- The MXU drawing: 16 × 16 tiles stand for 256 × 256 cells. The redundant row is stated in the paper, its place is not.
- Die thickness and bump details in the stack view (shared HBM model). 8-high is vendor. 24 GiB per stack is derived.

### Open questions

- Google publishes no floor plan and no die size. Is there a better first-party photo?
- Fig. 3 shows two small pieces at the top corners of the package that I could not identify. They are not drawn.
- Which of the two logic chiplets carries the host ports. I drew them on the lower one.
- Google does not expand TCS or XLU on the pages I read. The panel says so and does not guess.
- The system architecture page says an MXU does "128K" multiply-accumulates per cycle. 256 × 256 is 65,536. The panel shows the array size and does not repeat 128K.
- Memory bandwidth appears as 7.37, 7.38 and 7.3 TB/s in different places. The docs figure is used.
- The paper says 100 GB/s per ICI link, the docs say 200 GBps bidirectional. Both are shown.
- Package technology (interposer type) is not stated. The shared interposer model is a stand-in.

## Trainium3

**Generation.** Trainium3. It is the latest generation. Its Neuron docs pages give as much first-party detail as Trainium2's: a device diagram, a NeuronCore-v4 page and an NKI architecture guide.

**Stops.** Package > Floor plan > NeuronCore (one per unit) > Tensor Engine (one per unit) > HBM edge (one per unit) > HBM stack.

**Guided path.** The stack, The PHY on the base die, Wires in the package, The PHY on the compute die, The DMA engines, SBUF, The Tensor Engine.

### The characterisation in the brief

- Uses HBM: Sourced. Neuron docs: 144 GiB of HBM, four stacks in the NKI guide. AWS's Trn3 announcement says HBM3e.
- "Chiplets": Not sourced. I found no AWS page that says Trainium3 is built from chiplets or how many compute dies it has. The word is not used on screen. One outline named "Compute silicon" is drawn and the die count is tagged not stated.
- Systolic array: Sourced, and worth knowing: the NeuronCore-v4 page calls the Tensor Engine a systolic array. The NKI guide gives 128 × 128 processing elements.

### What the sources show

- Trainium3 architecture page, device diagram: eight NeuronCore-v4 boxes in two columns of four, two HBM boxes on each side, and below them "DMA (x128)", "CC-Core (x20)", "Host PCIe" and four "NeuronLink-v4" boxes. The table on the same page says 16 CC-Cores.
- NeuronCore-v4 page, diagram: Tensor Engine, Vector Engine, Scalar Engine, GPSIMD Engine and on-chip SRAM. Text: GPSIMD is "eight 512-bit vector processors".
- NKI Trainium3 architecture guide: 4 HBM stacks, 144 GiB, 4.7 TB/s, 128 DMA engines, 20 CC-Cores, SBUF 32 MiB, PSUM 2 MiB, Tensor Engine at 2.4 GHz with 128 × 128 PEs. Its diagram draws the cores in two rows of four.

### Blocks drawn

Every block type on the floor plan, with its name on screen: `plan` Floor plan, `core` NeuronCore-v4, `sram` On-chip SRAM (SBUF and PSUM), `ve` Vector Engine, `se` Scalar Engine, `te` Tensor Engine, `gp` GPSIMD Engine, `gpp` GPSIMD vector processor, `dmae` DMA engines, `cc` CC-Cores, `pcie` Host PCIe, `nlink` NeuronLink-v4. Each name comes from the vendor figure listed above. No block is drawn that the vendor did not show.

### Facts

| Fact | Value | Verdict | Evidence |
| --- | --- | --- | --- |
| Device | 8 NeuronCore-v4, 4 HBM stacks, 128 DMA engines, 20 CC-Cores, 4 NeuronLink-v4 | vendor | [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html) |
| Device memory | 144 GiB, 4.9 TB/s | vendor | [AWS Neuron docs, Trainium3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trainium3.html). [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html) says 4.7 TB/s |
| HBM type and process | HBM3e, 3 nm | vendor | [AWS, Trn3 UltraServers announcement](https://aws.amazon.com/about-aws/whats-new/2025/12/amazon-ec2-trn3-ultraservers/) |
| Compute per device | 2,517 TFLOPS MXFP8 or MXFP4, 671 TFLOPS BF16, FP16 or TF32, 183 TFLOPS FP32 | vendor | [AWS Neuron docs, Trainium3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trainium3.html) |
| NeuronLink-v4 | 2.56 TB/s per device | vendor | [AWS Neuron docs, Trainium3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trainium3.html) |
| CC-Cores | 20 (diagram, NKI guide) or 16 (table) | vendor | [AWS Neuron docs, Trainium3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trainium3.html) gives both: "CC-Core (x20)" in the diagram, "16 CC-Cores" in the table. [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html) says 20 |
| Per stack | 36 GiB and about 1.2 TB/s | derived | 144 GiB ÷ 4 and 4.9 TB/s ÷ 4 |
| Implied pin speed | about 9.6 Gbps | derived | 1.225 TB/s × 8 ÷ 1,024 IO. SK hynix lists 8 Gbps for HBM3E ([SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/)) |
| HBM die count and height | 12-high, 720 µm drawn | approximate | AWS does not state them. 36 GB is the 12-high HBM3E of [SK hynix slide 5](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| NeuronCore-v4 | 4 engines (Tensor, Vector, Scalar, GPSIMD) and software-managed on-chip SRAM | vendor | [AWS Neuron docs, NeuronCore-v4 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/neuron-core-v4.html) |
| On-chip SRAM | SBUF 32 MiB and PSUM 2 MiB per core. 256 MiB of SBUF per device | vendor | [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html), [AWS Neuron docs, Trainium3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trainium3.html). [AWS Neuron docs, NeuronCore-v4 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/neuron-core-v4.html) says "a total of 32MiB of on-chip SRAM" |
| SBUF and PSUM | state buffer and partial sum buffer, 128 partitions each | vendor | [AWS Neuron docs, base NKI architecture guide](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium_inferentia2_arch.html) |
| Tensor Engine | systolic array of 128 × 128 processing elements, 2.4 GHz. 315 TFLOPS MXFP8 or MXFP4, 79 BF16, 20 FP32 per core | vendor | [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html), [AWS Neuron docs, NeuronCore-v4 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/neuron-core-v4.html) |
| Tensor Engine drawing | 16 × 16 tiles, each for 8 × 8 elements | approximate | A token. 16,384 elements are too many to draw |
| Vector and Scalar Engines | 1.2 TFLOPS FP32 each, 1.2 GHz | vendor | [AWS Neuron docs, NeuronCore-v4 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/neuron-core-v4.html), [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html) |
| GPSIMD Engine | eight 512-bit vector processors | vendor | [AWS Neuron docs, NeuronCore-v4 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/neuron-core-v4.html) |
| DMA engines per core, if shared evenly | 16 | derived | 128 ÷ 8. AWS does not say they are tied to cores |
| UltraServer | 64 chips (Gen1) or 144 chips (Gen2), joined all to all by NeuronSwitch-v1 | vendor | [AWS Neuron docs, Trn3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trn3-arch.html) |
| Arrangement of the blocks | cores in two columns of four, HBM two a side, DMA, CC-Core, PCIe and NeuronLink below | approximate | As drawn in the diagram on [AWS Neuron docs, Trainium3 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/trainium3.html). It is a block diagram, not a floor plan. The diagram in [AWS Neuron docs, Trainium3 guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium3_arch.html) draws two rows of four |
| Layout inside a NeuronCore | SRAM, Vector, Scalar and Tensor in a row, GPSIMD below | approximate | A stand-in. The NeuronCore-v4 diagram on [AWS Neuron docs, NeuronCore-v4 architecture](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/about-neuron/arch/neuron-hardware/neuron-core-v4.html) is a block diagram |
| Compute die count and size | one outline, 28 × 31 mm | approximate | Not stated by AWS in these sources. Nothing here says whether Trainium3 is one die or several |
| HBM controller and PHY on the die | only the shared PHY strip is drawn | approximate | AWS's diagrams do not show them |
| Package technology, interposer, substrate size | silicon interposer drawn; substrate 66 × 50 mm drawn | approximate | Not stated in these sources |

### Approximate

- The compute silicon outline (28 × 31 mm) and the number of dies in it.
- Place and size of every block. Counts and names are AWS's.
- Stack footprint and position (two a side, as in the block diagram).
- HBM dies per stack. The stack view is tagged approximate for the die count. 36 GiB per stack is derived (144 ÷ 4).
- The HBM PHYs and wires: the shared model. AWS draws no PHY or controller.
- Tensor Engine drawing: 16 × 16 tiles stand for 128 × 128 elements.

### Open questions

- Is Trainium3 one die or several? No first-party statement found.
- CC-Cores: 20 in the diagram and the NKI guide, 16 in the table. Both are shown.
- HBM bandwidth: 4.9 TB/s on the architecture page and announcement, 4.7 TB/s in the NKI guide. Both are shown.
- SRAM: the NeuronCore-v4 page says "a total of 32MiB", the NKI guide says SBUF 32 MiB and PSUM 2 MiB.
- Are DMA engines tied to cores? 128 ÷ 8 = 16 is shown only as "if shared evenly".
- Cores in two columns of four (device diagram) or two rows of four (NKI diagram). The device diagram is followed.

## LPU (the TSP of Groq's papers)

**Generation.** The first-generation 14 nm chip that Groq's papers call the Tensor Streaming Processor (TSP). Groq's own blog says its current LPU chips are 14 nm. It is the only Groq chip with first-party architecture detail.

**Stops.** Node > Die floor plan > Superlane (one per unit).

**Guided path.** No HBM. More chips, The memory slices, A read starts a stream, The vector unit, The matrix units, No cache, no arbiter, Off the chip.

### The characterisation in the brief

- No HBM, memory is on-chip SRAM: Sourced. ISCA 2022 abstract: 220 MiBytes per TSP. ISC 2020 slides: 88 memory slices, each a pair of 4,096-word SRAM banks per superlane. Groq blog: memory is on the chip.
- Compiler-scheduled: Sourced. ISCA 2020 abstract: the design removes "all reactive elements" such as arbiters and caches, and the compiler has full control. Groq blog says the same in plain words.
- Many chips: Sourced. ISC 2020 slides 19 and 20: 8 TSP cards per 4U node. ISCA 2022 abstract: Dragonfly topology, up to 10,440 TSPs, more than 2 TB of global memory.
- LPU is the TSP die: Not stated in one place by Groq. Tagged approximate in the chip name row. The blog names the LPU and 14 nm, the papers name the TSP and 14 nm.

### What the sources show

- ISC 2020 slides, slide 7: an annotated die photo. Columns left to right: MXM, MXM, SXM, MEM, VXM, MEM, SXM, MXM, MXM. A strip of C2C blocks at the top and bottom, PCIe at the bottom left, ICUs along the bottom. Column positions in the model were measured on this photo.
- Slide 8: one superlane drawn as a row across the same functional slices, 20 superlanes of 16 lanes. Slide 9: the instruction set per slice type. Slide 12: memory addressing, 44 slices per hemisphere. Slides 19 and 20: the node and rack.
- ISCA 2020 abstract: 25 × 29 mm, 14 nm, 900 MHz. ISCA 2022 abstract: 220 MiB, Dragonfly, 10,440 TSPs.

### Blocks drawn

Every block type on the floor plan, with its name on screen: `die` Die floor plan, `mxm` MXM (matrix unit), `sxm` SXM (switch unit), `mem` MEM (memory slices), `vxm` VXM (vector unit), `superlane` Superlane, `icu` Instruction Control Units, `c2c` C2C (chip-to-chip), `pcie` PCIe Gen4. Each name comes from the vendor figure listed above. No block is drawn that the vendor did not show.

### Facts

| Fact | Value | Verdict | Evidence |
| --- | --- | --- | --- |
| Die | 25 × 29 mm, 14 nm, 900 MHz nominal clock | vendor | [Groq, ISCA 2020 paper, abstract](https://doi.org/10.1109/ISCA45697.2020.00023) |
| Die area | 725 mm² | derived | 25 × 29 |
| Compute density | more than 1 TeraOp/s per mm² | vendor | [Groq, ISCA 2020 paper, abstract](https://doi.org/10.1109/ISCA45697.2020.00023) |
| No reactive parts | determinism "by eliminating all reactive elements in the hardware (e.g. arbiters, and caches)" | vendor | [Groq, ISCA 2020 paper, abstract](https://doi.org/10.1109/ISCA45697.2020.00023) |
| Functional slices, west to east | MXM, MXM, SXM, MEM, VXM, MEM, SXM, MXM, MXM | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf), labels on the die photo |
| Superlanes | 20, numbered 0 (bottom) to 19 (top), 16 lanes each, 320 elements together | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf), [Groq, ISC 2020 workshop slides, slide 8](https://mlhardware.github.io/2020/groq.pdf) |
| On-chip SRAM | 220 MiB, "globally shared" | vendor | [Groq, ISC 2020 workshop slides, slide 8](https://mlhardware.github.io/2020/groq.pdf), [Groq, ISCA 2022 paper, abstract](https://doi.org/10.1145/3470496.3527405) |
| Memory slices | 44 per hemisphere, two banks each | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf), [Groq, ISC 2020 workshop slides, slide 12](https://mlhardware.github.io/2020/groq.pdf) |
| Per memory slice | 2.5 MiB | derived | 220 MiB ÷ 88. Also 2 banks × 4,096 addresses × 320 bytes, from the shape [N, 2, 44, 2, 4096] on [Groq, ISC 2020 workshop slides, slide 12](https://mlhardware.github.io/2020/groq.pdf) |
| VXM | 16 PEs per lane, up to 5,120 32-bit operations per cycle | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf) |
| MXM | 320 lanes × 320 features, 409,600 weights, about 750 TeraOps peak (INT8). Four planes labelled on the photo | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf) |
| SXM | transposer, permutor and shifters | vendor | [Groq, ISC 2020 workshop slides, slide 8](https://mlhardware.github.io/2020/groq.pdf) |
| Instruction queues | 144 ICUs | vendor | [Groq, ISC 2020 workshop slides, slide 8](https://mlhardware.github.io/2020/groq.pdf) |
| Streams | 64 logical streams, 32 eastward and 32 westward | vendor | [Groq, ISC 2020 workshop slides, slide 8](https://mlhardware.github.io/2020/groq.pdf) |
| C2C | 16 blocks of x4 on the die photo, 480 GB/s off-chip | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf) (10 on the top edge, 6 on the bottom), [Groq, ISC 2020 workshop slides, slide 8](https://mlhardware.github.io/2020/groq.pdf) ("16x4") |
| PCIe | Gen4, bottom left of the die | vendor | [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf) |
| Block sizes on the die | to about 0.2 mm | approximate | Measured on the die photo of [Groq, ISC 2020 workshop slides, slide 7](https://mlhardware.github.io/2020/groq.pdf) at about 31 px per mm. The photo fits 25 × 29 mm to within 3% |
| Superlane height | 1.2 mm | approximate | 24.2 mm of array height on the photo ÷ 20. The five superlane bands the slide draws are wider than that and are not to scale |
| Memory slice width and numbering | 0.14 mm, slice 0 at the west end of each hemisphere | approximate | 6 mm ÷ 44. The slides do not show single slices or say which end is slice 0 |
| Node | 8 TSP cards in a 4U chassis, 240 GB/s bisection bandwidth | vendor | [Groq, ISC 2020 workshop slides, slide 19](https://mlhardware.github.io/2020/groq.pdf), [Groq, ISC 2020 workshop slides, slide 20](https://mlhardware.github.io/2020/groq.pdf) |
| SRAM per node | 1.72 GiB | derived | 8 × 220 MiB |
| Largest system | up to 10,440 TSPs in a software-defined Dragonfly, over 2 TB of global memory, under 3 microseconds end to end | vendor | [Groq, ISCA 2022 paper, abstract](https://doi.org/10.1145/3470496.3527405) |
| Card layout in the node | two rows of four | approximate | A schematic. The slides give the count only |
| The LPU is this die | assumed | approximate | [Groq blog, "What is a Language Processing Unit?"](https://groq.com/blog/the-groq-lpu-explained) says the current chips are built on 14 nm and keep memory on the chip. It does not name the TSP. The die here is the 14 nm TSP of [Groq, ISCA 2020 paper, abstract](https://doi.org/10.1109/ISCA45697.2020.00023) |
| Which face of the die is up, package type | drawn from the circuit side, no package | approximate | Not stated in these sources |
| Provenance | slides from the ISC 2020 ML Hardware Workshop site, paper abstracts from the publishers | vendor | The slides are Groq's own, by its chief architect. The body of the two ISCA papers was not available to this build. Only their abstracts are used |

### Approximate

- Column widths and the height of the C2C, ICU and PCIe strips, measured on the die photo.
- Superlane height: the array height divided by 20.
- The 88 memory slice tiles inside a superlane: equal widths.
- The node: card size, spacing and layout. It is a schematic of "8 cards".
- That the LPU sold today is this die.

### Open questions

- I could not fetch the bodies of the ISCA 2020 and ISCA 2022 papers (groq.com returns 404, ACM returns no PDF). Facts come from the ISC 2020 deck and the two abstracts. A read of the full papers could firm up sizes.
- Which way the memory slices are numbered within a hemisphere.
- Package type and which face is up. The die is drawn circuit side up, with no package.
- How the 16 C2C blocks map to links between cards. No topology lines are drawn inside the node.

## WSE-3

**Generation.** WSE-3, the current wafer (5 nm, 2024). First-party detail comes from Sean Lie's Hot Chips 2024 talk on hotchips.org.

**Stops.** Wafer > Die grid > Die (one per unit) > Core (one per unit).

**Guided path.** No HBM. One wafer, Wires across the dies, One die, The memory is in the core, The fabric.

### The characterisation in the brief

- A whole wafer as one chip: Sourced. Slide 3: 46,225 mm², 4 trillion transistors, 900,000 cores. Slide 30: 84 dies. Slide 31: wires across the reticle boundaries.
- On-wafer SRAM, no HBM: Sourced. Slide 3: 44 GB of on-chip memory. Slide 29: 48 kB of SRAM per core. Slide 32 sets SRAM against HBM.

### What the sources show

- Slide 3: the headline numbers. Slide 29: one core as a block diagram: Fabric on top, SRAM 48 kB and Cache 512 B, 16 General Purpose and 48 Data Structure registers, 8-way 16-bit and 16-way 8-bit SIMD.
- Slide 30: Core, then Die (10.7k cores), then WSE-3 (84 dies, 900k cores). The wafer is drawn 12 dies across and 7 down.
- Slide 31: interconnect across the scribe lines, a 2D mesh. Slide 34: per die 255 TB/s of memory bandwidth and 2,880 GB/s of inter-die IO (480 × 24 Gb/s).

### Blocks drawn

Every block type on the floor plan, with its name on screen: `grid` Die grid, `die` Die. Each name comes from the vendor figure listed above. No block is drawn that the vendor did not show.

### Facts

| Fact | Value | Verdict | Evidence |
| --- | --- | --- | --- |
| Wafer | 46,225 mm² of silicon, 4 trillion transistors, TSMC 5 nm | vendor | [Cerebras, Hot Chips 2024, slide 3](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Wafer side | 215 mm | derived | √46,225 = 215. The photo on [Cerebras, Hot Chips 2024, slide 3](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) shows a square |
| Cores | 900,000 | vendor | [Cerebras, Hot Chips 2024, slide 3](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Memory | 44 GB on-chip, 21 PB/s memory bandwidth | vendor | [Cerebras, Hot Chips 2024, slide 3](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf), [Cerebras, Hot Chips 2024, slide 32](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) ("SRAM Memory") |
| Compute and fabric | 125 petaflops, 214 Pbit/s fabric bandwidth | vendor | [Cerebras, Hot Chips 2024, slide 3](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Dies | 84, with 10.7k cores each | vendor | [Cerebras, Hot Chips 2024, slide 30](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Die arrangement | 12 columns × 7 rows | vendor | [Cerebras, Hot Chips 2024, slide 30](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) draws the wafer this way |
| Die pitch | 17.9 × 30.7 mm | derived | 215 ÷ 12 and 215 ÷ 7. It assumes the 84 dies fill the square with no border |
| Gap between dies | 0.4 mm | approximate | Not stated. Drawn so the dies read as tiles |
| Core lattice on a die | 80 × 134 | approximate | A stand-in for 10.7k. Cerebras gives the count, not the rows and columns |
| Core pitch | about 0.23 mm | derived | √(17.9 × 30.7 ÷ 10,700). Cores drawn 0.22 × 0.23 mm |
| Cores drawn one by one | 256 in the middle of the open die | approximate | A sample. All cores are the same |
| Core contents | fabric, 48 kB SRAM, 512 B cache, 16 general purpose and 48 data structure registers, 8-way 16-bit SIMD, 16-way 8-bit SIMD | vendor | [Cerebras, Hot Chips 2024, slide 29](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Layout inside a core | rows, as the block diagram draws them | approximate | [Cerebras, Hot Chips 2024, slide 29](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) is a block diagram, not a layout |
| SRAM check | 900,000 × 48 kB = 43 GB | derived | Cerebras gives 44 GB |
| Fabric | 2D mesh in each die, extended across die boundaries, with redundancy to route around failures | vendor | [Cerebras, Hot Chips 2024, slide 31](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Per die | 255 TB/s memory bandwidth, 2,880 GB/s inter-die IO (480 × 24 Gb/s parallel), 1.1 W | vendor | [Cerebras, Hot Chips 2024, slide 34](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| All dies | 21 PB/s, 242 TB/s inter-die IO (40,320 × 24 Gb/s) | vendor | [Cerebras, Hot Chips 2024, slide 34](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Links across die boundaries | under 1 mm on silicon | vendor | [Cerebras, Hot Chips 2024, slide 34](https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf) |
| Link drawing | two bars on each long die edge, one on each short edge | approximate | Tokens |
| Wafer thickness, mounting, power delivery, cooling, edge IO | not drawn | approximate | Not used from these slides |

### Approximate

- Die pitch 17.9 × 30.7 mm: derived, and it assumes the 84 dies fill the 215 mm square.
- The gap between dies (0.4 mm drawn).
- The lattice on each die (80 × 134 cells) stands for 10.7k cores. It is a texture.
- The 256 cores drawn one by one in a die: a token patch, not a real location.
- Layout inside a core: after the block diagram on slide 29. Core size is not stated.
- Where the cross-die links are drawn (tokens on each boundary).
- Wafer thickness. Mounting, power and cooling are not drawn.

### Open questions

- 900,000 × 48 kB is 43.2 GB. Cerebras says 44 GB. Both are shown, the difference is noted.
- 84 × 10.7k is 899k, which fits 900,000.
- Is the die pitch really 215 ÷ 12 by 215 ÷ 7? No first-party die size found.
- How many cores are spares (slide 31 mentions redundancy, no count).

## Engine and page changes

- `engine.js`: `at` on a block (label only on the listed stops), `grid` on a block (a lattice texture, shared and not disposed with the scene), `S.stop`.
- `app.js`: nested details (one per `/` level of the focus key), `tourName`, `tourTitle`, `ownNotes`, `isoNote`, `topNote`.
- `index.html`: ids on the guided path label and on the shared HBM notes.
- `site.css`: the chip switcher is two rows of four on a phone, with 44 px targets.
- The four old chips were not edited. Each loads at every stop and path step with no console errors.
