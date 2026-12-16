// Google TPU7x (Ironwood). Two logic chiplets, one SerDes chiplet, eight HBM3E stacks.
// Facts: Google Cloud's TPU7x page (text, spec table, "Ironwood architecture diagram"), Google Cloud's TPU system architecture page,
// and Jouppi, Lakshmanamurthy, Young and Patterson, "Google's Training Supercomputers from TPU v2 to Ironwood" (IEEE Micro 2026, arXiv 2606.15870):
// text, table, Fig. 2 (TPU v2 block diagram) and Fig. 3 (package photos).
// Google has not published a die floor plan. The blocks are the ones in the architecture diagram. Their places and sizes are stand-ins.
import { C } from '../engine.js';
import { URL, A } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const GD = 'https://docs.cloud.google.com/tpu/docs/tpu7x', GS = 'https://docs.cloud.google.com/tpu/docs/system-architecture-tpu-vm', GP = 'https://arxiv.org/abs/2606.15870';
const { SK, SS } = URL;
const DOC = A(GD, 'Google Cloud, TPU7x page'), DIA = A(GD, 'Google Cloud, Ironwood architecture diagram'), PAP = A(GP, 'Jouppi et al., IEEE Micro 2026'), SYS = A(GS, 'Google Cloud, TPU system architecture');
const SRC = { doc: ['Google Cloud, TPU7x (Ironwood) page', GD], sys: ['Google Cloud, TPU system architecture', GS], pap: ['Jouppi et al., "Google\'s Training Supercomputers from TPU v2 to Ironwood", IEEE Micro 2026', GP], sk: ['SK hynix, Hot Chips 2026', SK], ss: ['Samsung, Hot Chips 2026', SS] };

/* ---------- Geometry (mm). No size is a Google number. ----------
   Read off the Ironwood package photo in Fig. 3 of the paper, taking each HBM3E stack as 11 x 11 mm:
   two dies of about 30 x 23.5 mm one above the other, four stacks down each side, a strip of about 27 x 5 mm above the upper die. */
const W = 30, D = 23.5, SEAM = 0.5, X0 = -W / 2;
const ZA = -SEAM / 2 - D, ZB = SEAM / 2;                    // top edge of the upper and the lower logic chiplet
const SW = 27, SDp = 5, ZS = ZA - 0.5 - SDp;                 // SerDes chiplet, above the upper logic chiplet
const ST = 11, GAP = 1.0, PITCH = 11.6, SX = W / 2 + GAP + ST / 2, SZ = [-1.5, -0.5, 0.5, 1.5].map(k => k * PITCH);
const DIE = { A: { key: 'dA', z0: ZA, n: 0 }, B: { key: 'dB', z0: ZB, n: 1 } };
const blocks = [], stacks = [];
[-1, 1].forEach((side, si) => SZ.forEach((z, i) => {
  const n = si * 4 + i + 1;
  stacks.push({ key: 's' + n, n, die: z < 0 ? 'dA' : 'dB', cx: side * SX, cz: z, face: side < 0 ? 'x+' : 'x-', on: true, gen: 'hbm3e8', parent: 'plan', zc: n === 2 ? z : undefined });
}));
const all = union(R(X0, ZS, W, D * 2 + SEAM + 0.5 + SDp), ...stacks.map(s => R(s.cx - ST / 2, s.cz - ST / 2, ST, ST)));
blocks.push(Object.assign({ key: 'plan', part: 'plan', nomesh: true, stop: 'plan', depth: 0 }, grow(all, 0.5)));

// One logic chiplet. The blocks and their counts are those of Google's architecture diagram. The arrangement follows the diagram: TensorCore, then the interconnect band, then the small blocks.
function logic(d, withHost) {
  const L = (x, z, w, h) => R(X0 + x, d.z0 + z, w, h), k = d.key, G = { die: k, chiplet: d.n };
  const put = (id, part, color, r, label, o) => blocks.push(Object.assign({ key: k + '.' + id, part, color, label, die: k, parent: 'plan', depth: 0 }, G, r, o || {}));
  // TensorCore, 24 x 14.5 mm drawn
  put('tc', 'tc', 0x2f4f22, L(3, 0.5, 24, 14.5), ['TensorCore'], { stop: 'tc', n: d.n, cap: L(3.6, 0.9, 8.3, 1.8) });
  const T = (id, part, color, x, z, w, h, label, o) => blocks.push(Object.assign({ key: k + '.tc.' + id, part, color, label, die: k, parent: k + '.tc', depth: 1, minPx: 4 }, G, L(3 + x, 0.5 + z, w, h), o || {}));
  T('tcs', 'tcs', C.sched, 9.6, 0.4, 4.8, 1.8, ['TCS'], { dark: 1 });
  T('vpu', 'vpu', C.fp, 9.6, 2.6, 4.8, 11.5, ['VPU + Vmem', 'VPU']);
  [0, 1].forEach(i => {
    const x = i ? 15.1 : 0.6;
    T('xlu' + i, 'xlu', C.reg, x, 2.6, 8.3, 2.8, ['XLU']);
    T('mxu' + i, 'mxu', C.tensor, x, 5.8, 8.3, 8.3, ['MXU ' + (d.n * 2 + i + 1), 'MXU'], { stop: 'mxu', n: d.n * 2 + i + 1 });
  });
  put('dma', 'dma', C.mc, L(3, 15.4, 24, 2.6), ['Memory and DMA Interconnect', 'Memory and DMA', 'DMA']);
  [0, 1].forEach(i => put('sc' + i, 'sc', C.cu, L(3 + i * 8.2, 18.4, 7.8, 4.6), ['SparseCore ' + (d.n * 2 + i + 1), 'SparseCore', 'SC'], { n: d.n * 2 + i + 1 }));
  if (withHost) {
    put('pcie5', 'pcie5', C.host, L(19.4, 18.4, 3.7, 2.1), ['PCIe Gen5 x16', 'PCIe 5']);
    put('pcie2', 'pcie2', C.hub, L(23.3, 18.4, 3.7, 2.1), ['PCIe Gen2 x1', 'PCIe 2'], { dark: 1 });
    put('cm', 'cm', C.mem, L(19.4, 20.8, 7.6, 2.2), ['Chip Manager']);
  }
}
logic(DIE.A, false); logic(DIE.B, true);
// HBM3 Ctrl: four on each logic chiplet in the diagram. Drawn behind the PHY strip, on the edge that faces its stack.
stacks.forEach(s => blocks.push(Object.assign({ key: 'hc' + s.n, part: 'hbmctrl', color: C.mc, label: ['HBM3 Ctrl', 'Ctrl'], die: s.die, parent: 'edge:' + s.key, depth: 0, n: s.n },
  R(s.cx < 0 ? X0 + 1.6 : X0 + W - 2.6, s.cz - 3.95, 1.0, 7.9))));
// SerDes chiplet: ICI router, six link stacks, six SerDes octals, as the diagram lists them.
const LS = (x, z, w, h) => R(-SW / 2 + x, ZS + z, w, h);
const putS = (id, part, color, r, label, o) => blocks.push(Object.assign({ key: 'sd.' + id, part, color, label, die: 'dS', parent: 'plan', depth: 0 }, r, o || {}));
putS('icr', 'icr', C.net, LS(0.4, 0.4, 6.4, 4.2), ['ICR Router', 'ICR'], { dark: 1 });
putS('ls', 'linkstack', C.link, LS(7.2, 0.4, 6.4, 4.2), ['6× Link stack', 'Link stack']);
for (let i = 0; i < 6; i++) putS('oct' + i, 'serdes', C.iod, LS(14.0 + i * 2.1, 0.4, 1.9, 4.2), ['SerDes octal ' + (i + 1), 'SerDes', '' + (i + 1)], { n: i + 1 });
const xs = [-9, -6, -3, 0, 3, 6, 9];
const tokens = [
  { key: 'd2d', part: 'd2d', color: C.net, at: 'rdl', up: 'plan', rects: xs.map(x => R(x - 0.2, -1.2, 0.4, 2.4)) },
  { key: 'slink', part: 'slink', color: C.link, at: 'rdl', up: 'plan', rects: xs.map(x => R(x - 0.2, ZA - 1.4, 0.4, 2.4)) }
];

// Inside one MXU: a systolic array of 256 x 256 multiply-accumulators. Drawn as 16 x 16 tiles, each standing for 16 x 16 cells, plus the redundant row.
function mxuDetail(b) {
  const out = [], N = 16, s = b.w * 0.92 / N, g = s * 0.12, x0 = b.cx - b.w / 2 + b.w * 0.04, z0 = b.cz - b.d / 2 + b.d * 0.02;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
    out.push(Object.assign({ key: b.key + '/c' + r + '_' + c, part: 'mac', color: C.tpc, label: null, die: b.die, parent: b.key, depth: 2, minPx: 2, r, c }, R(x0 + c * s, z0 + r * s, s - g, s - g)));
  out.push(Object.assign({ key: b.key + '/red', part: 'redrow', color: C.sched, label: ['Redundant row', 'Redundant'], die: b.die, parent: b.key, depth: 2, minPx: 2, dark: 1 }, R(x0, z0 + N * s, N * s - g, s - g)));
  return out;
}

const F3 = 'Jouppi et al., Fig. 3 (package photo)', DG = 'Google Cloud, Ironwood architecture diagram';
const NOPLAN = ['Place and size on the die', 'a stand-in. Google has not published a floor plan', 'a'];
const parts = {
  interp: { n: 'Interposer (type not stated)', t: 'An interposer is a slab under the dies that carries the wires between them. Something under the dies has to carry the wires between each HBM (High Bandwidth Memory) stack and the compute silicon. On the other HBM packages here that is a silicon interposer, so one is drawn. Google does not name the package technology in these sources. Read the slab as a stand-in.',
    k: () => [['Type', 'not stated. Drawn like a silicon interposer', 'a'], ['Size and thickness', 'a stand-in. 100 µm thick drawn', 'a']], s: [SRC.doc, SRC.pap] },
  pkg: { n: 'Ironwood package', t: 'The Ironwood package is one complete TPU (Tensor Processing Unit), which is Google\'s own AI chip. Ironwood is Google\'s seventh TPU. One package holds two logic chiplets, a SerDes chiplet and eight HBM3E (High Bandwidth Memory 3E) stacks. A chiplet is a small die that does one part of the job of a large chip. A SerDes (serializer/deserializer) is the circuit that drives the links that leave the package. The paper\'s photo shows the stacks on the left and right of the compute dies. Google gives no dimensions. Sizes here are read off that photo and are approximate.',
    k: () => [['HBM3E stacks', '8, on the left and right of the compute dies', 'v'], ['HBM', '192 GiB, about 7.37 TB/s', 'v'], ['Compute dies', '2 in one package', 'v'], ['Peak compute', '2,307 TFLOPS BF16, 4,614 TFLOPS FP8', 'v'], ['ICI', '6 links, 1,200 GB/s in both directions per chip', 'v'], ['Pod', '9,216 chips in a 3D torus, 1.77 PB of HBM', 'v'], ['Cooling', 'liquid', 'v'], ['Package type and size', 'not stated', 'a']], s: [SRC.doc, SRC.pap], f: F3 },
  plan: { n: 'Chiplets, top view', t: 'This view shows the chiplets of the package from above, with the blocks inside each. The blocks are the parts of Google\'s architecture diagram, laid out on the package. Each logic chiplet has one TensorCore, two SparseCores, four HBM3 (High Bandwidth Memory 3) controllers and a band named Memory and DMA Interconnect. One of them also has the host PCIe (PCI Express) port and the Chip Manager. DMA means direct memory access, a block copy done by a dedicated engine. The SerDes (serializer/deserializer) chiplet holds the router of the ICI (Inter-Chip Interconnect), the network between TPUs (Tensor Processing Units). It also holds six link stacks and six SerDes octals. Google has not published a floor plan. Which blocks exist and how many is Google\'s. Where they sit on the die is a stand-in that follows the diagram.',
    k: () => [['Blocks and counts', 'as in the architecture diagram', 'v'], ['Places and sizes of blocks', 'a stand-in', 'a'], ['Die sizes', 'logic chiplets 30 × 23.5 mm, SerDes chiplet 27 × 5 mm drawn', 'a'], ['Stacks per logic chiplet', '4, with 96 GiB', 'v'], ['Which stack belongs to which chiplet', 'the nearest one drawn', 'a']], s: [SRC.doc, SRC.pap], f: DG },
  dA: { n: 'Logic chiplet', t: 'A logic chiplet is one of the two compute dies of Ironwood. A chiplet is a small die that does one part of the job of a large chip. The math of the model runs on the logic chiplets. Google: "Each chiplet is a self-contained unit with one TensorCore, two SparseCores, and 96 GiB of high-bandwidth memory." Software sees each chiplet as its own device. The two memory spaces are separate. It is drawn face down on micro-bumps, like the other chips with HBM (High Bandwidth Memory) here. Google does not describe the package. Drawn as glass.',
    k: () => [['Count', '2 per package', 'v'], ['Holds', '1 TensorCore, 2 SparseCores, 4 HBM3 controllers', 'v'], ['HBM', '96 GiB', 'v'], ['Size', '30 × 23.5 mm drawn, read off the package photo', 'a'], ['One above the other', 'the photo shows a line across the compute silicon. I read it as the gap between the two dies', 'a'], ['Face down on micro-bumps', 'drawn so. Not stated by Google', 'a'], ['Process', 'not stated in these sources', 'a']], s: [SRC.doc, SRC.pap], f: F3 },
  dS: { n: 'SerDes chiplet', t: 'The SerDes chiplet is the die that holds the links to other TPUs (Tensor Processing Units). A SerDes (serializer/deserializer) turns parallel data into a fast serial stream for a wire that leaves the chip, and turns it back at the other end. It is a third, smaller chiplet in the diagram. ICI (Inter-Chip Interconnect) is the network between TPUs. The chiplet holds the ICI block (ICR Router, 6× Link stack) and "6×112G SerDes octals + PCS". The six ICI links leave the package from here. The diagram does not say where it sits. The package photo shows a strip of silicon above the upper compute die. I read that strip as the SerDes chiplet. That is a guess.',
    k: () => [['Shown in', 'the architecture diagram, as "SerDes Chiplet"', 'v'], ['Holds', 'ICR Router, 6× Link stack, 6×112G SerDes octals + PCS', 'v'], ['Place', 'the strip above the upper die in the photo: my reading', 'a'], ['Size', '27 × 5 mm drawn', 'a']], s: [SRC.doc, SRC.pap], f: DG },
  tc: { n: 'TensorCore', t: 'A TensorCore is the main compute core of a TPU (Tensor Processing Unit). It does the dense math of a model: the matrix multiplies and the vector work around them. Every training TPU in the paper has two. On Ironwood there is one on each logic chiplet. The diagram draws five kinds of block inside: TCS, two XLUs, a VPU (vector processing unit) with its vector memory, and two MXUs (Matrix Multiply Units). A TensorCore runs wide VLIW (very long instruction word) instructions. The memory hierarchy is "compiler-controlled, unlike some other accelerators that rely on caches".',
    k: () => [['TensorCores per chip', '2, one on each chiplet', 'v'], ['MXUs per TensorCore', '2 in the diagram. The paper gives 4 per TPU', 'v'], ['Blocks inside', 'TCS, 2 XLU, VPU + Vmem, 2 MXU', 'v'], ['Shared between the two', 'only HBM, says the paper. The TPU7x page gives each chiplet its own memory space', 'v'], NOPLAN], s: [SRC.doc, SRC.pap, SRC.sys], f: DG },
  mxu: { n: 'MXU (Matrix Multiply Unit)', t: 'An MXU (Matrix Multiply Unit) is the block that multiplies matrices, which is most of the math of a neural network. It is a systolic array: a grid of multiply-accumulators, each wired to its neighbours. Operands step from cell to cell, so a matrix multiply needs no memory access while it runs. On Ironwood an MXU is 256 × 256 cells for BF16, a 16-bit number format. It can also run as 512 × 512 for FP8, an 8-bit format. Sums are kept in FP32, a 32-bit format. Ironwood adds one redundant row, the way a memory adds spare rows for yield. A self-test engine (FBIST) is built into the MXU.',
    k: () => [['Array', '256 × 256 multiply-accumulators', 'v'], ['MXUs per TPU', '4 of 256 × 256 for BF16, or 4 of 512 × 512 for FP8', 'v'], ['Redundant row', '1', 'v'], ['Inputs', 'BF16 and FP8. Accumulation in FP32', 'v'], ['Operations per cycle', 'Google\'s page says "128K" for a 256 × 256 MXU and "16K" for a 128 × 128 one. 256 × 256 is 65,536. The paper counts 32,768 for 128 × 128. The pages do not agree on how to count', 'v'], ['Numbering 1 to 4', 'mine', 'a'], ['Drawn', '16 × 16 tiles. One tile stands for 16 × 16 cells', 'a'], NOPLAN], s: [SRC.pap, SRC.sys], f: 'Jouppi et al., text and table' },
  mac: { n: 'Multiply-accumulators', t: 'A multiply-accumulator is a small circuit that multiplies two numbers and adds the product to a running sum. It is one cell of the MXU (Matrix Multiply Unit), the block that multiplies matrices. One tile here stands for 16 × 16 cells of the array. Each cell multiplies two operands, adds the product to a running sum, and hands its operands on to the next cells. Google: "TPUs contain thousands of multiply-accumulators that are directly connected to each other to form a large physical matrix."',
    k: () => [['Cells in an MXU', '65,536 (256 × 256)', 'd'], ['Cells per tile drawn', '256 (16 × 16)', 'a']], s: [SRC.sys, SRC.pap] },
  redrow: { n: 'Redundant row', t: 'The redundant row is a spare row of cells in the MXU (Matrix Multiply Unit), the block that multiplies matrices. A spare row can take the place of a row with a defect, so more chips pass the factory test. The paper: "Similar to adding redundant rows to improve memory yield and cost, Ironwood added a redundant row in the MXU." Where the row sits in the array is not stated. It is drawn at the bottom.',
    k: () => [['Count', '1 per MXU', 'v'], ['Place', 'not stated', 'a']], s: [SRC.pap] },
  vpu: { n: 'VPU + Vmem', t: 'The VPU (vector processing unit) does the math that is not a matrix multiply: activations, softmax, normalisation, quantisation. Vmem (vector memory) is its on-chip SRAM (static random-access memory). Vmem has far more bandwidth to the MXU (Matrix Multiply Unit) than HBM (High Bandwidth Memory) has. The compiler uses it as a scratchpad. A DMA (direct memory access) unit copies data between HBM and Vmem.',
    k: () => [['Vmem per TPU', '128 MiB', 'v'], ['Vmem per TensorCore', '64 MiB (128 ÷ 2)', 'd'], ['Vector registers', '16 × 256 on Ironwood', 'v'], ['ALUs per vector lane', '4 general-purpose', 'v'], ['Hardware replay', 'reruns sampled vector work in idle slots to catch silent errors', 'v'], NOPLAN], s: [SRC.pap, SRC.doc], f: DG },
  tcs: { n: 'TCS', t: 'TCS is the label on a block at the top of each TensorCore in the diagram, above the VPU (vector processing unit). A TensorCore is the main compute core of the chip. The diagram does not spell the name out. In the paper, a TensorCore\'s scalar unit fetches the VLIW (very long instruction word) instructions and hands them to the vector and matrix units.',
    k: () => [['Label', 'as in the diagram', 'v'], ['Meaning', 'not spelled out', 'a'], NOPLAN], s: [SRC.doc, SRC.pap], f: DG },
  xlu: { n: 'XLU', t: 'XLU is the label on two blocks in each TensorCore, next to the VPU (vector processing unit) and above the MXUs (Matrix Multiply Units). A TensorCore is the main compute core of the chip. The diagram does not spell the name out. The TPU v2 block diagram in the paper has a "Transpose / Permute Unit" in the same place.',
    k: () => [['Count', '2 per TensorCore', 'v'], ['Meaning', 'not spelled out', 'a'], NOPLAN], s: [SRC.doc, SRC.pap], f: DG },
  dma: { n: 'Memory and DMA Interconnect', t: 'Memory and DMA Interconnect is the band that joins everything on a logic chiplet. A DMA (direct memory access) is a transfer in which a dedicated engine copies a block of data from one memory to another. Every weight crosses this band on its way from memory to the compute. The band joins the TensorCore, the two SparseCores, the four HBM3 controllers, and the link to the other chiplet. On one chiplet it also reaches the host PCIe (PCI Express), on the other the SerDes (serializer/deserializer) chiplet. A DMA moves blocks between HBM (High Bandwidth Memory) and vector memory. The paper: a DMA to another TPU (Tensor Processing Unit) works like a DMA to local HBM.',
    k: () => [['Count', '1 per logic chiplet', 'v'], ['Joins', 'TensorCore, 2 SparseCores, 4 HBM3 Ctrl, the other chiplet', 'v'], NOPLAN], s: [SRC.doc, SRC.pap], f: DG },
  sc: { n: 'SparseCore', t: 'A SparseCore is the second kind of compute core on a TPU (Tensor Processing Unit), next to the TensorCore. It is a dataflow processor, first built for embedding tables. The paper describes a SparseCore as 16 compute tiles, each with its own HBM (High Bandwidth Memory) channel, a fetch unit, an 8-wide SIMD (single instruction, multiple data) vector unit and a flush unit. That description is taken from the TPU v4 paper. The paper does not give the numbers for Ironwood on their own. Today SparseCores also run collective operations such as AllReduce while the TensorCores do the dense work. The paper puts all SparseCores at about 5% of die area.',
    k: () => [['SparseCores per chip', '4, two on each chiplet', 'v'], ['Compute tiles per SparseCore', '16 in the paper\'s general description. Not restated for Ironwood', 'v'], ['Sparse vector memory', '2.5 MiB, same description', 'v'], ['Die area', 'about 5%, typically', 'v'], ['Ironwood against TPU v5p', '2.4 times the SparseCore performance', 'v'], NOPLAN], s: [SRC.doc, SRC.pap], f: DG },
  hbmctrl: { n: 'HBM3 Ctrl', t: 'HBM3 Ctrl is the diagram\'s label for the memory controller of one HBM3E (High Bandwidth Memory 3E) stack. A memory controller turns the reads and writes of the chip into commands for the memory, and puts them in order. The diagram draws four on each logic chiplet, each between the Memory and DMA Interconnect and one stack. Where they sit on the die is not published. Each is drawn behind the strip of the PHY (physical layer circuit), which moves the bits, on the die edge that faces its stack.',
    k: () => [['Count', '8, one for each stack', 'v'], ['Label', '"HBM3 Ctrl", as in the diagram', 'v'], ['Place and size', 'a stand-in', 'a']], s: [SRC.doc, SRC.ss], f: DG },
  pcie5: { n: 'PCIe Gen5 x16', t: 'PCIe (Peripheral Component Interconnect Express) is the standard link between a host computer and its devices. This port is the host interface: generation 5, 16 lanes. The diagram draws it on one logic chiplet only, joined to the host and to the Memory and DMA Interconnect. Four TPUs (Tensor Processing Units) share one CPU host.', k: () => [['On', 'one of the two logic chiplets. Which one is not stated', 'a'], ['TPUs per host', '4', 'v'], NOPLAN], s: [SRC.doc, SRC.pap], f: DG },
  pcie2: { n: 'PCIe Gen2 x1', t: 'This is a second, slow PCIe (Peripheral Component Interconnect Express) port in the diagram: generation 2, one lane. PCIe is the standard link between a computer and its devices. It joins the Chip Manager to "gBMC", the board management controller.', k: () => [['Label', 'as in the diagram', 'v'], NOPLAN], s: [SRC.doc], f: DG },
  cm: { n: 'Chip Manager', t: 'The Chip Manager is the block that manages the chip. The diagram colours it as "Management" and joins it to the board management controller over a slow PCIe (PCI Express) port. It sits on the chiplet that has the PCIe ports.', k: () => [['Label', 'as in the diagram', 'v'], NOPLAN], s: [SRC.doc], f: DG },
  icr: { n: 'ICR Router', t: 'The ICR Router is the router of the ICI (Inter-Chip Interconnect), the network that joins TPUs (Tensor Processing Units) to each other. A router sends each packet toward the chip that it is for. ICI joins up to 9,216 TPUs in a 3D torus, with no separate switch chips between neighbours. The paper calls it "a distributed router".',
    k: () => [['In', 'the ICI block of the SerDes chiplet', 'v'], ['Topology', '3D torus', 'v'], ['Place and size', 'a stand-in', 'a']], s: [SRC.doc, SRC.pap], f: DG },
  linkstack: { n: '6× Link stack', t: 'A link stack is a block between the router and the SerDes (serializer/deserializer) in the diagram, on the path of an ICI (Inter-Chip Interconnect) link. ICI is the network that joins TPUs (Tensor Processing Units) to each other. The diagram draws six link stacks and does not describe them. There are six ICI links, so one for each link is the likely reading.', k: () => [['Count', '6', 'v'], ['One per ICI link', 'my reading', 'a'], ['Place and size', 'a stand-in', 'a']], s: [SRC.doc], f: DG },
  serdes: { n: 'SerDes octal', t: 'A SerDes (serializer/deserializer) turns parallel data into a fast serial stream for a wire that leaves the chip, and turns it back at the other end. An octal is a group of eight lanes. The diagram: "6×112G SerDes octals + PCS". PCS is the standard short form of physical coding sublayer. Six octals and six ICI (Inter-Chip Interconnect) links: one octal per link is my reading, the diagram does not say so. Each link carries 200 GB/s counting both directions.',
    k: () => [['Octals', '6', 'v'], ['Lane rate', '112G', 'v'], ['One octal per ICI link', 'my reading. 8 × 112 Gbit/s is 112 GB/s, enough for 100 GB/s each way', 'a'], ['Per ICI link', '100 GB/s each way, 200 GB/s in both directions', 'v'], ['Per chip', '1,200 GB/s in both directions', 'v'], ['Place and size', 'a stand-in', 'a']], s: [SRC.doc, SRC.pap], f: DG },
  d2d: { n: 'Die-to-die link', t: 'The die-to-die (D2D) link joins the two logic chiplets of Ironwood. It lets the two halves of the chip pass data inside the package. Google: a "die-to-die (D2D) interface that is six times faster than a 1D inter-chip interconnect (ICI) link". The diagram draws it between the two Memory and DMA Interconnect bands. Drawn as token wires across the gap.',
    k: () => [['Speed', '6× one ICI link', 'v'], ['Width and place', 'tokens', 'a']], s: [SRC.doc], f: DG },
  slink: { n: 'Link to the SerDes chiplet', t: 'This link joins a logic chiplet to the SerDes (serializer/deserializer) chiplet, where the links to other TPUs (Tensor Processing Units) leave the package. The diagram draws one arrow from the Memory and DMA Interconnect of one logic chiplet to the ICI (Inter-Chip Interconnect) block on the SerDes chiplet. Drawn as token wires. Which logic chiplet it is, and where the wires run, is not stated.',
    k: () => [['Shown in', 'the architecture diagram', 'v'], ['Width and place', 'tokens', 'a']], s: [SRC.doc], f: DG },
  edge: { n: 'How a stack connects', t: 'This view shows how one HBM3E (High Bandwidth Memory 3E) stack joins a logic chiplet. It is the path that every weight takes from memory to the compute units. Follow one byte. It leaves the HBM3E stack through the PHY (physical layer circuit) on its base die and crosses on wires in the package. It arrives at the edge of a logic chiplet, at an HBM3 controller. The band named Memory and DMA Interconnect carries it on. A DMA (direct memory access) engine copies it into vector memory, and the MXU (Matrix Multiply Unit) reads its operands from there. No cache sits in between. The compiler decides what moves when.',
    k: () => [['Data wires per stack', '1,024 (HBM3E)', 'v'], ['Per stack', '24 GiB (192 ÷ 8), about 0.92 TB/s (7.37 ÷ 8)', 'd'], ['Implied pin speed', 'about 7.2 Gbps (0.92 TB/s × 8 ÷ 1,024)', 'd'], ['Stack footprint', '11 × 11 mm (SK hynix slide 5)', 'v'], ['Gap to the die', '1 mm drawn', 'a']], s: [SRC.doc, SRC.pap, SRC.sk], f: DG },
  stack: { n: 'HBM3E stack', t: 'An HBM3E stack is a pile of memory dies on a base die. HBM3E is the extended third generation of High Bandwidth Memory. The stack holds the weights of the model inside the package. This is one of eight HBM3E stacks, four down each side of the compute dies. The diagram labels them "8-hi". Drawn as one clear block on its base die. Google does not name the HBM vendor.',
    k: () => [['Stacks', '8', 'v'], ['Dies', '8-high', 'v'], ['Per stack', '24 GiB (192 ÷ 8)', 'd'], ['Footprint', '11 × 11 mm (SK hynix slide 5)', 'v'], ['Place', 'four on each side, as in the package photo', 'v']], s: [SRC.doc, SRC.pap, SRC.sk], f: F3 }
};
parts.dB = parts.dA;

const facts = [
  ['Package contents', '2 compute dies, 8 HBM3E stacks on the left and right of them', 'v', PAP + ', Fig. 3 caption: "8 for Ironwood. Ironwood uses two compute dies per package"'],
  ['Chiplets', '2 logic chiplets and 1 SerDes chiplet in one chip package', 'v', DIA + ' (key: Logic Chiplet, SerDes Chiplet, Chip Package)'],
  ['Per logic chiplet', '1 TensorCore, 2 SparseCores, 96 GiB of HBM', 'v', DOC + ', "Dual-chiplet architecture"'],
  ['HBM', '192 GiB per chip, HBM3E, 8 stacks, 8-high', 'v', PAP + ' (table) and ' + DIA + ' ("8-hi", "HBM3E Stack")'],
  ['HBM bandwidth', 'about 7.37 TB/s (text), 7,380 GB/s (table), 7,300 GB/s (paper)', 'v', DOC + ', ' + PAP],
  ['Per stack', '24 GiB and about 0.92 TB/s', 'd', '192 GiB ÷ 8 and 7.37 TB/s ÷ 8'],
  ['Implied pin speed', 'about 7.2 Gbps', 'd', '0.92 TB/s × 8 ÷ 1,024 IO. SK hynix lists 8 Gbps for HBM3E (' + A(SK, 'SK hynix slide 5') + ')'],
  ['Peak compute per chip', '2,307 TFLOPS BF16, 4,614 TFLOPS FP8', 'v', DOC + ', ' + PAP],
  ['MXUs', '4 per TPU: 256 × 256 for BF16, or 512 × 512 for FP8. Two in each TensorCore', 'v', PAP + ' (table), ' + DIA],
  ['MXU cell', '256 × 256 multiply-accumulators in a systolic array. Accumulation in FP32', 'v', SYS],
  ['MXU operations per cycle', '"128K" for 256 × 256, "16K" for 128 × 128 (docs). 32,768 for 128 × 128 (paper)', 'v', SYS + ' and ' + PAP + '. 256 × 256 is 65,536 cells and 128 × 128 is 16,384. The docs count one operation per cell for the small array and two for the large one. The paper counts two. Not settled here'],
  ['MXU redundant row', '1', 'v', PAP],
  ['MXU drawing', '16 × 16 tiles, each for 16 × 16 cells. Redundant row at the bottom', 'a', 'A token. 65,536 cells are too many to draw'],
  ['TensorCore blocks', 'TCS, 2 XLU, VPU + Vmem, 2 MXU', 'v', DIA],
  ['TCS and XLU', 'names not spelled out', 'a', DIA + ' prints the short names only'],
  ['Vmem', '128 MiB per TPU, 64 MiB per TensorCore', 'd', PAP + ' (table: 128 MiB). 128 ÷ 2'],
  ['VPU', '4 general-purpose ALUs per lane, 16 × 256 vector registers, hardware replay unit', 'v', PAP],
  ['SparseCores', '4 per chip, typically about 5% of die area', 'v', DOC + ', ' + PAP],
  ['SparseCore contents', '16 compute tiles, 2.5 MiB of sparse vector memory', 'v', PAP + ', in its description of the TPU architecture, which it says is derived from the TPU v4 paper. It is not restated for Ironwood. The same paper says SparseCores "became more general purpose" over the generations'],
  ['HBM3 controllers', '4 on each logic chiplet', 'v', DIA],
  ['Host and management', 'PCIe Gen5 x16, PCIe Gen2 x1 and Chip Manager on one logic chiplet', 'v', DIA],
  ['SerDes chiplet', 'ICI (ICR Router, 6× Link stack), 6×112G SerDes octals + PCS', 'v', DIA],
  ['One link stack and one octal per ICI link', 'assumed', 'a', 'Six of each and six ICI links. ' + DIA + ' does not say how they pair. 8 lanes × 112 Gbit/s = 896 Gbit/s = 112 GB/s, which fits the 100 GB/s per link per direction of ' + PAP],
  ['Die-to-die link', '6× the speed of one ICI link', 'v', DOC],
  ['ICI', '6 links per chip, 200 GB/s each in both directions, 1,200 GB/s per chip, 3D torus', 'v', DOC + ', ' + PAP],
  ['Pod', '9,216 chips, 1.77 PB of HBM, liquid cooled', 'v', DOC + ', ' + PAP],
  ['Die floor plan', 'blocks placed after the architecture diagram', 'a', 'Google has not published a floor plan. Every block place and size on the dies is a stand-in'],
  ['Die sizes', 'logic chiplets 30 × 23.5 mm, SerDes chiplet 27 × 5 mm', 'a', 'Read off the package photo in ' + PAP + ', Fig. 3, with an 11 mm HBM3E stack (' + A(SK, 'SK hynix slide 5') + ') as the ruler. The photo is small and tilted'],
  ['Dies one above the other', 'two compute dies in a column, stacks on both sides', 'a', 'The photo shows one line across the compute silicon. The caption gives two compute dies and stacks left and right'],
  ['SerDes chiplet place', 'above the upper compute die', 'a', 'My reading of a strip in the photo. Google does not say where the chiplet sits. Two smaller pieces at the top corners of the photo are not drawn: I cannot tell what they are'],
  ['Which chiplet has the host ports, which joins the SerDes chiplet', 'lower and upper, drawn', 'a', 'Not stated'],
  ['HBM3 Ctrl place', 'behind the PHY strip on the edge that faces the stack', 'a', 'Not published. After the generic layout on ' + A(SS, 'Samsung slide 13')],
  ['Package technology, interposer, substrate size', 'an interposer drawn; substrate 76 × 76 mm drawn', 'a', 'Not stated in these sources. The label on the model says "type not stated"'],
  ['Dies face down on micro-bumps', 'drawn', 'a', 'Not stated by Google. Drawn like the other HBM packages here'],
  ['MXU numbering', '1 to 4', 'a', 'Mine. Google numbers the chiplets 0 and 1 (JAX device coordinate) and does not number the MXUs']
];

export default {
  id: 'ironwood', name: 'TPU7x (Ironwood)', short: 'Ironwood', vendor: 'Google', year: 2025,
  blurb: 'Two logic chiplets, a SerDes chiplet, eight HBM3E stacks. Systolic arrays.',
  gens: ['hbm3e8'], genNote: 'Ironwood has eight 8-high HBM3E stacks, 24 GiB each (192 ÷ 8).',
  parts, facts, sources: SRC,
  genOver: { hbm3e8: { nSt: 'v', cap: '24 GiB (192 GiB ÷ 8)', capSt: 'd', pin: 'about 7.2 Gbps implied (7.37 TB/s ÷ 8 × 8 ÷ 1,024). SK hynix lists 8 Gbps', pinSt: 'd' } },
  hatchNote: 'block places on the dies: a stand-in after Google\'s diagram',
  phyxNote: ['On Ironwood', 'the diagram has an "HBM3 Ctrl" for each stack. It does not show a PHY', 'a'],
  interpNote: ['On Ironwood', 'these sources do not name the package technology', 'a'],
  nameOf(key, b) {
    if (key === 'interp') return 'Interposer (type not stated)';
    if (/^s\d$/.test(key)) return 'HBM3E stack ' + key[1];
    if (key === 'dA' || key === 'dB') return 'Logic chiplet ' + (key === 'dA' ? 0 : 1);
    if (!b) return;
    if (b.part === 'tc') return 'TensorCore, chiplet ' + b.n;
    if (b.part === 'mxu') return 'MXU ' + b.n;
    if (b.part === 'sc') return 'SparseCore ' + b.n;
    if (b.part === 'edge') return 'HBM edge, stack ' + b.n;
    if (b.part === 'hbmctrl') return 'HBM3 Ctrl, stack ' + b.n;
    if (b.part === 'serdes') return 'SerDes octal ' + b.n;
    if (b.part === 'mac') return 'Cells, tile ' + (b.r + 1) + ' × ' + (b.c + 1);
  },
  crumb(key, b) { if (!b) return; if (b.part === 'tc') return 'TensorCore ' + b.n; if (b.part === 'mxu') return 'MXU ' + b.n; if (b.part === 'edge') return 'HBM edge ' + b.n; },
  start: 'plan', // open on the floor plan
  order: ['pkg', 'plan', 'tc', 'mxu', 'edge', 'stack'],
  stops: {
    pkg: { name: 'Package', kind: 'iso', part: 'pkg', rect: grow(all, 3), h: 3, labels: ['pk'] },
    plan: { name: 'Chiplets, top view', parent: 'pkg', kind: 'top', focus: 'plan', part: 'plan', labels: [], margin: 1.2 },
    tc: { name: 'TensorCore', parent: 'plan', kind: 'top', multi: true, part: 'tc', margin: 1.2, labels: [] },
    mxu: { name: 'MXU', parent: 'tc', kind: 'top', multi: true, part: 'mxu', margin: 1.25, labels: [], detail: true },
    edge: { name: 'HBM edge', parent: 'plan', kind: 'top', multi: true, part: 'edge', margin: 1.12, labels: ['phy'] },
    stack: { name: 'HBM stack', parent: 'pkg', scene: 'stack' }
  },
  geometry() {
    return {
      packages: [{ sub: { w: 76, d: 76 }, interp: { w: all.w + 3, d: all.d + 3 }, cz: all.cz, zc: stacks[1].cz }],
      dies: [
        { key: 'dA', part: 'dA', color: C.die, cx: 0, cz: ZA + D / 2, w: W, d: D, h: 0.78, up: 'plan', zc: stacks[1].cz, lab: [8, ZA + 2] },
        { key: 'dB', part: 'dB', color: C.die, cx: 0, cz: ZB + D / 2, w: W, d: D, h: 0.78, up: 'plan' },
        { key: 'dS', part: 'dS', color: C.io, cx: 0, cz: ZS + SDp / 2, w: SW, d: SDp, h: 0.78, up: 'plan', lab: [-8, ZS + 2] }
      ],
      blocks, stacks, tokens,
      labels: [['interp', 20, 0, all.cz - all.d / 2 - 1], ['sub', 34, -0.18, all.cz + 34]],
      cut: { axis: 'z', c: stacks[1].cz, from: 40, txt: 'Section through two HBM3E stacks and the upper logic chiplet. The PHYs are on the bottom faces' }
    };
  },
  detail: b => (b.part === 'mxu' ? mxuDetail(b) : null),
  legend: [['tensor', 'MXU'], ['fp', 'VPU + Vmem'], ['reg', 'XLU'], ['sched', 'TCS'], ['mc', 'Memory and DMA, HBM3 Ctrl'], ['phy', 'PHY and wires'], ['cu', 'SparseCore'], ['host', 'PCIe Gen5'], ['mem', 'Chip Manager'], ['net', 'ICR Router, die-to-die link'], ['link', 'Link stack, link to the SerDes chiplet'], ['tpc', 'TensorCore, cells of an MXU (tiles)'], ['iod', 'SerDes octal'], ['dram', 'HBM3E stack']],
  notes: [
    '<b>There is no published floor plan.</b> Google\'s architecture diagram says which blocks each chiplet has and how many. Where they sit on the silicon is not published. The layout follows the diagram and is a stand-in.',
    '<b>Sizes come from one small photo.</b> The paper shows the package without dimensions. Die sizes are read off it, with an 11 mm HBM3E stack as the ruler. All are approximate.',
    '<b>The SerDes chiplet is placed by guess.</b> The diagram names it. The photo shows a strip above the upper die. Putting the one on the other is my reading. The photo also shows two small pieces beside that strip, at the top corners. They are not drawn, because nothing says what they are.',
    '<b>Short names stay short.</b> The diagram prints TCS and XLU without spelling them out. So does this page.',
    '<b>An MXU is 65,536 cells.</b> It is drawn as 16 × 16 tiles. One tile stands for 16 × 16 cells.'
  ],
  tour: [
    { stop: 'stack', title: 'The stack', text: 'Ironwood has eight 8-high HBM3E (High Bandwidth Memory 3E) stacks, 192 GiB in total. Each logic chiplet has four of them, 96 GiB.', ex: 1 },
    { stop: 'stack', sel: 'phy', title: 'The PHY on the base die', text: 'All bits leave through the base die. Its PHY (physical layer circuit) is on the bottom face, on the side toward the compute die.', ex: 1, layer: 'base' },
    { stop: 'stack', sel: 'wires', title: 'Wires in the package', text: 'The wires run under the gap between stack and die. Ironwood moves about 7.37 TB/s over eight stacks, about 0.92 TB/s each.', ex: 0, cut: 'phy' },
    { stop: 'stack', sel: 'phyx', title: 'The PHY on the compute die', text: 'The matching PHY is at the edge of the logic chiplet. Google\'s diagram does not show it. It shows the controller behind it.', ex: 0, cut: 'phy' },
    { stop: 'edge', focus: 'edge:s1', sel: 'hc1', title: 'The HBM3 controller', text: 'Now from above. Google\'s diagram has one "HBM3 Ctrl" for each stack, four on each logic chiplet. Its place on the die is a stand-in.' },
    { stop: 'plan', sel: 'part:dma', title: 'Memory and DMA Interconnect', text: 'Every controller joins this band. So do the TensorCore and the SparseCores. There is no shared cache. A DMA (direct memory access) copies a block from HBM when the compiler says so.' },
    { stop: 'tc', focus: 'dA.tc', sel: 'dA.tc.vpu', title: 'Vector memory', text: 'The DMA lands the block in Vmem (vector memory), on-chip SRAM (static random-access memory) next to the VPU (vector processing unit). Vmem has far more bandwidth to the MXU (Matrix Multiply Unit) than HBM has. A TensorCore has 64 MiB of it (128 ÷ 2).' },
    { stop: 'mxu', focus: 'dA.tc.mxu0', title: 'The systolic array', text: 'Last hop. Operands enter the MXU at the edge and step from cell to cell. 256 × 256 cells multiply and add at once. No memory access is needed while the multiply runs.' }
  ]
};
