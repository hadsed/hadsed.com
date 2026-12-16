// AMD Instinct MI300X. Eight XCDs stacked on four IODs, eight HBM3 stacks.
// Facts: AMD CDNA 3 white paper (text, Fig. 1, 3, 4, 6) and the ROCm MI300 microarchitecture page.
import { C } from '../engine.js';
import { URL, A } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const { AMD, ROC, SK, SS } = URL;
const WP = (t) => A(AMD, 'CDNA 3 white paper' + (t ? ', ' + t : ''));
const SRC = { wp: ['AMD CDNA 3 white paper', AMD], roc: ['ROCm docs, MI300 microarchitecture', ROC], sk: ['SK hynix, Hot Chips 2026', SK], ss: ['Samsung, Hot Chips 2026', SS] };

/* ---------- Geometry (mm). AMD gives no dimensions. Every size here is approximate. ----------
   Along the outer edge of each IOD, from the edge in: PHY strip (0.3 to 1.5 mm, drawn by pkg.js), memory controller, Infinity Cache, then the two XCDs.
   AMD's Fig. 6 draws the Infinity Cache as a strip on the IOD beside the XCDs, on the side toward the HBM, so the XCDs do not cover it here. */
const IW = 13.6, ID = 23.2, SD = 11, GAP = 1.0;
const MC0 = 1.6, MCW = 0.8, LLC0 = 2.5, LLCW = 1.6, X_OUT = 4.3, X_IN = 0.2;   // mm in from the outer (stack-facing) edge; X_IN from the inner edge
const XW = IW - X_OUT - X_IN, XD = ID / 2 - 1.6;
const ZC = ID / 2 + 0.2 - (SD / 2 + 0.5);                    // centre line of one front stack: the section runs through it
const dies = [], blocks = [], stacks = [], tokens = [];
const iods = [];
let n = 0, xn = 0;
// Order: left column top to bottom, then right column, so XCD 1 to 4 are on the left and 5 to 8 on the right, as AMD's Fig. 2 numbers them.
for (const xs of [-1, 1]) for (const zs of [-1, 1]) {
  const cx = xs * (IW / 2 + 0.2), cz = zs * (ID / 2 + 0.2), ik = 'iod' + (iods.length + 1);
  iods.push({ ik, cx, cz, xs, zs });
  dies.push({ key: ik, part: 'iod', color: C.iod, cx, cz, w: IW, d: ID, h: 0.5, glass: 0.5, up: 'dies', zc: zs > 0 ? ZC : undefined, lab: iods.length === 1 ? [cx - 3, cz - ID / 2 + 0.8] : null });
  const edgeX = cx + xs * IW / 2;                            // outer edge of this IOD, facing its two stacks
  const E = (a, w) => edgeX - xs * (a + w / 2);              // x of a strip that starts a mm in from that edge
  for (const k of [-1, 1]) {
    const sz = cz + k * (SD / 2 + 0.5); n++;
    stacks.push({ key: 's' + n, n, die: ik, cx: xs * (IW + 0.2 + GAP + SD / 2), cz: sz, face: xs < 0 ? 'x+' : 'x-', on: true, gen: 'hbm3_12', parent: 'dies', zc: zs > 0 && k < 0 ? ZC : undefined });
    blocks.push({ key: 'mc' + n, part: 'mc', color: C.mc, label: ['HBM3 controller', 'Mem ctrl', 'MC'], die: ik, parent: 'edge:s' + n, depth: 0, n, layer: 'iod', cx: E(MC0, MCW), cz: sz, w: MCW, d: 8 });
  }
  blocks.push({ key: 'llc' + iods.length, part: 'llc', color: C.cache, label: ['AMD Infinity Cache (LLC)', 'Infinity Cache', 'LLC'], die: ik, parent: 'dies', depth: 0, n: iods.length, layer: 'iod', dark: 1, cx: E(LLC0, LLCW), cz, w: LLCW, d: ID - 1 });
  // Two inter-package link blocks on the outer short edge of the IOD. Place is approximate.
  for (let i = 0; i < 2; i++) blocks.push({ key: 'ifl' + iods.length + (i ? 'b' : 'a'), part: 'iflink', color: C.link, label: ['x16 link', 'x16'], die: ik, parent: 'dies', depth: 0, layer: 'iod', n: iods.length, pcie: iods.length === 1 && i === 0,
    cx: cx - xs * (X_OUT - X_IN) / 2 + (i ? 2.2 : -2.2), cz: cz + zs * (ID / 2 - 0.4), w: 4.0, d: 0.5 });
  // Two XCDs on this IOD, against its inner edge
  for (const k of [-1, 1]) {
    xn++; const xk = 'x' + xn, xcx = cx - xs * (IW / 2 - X_IN - XW / 2), xcz = cz + k * (ID / 4);
    dies.push({ key: xk + 'body', part: 'xcd', color: C.die, cx: xcx, cz: xcz, w: XW, d: XD, h: 0.3, lift: 0.5, glass: 0.4, up: xk, lab: xn === 2 ? [xcx + 2, xcz - XD / 2 + 0.6] : null });
    xcd(xk, xn, xcx - XW / 2, xcz - XD / 2, k > 0);
  }
}
// One XCD. Which blocks exist comes from AMD's Fig. 3, a conceptual block diagram: 40 CUs, the unified compute system, four ACEs, the scheduler and the 4 MB L2.
// The L2 lies along the edge that faces the other XCD on the same IOD, as AMD's Fig. 6 draws it. l2Top: that edge is the top one.
function xcd(xk, num, x0, z0, l2Top) {
  const L = (x, z, w, d) => R(x0 + x, z0 + z, w, d);
  const put = (id, part, color, r, label, o) => blocks.push(Object.assign({ key: xk + '.' + id, part, color, label, die: xk + 'body', parent: xk, depth: 0, layer: 'xcd' }, r, o || {}));
  blocks.push(Object.assign({ key: xk, part: 'xcd', nomesh: true, stop: 'xcd', parent: 'dies', depth: 0, n: num, die: xk + 'body' }, L(0, 0, XW, XD)));
  put('l2', 'l2', C.l2, L(0.2, l2Top ? 0.2 : XD - 1.4, XW - 0.4, 1.2), ['4 MB L2 cache', 'L2 cache', 'L2'], { dark: 1 });
  const zo = l2Top ? 1.5 : 0.2;                              // the other blocks fill the 8.3 mm that is left
  put('glob', 'glob', 0x2a7f92, L(0.2, zo, 1.9, 3.7), ['Global resources', 'Global']);
  put('hws', 'hws', C.ace, L(0.2, zo + 3.8, 1.9, 4.5), ['HWS hardware scheduler', 'Hardware scheduler', 'HWS'], { dark: 1 });
  const gx = 2.3, gw = XW - 0.2 - gx, cw = (gw - 0.4) / 5, ch = 0.55;
  for (let i = 0; i < 40; i++) put('cu' + i, 'cu', C.cu, L(gx + (i % 5) * (cw + 0.1), zo + Math.floor(i / 5) * (ch + 0.1), cw, ch), ['CU' + i, '' + i], { stop: 'cu', n: i, off: i >= 38, minPx: 4 });
  put('ucs', 'ucs', C.ace, L(gx, zo + 5.25, gw, 0.5), ['Unified compute system', 'UCS'], { dark: 1 });
  const aw = (gw - 0.3) / 4;
  for (let i = 0; i < 4; i++) {
    put('ace' + i, 'ace', C.ace, L(gx + i * (aw + 0.1), zo + 5.85, aw, 1.5), ['ACE' + i + ' compute accelerator', 'ACE' + i], { dark: 1, n: i });
    put('hqd' + i, 'hqd', C.ace, L(gx + i * (aw + 0.1), zo + 7.45, aw, 0.85), ['HQD0-7', 'HQD'], { dark: 1 });
  }
}
// Inside one CU after AMD's Fig. 4 (a conceptual strip). Built when a stop focuses that CU.
function cuDetail(b) {
  const x0 = b.cx - b.w / 2, z0 = b.cz - b.d / 2, out = [];
  const F = (x, w) => R(x0 + x / 1375 * b.w, z0 + 0.1 * b.d, w / 1375 * b.w, 0.8 * b.d);
  const put = (id, part, color, r, label, o) => out.push(Object.assign({ key: b.key + '/' + id, part, color, label, die: b.die, parent: b.key, depth: (b.depth || 0) + 1, layer: 'xcd' }, r, o || {}));
  put('sch', 'cusched', C.ace, F(14, 114), ['Scheduler', 'Sched'], { dark: 1 });
  put('lds', 'lds', 0x6aaec0, F(135, 148), ['Local data share', 'LDS'], { dark: 1 });
  put('mx', 'matrix', C.tensor, F(325, 398), ['Matrix core unit', 'Matrix core']);
  put('sh', 'shader', 0x2c8a57, F(725, 398), ['Shader core', 'Shader']);
  put('l1', 'cul1', C.cache, F(1248, 112), ['L1 cache', 'L1'], { dark: 1 });
  return out;
}
// Infinity Fabric between the IODs: token links in the interposer across each gap (route not published).
const ifr = [];
for (const zs of [-1, 1]) for (let i = 0; i < 7; i++) ifr.push(R(-1.7, zs * (2.5 + i * (ID - 4.5) / 6) - 0.15, 3.4, 0.3));
for (const xs of [-1, 1]) for (let i = 0; i < 5; i++) ifr.push(R(xs * (2.5 + i * (IW - 4.5) / 4) - 0.15, -1.7, 0.3, 3.4));
tokens.push({ key: 'if', part: 'if', at: 'rdl', color: C.mc, rects: ifr, up: 'dies', lab: [0, 2.5] });

const iodsRect = union(...iods.map(i => R(i.cx - IW / 2, i.cz - ID / 2, IW, ID)));
const all = union(iodsRect, ...stacks.map(s => R(s.cx - SD / 2, s.cz - SD / 2, SD, SD)));
blocks.unshift(Object.assign({ key: 'dies', part: 'dies', nomesh: true, stop: 'dies', depth: 0 }, grow(all, 0.5)));

const F1 = 'AMD CDNA 3 white paper, Fig. 1', F3 = 'AMD CDNA 3 white paper, Fig. 3', F4 = 'AMD CDNA 3 white paper, Fig. 4', F6 = 'AMD CDNA 3 white paper, Fig. 6';
const parts = {
  pkg: { n: 'MI300X package', t: 'The MI300X package is AMD\'s complete GPU: a dozen chiplets and eight memory stacks on one carrier. A chiplet is a small die that does one part of the job of a large chip. Eight XCDs (Accelerator Complex Dies) do the compute. They are stacked in pairs on four IODs (I/O Dies). The IODs hold the Infinity Cache and the interface to HBM3 (High Bandwidth Memory 3), and each one fans out to two HBM3 stacks. AMD\'s Infinity Fabric ties the dies together. AMD gives no dimensions. Fig. 1 is a render of the MI300 Series, and the one shown has CPU dies (CCDs, Core Complex Dies), so it is not the MI300X itself. Die sizes and places here are approximate.',
    k: () => [['XCDs', '8', 'v'], ['IODs', '4', 'v'], ['HBM3', '8 stacks, 192 GB, 5.3 TB/s', 'v'], ['Compute units', '304 active (8 × 38)', 'v'], ['Max power', '750 W', 'v'], ['Die sizes and places', 'approximate', 'a']], s: [SRC.wp, SRC.roc], f: F1 },
  dies: { n: 'Dies, from above', t: 'This view shows all the dies of the package from above. The XCDs (Accelerator Complex Dies) do the compute, and the IODs (I/O Dies) under them join them to the memory. There are four IODs in a 2 × 2 block, two XCDs on each, and four HBM3 (High Bandwidth Memory 3) stacks on each side. Use the Show control to see the XCD layer or the IOD layer alone. AMD does not publish a floor plan. What is drawn inside each die follows AMD\'s conceptual diagrams. Fig. 6 gives the order on an IOD: HBM3, then the Infinity Cache strip, then the XCDs, with each L2 (level 2) cache on the side of its XCD that faces the other XCD. Everything else about the places is approximate. The XCDs are numbered as in AMD\'s Fig. 2: 1 to 4 down the left, 5 to 8 down the right.',
    k: () => [['IOD process', 'TSMC 6 nm', 'v'], ['XCD process', 'TSMC 5 nm', 'v'], ['Stacks per IOD', '2', 'v'], ['Order on an IOD', 'HBM3, Infinity Cache, XCDs, as in Fig. 6', 'v'], ['IODs in a 2 × 2 block, four stacks per side', 'my reading of the Fig. 1 render (MI300 Series, shown with CCDs)', 'a'], ['XCD numbers', 'as in Fig. 2. Which XCD sits on which IOD is not published', 'a']], s: [SRC.wp], f: F1 + ', Fig. 2 and Fig. 6' },
  iod: { n: 'IOD (I/O Die)', t: 'An IOD (I/O Die) is the die that joins the compute dies to the memory and to the rest of the system. I/O means input and output. Every weight passes through an IOD on its way from memory to the compute. MI300X has four IODs. Each sits under a pair of XCDs (Accelerator Complex Dies), the compute dies. AMD: the IODs "contain a brand new AMD Infinity Cache and the HBM3 interface to the on-package memory and are connected to the rest of the system by the AMD Infinity Fabric network." AMD does not say which way the IOD\'s circuit face points. The blocks are drawn on its bottom face, as on the other dies that sit on bumps. Drawn as glass.',
    k: () => [['Count', '4', 'v'], ['Process', 'TSMC 6 nm', 'v'], ['Stacks per IOD', '2', 'v'], ['Inter-package links per IOD', '2 × 16 lanes', 'v'], ['Size', '13.6 × 23.2 mm drawn', 'a']], s: [SRC.wp] },
  xcd: { n: 'XCD (Accelerator Complex Die)', t: 'An XCD (Accelerator Complex Die) is the GPU compute die of the MI300X. All the math of a model runs on the eight XCDs. Each XCD holds 40 CUs (Compute Units), of which 38 are active, a 4 MB L2 (level 2) cache, four asynchronous compute engines and a hardware scheduler. AMD says the XCDs are "vertically stacked" on the IODs (I/O Dies) and does not describe the bond in this paper. Which blocks are inside comes from AMD\'s Fig. 3, which is a conceptual diagram. It is not a floor plan. One place comes from Fig. 6: the L2 is on the side that faces the other XCD on the same IOD.',
    k: () => [['Count', '8, two on each IOD', 'v'], ['Process', 'TSMC 5 nm', 'v'], ['Compute units', '40, 38 active', 'v'], ['L2', '4 MB', 'v'], ['Size', '9.1 × 10 mm drawn, to fit on the IOD beside the Infinity Cache', 'a'], ['L2 place', 'toward the other XCD of the pair, as in Fig. 6. Fig. 3 draws it down the right side', 'v'], ['Places of the other blocks', 'conceptual', 'a']], s: [SRC.wp, SRC.roc], f: F3 },
  cu: { n: 'CU (Compute Unit)', t: 'A CU (Compute Unit) is the basic compute block of an AMD GPU. It runs the threads of a program, so the math of a model runs inside the CUs. It is the counterpart of an NVIDIA SM (Streaming Multiprocessor). AMD: compute units are "complete, highly threaded and parallel processor cores" with instruction fetch, scheduling, execution units and the first caches. Each has a 32 KB L1 (level 1) data cache and a 64 KB local data share, which is memory that the program manages itself. Two CUs share one instruction cache. An XCD (Accelerator Complex Die) has 40 CUs and uses 38. Two are left off for yield.',
    k: c => (c.block && c.block.off ? [['This CU', 'drawn as disabled', 'a']] : []).concat([['Per XCD', '40, 38 active, "2 disabled for yield management"', 'v'], ['Which two are off', 'not published; CU38 and CU39 are hatched as a stand-in', 'a'], ['L1 data cache', '32 KB', 'v'], ['Local data share', '64 KB', 'v'], ['Grid of 5 × 8', 'my layout; Fig. 3 draws CU0 to CU39 in a row', 'a']]), s: [SRC.wp, SRC.roc], f: F3 },
  cusched: { n: 'Scheduler (in a CU)', t: 'The scheduler of a CU (Compute Unit) is the circuit that puts the instructions of the threads on that unit in order. A CU is the basic compute block of an AMD GPU. The scheduler is the first block of AMD\'s Fig. 4.', k: () => [['Shown in', 'Fig. 4', 'v'], ['Size', 'not given', 'a']], s: [SRC.wp], f: F4 },
  lds: { n: 'LDS (local data share)', t: 'The LDS (local data share) is a block of SRAM (static random-access memory) inside the CU (Compute Unit) that the program fills and reads itself. It keeps working data next to the math units. It is the counterpart of NVIDIA\'s shared memory.', k: () => [['Size', '64 KB per CU', 'v']], s: [SRC.wp], f: F4 },
  matrix: { n: 'Matrix core unit', t: 'The matrix core unit is the circuit in a CU (Compute Unit) that multiplies matrices. Matrix multiply is most of the math of a neural network. The unit works on AI data types. AMD says the biggest CDNA 3 gains are here. CDNA 3 is the name of the architecture of this GPU.',
    k: () => [['Matrix FP16 or BF16', '2,048 FLOPS per clock per CU', 'v'], ['Matrix FP8 or INT8', '4,096 per clock per CU', 'v'], ['Matrix cores on MI300X', '1,216', 'v']], s: [SRC.wp, SRC.roc], f: F4 },
  shader: { n: 'Shader core', t: 'The shader core is the vector unit of the CU (Compute Unit). It runs the general element-wise math, which is math done on each number of a list on its own. The name comes from graphics.', k: () => [['Vector FP32', '256 FLOPS per clock per CU', 'v'], ['Stream cores on MI300X', '19,456', 'v']], s: [SRC.wp, SRC.roc], f: F4 },
  cul1: { n: 'L1 cache (in a CU)', t: 'The L1 (level 1) cache is the vector data cache of the CU (Compute Unit). A cache is a small, fast memory that keeps recently used data close to the compute. This one feeds the vector register file and the LDS (local data share). Its lines are 128 bytes.', k: () => [['Size', '32 KB', 'v'], ['Line size', '128 B', 'v']], s: [SRC.wp], f: F4 },
  glob: { n: 'Global resources', t: 'Global resources are the blocks of an XCD (Accelerator Complex Die) that all of its CUs (Compute Units) share. AMD\'s Fig. 3 groups the scheduler, the hardware queues and the four ACEs (asynchronous compute engines) as this shared set. These blocks hand out the work, and the CUs do it.', k: () => [['Shown in', 'Fig. 3', 'v']], s: [SRC.wp], f: F3 },
  hws: { n: 'HWS (hardware scheduler)', t: 'The HWS (hardware scheduler) is a block of the XCD (Accelerator Complex Die) in AMD\'s Fig. 3. A scheduler decides which work runs next. The paper lists the scheduler among the shared global resources of the XCD and says no more about it.', k: () => [['Shown in', 'Fig. 3', 'v']], s: [SRC.wp], f: F3 },
  ucs: { n: 'Unified compute system', t: 'Unified compute system is the label on a bar in AMD\'s Fig. 3, between the CUs (Compute Units) and the four ACEs (asynchronous compute engines). The paper does not describe it further, so its function is not given here.', k: () => [['Shown in', 'Fig. 3', 'v']], s: [SRC.wp], f: F3 },
  ace: { n: 'ACE (asynchronous compute engine)', t: 'An ACE (asynchronous compute engine) is the block that hands work to the CUs (Compute Units) of an XCD (Accelerator Complex Die). AMD: they "send compute shader workgroups to the Compute Units". An XCD has four. Each ACE is associated with the 40 CUs of the die.', k: () => [['Per XCD', '4', 'v']], s: [SRC.wp, SRC.roc], f: F3 },
  hqd: { n: 'HQD0-7 (hardware queues)', t: 'HQD0-7 is the label on a box under each ACE (asynchronous compute engine) in Fig. 3. It marks hardware queues 0 to 7. A queue holds work that waits to run. The paper lists "hardware queues" among the global resources and does not spell out HQD. The glossary of AMD\'s Linux driver gives HQD as Hardware Queue Descriptor.', k: () => [['Per ACE', '8 (HQD0 to HQD7)', 'v']], s: [SRC.wp], f: F3 },
  l2: { n: 'L2 cache (in an XCD)', t: 'The L2 (level 2) cache of an XCD (Accelerator Complex Die) is the memory that all 38 active CUs (Compute Units) of that die share. It keeps recently used data close to the compute. AMD: it serves "to coalesce all the memory traffic for the die". It is the single point where an XCD meets its IOD (I/O Die), across sixteen 64-byte channels. AMD: "The L2 itself is coherent within an XCD." Fig. 6 draws the two L2s of an XCD pair side by side, where the two XCDs meet.',
    k: () => [['Size', '4 MB, 16-way, 16 channels of 256 KB', 'v'], ['Read bandwidth, all XCDs', 'up to 34.4 TB/s', 'v'], ['Fig. 6 legend', 'says 51.6 TB/s; the paper does not explain the gap', 'v'], ['To the IOD', '16 channels × 64 bytes', 'v'], ['Place', 'the edge that faces the other XCD, as in Fig. 6', 'v'], ['Size of the block', 'approximate', 'a']], s: [SRC.wp, SRC.roc], f: F3 + ' and Fig. 6' },
  llc: { n: 'AMD Infinity Cache (LLC)', t: 'The AMD Infinity Cache is an LLC (last-level cache): the last cache that a read can hit before it goes out to memory. It sits on the IOD (I/O Die), between HBM (High Bandwidth Memory) and the L2 (level 2) caches of the XCDs (Accelerator Complex Dies). It is a memory-side cache: it holds copies of what is in memory and never holds dirty data. Each HBM stack has 16 channels in it, and each channel has 2 MB. AMD\'s Fig. 6 draws it as a strip on the IOD, beside the XCDs, on the side toward the HBM. It is drawn the same way here: between the memory controllers and the XCDs, not under them.',
    k: () => [['Size', '256 MB in total, 128 channels of 2 MB', 'v'], ['Per IOD', '64 MB (2 stacks × 16 × 2 MB)', 'd'], ['Peak bandwidth', '17.2 TB/s', 'v'], ['Place on the IOD', 'between the HBM3 side and the XCDs, as in Fig. 6', 'v'], ['Size of the strip', 'approximate', 'a']], s: [SRC.wp], f: F6 },
  mc: { n: 'HBM3 memory controller', t: 'A memory controller is the logic that turns the reads and writes of the chip into commands for the memory, and puts them in order. This one serves one HBM3 (High Bandwidth Memory 3) stack. AMD: "the memory controllers drive a bus that operates at 5.2 Gbps". The paper says the IOD (I/O Die) holds "the HBM3 interface" and that caches sit close to the memory controllers. One controller block is drawn for each stack, behind the strip of the PHY (physical layer circuit), which moves the bits. AMD does not draw it.',
    k: () => [['Bus speed', '5.2 Gbps', 'v'], ['Size and place', 'approximate', 'a']], s: [SRC.wp] },
  iflink: { n: 'Inter-package link', t: 'An inter-package link joins this GPU package to another package: another GPU or the host. It lets several GPUs work on one model. AMD: "Each IOD includes two 16-lane, bi-directional inter-package AMD Infinity Fabric links for connecting to other AMD accelerators. One of the links is multi-purpose and can be configured to act as a x16 PCIe Gen 5 for pure I/O functionality." On an MI300X that gives seven Infinity Fabric links to other GPUs and one PCIe (PCI Express) link to the host.',
    k: c => (c.block && c.block.pcie ? [['This link', 'drawn as the one used as PCIe to the host; which link that is, is not published', 'a']] : []).concat([['Per IOD', '2 × 16 lanes, up to 32 Gbps', 'v'], ['MI300X in total', '7 × x16 Infinity Fabric + 1 × x16 PCIe Gen 5', 'v'], ['Place on the IOD', 'approximate', 'a']]), s: [SRC.wp] },
  if: { n: 'Infinity Fabric between IODs', t: 'Infinity Fabric is AMD\'s name for the network that joins its dies and its chips. Here it joins the four IODs (I/O Dies) inside the package. AMD says the IODs are "connected to the rest of the system by the AMD Infinity Fabric network". It does not draw how the links run from IOD to IOD. The short lines across the gaps are a symbol, placed in the interposer.',
    k: () => [['Route', 'not published', 'a']], s: [SRC.wp] },
  edge: { n: 'How a stack connects', t: 'This view shows how one HBM3 (High Bandwidth Memory 3) stack joins the chip. It is the path that every weight takes from memory to the compute units. Follow one byte. It leaves the stack through the PHY (physical layer circuit) on its base die and crosses to the IOD (I/O Die) on wires in the package. On the IOD it meets the HBM3 interface: a PHY and a memory controller. Next to them is the Infinity Cache. A read that hits the cache stops there. From the cache the data goes up into the L2 (level 2) of an XCD (Accelerator Complex Die), then to a compute unit.',
    k: () => [['Data wires per stack', '1,024', 'v'], ['Bus speed', '5.2 Gbps', 'v'], ['Per stack', '665.6 GB/s (1,024 × 5.2 ÷ 8)', 'd'], ['Capacity per stack', '24 GB', 'v'], ['Interleave', 'the paper shows stacks interleaved every 4 KiB for MI300A', 'v']], s: [SRC.wp, SRC.sk, SRC.ss], f: F6 },
  stack: { n: 'HBM3 stack', t: 'An HBM3 stack is a pile of memory dies on a base die. HBM3 is the third generation of High Bandwidth Memory. The stack holds the weights of the model inside the package. This is one of eight HBM3 stacks, two for each IOD (I/O Die). They are drawn four on each side of the IOD block, my reading of AMD\'s Fig. 1 render. Fig. 6 shows two stacks beside one IOD. AMD does not give the stack height or the die count.',
    k: () => [['Stacks', '8 × HBM3, 24 GB each', 'v'], ['Capacity', '192 GB', 'v'], ['Bandwidth', '5.3 TB/s', 'v'], ['Footprint', '11 × 11 mm (SK hynix HBM3)', 'a'], ['Dies', '12-high drawn (24 GB ÷ 16 Gb dies, SK hynix slide 5)', 'a']], s: [SRC.wp, SRC.roc, SRC.sk] }
};

const facts = [
  ['MI300X dies', '8 XCDs and 4 IODs, 8 HBM3 stacks, tied together by Infinity Fabric', 'v', WP('p. 3') + ', ' + A(ROC, 'ROCm MI300 docs')],
  ['Processes', 'XCD on TSMC 5 nm, IOD on TSMC 6 nm', 'v', WP('pp. 5 and 10')],
  ['XCD contents', '40 CUs (38 active, "2 disabled for yield management"), 32 KB L1 per CU, unified compute system, ACE0 to ACE3 each with HQD0-7, HWS hardware scheduler, global resources, 4 MB L2', 'v', WP('Fig. 3 and p. 5') + ', ' + A(ROC, 'ROCm MI300 docs')],
  ['Compute units in total', '304 active', 'v', WP('p. 5')],
  ['Which CUs are disabled', 'CU38 and CU39 hatched on every XCD', 'a', 'Not published. A stand-in'],
  ['XCD block places', 'CUs in a 5 × 8 grid, scheduler and global resources on one side, ACEs and queues below', 'a', 'Fig. 3 is a "conceptual block diagram". AMD publishes no XCD floor plan'],
  ['XCD L2 place', 'along the edge that faces the other XCD on the same IOD', 'v', WP('Fig. 6') + ' draws the two L2s where the two XCDs meet. Fig. 3 draws the L2 down the right side of one XCD. Fig. 6 is followed, because it is the figure that shows the dies in place'],
  ['XCD numbers', 'XCD 1 to 4 down the left, 5 to 8 down the right', 'a', WP('Fig. 2') + ' numbers them this way in a block diagram. Which XCD sits on which IOD is not published'],
  ['CU contents', 'scheduler, local data share (64 KB), matrix core unit, shader core, L1 cache (32 KB, 128 B lines); instruction cache shared by two CUs', 'v', WP('Fig. 4, pp. 8 and 9')],
  ['XCD L2', '4 MB, 16-way, 16 channels of 256 KB, up to 34.4 TB/s aggregate read. Fig. 6 legend says 51.6 TB/s', 'v', WP('p. 10 and Fig. 6')],
  ['IOD', 'under a pair of XCDs ("vertically stacked"), holds the Infinity Cache and the HBM3 interface', 'v', WP('p. 10')],
  ['Infinity Cache', '256 MB, 16-way, 128 channels of 2 MB, 16 channels per stack, 17.2 TB/s peak, memory-side', 'v', WP('pp. 10 and 11')],
  ['Infinity Cache per IOD', '64 MB', 'd', '2 stacks × 16 channels × 2 MB'],
  ['Infinity Cache place', 'a strip on each IOD, between its stacks and its XCDs, not covered by the XCDs', 'v', WP('Fig. 6')],
  ['Infinity Cache strip size', '1.6 mm wide, the length of the IOD', 'a', 'My choice. No dimensions are published'],
  ['MI300X memory', '8 HBM3 stacks of 24 GB, 192 GB, bus at 5.2 Gbps, 5.3 TB/s', 'v', WP('p. 11') + ', ' + A(ROC, 'ROCm MI300 docs')],
  ['Bandwidth per stack', '665.6 GB/s', 'd', '1,024 bits × 5.2 Gbps ÷ 8'],
  ['Stacks per IOD', '"each IOD fans out through the package to two stacks of memory"', 'v', WP('p. 11')],
  ['Stack places', 'four on each side of the IOD block, two beside each IOD', 'a', 'My reading of the ' + WP('Fig. 1') + ' render. That render is of the MI300 Series and shows CCDs, so it is the MI300A layout. ' + WP('Fig. 6') + ' shows two stacks beside one IOD'],
  ['HBM3 die count and height', '12-high, 720 µm drawn', 'a', 'AMD does not state them. 24 GB ÷ 16 Gb dies = 12 (' + A(SK, 'SK hynix slide 5') + ')'],
  ['Inter-package links', 'each IOD has two 16-lane links, up to 32 Gbps; one can act as x16 PCIe Gen 5. MI300X: 7 × x16 Infinity Fabric and 1 × x16 PCIe Gen 5 to the host', 'v', WP('p. 15 and the specification table')],
  ['Link block places', 'two blocks on the outer short edge of each IOD', 'a', 'AMD does not draw them'],
  ['HBM3 interface on the IOD', 'a PHY strip at the edge and one controller block per stack', 'a', 'AMD names "the HBM3 interface" and "memory controllers" and draws neither'],
  ['MI300X die sizes, places, bond and IOD face', 'IOD 13.6 × 23.2 mm, XCD 9.1 × 10 mm drawn, IODs in a 2 × 2 block', 'a', 'No dimensions are published. The IOD is sized so that two 11 mm stacks fit along its long edge. The XCD is sized to fit on the IOD beside the Infinity Cache strip. The paper says "vertically stacked" and does not describe the bond or which way the IOD faces'],
  ['Interposer', 'drawn like the others', 'a', WP('Fig. 1') + ' shows a slab under the dies and stacks and does not name it'],
  ['Infinity Fabric between IODs', 'token lines across the gaps', 'a', 'AMD does not draw the route'],
  ['Max power', '750 W', 'v', WP('specification table and footnote MI300-15')]
];

export default {
  id: 'mi300x', name: 'MI300X', short: 'MI300X', vendor: 'AMD', year: 2023,
  blurb: 'Eight XCDs on four IODs, eight HBM3 stacks. AMD CDNA 3.',
  gens: ['hbm3_12'], genNote: 'AMD gives 24 GB per stack and no die count. 12-high is drawn.',
  parts, facts, sources: SRC,
  genOver: { hbm3_12: { nSt: 'a', pin: '5.2 Gbps (AMD)' } },  // AMD gives 24 GB per stack and no die count
  hatchNote: 'hatched: disabled (stand-ins)',
  phyxNote: ['On MI300X', 'the IOD holds "the HBM3 interface". AMD does not say which face', 'a'],
  interpNote: ['On MI300X', 'AMD\'s Fig. 1 shows a slab here and does not name it', 'a'],
  nameOf(key, b) {
    if (/^s\d$/.test(key)) return 'HBM3 stack ' + key[1];
    if (/^iod\d$/.test(key)) return 'IOD ' + key[3];
    const xb = key.match(/^x(\d)body$/); if (xb) return 'XCD ' + xb[1];
    if (!b) return;
    const m = key.match(/^x(\d)/);
    if (b.part === 'xcd') return 'XCD ' + b.n;
    if (b.part === 'cu') return 'CU' + b.n + ' of XCD ' + m[1];
    if (b.part === 'ace') return 'ACE' + b.n + ' of XCD ' + m[1];
    if (b.part === 'edge') return 'HBM edge, stack ' + b.n;
    if (b.part === 'llc') return 'Infinity Cache on IOD ' + b.n;
  },
  crumb(key, b) { if (!b) return; if (b.part === 'xcd') return 'XCD ' + b.n; if (b.part === 'cu') return 'CU' + b.n; if (b.part === 'edge') return 'HBM edge ' + b.n; },
  start: 'dies', // open on the floor plan
  order: ['pkg', 'dies', 'xcd', 'cu', 'edge', 'stack'],
  stops: {
    pkg: { name: 'Package', kind: 'iso', part: 'pkg', rect: grow(all, 3), h: 4, labels: ['pk'] },
    dies: { name: 'Dies, top view', parent: 'pkg', kind: 'top', focus: 'dies', part: 'dies', labels: [], layer: 'xcd' },
    xcd: { name: 'XCD', parent: 'dies', kind: 'top', multi: true, part: 'xcd', margin: 1.15, labels: [], layer: 'xcd' },
    cu: { name: 'CU', parent: 'xcd', kind: 'top', multi: true, part: 'cu', margin: 1.5, labels: [], detail: true, layer: 'xcd' },
    edge: { name: 'HBM edge', parent: 'dies', kind: 'top', multi: true, part: 'edge', margin: 1.12, labels: ['phy'], layer: 'iod' },
    stack: { name: 'HBM stack', parent: 'pkg', scene: 'stack' }
  },
  layers: [['all', 'All'], ['xcd', 'XCD layer'], ['iod', 'IOD layer']],
  // In a layer view, the other layer fades. XCD keys start with x and a digit.
  ghost(layer, key, part) { const isX = /^x\d/.test(key); return layer === 'xcd' ? (!isX && (part === 'llc' || part === 'mc' || part === 'iflink')) : layer === 'iod' ? isX : false; },
  geometry() {
    return {
      packages: [{ sub: { w: 76, d: 76 }, interp: { w: all.w + 3, d: all.d + 3 }, zc: ZC }],
      dies, blocks, stacks, tokens,
      labels: [['interp', 0, 0, -ID - 1.5], ['sub', 30, -0.18, 34]],
      cut: { axis: 'z', c: ZC, from: 40, txt: 'Section through two HBM stacks, two IODs and two XCDs. The HBM interface is drawn on the bottom face of each IOD' }
    };
  },
  detail: b => (b.part === 'cu' ? cuDetail(b) : null),
  legend: [['die', 'XCD'], ['iod', 'IOD'], ['cu', 'Compute unit'], ['l2', 'L2 cache'], ['cache', 'Infinity Cache'], ['ace', 'ACE, scheduler, queues'], ['mc', 'Memory controller, Infinity Fabric'], ['phy', 'PHY and wires'], ['link', 'Inter-package links'], ['dram', 'HBM3 stack'], ['off', 'Disabled for yield (which units: not published)']],
  notes: [
    '<b>AMD publishes no floor plan and no dimensions.</b> Die sizes and places are approximate. Fig. 1 is a render of the MI300 Series with CPU dies, not of the MI300X. The blocks inside an XCD and a CU follow AMD\'s conceptual diagrams (Fig. 3 and Fig. 4).',
    '<b>Two places come from AMD\'s Fig. 6.</b> The Infinity Cache is a strip on the IOD between the HBM3 stacks and the XCDs. The L2 of each XCD is on the side that faces the other XCD of the pair.',
    '<b>The XCDs sit on top of the IODs.</b> From above you look through the XCDs at the IODs. Use Show to see one layer.',
    '<b>Hatched CUs are stand-ins.</b> Each XCD has 40 CUs and uses 38. AMD does not say which two are off.',
    '<b>The HBM3 interface is approximate.</b> AMD names it and does not draw it. A PHY strip and one controller per stack are drawn at the IOD edge.'
  ],
  tour: [
    { stop: 'stack', title: 'The stack', text: 'Each MI300X stack holds 24 GB of HBM3 (High Bandwidth Memory 3). Eight stacks give 192 GB. The DRAM (dynamic random-access memory) dies sit on a base die, joined by TSVs (through-silicon vias).', ex: 1 },
    { stop: 'stack', sel: 'phy', title: 'The PHY on the base die', text: 'All bits leave through the base die. Its PHY (physical layer circuit) is on the bottom face, on the side toward the I/O die. It drives 1,024 data wires at 5.2 Gbps.', ex: 1, layer: 'base' },
    { stop: 'stack', sel: 'wires', title: 'Wires in the package', text: 'AMD says each IOD (I/O Die) "fans out through the package to two stacks of memory". The wires are drawn in a silicon interposer. AMD does not name that layer.', ex: 0, cut: 'phy' },
    { stop: 'stack', sel: 'phyx', title: 'The HBM3 interface on the IOD', text: 'The other end is on the I/O die, not on a compute die. That is the main difference from H100.', ex: 0, cut: 'phy' },
    { stop: 'edge', focus: 'edge:s1', sel: 'mc1', title: 'The memory controller', text: 'Now from above, with the XCD (Accelerator Complex Die) layer faded. The controller on the IOD turns reads and writes into DRAM commands for its stack.' },
    { stop: 'edge', focus: 'edge:s1', sel: 'llc1', title: 'The Infinity Cache', text: 'Right behind it, between the controller and the XCDs, is the Infinity Cache: 256 MB across the four IODs, 16 channels per stack. A read that hits here does not touch HBM. It can deliver 17.2 TB/s against 5.3 TB/s from HBM.' },
    { stop: 'xcd', focus: 'x1', sel: 'x1.l2', title: 'The L2 of an XCD', text: 'Data goes up from the IOD into the XCD stacked on it, through sixteen 64-byte channels, into the 4 MB L2 (level 2). The L2 is shared by the 38 active compute units. It is drawn on the side that faces the other XCD, as in AMD\'s Fig. 6.' },
    { stop: 'cu', focus: 'x1.cu0', sel: 'x1.cu0/mx', title: 'The compute unit', text: 'Last hop. The L1 (level 1) cache of a compute unit feeds its registers and its 64 KB local data share. The matrix core does the math.' }
  ]
};
