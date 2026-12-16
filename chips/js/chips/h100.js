// NVIDIA H100 (SXM5). One GH100 die with six HBM3 sites.
// Facts: NVIDIA's Hopper architecture blog (text, Fig. 1 render, Fig. 3 full-chip diagram, Fig. 4 SM diagram).
import { C } from '../engine.js';
import { URL, A } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const { NVH, NVU, SK, SS } = URL;
const HB = A(NVH, 'NVIDIA Hopper blog');
const SRC = { hop: ['NVIDIA Hopper architecture blog', NVH], ultra: ['NVIDIA Blackwell Ultra blog', NVU], sk: ['SK hynix, Hot Chips 2026', SK], ss: ['Samsung, Hot Chips 2026', SS] };

/* ---------- Geometry (mm). Die centred on the origin, long edges left and right. ---------- */
const W = 24.7, D = 33, X0 = -W / 2, Z0 = -D / 2;           // 814 mm2 drawn as 24.7 x 33 (approximate, see the ledger)
const L = (x, z, w, d) => R(X0 + x, Z0 + z, w, d);         // die-local rect, origin at the top-left corner
const SD = 11, GAP = 1.0, SX = W / 2 + GAP + SD / 2, SZ = [-11.4, 0, 11.4];
const OFF_SITE = 5;                                         // which site is unused on SXM5 is not published; drawn bottom right
const OFF_TPC = new Set(['g1.t9', 'g2.t9', 'g3.t9', 'g6.t9', 'g7.t9', 'g8.t9']); // which six TPCs are off is not published

const stacks = [], blocks = [];
[-1, 1].forEach((side, si) => SZ.forEach((z, i) => {
  const n = si * 3 + i;
  stacks.push({ key: 's' + (n + 1), n: n + 1, die: 'diebody', cx: side * SX, cz: z, face: side < 0 ? 'x+' : 'x-', on: n !== OFF_SITE, gen: 'hbm3_8', zc: i === 1 ? 0 : undefined });
}));
const dieRect = R(X0, Z0, W, D), all = union(dieRect, ...stacks.map(s => R(s.cx - SD / 2, s.cz - SD / 2, SD, SD)));
blocks.push(Object.assign({ key: 'die', part: 'die', nomesh: true, stop: 'die', depth: 0 }, grow(all, 0.5)));

const XI = 3.1, WI = 18.5;                                  // inner region, between the two controller columns
const add = (key, part, color, r, label, o) => blocks.push(Object.assign({ key, part, color, label, die: 'diebody', parent: 'die', depth: 0 }, r, o || {}));
add('pcie', 'pcie', C.host, L(XI, 0.3, WI, 0.82), ['PCI Express 5.0 host interface', 'PCIe 5.0 host interface', 'PCIe 5.0']);
add('giga', 'giga', C.sched, L(XI, 1.2, WI, 0.86), ['GigaThread engine with MIG control', 'GigaThread engine', 'GigaThread']);
add('l2a', 'l2', C.l2, L(XI, 14.8, 9.0, 3.4), ['L2 cache', 'L2'], { dark: 1 });
add('l2b', 'l2', C.l2, L(XI + 9.5, 14.8, 9.0, 3.4), ['L2 cache', 'L2'], { dark: 1 });
add('xbar', 'xbar', C.net, L(XI + 9.0, 15.7, 0.5, 1.6), null);
add('hub', 'hub', C.hub, L(XI, 30.87, WI, 0.76), ['High-speed hub', 'Hub'], { dark: 1 });
for (let i = 0; i < 18; i++) add('nvl' + (i + 1), 'nvlink', C.link, L(XI + i * (WI + 0.08) / 18, 31.7, (WI + 0.08) / 18 - 0.08, 1.0), ['NVLink', 'NVL'], { n: i + 1 });
// Memory controllers: two for each stack, behind the PHY strip, on the edge that faces the stack.
stacks.forEach(s => {
  const left = s.cx < 0, x = left ? 1.6 : W - 2.9, c = s.cz - Z0;
  [[c - 5.0, 'a'], [c + 0.05, 'b']].forEach(([z, ab]) => add('mc' + s.n + ab, 'mc', C.mc, L(x, z, 1.3, 4.95), ['Memory controller', 'Mem ctrl', 'MC'], { parent: 'edge:' + s.key, off: !s.on, n: s.n }));
});
// GPCs: 4 over 4 as in Fig. 3. Inside a GPC: 9 TPCs in a 3 x 3 grid (my layout), 2 SMs in each TPC, one over the other as in Fig. 3.
const GW = (WI - 0.6) / 4, GD = 12.4, CAP = 0.85;
for (let g = 0; g < 8; g++) {
  const gx = XI + (g % 4) * (GW + 0.2), gz = g < 4 ? 2.2 : 18.4, gk = 'g' + (g + 1);
  const low = g >= 4;                                        // Fig. 3 draws the lower row as the mirror image of the upper row: its GPC and TPC captions are at the bottom
  add(gk, 'gpc', C.gpc, L(gx, gz, GW, GD), ['GPC ' + (g + 1), 'GPC'], { stop: 'gpc', n: g + 1, cap: L(gx, low ? gz + GD - CAP : gz, GW, CAP) });
  const tw = (GW - 0.24 - 0.2) / 3, th = (GD - CAP - 0.12 - 0.2) / 3;
  for (let t = 0; t < 9; t++) {
    const tx = gx + 0.12 + (t % 3) * (tw + 0.1), tz = gz + (low ? 0.12 : CAP) + Math.floor(t / 3) * (th + 0.1), tk = gk + '.t' + (t + 1), off = OFF_TPC.has(tk);
    blocks.push(Object.assign({ key: tk, part: 'tpc', color: C.tpc, label: ['TPC ' + (t + 1), 'TPC'], die: 'diebody', parent: gk, depth: 1, off, minPx: 6, n: t + 1, cap: L(tx, low ? tz + th - 0.22 : tz, tw, 0.22) }, L(tx, tz, tw, th)));
    const sh = (th - 0.22 - 0.06 - 0.08) / 2;
    for (let s = 0; s < 2; s++)
      blocks.push(Object.assign({ key: tk + '.s' + (s + 1), part: 'sm', color: C.sm, label: ['SM'], die: 'diebody', parent: tk, depth: 2, off, minPx: 6, stop: 'sm', n: s + 1 }, L(tx + 0.06, tz + (low ? 0.06 : 0.22) + s * (sh + 0.08), tw - 0.12, sh)));
  }
}

// Inside one SM, after NVIDIA's Fig. 4 (a block diagram, 1440 x 2000 px). Built when a stop focuses that SM.
function smDetail(b) {
  const out = [], x0 = b.cx - b.w / 2, z0 = b.cz - b.d / 2;
  const F = (x, y, w, h) => R(x0 + x / 1440 * b.w, z0 + y / 2000 * b.d, w / 1440 * b.w, h / 2000 * b.d);
  const put = (id, part, color, r, label, depth, o) => out.push(Object.assign({ key: b.key + '/' + id, part, color, label, die: 'diebody', parent: o && o.parent || b.key + '/body', depth: depth || 4 }, r, o || {}));
  put('body', 'sm', 0x3d434c, F(14, 14, 1412, 1972), null, 3, { parent: b.key });
  put('l1i', 'l1i', C.cache, F(38, 78, 1378, 44), ['L1 instruction cache'], 4, { dark: 1 });
  [[38, 145], [733, 145], [38, 955], [733, 955]].forEach(([px, py], p) => {
    const pk = b.key + '/p' + (p + 1), o = { parent: pk };
    put('p' + (p + 1), 'part', 0x565d68, F(px, py, 683, 797), null, 4, { parent: b.key + '/body', n: p + 1 });
    const q = (id, part, color, x, y, w, h, label, extra) => put('p' + (p + 1) + id, part, color, F(px + x, py + y, w, h), label, 5, Object.assign({}, o, extra));
    q('l0', 'l0', C.cache, 18, 17, 645, 36, ['L0 instruction cache', 'L0 I-cache'], { dark: 1 });
    q('ws', 'warp', C.sched, 18, 65, 645, 28, ['Warp scheduler (32 thread/clk)', 'Warp scheduler'], { dark: 1 });
    q('du', 'dispatch', C.disp, 18, 107, 645, 28, ['Dispatch unit (32 thread/clk)', 'Dispatch unit']);
    q('rf', 'regfile', C.reg, 18, 147, 645, 85, ['Register file (16,384 × 32-bit)', 'Register file']);
    for (let r = 0; r < 16; r++) {
      const y = 242 + r * 29.8;
      q('i' + r, 'int32', C.int, 18, y, 71, 27, ['INT32']);
      q('fa' + r, 'fp32', C.fp, 100, y, 70, 27, ['FP32']); q('fb' + r, 'fp32', C.fp, 172, y, 70, 27, ['FP32']);
      q('d' + r, 'fp64', 0x3c6a10, 254, y, 148, 27, ['FP64']);
    }
    q('tc', 'tensor', C.tensor, 413, 242, 250, 475, ['Tensor core, 4th generation', 'Tensor core', 'TC']);
    for (let r = 0; r < 8; r++) q('ls' + r, 'ldst', C.mem, 18 + r * 64.5, 725, 60, 57, ['LD/ST']);
    q('sfu', 'sfu', 0xb8403a, 536, 725, 127, 57, ['SFU']);
  });
  put('tma', 'tma', 0x7ab800, F(38, 1768, 1378, 47), ['Tensor Memory Accelerator', 'TMA'], 4, { dark: 1 });
  put('l1d', 'l1d', C.cache, F(38, 1832, 1378, 48), ['256 KB L1 data cache / shared memory', 'L1 data cache / shared memory', 'L1D / SMEM'], 4, { dark: 1 });
  for (let i = 0; i < 4; i++) put('tex' + i, 'tex', C.tex, F(38 + i * 349.5, 1898, 330, 52), ['Tex']);
  return out;
}

/* ---------- Parts: what each block is ---------- */
const FIG3 = 'NVIDIA Hopper blog, Fig. 3', FIG4 = 'NVIDIA Hopper blog, Fig. 4';
const parts = {
  pkg: { n: 'H100 package', t: 'The package is the finished part that goes on a circuit board. It holds the processor die and its HBM (High Bandwidth Memory) stacks on one carrier, so the memory that holds the weights sits right beside the compute. The carrier is called an interposer. One GH100 die in the middle of an interposer, with six HBM3 sites beside it, three on each long edge. The SXM5 module uses five of the six. Bytes go from a stack, through wires in the interposer, into the edge of the die. NVIDIA\'s Hopper blog does not name the package technology. The interposer is drawn like the one on SK hynix slide 2.',
    k: () => [['HBM3 on SXM5', '80 GB, 5 stacks', 'v'], ['Sites on the full GH100', '6 (HBM3 or HBM2e)', 'v'], ['Memory bandwidth', 'over 3 TB/s (3.35 TB/s in NVIDIA\'s later table)', 'v'], ['Power (TDP)', '700 W', 'v'], ['Package type and size', 'not stated in the Hopper blog', 'a']], s: [SRC.hop, SRC.ultra] },
  die: { n: 'GH100 die', t: 'A die is one piece of silicon cut from a wafer, with circuits on one face. GH100 is the one compute die of an H100, and all the math of inference runs on it. It sits face down on micro-bumps, so its circuits are on the bottom face. It is drawn as glass so the floor plan shows. The floor plan follows NVIDIA\'s Fig. 3: eight GPCs (GPU Processing Clusters), the L2 (level 2) cache across the middle, memory controllers on the two edges that face the stacks, PCIe (PCI Express) at the top and NVLink (NVIDIA\'s GPU-to-GPU link) at the bottom. Fig. 3 is a block diagram, not a die photo. Block sizes here are approximate.',
    k: () => [['Process', 'TSMC 4N', 'v'], ['Transistors', '80 billion', 'v'], ['Area', '814 mm²', 'v'], ['Outline', '24.7 × 33 mm drawn', 'a'], ['Long edges face the stacks', 'as in NVIDIA\'s render (Fig. 1). Three 11 mm stacks need 33 mm of edge; 814 ÷ 33 = 24.7', 'd'], ['Which way the figure faces', 'not stated; drawn as seen from above, through the die', 'a']], s: [SRC.hop, SRC.sk] },
  gpc: { n: 'GPC (GPU Processing Cluster)', t: 'A GPC (GPU Processing Cluster) is one of the eight large blocks of compute on the die. Each GPC is a group of SMs (Streaming Multiprocessors), the units that run the threads of a program. NVIDIA: "A GPC is a group of SMs in the hardware hierarchy that are always physically close together." SMs in one GPC share a dedicated SM-to-SM network. A thread block cluster runs across SMs inside one GPC, so its threads can read each other\'s shared memory without a trip through HBM (High Bandwidth Memory). Each GPC holds 9 TPCs (Texture Processing Clusters), which is 18 SMs. NVIDIA\'s later Blackwell blog writes the name as Graphics Processing Cluster.',
    k: c => [['GPCs', '8', 'v'], ['TPCs per GPC', '9 on the full die', 'v'], ['SMs per GPC', '18 (9 × 2)', 'd'], ['Arrangement of the 8', '4 over 4, L2 between, as in Fig. 3', 'v'], ['Lower row', 'mirror image of the upper row, as in Fig. 3', 'v'], ['TPCs inside a GPC', '3 × 3 grid here; Fig. 3 draws 9 in a row and is not to scale', 'a'], ['Numbering', 'mine', 'a']], s: [SRC.hop], f: FIG3 },
  tpc: { n: 'TPC (Texture Processing Cluster)', t: 'A TPC (Texture Processing Cluster) is a small group of SMs (Streaming Multiprocessors) in NVIDIA\'s hardware hierarchy. An SM is the unit that runs the threads of a program, and on H100 each TPC holds two. A GPC (GPU Processing Cluster) holds nine TPCs. For inference, read a TPC as a pair of SMs. The name comes from graphics. On H100 only two TPCs can run graphics shaders. The rest are compute only. The full die has 72 TPCs. The SXM5 product enables 66 of them.',
    k: c => (c.block && c.block.off ? [['This TPC', 'drawn as not enabled; a stand-in', 'a']] : []).concat([['SMs per TPC', '2, one over the other as in Fig. 3', 'v'], ['TPCs on the full die', '72', 'v'], ['TPCs enabled on SXM5', '66', 'v'], ['Which six are off', 'not published; six are hatched as a stand-in', 'a'], ['Graphics-capable TPCs', '2', 'v']]), s: [SRC.hop], f: FIG3 },
  sm: { n: 'SM (Streaming Multiprocessor)', t: 'An SM (Streaming Multiprocessor) is the basic compute unit of an NVIDIA GPU. It is the unit that runs your CUDA threads, so the math of a model runs inside the SMs. CUDA is NVIDIA\'s platform for programs that run on a GPU. A thread block runs on one SM. Threads run in groups of 32 called warps. One SM has four partitions. Each partition has a warp scheduler, a register file, integer and floating-point units, one tensor core for matrix math, and load/store units. All four partitions share the Tensor Memory Accelerator and a 256 KB L1 (level 1) data cache that doubles as shared memory. NVIDIA: the Tensor Memory Accelerator "can transfer large blocks of data and multidimensional tensors from global memory to shared memory and back again". Global memory is the HBM (High Bandwidth Memory).',
    k: c => (c.block && c.block.off ? [['This SM', 'drawn as not enabled; a stand-in. Which SMs are off is not published', 'a']] : []).concat([['SMs on the full die', '144 (8 × 9 × 2)', 'v'], ['SMs enabled on SXM5', '132', 'v'], ['FP32 CUDA cores per SM', '128', 'v'], ['Max warps per SM', '64, of 32 threads', 'v'], ['Register file per SM', '256 KB (4 × 16,384 × 32-bit)', 'v'], ['L1 data cache + shared memory', '256 KB, up to 228 KB as shared memory', 'v'], ['Layout inside the SM', 'follows Fig. 4, a block diagram', 'a']]), s: [SRC.hop], f: FIG4 },
  part: { n: 'SM partition', t: 'An SM partition is one of four equal parts of an SM (Streaming Multiprocessor), the unit that runs the threads of a program. Each partition has its own scheduler, register file, math units and tensor core, so the four work at the same time. Fig. 4 draws them as a 2 × 2 grid.',
    k: () => [['Partitions per SM', '4', 'v']], s: [SRC.hop], f: FIG4 },
  l1i: { n: 'L1 instruction cache', t: 'The L1 (level 1) instruction cache is a small, fast memory that holds the instructions of the running kernels. A kernel is a function that runs on the GPU. The cache keeps those instructions close to the units that run them. There is one for the SM (Streaming Multiprocessor), shared by its four partitions.', k: () => [['Size', 'not given', 'a']], s: [SRC.hop], f: FIG4 },
  l0: { n: 'L0 instruction cache', t: 'The L0 (level 0) instruction cache is a small instruction memory inside each partition of an SM (Streaming Multiprocessor). It sits in front of the shared L1 (level 1) instruction cache, so a partition finds its next instructions in the nearest place.', k: () => [['Size', 'not given', 'a']], s: [SRC.hop], f: FIG4 },
  warp: { n: 'Warp scheduler', t: 'The warp scheduler is the circuit that picks which warp runs next in its partition. A warp is a group of 32 threads that run the same instruction together. A partition is one of the four parts of an SM (Streaming Multiprocessor). Fig. 4 marks it "32 thread/clk": it can issue one warp each clock.',
    k: () => [['Rate', '32 threads per clock', 'v'], ['Threads per warp', '32', 'v']], s: [SRC.hop], f: FIG4 },
  dispatch: { n: 'Dispatch unit', t: 'The dispatch unit is the circuit that sends the instruction of the chosen warp to the math units of the partition. A warp is a group of 32 threads that run the same instruction together. The warp scheduler makes the choice, and the dispatch unit sends the work.', k: () => [['Rate', '32 threads per clock', 'v']], s: [SRC.hop], f: FIG4 },
  regfile: { n: 'Register file', t: 'A register file is a small block of very fast storage that holds the operands of each thread. An operand is a value that an instruction works on. The register file is the smallest and fastest storage on the chip. A math unit can only work on values that are in registers. Every weight ends its trip from memory in a register.',
    k: () => [['Size per partition', '16,384 × 32-bit', 'v'], ['Per SM', '256 KB', 'v']], s: [SRC.hop], f: FIG4 },
  int32: { n: 'INT32 unit', t: 'An INT32 unit is a circuit that does arithmetic on 32-bit integers, which are whole numbers. Programs use integers for counts and for memory addresses. Fig. 4 draws 16 in each partition.', k: () => [['Per partition', '16 drawn in Fig. 4', 'v']], s: [SRC.hop], f: FIG4 },
  fp32: { n: 'FP32 unit', t: 'An FP32 unit is a circuit that does arithmetic on 32-bit floating-point numbers, which are numbers with a fraction. NVIDIA counts each FP32 unit as a CUDA core. CUDA is NVIDIA\'s platform for programs that run on a GPU. Fig. 4 draws 32 in each partition, so 128 in an SM (Streaming Multiprocessor).', k: () => [['Per partition', '32 drawn in Fig. 4', 'v'], ['Per SM', '128', 'v']], s: [SRC.hop], f: FIG4 },
  fp64: { n: 'FP64 unit', t: 'An FP64 unit is a circuit that does arithmetic on 64-bit floating-point numbers, which are numbers with a fraction, held at high precision. Fig. 4 draws 16 in each partition.', k: () => [['Per partition', '16 drawn in Fig. 4', 'v']], s: [SRC.hop], f: FIG4 },
  tensor: { n: 'Tensor core, 4th generation', t: 'A tensor core is a circuit built for matrix math. It multiplies small matrices and adds the result in one instruction. This is where almost all of the math of a neural network runs. There is one in each partition, so four in each SM (Streaming Multiprocessor). This is NVIDIA\'s fourth generation of tensor core.',
    k: () => [['Per SM', '4', 'v'], ['Data types', 'FP8, FP16, BF16, TF32, FP64, INT8', 'v']], s: [SRC.hop], f: FIG4 },
  ldst: { n: 'LD/ST (load/store) unit', t: 'An LD/ST (load/store) unit is a circuit that moves values between the register file and memory. Memory here means the L1 (level 1) data cache, shared memory, and beyond them the L2 (level 2) cache and HBM (High Bandwidth Memory). Every weight passes through a load/store unit on its way to the math units. Fig. 4 draws 8 in each partition.', k: () => [['Per partition', '8 drawn in Fig. 4', 'v']], s: [SRC.hop], f: FIG4 },
  sfu: { n: 'SFU (Special Function Unit)', t: 'An SFU (Special Function Unit) is a circuit for the slow math: exponentials, divisions and other transcendental functions. Softmax in attention leans on it. Fig. 4 draws one in each partition of an SM (Streaming Multiprocessor).', k: () => [['Per partition', '1 drawn in Fig. 4', 'v']], s: [SRC.hop, SRC.ultra], f: FIG4 },
  tma: { n: 'Tensor Memory Accelerator (TMA)', t: 'The TMA (Tensor Memory Accelerator) is a copy engine inside each SM (Streaming Multiprocessor). It moves large blocks of data between global memory and shared memory, so the threads do not spend their time on copies. Global memory is the HBM (High Bandwidth Memory), reached through the L2 (level 2) cache. Shared memory is fast memory inside the SM. One thread hands it a descriptor of the tensor block to copy. The TMA makes the addresses and does the copy while the other threads keep working.',
    k: () => [['Per SM', '1, shared by the four partitions', 'v']], s: [SRC.hop], f: FIG4 },
  l1d: { n: 'L1 data cache / shared memory', t: 'The L1 (level 1) data cache and shared memory are one block of SRAM (static random-access memory) inside the SM (Streaming Multiprocessor). SRAM is fast memory built on the same die as the logic. Part of it is the L1 data cache, which hardware fills. The rest is shared memory, which the program fills and reads itself. This is the last stop for data before the registers.',
    k: () => [['Size', '256 KB per SM', 'v'], ['As shared memory', 'configurable up to 228 KB', 'v']], s: [SRC.hop], f: FIG4 },
  tex: { n: 'Texture unit', t: 'A texture unit is a graphics circuit that samples textures, the images that a 3D program puts on its shapes. Compute work such as inference does not use it. Fig. 4 draws four in each SM (Streaming Multiprocessor).', k: () => [['Texture units, SXM5', '528 (4 × 132)', 'v']], s: [SRC.hop], f: FIG4 },
  l2: { n: 'L2 cache', t: 'The L2 (level 2) cache is a large memory on the die that keeps recently used data. It is the last cache on the die, shared by all SMs (Streaming Multiprocessors). A read that finds its data here does not go out to HBM (High Bandwidth Memory). Fig. 3 draws it in two halves across the middle of the die, each next to four GPCs (GPU Processing Clusters). NVIDIA: "Using a partitioned crossbar structure, the L2 cache localizes and caches data for memory accesses from SMs in GPCs directly connected to the partition."',
    k: () => [['Size on H100', '50 MB', 'v'], ['Size on the full GH100', '60 MB', 'v'], ['Halves', '2, as drawn in Fig. 3', 'v'], ['Size of the blocks', 'approximate', 'a']], s: [SRC.hop], f: FIG3 },
  xbar: { n: 'Link between the L2 halves', t: 'This link joins the two halves of the L2 (level 2) cache, the shared cache in the middle of the die. Fig. 3 draws it as two arrows between the halves. NVIDIA calls the L2 a "partitioned crossbar structure". An SM (Streaming Multiprocessor) whose data is in the other half reaches it across this link.',
    k: () => [['Shown as', 'two arrows in Fig. 3', 'v'], ['Width and place', 'approximate', 'a']], s: [SRC.hop], f: FIG3 },
  mc: { n: 'Memory controller', t: 'A memory controller is the logic that turns the reads and writes of the chip into DRAM (dynamic random-access memory) commands for one HBM (High Bandwidth Memory) stack, and puts them in order. That definition is the standard one. Every weight that the chip reads from HBM passes through a controller. Fig. 3 draws six controllers on each edge that faces the stacks, two for each stack. The PHY (physical layer circuit) in front of it only moves the bits.',
    k: c => (c.block && c.block.off ? [['This controller', 'drawn as not enabled: its site is the unused one', 'a']] : []).concat([['On the full GH100', '12 × 512-bit, 2 for each stack', 'v'], ['Enabled on SXM5', '10', 'v'], ['Memory interface', '5,120-bit HBM3 (10 × 512)', 'v'], ['Place', 'on the edge, facing its stack, as in Fig. 3', 'v'], ['Size', 'approximate', 'a']]), s: [SRC.hop], f: FIG3 },
  edge: { n: 'How a stack connects', t: 'This view shows how one HBM (High Bandwidth Memory) stack joins the die. It is the path that every weight takes from memory to the compute units. Follow one byte. It leaves a DRAM (dynamic random-access memory) core die through a TSV (through-silicon via) and goes down to the base die at the bottom of the stack. The PHY (physical layer circuit) on the base die drives it onto a wire in the top layers of the interposer. The wire ends under the edge of the GH100 die, at the die\'s own PHY. Behind that PHY sit two memory controllers for this stack. From there the byte goes to the L2 (level 2) cache and on to an SM (Streaming Multiprocessor).',
    k: c => (c.block && !c.block.on ? [['This site', 'not used on SXM5. Which site is unused is not published', 'a']] : []).concat([['Data wires per stack', '1,024', 'v'], ['Controllers per stack', '2 × 512-bit (12 ÷ 6 sites)', 'd'], ['Capacity per stack', '16 GB (80 GB ÷ 5)', 'd'], ['Bandwidth per stack', 'about 670 GB/s (3.35 TB/s ÷ 5)', 'd'], ['Die PHY', 'NVIDIA does not draw one; a 1.2 mm strip is drawn at the edge', 'a']]), s: [SRC.hop, SRC.ultra, SRC.sk, SRC.ss] },
  stack: { n: 'HBM3 stack', t: 'An HBM3 stack is a pile of DRAM (dynamic random-access memory) dies on a base die. HBM3 is the third generation of High Bandwidth Memory. The stack holds the weights of the model right beside the processor. It is drawn here as one clear block. Its PHY (physical layer circuit) is the glow strip on the bottom face of the base die, on the side toward the GH100 die. Open the stack view to see inside it.',
    k: c => (c.block && !c.block.on ? [['This site', 'not used on SXM5 (5 of 6). Which one, and what sits there, is not published', 'a']] : []).concat([['Stacks on SXM5', '5 of 6 sites, 80 GB', 'v'], ['Per stack', '16 GB (80 ÷ 5)', 'd'], ['Dies', '8-high (16 GB ÷ 16 Gb dies)', 'd'], ['Footprint', '11 × 11 mm (SK hynix HBM3)', 'v'], ['Height', '720 µm drawn', 'a']]), s: [SRC.hop, SRC.sk] },
  pcie: { n: 'PCI Express 5.0 host interface', t: 'PCI Express (PCIe, Peripheral Component Interconnect Express) is the standard link between the CPU of a computer and its add-in devices. On H100 it is the link to the host CPU. Fig. 3 draws it along the top edge of the die. NVLink carries GPU-to-GPU traffic. PCIe carries everything that goes to the host.',
    k: () => [['Width', 'x16 lanes, Gen 5', 'v'], ['Bandwidth', '128 GB/s total, 64 each way', 'v'], ['Size of the block', 'approximate', 'a']], s: [SRC.hop], f: FIG3 },
  giga: { n: 'GigaThread engine with MIG control', t: 'GigaThread engine is NVIDIA\'s name for the block that hands work to the compute units. MIG (Multi-Instance GPU) is the feature that splits one GPU into isolated instances. Fig. 3 draws it as a bar under the PCIe (PCI Express) interface. The Hopper blog does not describe it. NVIDIA\'s Blackwell Ultra blog calls the later version a work scheduler that handles context switching and spreads work across the SMs (Streaming Multiprocessors).',
    k: () => [['Shown in', 'Fig. 3, as one bar', 'v'], ['Size', 'approximate', 'a']], s: [SRC.hop, SRC.ultra], f: FIG3 },
  hub: { n: 'High-speed hub', t: 'The high-speed hub is a block between the GPCs (GPU Processing Clusters) and the NVLink blocks. A GPC is a large block of compute, and NVLink is NVIDIA\'s GPU-to-GPU link. Fig. 3 draws the hub as a bar, with arrows to each link. The Hopper blog does not describe it.',
    k: () => [['Shown in', 'Fig. 3, as one bar', 'v'], ['Size', 'approximate', 'a']], s: [SRC.hop], f: FIG3 },
  nvlink: { n: 'NVLink', t: 'NVLink is NVIDIA\'s GPU-to-GPU link. A model that is too large for one GPU is split over several, and its data crosses NVLink. H100 has 18 fourth-generation links along the bottom edge in Fig. 3. Each link uses two differential pairs in each direction.',
    k: () => [['Links', '18', 'v'], ['Per link', '25 GB/s each way', 'v'], ['Total', '900 GB/s', 'v'], ['Size of the blocks', 'approximate', 'a']], s: [SRC.hop], f: FIG3 }
};

const facts = [
  ['GH100 die', 'TSMC 4N, 80 billion transistors, 814 mm²', 'v', HB],
  ['Die outline', '24.7 × 33 mm drawn', 'a', 'NVIDIA gives the area only. Three 11 mm HBM3 stacks (' + A(SK, 'SK hynix slide 5') + ') sit along each stack-facing edge in NVIDIA\'s render (' + A(NVH, 'Hopper blog, Fig. 1') + '), so that edge is drawn 33 mm and the other 814 ÷ 33 = 24.7 mm'],
  ['Full GH100 units', '8 GPCs, 72 TPCs (9 per GPC), 2 SMs per TPC, 144 SMs', 'v', HB],
  ['H100 SXM5 units', '8 GPCs, 66 TPCs, 132 SMs, 128 FP32 CUDA cores per SM', 'v', HB],
  ['Which TPCs are off on SXM5', 'six TPCs hatched: the last TPC of GPCs 1, 2, 3, 6, 7, 8', 'a', 'Not published. A stand-in, so that 132 of 144 SMs show as enabled'],
  ['Arrangement of the GPCs', '4 over 4 with the L2 cache between. The lower row is the mirror image of the upper row', 'v', A(NVH, 'Hopper blog, Fig. 3') + ' (a block diagram)'],
  ['TPCs inside a GPC', '3 × 3 grid, each TPC a column of 2 SMs', 'a', 'Fig. 3 draws 9 TPCs in a row. It is not to scale: its outline is 2.2 to 1 with the stacks on the short sides, which a 814 mm² die with three 11 mm stacks per side cannot be. The grid is my layout. The counts are NVIDIA\'s'],
  ['HBM on the full GH100', '6 HBM3 or HBM2e stacks, 12 × 512-bit memory controllers', 'v', HB],
  ['HBM on H100 SXM5', '80 GB HBM3, 5 stacks, 10 × 512-bit memory controllers, 5,120-bit interface', 'v', HB],
  ['Which site is unused on SXM5', 'bottom right site hatched', 'a', 'Not published. NVIDIA\'s render shows six blocks. What sits at the sixth site is not stated'],
  ['Memory bandwidth', 'over 3 TB/s; 3.35 TB/s', 'v', HB + ' ("over 3 TB/sec"), ' + A(NVU, 'Blackwell Ultra blog, table 2') + ' (3.35 TB/s)'],
  ['Per stack', '16 GB, about 670 GB/s, 8-high', 'd', '80 GB ÷ 5 and 3.35 TB/s ÷ 5. 16 GB ÷ 16 Gb dies (' + A(SK, 'SK hynix slide 5') + ') = 8 dies'],
  ['Stacks along the long edges, three per side', 'left and right of the die', 'v', A(NVH, 'Hopper blog, Fig. 1') + ' (render: three blocks on each long edge of the die, and six small blocks along each of those edges on the die itself), Fig. 3 (three HBM3 blocks per side, two memory controllers for each)'],
  ['L2 cache', '50 MB on H100, 60 MB on the full GH100, "partitioned crossbar structure", two halves in Fig. 3', 'v', HB],
  ['Memory controllers on the stack-facing edges', '6 per edge, 2 per stack', 'v', A(NVH, 'Hopper blog, Fig. 3')],
  ['Die PHY', 'a 1.2 mm strip at the die edge, in front of the controllers', 'a', 'NVIDIA draws no PHY. Samsung slide 13 draws a PHY at the edge of a generic xPU with the controller behind it'],
  ['PCIe', 'Gen 5, x16 lanes, 128 GB/s total (64 each way); along the top edge in Fig. 3', 'v', HB],
  ['NVLink', '18 fourth-generation links, 25 GB/s each way per link, 900 GB/s total; along the bottom edge in Fig. 3', 'v', HB],
  ['GigaThread engine, high-speed hub', 'bars in Fig. 3; not described in the Hopper blog', 'v', A(NVH, 'Hopper blog, Fig. 3')],
  ['Top bars stop at the controller columns', 'PCIe and GigaThread drawn between the two controller columns', 'a', 'Fig. 3 runs them across the full width. Changed so that each controller pair lines up with its stack'],
  ['SM contents', '4 partitions, each with L0 instruction cache, warp scheduler and dispatch unit (32 thread/clk), 16,384 × 32-bit register file, 16 INT32, 32 FP32, 16 FP64, one 4th-generation tensor core, 8 LD/ST, SFU; shared: L1 instruction cache, TMA, 256 KB L1 data cache / shared memory, 4 Tex', 'v', A(NVH, 'Hopper blog, Fig. 4')],
  ['SM limits', '64 warps of 32 threads, shared memory up to 228 KB, register file 256 KB per SM', 'v', HB + ', the two comparison tables'],
  ['Tensor core data types', 'FP8, FP16, BF16, TF32, FP64, INT8', 'v', HB],
  ['Tensor Memory Accelerator', 'moves large blocks between global memory and shared memory', 'v', HB],
  ['Graphics-capable TPCs', '2', 'v', HB],
  ['Power', '700 W TDP', 'v', HB + ', comparison table'],
  ['Package technology and size', 'silicon interposer drawn; substrate 60 × 48 mm drawn', 'a', 'The Hopper blog does not name the package or give its size'],
  ['Block sizes and exact positions on the floor plan', 'drawn to fit the outline', 'a', 'Fig. 3 and Fig. 4 are block diagrams without dimensions'],
  ['Mirror', 'floor plan drawn as Fig. 3 reads, seen from above through the back of the die', 'a', 'NVIDIA does not say which face Fig. 3 looks at']
];

export default {
  id: 'h100', name: 'H100 (SXM5)', short: 'H100', vendor: 'NVIDIA', year: 2022,
  blurb: 'One GH100 die, six HBM3 sites. NVIDIA Hopper.',
  gens: ['hbm3_8'], genNote: 'H100 SXM5 has 16 GB per stack (80 GB ÷ 5). With 16 Gb dies (SK hynix slide 5) that is 8 dies. NVIDIA does not give the die count.',
  parts, facts, sources: SRC,
  genOver: { hbm3_8: { nSt: 'd' } },                        // 8-high is 16 GB ÷ 16 Gb dies, not an NVIDIA number
  hatchNote: 'hatched: not enabled (stand-ins)',
  phyxNote: ['On GH100', 'NVIDIA\'s Fig. 3 marks two memory controllers for each stack and no separate PHY', 'a'],
  interpNote: ['On H100', 'the Hopper blog does not name the package technology', 'a'],
  nameOf(key, b) {
    if (/^s\d$/.test(key)) return 'HBM3 stack ' + key[1];
    if (!b) return;
    if (b.part === 'gpc') return 'GPC ' + b.n;
    if (b.part === 'edge') return 'HBM edge, stack ' + b.n;
    const m = key.match(/^g(\d)\.t(\d)(?:\.s(\d))?/);
    if (m && b.part === 'tpc') return 'TPC ' + m[2] + ' of GPC ' + m[1];
    if (m && b.part === 'sm') return 'SM ' + ((+m[2] - 1) * 2 + +m[3]) + ' of GPC ' + m[1];
    if (b.part === 'nvlink') return 'NVLink ' + b.n;
    if (b.part === 'mc') return 'Memory controller, stack ' + b.n;
  },
  crumb(key, b) { if (!b) return; if (b.part === 'gpc') return 'GPC ' + b.n; if (b.part === 'sm') { const m = key.match(/t(\d)\.s(\d)/); return 'SM ' + ((+m[1] - 1) * 2 + +m[2]); } if (b.part === 'edge') return 'HBM edge ' + b.n; },
  start: 'die', // open on the floor plan
  order: ['pkg', 'die', 'gpc', 'sm', 'edge', 'stack'],
  stops: {
    pkg: { name: 'Package', kind: 'iso', part: 'pkg', rect: grow(all, 3), h: 3, labels: ['pk'] },
    die: { name: 'Die floor plan', parent: 'pkg', kind: 'top', focus: 'die', part: 'die', labels: [] },
    gpc: { name: 'GPC', parent: 'die', kind: 'top', multi: true, part: 'gpc', margin: 1.18, labels: [] },
    sm: { name: 'SM', parent: 'gpc', kind: 'top', multi: true, part: 'sm', margin: 1.22, labels: [], detail: true },
    edge: { name: 'HBM edge', parent: 'die', kind: 'top', multi: true, part: 'edge', margin: 1.12, labels: ['phy'] },
    stack: { name: 'HBM stack', parent: 'pkg', scene: 'stack' }
  },
  geometry() {
    return {
      packages: [{ sub: { w: 62, d: 50 }, interp: { w: all.w + 3, d: all.d + 3 }, zc: 0 }],
      dies: [{ key: 'diebody', part: 'die', color: C.die, cx: 0, cz: 0, w: W, d: D, h: 0.78, up: 'die', zc: 0, lab: [6, -D / 2 + 2] }],
      blocks, stacks,
      labels: [['interp', 14, 0, -all.d / 2 - 1], ['sub', 27, -0.18, 22]],
      cut: { axis: 'z', c: 0, from: 30, txt: 'Section through two HBM3 stacks and the GH100 die. The PHYs are on the bottom faces' }
    };
  },
  detail: b => (b.part === 'sm' ? smDetail(b) : null),
  legend: [['gpc', 'GPC'], ['tpc', 'TPC'], ['sm', 'SM'], ['l2', 'L2 cache'], ['mc', 'Memory controller'], ['phy', 'PHY and interposer wires'], ['host', 'PCIe'], ['sched', 'GigaThread engine'], ['link', 'NVLink'], ['hub', 'High-speed hub'], ['dram', 'HBM3 stack'], ['off', 'Not enabled on SXM5 (which units: not published)']],
  notes: [
    '<b>The floor plan follows NVIDIA\'s Fig. 3.</b> That figure is a block diagram, not a die photo. Which blocks exist, how many, and which edge they sit on come from it. Block sizes are fitted to the die outline and are approximate.',
    '<b>The die outline is approximate.</b> NVIDIA gives 814 mm². Three 11 mm stacks sit along each stack-facing edge, so that edge is drawn 33 mm long and the other 24.7 mm.',
    '<b>Inside a GPC the grid is mine.</b> Fig. 3 draws nine TPCs in a row. Here they are a 3 × 3 grid so that an SM keeps the shape of Fig. 4.',
    '<b>Hatched units are stand-ins.</b> SXM5 enables 132 of 144 SMs and 5 of 6 HBM sites. NVIDIA does not say which ones are off.',
    '<b>The PHY strip on the die is approximate.</b> NVIDIA draws memory controllers at the edge and no PHY.'
  ],
  tour: [
    { stop: 'stack', title: 'The stack', text: 'The weights and the KV (key-value) cache live in DRAM (dynamic random-access memory) core dies, piled on a base die. Each H100 stack holds 16 GB. Copper TSVs (through-silicon vias) run down through every die.', ex: 1 },
    { stop: 'stack', sel: 'phy', title: 'The PHY on the base die', text: 'All bits leave through the base die at the bottom. Its PHY (physical layer circuit) sits on the bottom face, on the side toward the GPU. It drives 1,024 data wires.', ex: 1, layer: 'base' },
    { stop: 'stack', sel: 'wires', title: 'Wires in the interposer', text: 'The wires run in the top layers of the silicon interposer, from the bumps under one PHY to the bumps under the other. As drawn they are a few millimetres long. No vendor gives the length.', ex: 0, cut: 'phy' },
    { stop: 'stack', sel: 'phyx', title: 'The PHY on the GPU die', text: 'The matching PHY is on the bottom face of the GH100 die, at its edge. NVIDIA does not draw it. Its size here is a guess.', ex: 0, cut: 'phy' },
    { stop: 'edge', focus: 'edge:s1', sel: 'mc1a', title: 'The memory controllers', text: 'Now from above. Behind the PHY sit two 512-bit memory controllers for this stack. They turn reads and writes into DRAM commands. GH100 has twelve. SXM5 enables ten.' },
    { stop: 'die', sel: 'l2a', title: 'The L2 cache', text: 'Data from the controllers lands in the 50 MB L2 (level 2) cache in the middle of the die. NVIDIA says each partition caches for the "SMs in GPCs directly connected to the partition". A read that hits L2 does not go back to HBM (High Bandwidth Memory).' },
    { stop: 'sm', focus: 'g1.t1.s1', sel: 'g1.t1.s1/l1d', title: 'The SM', text: 'Last hop. The Tensor Memory Accelerator copies a block from global memory into the shared memory of an SM (Streaming Multiprocessor). That memory and the L1 (level 1) data cache share 256 KB. Load/store units move values into registers. The tensor core does the math.' }
  ]
};
