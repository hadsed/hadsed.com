// NVIDIA GB200: a Grace CPU and two Blackwell GPUs. Each GPU is two dies and eight HBM3E stacks.
// Facts: NVIDIA Blackwell architecture page, GB200 NVL72 page, Blackwell Ultra blog (Fig. 1 floor plan, Fig. 2 SM, Fig. 7 superchip render).
// The floor plan is NVIDIA's figure of Blackwell Ultra. Blackwell is assumed to be laid out the same way.
import { C, box } from '../engine.js';
import { URL, A, sp } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const { NV, NVL, NVU, SK, SS } = URL;
const UB = A(NVU, 'Blackwell Ultra blog');
const SRC = { ultra: ['NVIDIA Blackwell Ultra blog', NVU], bw: ['NVIDIA Blackwell architecture page', NV], nvl: ['NVIDIA GB200 NVL72 page', NVL], sk: ['SK hynix, Hot Chips 2026', SK], ss: ['Samsung, Hot Chips 2026', SS] };

/* ---------- Geometry (mm). Each die 26 wide by 33 tall (the reticle field), seam vertical, as Fig. 1 is drawn. ---------- */
const DW = 26, DD = 33, SEAM = 0.6, SD = 11, GAP = 1.0, PZ = 44;      // PZ: packages sit at z = -PZ and +PZ on the board
const dies = [], blocks = [], stacks = [], tokens = [];
const GX = 84;                                                        // Grace, to the right of the GPUs (schematic)
let pkgRect = {};

function gpu(P, oz, lead) {
  const pk = P + '.pkg', dk = P + '.dies';
  const lx0 = -SEAM / 2 - DW, rx0 = SEAM / 2, z0 = oz - DD / 2;
  const LL = (x, z, w, d) => R(lx0 + x, z0 + z, w, d), RR = (x, z, w, d) => R(rx0 + x, z0 + z, w, d);
  dies.push({ key: P + '.dL', part: 'bw', color: C.die, cx: lx0 + DW / 2, cz: oz, w: DW, d: DD, h: 0.78, up: dk, xc: lx0 + 8.1, lab: lead ? [lx0 + 20, oz - 11] : null });
  dies.push({ key: P + '.dR', part: 'bw', color: C.die, cx: rx0 + DW / 2, cz: oz, w: DW, d: DD, h: 0.78, up: dk });
  const add = (id, part, color, die, r, label, o) => blocks.push(Object.assign({ key: P + '.' + id, part, color, label, die: P + '.' + die, parent: dk, depth: 0 }, r, o || {}));
  // Stacks: one for each HBM CTRL block, on the two short edges of each die.
  const sites = [['dL', 8.1, 8.4], ['dL', 19.8, 9.4], ['dR', 6.2, 9.4], ['dR', 18.25, 8.5]];   // die, centre x and width of each HBM CTRL block
  const mine = [];
  for (const top of [true, false]) sites.forEach(([die, x, w], i) => {
    const n = (top ? 0 : 4) + i + 1, cx = (die === 'dL' ? lx0 : rx0) + x;
    const s = { key: P + '.s' + n, n, die: P + '.' + die, cx, cz: oz + (top ? -1 : 1) * (DD / 2 + GAP + SD / 2), face: top ? 'z+' : 'z-', on: true, gen: 'hbm3e8', parent: dk, xc: lead && n === 5 ? cx : undefined };
    stacks.push(s); mine.push(s);
    const Lf = die === 'dL' ? LL : RR;
    add('mc' + n, 'mc', C.mc, die, Lf(x - w / 2, top ? 1.6 : 30.0, w, 1.4), ['HBM CTRL', 'CTRL'], { parent: 'edge:' + s.key, n });
  });
  // Left die
  add('pcie', 'pcie', C.host, 'dL', LL(0.8, 0.5, 3.0, 4.5), ['PCIe Gen 6', 'PCIe']);
  add('nvl', 'nvlink', C.link, 'dL', LL(0.8, 5.1, 4.2, 25.9), ['NVLink', 'NVL']);
  add('hbiL', 'hbi', C.net, 'dL', LL(24.7, 0.5, 1.0, 32.0), ['NV-HBI'], { dark: 1 });
  add('gigaL', 'giga', C.sched, 'dL', LL(5.2, 15.2, 17.3, 2.4), ['GigaThread engine with MIG control', 'GigaThread engine', 'GigaThread'], { dark: 1 });
  add('decL', 'nvdec', 0xc77a2a, 'dL', LL(22.6, 15.2, 1.9, 2.4), ['NVDEC', 'DEC'], { dark: 1 });
  // Right die
  add('hbiR', 'hbi', C.net, 'dR', RR(0.3, 0.5, 1.0, 32.0), ['NV-HBI'], { dark: 1 });
  add('c2c', 'c2c', 0x1a9e8f, 'dR', RR(21.2, 1.7, 4.4, 25.7), ['NVLink-C2C', 'C2C']);
  add('decR', 'nvdec', 0xc77a2a, 'dR', RR(1.5, 15.2, 1.9, 2.4), ['NVDEC', 'DEC'], { dark: 1 });
  add('gigaR', 'giga', C.sched, 'dR', RR(3.5, 15.2, 17.3, 2.4), ['GigaThread engine with MIG control', 'GigaThread engine', 'GigaThread'], { dark: 1 });
  // GPCs and L2: two GPCs with an L2 block between them, above and below the GigaThread bar, on each die.
  let g = 0;
  [['dL', LL, 5.2, 12.4, 17.4], ['dR', RR, 1.5, 8.7, 13.7]].forEach(([die, Lf, xa, xl, xb]) => [[3.1, 11.8], [17.9, 11.9]].forEach(([z, d], row) => {
    const q = (die === 'dL' ? 0 : 2) + row;
    add('g' + (++g), 'gpc', C.gpc, die, Lf(xa, z, 7.1, d), ['Graphics processor cluster (GPC)', 'GPC'], { stop: 'gpc', n: g });
    add('l2' + q, 'l2', C.l2, die, Lf(xl, z, 4.9, d), ['L2 cache', 'L2'], { dark: 1, n: q + 1 });
    add('g' + (++g), 'gpc', C.gpc, die, Lf(xb, z, 7.1, d), ['Graphics processor cluster (GPC)', 'GPC'], { stop: 'gpc', n: g });
  }));
  // NV-HBI across the seam: token links in the interposer (route not published)
  const hb = []; for (let i = 0; i < 15; i++) hb.push(R(-SEAM / 2 - 1.2, z0 + 3 + i * (DD - 6) / 14 - 0.07, SEAM + 2.4, 0.14));
  tokens.push({ key: P + '.hbix', part: 'hbi', at: 'rdl', color: C.net, rects: hb, up: dk });
  const diesRect = union(R(lx0, z0, 2 * DW + SEAM, DD), ...mine.map(s => R(s.cx - SD / 2, s.cz - SD / 2, SD, SD)));
  blocks.unshift(Object.assign({ key: dk, part: 'dies', nomesh: true, stop: 'dies', parent: pk, depth: 0, P }, grow(diesRect, 0.5)));
  blocks.unshift(Object.assign({ key: pk, part: 'pkg', nomesh: true, stop: 'pkg', depth: 0, P }, grow(diesRect, 4)));
  pkgRect[P] = diesRect;
  return diesRect;
}
const rA = gpu('A', -PZ, true), rB = gpu('B', PZ, false);
const boardRect = R(-52, -92, 172, 184);

// The board, Grace and its LPDDR5X: a schematic after NVIDIA's superchip render (Blackwell Ultra blog, Fig. 7), turned a quarter turn.
function board({ root, upOf }) {
  const yB = sp(-0.1 - 0.08 - 0.5);
  box(root, 'board', C.board, boardRect.w, sp(0.4), boardRect.d, boardRect.cx, yB - sp(0.4), boardRect.cz, { roughness: 0.8 });
  box(root, 'sub', C.sub, 48, sp(0.5), 48, GX, yB, 0);
  box(root, 'grace', C.cpu, 18, sp(0.78), 22, GX, yB + sp(0.5), 0);
  for (const s of [-1, 1]) for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) box(root, 'lpddr', C.lp, 10.5, sp(0.6), 11, GX + (c - 1.5) * 12.5, yB, s * (34 + r * 13));
}

const F1 = 'NVIDIA Blackwell Ultra blog, Fig. 1', F7 = 'NVIDIA Blackwell Ultra blog, Fig. 7';
const parts = {
  board: { n: 'GB200 superchip', t: 'The GB200 superchip is one board that carries one Grace CPU and two Blackwell GPUs. Superchip is NVIDIA\'s name for such a board. The GPUs run the model, and the CPU is their host. The layout is a schematic after NVIDIA\'s render of the Grace Blackwell Ultra superchip, turned a quarter turn so that each GPU reads like NVIDIA\'s floor plan. The two dies of each GPU line up toward Grace, and the HBM (High Bandwidth Memory) stacks sit on the other two sides. A GB200 NVL72 rack has 36 Grace CPUs and 72 GPUs, so 36 of these.',
    k: () => [['Parts', '1 Grace CPU, 2 Blackwell GPUs', 'v'], ['HBM3E', '372 GB, 16 TB/s', 'v'], ['NVLink', '3.6 TB/s', 'v'], ['Superchips per NVL72 rack', '36', 'd'], ['Board layout', 'schematic', 'a']], s: [SRC.nvl, SRC.ultra], f: F7 },
  pkg: { n: 'Blackwell GPU package', t: 'A Blackwell GPU package is one complete GPU: the compute dies and their memory on one carrier. Two large dies sit side by side on an interposer and act as a single GPU. An interposer is a slab that carries the wires between them. Eight HBM3E (High Bandwidth Memory 3E) stacks hold the weights of the model. They sit along the short edges of the dies, four on each side of the die pair.',
    k: () => [['Dies', '2, "reticle-limited"', 'v'], ['Transistors', '208 billion', 'v'], ['Process', 'TSMC 4NP', 'v'], ['HBM3E', 'up to 192 GB, 8 TB/s', 'v'], ['On GB200', '186 GB per GPU (372 ÷ 2)', 'd'], ['Stacks', '8', 'd'], ['Max power', 'up to 1,200 W', 'v']], s: [SRC.bw, SRC.ultra, SRC.nvl] },
  dies: { n: 'Dies, from above', t: 'This view shows the two dies of one Blackwell GPU from above, with their floor plan. A floor plan is a map of where each block of circuits sits on the silicon. It is NVIDIA\'s Fig. 1 floor plan of Blackwell Ultra, redrawn. NVIDIA drew the labels over a die photo, so the places of the blocks are NVIDIA\'s. Each die has four GPCs (Graphics Processing Clusters) with L2 (level 2) cache between them, a GigaThread bar across the middle, and HBM CTRL blocks (the memory controllers for the High Bandwidth Memory) on its two short edges. The left die has PCIe (PCI Express, the host link) and NVLink (NVIDIA\'s GPU-to-GPU link) on its outer edge. The right die has NVLink-C2C (chip-to-chip), the link to the CPU. The strips of NV-HBI (NVIDIA High-Bandwidth Interface), the die-to-die link, face each other across the seam. I assume Blackwell is laid out like Blackwell Ultra.',
    k: () => [['Die size', '26 × 33 mm drawn (the reticle field)', 'a'], ['Block places', 'read off Fig. 1', 'v'], ['Blackwell same as Ultra', 'assumed', 'a'], ['Stack on each HBM CTRL block', 'Fig. 1 has 8 blocks; Fig. 7 shows four stacks on each side', 'd']], s: [SRC.ultra, SRC.bw], f: F1 },
  bw: { n: 'Blackwell GPU die', t: 'A Blackwell GPU die is one piece of silicon that holds half of the compute of a Blackwell GPU. A GPU has two of them, joined so that they act as one. NVIDIA calls them reticle-limited: each is as large as one exposure of the lithography tool allows. It sits face down on micro-bumps. Drawn as glass so the floor plan on its bottom face shows.',
    k: () => [['Size', '26 × 33 mm drawn', 'a'], ['Transistors, both dies', '208 billion', 'v'], ['Process', 'TSMC 4NP', 'v']], s: [SRC.bw, SRC.ss] },
  gpc: { n: 'GPC (Graphics Processing Cluster)', t: 'A GPC (Graphics Processing Cluster) is a large block of compute on the die. It is a group of SMs (Streaming Multiprocessors) that sit close together. An SM is the unit that runs CUDA threads, so the math of a model runs inside the GPCs. CUDA is NVIDIA\'s platform for programs that run on a GPU. Fig. 1 marks eight GPCs, four on each die. NVIDIA does not show the inside of a Blackwell GPC, so nothing is drawn inside. An SM has four partitions, each with a scheduler, a register file, CUDA cores and tensor cores. The H100 chip in this explorer shows one in full. NVIDIA\'s Fig. 2 draws the Blackwell Ultra SM: next to the H100 SM it adds 64 KB of tensor memory (TMEM) in each partition, and its tensor cores are fifth generation.',
    k: () => [['GPCs', '8, four on each die', 'v'], ['SMs on Blackwell Ultra', 'up to 160, so 20 per GPC', 'd'], ['SMs on Blackwell (GB200)', 'not stated in these sources', 'a'], ['Per SM (Ultra)', '128 CUDA cores, 4 tensor cores, 256 KB TMEM', 'v'], ['Inside a GPC', 'not shown by NVIDIA; not drawn', 'a']], s: [SRC.ultra], f: F1 + ' and Fig. 2' },
  l2: { n: 'L2 cache', t: 'The L2 (level 2) cache is a memory on the die that keeps recently used data close to the compute units. It is the last cache on the die. A read that finds its data here does not go out to HBM (High Bandwidth Memory). Fig. 1 marks four L2 blocks, each between two GPCs (Graphics Processing Clusters). NVIDIA says the two dies share the L2 cache "with fully coherent memory accesses", so an SM (Streaming Multiprocessor, the unit that runs threads) on one die can use data cached on the other. That traffic crosses NV-HBI (NVIDIA High-Bandwidth Interface), the link between the two dies.',
    k: () => [['Blocks in Fig. 1', '4, two on each die', 'v'], ['Size', 'not stated in these sources', 'a']], s: [SRC.ultra], f: F1 },
  mc: { n: 'HBM CTRL (memory controllers)', t: 'HBM CTRL is NVIDIA\'s label for the memory controllers of one HBM (High Bandwidth Memory) stack. A memory controller turns the reads and writes of the chip into commands for the memory, and puts them in order. Fig. 1 marks eight HBM CTRL blocks, two on each short edge of each die. Each faces one HBM3E stack. Blackwell Ultra has sixteen 512-bit controllers, so each block holds two. NVIDIA draws one block that reaches the die edge. Here the outer part is drawn as the PHY (physical layer circuit), which moves the bits, and the rest as the controllers.',
    k: () => [['Blocks in Fig. 1', '8', 'v'], ['Controllers (Ultra)', '16 × 512-bit, 8,192 bits', 'v'], ['Per block', '2 controllers (16 ÷ 8)', 'd'], ['Split into PHY and controller', 'mine', 'a']], s: [SRC.ultra], f: F1 },
  edge: { n: 'How a stack connects', t: 'This view shows how one HBM3E (High Bandwidth Memory 3E) stack joins a die. It is the path that every weight takes from memory to the compute units. Follow one byte. It leaves the stack through the PHY (physical layer circuit) on the bottom face of its base die and crosses on wires in the interposer. It arrives under the short edge of a Blackwell die, at the HBM CTRL block that faces the stack. From there it goes to an L2 (level 2) block and on to an SM (Streaming Multiprocessor) in a GPC (Graphics Processing Cluster). If the SM is on the other die, the data crosses the seam on NV-HBI (NVIDIA High-Bandwidth Interface).',
    k: () => [['Data wires per stack', '1,024', 'v'], ['Per stack', '1 TB/s (8 TB/s ÷ 8), 24 GB (192 GB ÷ 8)', 'd'], ['Stack type', 'HBM3E, 11 × 11 mm', 'v'], ['Die PHY', 'not drawn by NVIDIA; a 1.2 mm strip here', 'a']], s: [SRC.ultra, SRC.sk, SRC.ss], f: F1 },
  stack: { n: 'HBM3E stack', t: 'An HBM3E stack is a pile of memory dies on a base die. HBM3E is the extended third generation of High Bandwidth Memory. The stack holds the weights of the model right beside the GPU dies. This is one of eight HBM3E stacks of this GPU. It is drawn as one clear block on its base die. Its PHY (physical layer circuit) is the glow strip on the bottom face, on the side toward the die. Open the stack view to see inside it.',
    k: () => [['Type', 'HBM3E, 11 × 11 mm', 'v'], ['Per stack', '24 GB (192 ÷ 8)', 'd'], ['Blackwell Ultra', 'eight 12-high stacks, 288 GB', 'v'], ['Height', '720 µm drawn', 'a']], s: [SRC.ultra, SRC.sk] },
  hbi: { n: 'NV-HBI (die-to-die link)', t: 'NV-HBI (NVIDIA High-Bandwidth Interface) is the link between the two dies of one Blackwell GPU. It carries 10 TB/s and makes the two dies act as one GPU. Fig. 1 draws an NV-HBI strip down the seam edge of each die. NVIDIA does not show how it crosses between the dies. The lines in the interposer are my drawing.',
    k: () => [['Bandwidth', '10 TB/s', 'v'], ['Place', 'the seam edge of each die, as in Fig. 1', 'v'], ['Route across the seam', 'not published', 'a']], s: [SRC.bw, SRC.ultra], f: F1 },
  c2c: { n: 'NVLink-C2C', t: 'NVLink-C2C (chip-to-chip) is the link between a GPU and the Grace CPU. Plain NVLink is NVIDIA\'s GPU-to-GPU link, and this version joins two different chips. Fig. 1 puts it on the outer long edge of the right die. On the board it is drawn on the die nearer to Grace. The real route through package and board is not published.',
    k: () => [['Bandwidth', '900 GB/s per GPU', 'v'], ['Kind', 'coherent CPU-GPU interface', 'v'], ['Route', 'not drawn', 'a']], s: [SRC.ultra, SRC.bw, SRC.nvl], f: F1 },
  nvlink: { n: 'NVLink', t: 'NVLink is NVIDIA\'s GPU-to-GPU link. Here it runs from the GPU to the NVLink switch, which joins the GPUs of a rack. Fig. 1 puts it along the outer long edge of the left die. Blackwell has 18 fifth-generation links.',
    k: () => [['Links', '18 × 100 GB/s', 'v'], ['Per GPU', '1.8 TB/s', 'v'], ['Place', 'as in Fig. 1', 'v']], s: [SRC.ultra], f: F1 },
  pcie: { n: 'PCIe Gen 6', t: 'PCIe (Peripheral Component Interconnect Express) is the standard link between a host computer and its devices. On this GPU it is the host interface, generation 6. Fig. 1 puts it in the top-left corner of the left die.',
    k: () => [['Width', 'x16, Gen 6', 'v'], ['Bandwidth', '256 GB/s', 'v']], s: [SRC.ultra], f: F1 },
  giga: { n: 'GigaThread engine with MIG control', t: 'The GigaThread engine is the work scheduler of the GPU. It decides which work goes to which SM (Streaming Multiprocessor), the unit that runs threads. NVIDIA: a "work scheduler providing improved context switching performance and optimized workload distribution" across the SMs. Fig. 1 draws one bar across the middle of each die. MIG (Multi-Instance GPU) splits one GPU into isolated instances.',
    k: () => [['Place', 'across the middle of each die, as in Fig. 1', 'v']], s: [SRC.ultra], f: F1 },
  nvdec: { n: 'NVDEC', t: 'NVDEC (NVIDIA Video Decoder) is the hardware video decoder of the GPU. It turns compressed video into frames. NVIDIA: NVDEC and NVJPEG (NVIDIA JPEG Decoder) "are specialized fixed-function hardware units" for image and video. Fig. 1 marks one small block on each die, at the seam end of the GigaThread bar.',
    k: () => [['Codecs', 'AV1, HEVC, H.264', 'v'], ['Place', 'as in Fig. 1', 'v']], s: [SRC.ultra], f: F1 },
  grace: { n: 'Grace CPU', t: 'Grace is NVIDIA\'s CPU, built on the Arm architecture. On the superchip it is the host of the two GPUs. It has its own LPDDR5X memory, a low-power type of DRAM (dynamic random-access memory), and links to both GPUs over NVLink-C2C (chip-to-chip). Size and place are schematic.',
    k: () => [['Cores', '72 Arm Neoverse V2', 'v'], ['LPDDR5X', 'up to 480 GB, up to 512 GB/s', 'v']], s: [SRC.nvl] },
  lpddr: { n: 'LPDDR5X', t: 'LPDDR5X (Low Power Double Data Rate 5X) is the memory of the Grace CPU. It is a low-power type of DRAM (dynamic random-access memory). It is not HBM (High Bandwidth Memory). It comes as plain packages on the board. NVIDIA\'s superchip render shows them on two sides of the CPU. The count and sizes here are schematic.',
    k: () => [['Capacity', 'up to 480 GB', 'v'], ['Bandwidth', 'up to 512 GB/s', 'v']], s: [SRC.nvl, SRC.ultra], f: F7 }
};

const facts = [
  ['Blackwell GPU', 'two reticle-limited dies, 10 TB/s die to die, 208B transistors, TSMC 4NP', 'v', A(NV, 'NVIDIA Blackwell page')],
  ['Blackwell die size', '26 × 33 mm', 'a', 'The reticle field. NVIDIA says only "reticle-limited". ' + A(SS, 'Samsung slide 9') + ' draws a 26 × 33 mm xPU, and the dies in NVIDIA\'s floor plan have that shape'],
  ['Floor plan blocks', 'per die: 4 GPCs, 2 L2 blocks, GigaThread bar, NVDEC, 4 HBM CTRL blocks, NV-HBI strip. Left die: PCIe Gen 6 and NVLink. Right die: NVLink-C2C', 'v', UB + ', Fig. 1 (labels drawn over a die photo of Blackwell Ultra)'],
  ['Block places and sizes', 'read off Fig. 1 at 27.45 px per mm', 'd', 'The frame of Fig. 1 is 1,450 × 906 px for 52.8 × 33 mm. Each block is placed to about a millimetre'],
  ['Blackwell laid out like Blackwell Ultra', 'assumed', 'a', 'NVIDIA publishes the floor plan for Ultra only. Both have two dies, 208B transistors and 8 TB/s'],
  ['HBM3E stacks per Blackwell GPU', '8', 'd', 'Blackwell Ultra has "Eight 12-Hi stacks, 16 × 512-bit controllers (8,192-bit total width)" (' + UB + '). Blackwell has the same 8 TB/s: 8 × 1,024 GB/s'],
  ['Stack placement', '2 stacks at each short edge of each die', 'd', UB + ': Fig. 1 has two HBM CTRL blocks on each short edge of each die, Fig. 7 shows four stacks on each side of the die pair'],
  ['HBM CTRL split into PHY and controller', 'PHY strip 1.2 mm at the edge, controllers behind', 'a', 'Fig. 1 draws one HBM CTRL block about 2.5 mm deep that reaches the die edge'],
  ['Controllers per HBM CTRL block', '2', 'd', '16 controllers ÷ 8 blocks (' + UB + ')'],
  ['NV-HBI', 'a strip down the seam edge of each die, 10 TB/s', 'v', UB + ', Fig. 1; ' + A(NV, 'Blackwell page')],
  ['NV-HBI route across the seam', 'token lines in the interposer', 'a', 'Not published'],
  ['Blackwell memory', 'up to 192 GB HBM3E, 8 TB/s', 'v', UB + ', table 2'],
  ['Blackwell Ultra', 'up to 160 SMs in 8 GPCs, 640 tensor cores, 288 GB in eight 12-high stacks, 128 CUDA cores and 256 KB TMEM per SM (64 KB in each of 4 partitions)', 'v', UB + ', text, Fig. 1 and Fig. 2'],
  ['SMs per GPC (Ultra)', '20', 'd', '160 ÷ 8'],
  ['Inside a GPC', 'not drawn', 'a', 'NVIDIA does not show it. SM count for Blackwell (non-Ultra) is not in these sources'],
  ['Interconnect', 'NVLink 5: 18 × 100 GB/s = 1.8 TB/s. PCIe Gen 6 x16, 256 GB/s. NVLink-C2C 900 GB/s', 'v', UB + ', table 1 and Fig. 1'],
  ['GB200 superchip', '1 Grace + 2 Blackwell GPUs, 372 GB HBM3E, 16 TB/s, 3.6 TB/s NVLink, 72 Neoverse V2 cores, up to 480 GB LPDDR5X at up to 512 GB/s', 'v', A(NVL, 'NVIDIA GB200 NVL72 page')],
  ['HBM3E per Blackwell GPU on GB200', '186 GB', 'd', '372 GB ÷ 2 GPUs (' + A(NVL, 'GB200 NVL72 page') + ')'],
  ['HBM3E per stack', '24 GB, 8-high drawn', 'd', '192 GB ÷ 8 stacks. 8 dies × 24 Gb (' + A(SK, 'SK hynix slide 5') + ')'],
  ['Which die carries NVLink-C2C toward Grace', 'the right die, placed nearer to Grace', 'a', 'Fig. 1 puts NVLink-C2C on one die. That this die is the one nearer Grace is my inference'],
  ['GB200 board layout', 'two GPUs one above the other, Grace to the right, LPDDR5X above and below Grace', 'a', 'Schematic, after the superchip render in the ' + A(NVU, 'Blackwell Ultra blog, Fig. 7') + ' (GB300), turned a quarter turn. Sizes and counts are not NVIDIA numbers'],
  ['Max power', 'up to 1,200 W (Blackwell)', 'v', UB + ', table 2'],
  ['Package technology and size', 'silicon interposer drawn; substrate 90 × 76 mm drawn', 'a', 'Not stated in these sources']
];

export default {
  id: 'gb200', name: 'GB200 (Blackwell GPU)', short: 'GB200', vendor: 'NVIDIA', year: 2024,
  blurb: 'Two Blackwell GPUs and a Grace CPU. Each GPU is two dies and eight HBM3E stacks.',
  gens: ['hbm3e8', 'hbm3e12'], genNote: 'Blackwell: 192 GB ÷ 8 stacks = 24 GB. With 24 Gb dies (SK hynix slide 5) that is 8 dies. Blackwell Ultra uses 12-high stacks (NVIDIA).',
  parts, facts, sources: SRC,
  genOver: { hbm3e8: { nSt: 'd' } },                        // 8-high is 24 GB ÷ 24 Gb dies, not an NVIDIA number. 12-high is NVIDIA's for Ultra
  phyxNote: ['On Blackwell', 'NVIDIA marks one HBM CTRL block here for each stack and no separate PHY', 'a'],
  interpNote: ['On Blackwell', 'the package technology is not stated in these sources', 'a'],
  nameOf(key, b) {
    const m = key.match(/^(?:edge:)?([AB])\.(.*)$/); if (!m) return;
    const G = 'GPU ' + (m[1] === 'A' ? 1 : 2), r = m[2];
    if (key.startsWith('edge:')) return 'HBM edge, stack ' + r.slice(1) + ', ' + G;
    if (/^s\d$/.test(r)) return 'HBM3E stack ' + r[1] + ', ' + G;
    if (r === 'dL' || r === 'dR') return 'Blackwell die (' + (r === 'dL' ? 'left' : 'right') + '), ' + G;
    if (r === 'pkg') return G + ' package';
    if (r === 'dies') return G + ' dies';
    if (r === 'hbix') return 'NV-HBI across the seam, ' + G;
    if (!b) return;
    if (b.part === 'gpc') return 'GPC ' + b.n + ', ' + G;
    if (b.part === 'edge') return 'HBM edge, stack ' + b.n + ', ' + G;
    if (b.part === 'l2') return 'L2 cache ' + b.n + ', ' + G;
    if (b.part === 'mc') return 'HBM CTRL, stack ' + b.n + ', ' + G;
  },
  crumb(key, b) { if (!b) return; const G = /^(edge:)?A/.test(key) ? 1 : 2; if (b.part === 'pkg') return 'GPU ' + G; if (b.part === 'dies') return 'Dies'; if (b.part === 'gpc') return 'GPC ' + b.n; if (b.part === 'edge') return 'HBM edge ' + b.n; },
  start: 'pkg', // a chip opens on its package
  order: ['board', 'pkg', 'dies', 'gpc', 'edge', 'stack'],
  stops: {
    board: { name: 'Superchip', kind: 'iso', part: 'board', rect: grow(boardRect, -6), h: 3, labels: ['bd'], dir: [-0.22, 0.8, 0.9] },
    pkg: { name: 'GPU package', parent: 'board', kind: 'iso', multi: true, part: 'pkg', h: 3, margin: 1.02, labels: ['pk'] },
    dies: { name: 'Dies, top view', parent: 'pkg', kind: 'top', multi: true, part: 'dies', labels: [] },
    gpc: { name: 'GPC', parent: 'dies', kind: 'top', multi: true, part: 'gpc', margin: 1.5, labels: [] },
    edge: { name: 'HBM edge', parent: 'dies', kind: 'top', multi: true, part: 'edge', margin: 1.12, labels: ['phy'] },
    stack: { name: 'HBM stack', parent: 'pkg', scene: 'stack' }
  },
  geometry() {
    return {
      packages: [-PZ, PZ].map((z, i) => ({ sub: { w: 90, d: 76 }, interp: { w: 2 * DW + SEAM + 3, d: DD + 2 * (SD + GAP) + 3 }, cx: 0, cz: z, xc: i === 0 ? stacks[4].cx : undefined })),
      dies, blocks, stacks, tokens,
      labels: [['interp', 20, 0, -PZ - 29], ['sub', 40, -0.18, -PZ + 34], ['grace', GX, 0.6, 0, 'bd'], ['lpddr', GX + 18, 0, 47, 'bd'], ['board', -40, -0.7, 88, 'bd'], ['A.pkg', 0, 0.9, -PZ, 'bd'], ['B.pkg', 0, 0.9, PZ, 'bd']],
      cut: { axis: 'x', c: stacks[4].cx, from: -60, txt: 'Section through two HBM3E stacks and a Blackwell die. The PHYs are on the bottom faces' },
      extra: board
    };
  },
  legend: [['gpc', 'GPC'], ['l2', 'L2 cache'], ['mc', 'HBM CTRL'], ['phy', 'PHY and interposer wires'], ['net', 'NV-HBI'], ['link', 'NVLink'], ['host', 'PCIe'], ['sched', 'GigaThread engine'], ['dram', 'HBM3E stack'], ['cpu', 'Grace CPU'], ['lp', 'LPDDR5X']],
  notes: [
    '<b>The floor plan is NVIDIA\'s Fig. 1 of Blackwell Ultra.</b> NVIDIA drew its labels over a die photo, so block places are NVIDIA\'s, read off the figure. I assume Blackwell (GB200) is laid out like Blackwell Ultra (GB300).',
    '<b>Die size is approximate.</b> NVIDIA says "reticle-limited". 26 × 33 mm is the reticle field.',
    '<b>Nothing is drawn inside a GPC.</b> NVIDIA does not show it for Blackwell.',
    '<b>The board is a schematic.</b> It follows NVIDIA\'s superchip render, turned a quarter turn. Grace, LPDDR5X and the board are not to scale.',
    '<b>The PHY strip on the die is approximate.</b> NVIDIA draws HBM CTRL blocks at the edge and no PHY.'
  ],
  tourName: 'HBM to the GPCs',
  tour: [
    { stop: 'stack', title: 'The stack', text: 'Each Blackwell GPU has eight HBM3E (High Bandwidth Memory 3E) stacks. On GB200 that is 186 GB per GPU. The DRAM (dynamic random-access memory) dies sit on a base die, joined by TSVs (through-silicon vias).' },
    { stop: 'stack', sel: 'phy', title: 'The PHY on the base die', text: 'All bits leave through the base die. Its PHY (physical layer circuit) is on the bottom face, on the side toward the GPU die. It drives 1,024 data wires at 8 Gbps.', layer: 'base' },
    { stop: 'stack', sel: 'wires', title: 'Wires in the interposer', text: 'The wires run in the top layers of the interposer, from the bumps under one PHY to the bumps under the other.', ex: 0, cut: 'phy' },
    { stop: 'stack', sel: 'phyx', title: 'The PHY on the GPU die', text: 'The matching PHY is at the short edge of a Blackwell die. Each die has room for four stacks, two on each short edge.', ex: 0, cut: 'phy' },
    { stop: 'edge', focus: 'edge:A.s1', sel: 'A.mc1', title: 'HBM CTRL', text: 'Now from above. NVIDIA marks an HBM CTRL block at the edge for each stack. It holds two 512-bit memory controllers.' },
    { stop: 'dies', focus: 'A.dies', sel: 'A.l20', title: 'The L2 cache', text: 'Data lands in an L2 (level 2) block between two GPCs (Graphics Processing Clusters). The two dies share the L2 coherently. Data for the other die crosses the seam on NV-HBI (NVIDIA High-Bandwidth Interface) at 10 TB/s.' },
    { stop: 'gpc', focus: 'A.g1', title: 'The GPC', text: 'Last hop: an SM (Streaming Multiprocessor) inside a GPC. NVIDIA does not show the inside of a Blackwell GPC. Switch to H100 to open an SM.' }
  ]
};
