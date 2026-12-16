// OpenAI Jalapeño. One compute die, one IO chiplet, six HBM4 stacks.
// Facts: OpenAI's Hot Chips 2026 slides 23, 25, 30 and 32 (copies hosted by ServeTheHome; hotchips.org has not posted the deck).
// Slide 32 is a small package floor plan without dimensions. Every size here is read off it and is approximate.
import { C } from '../engine.js';
import { URL, A } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const { OAI, SK, SS } = URL;
const SL = n => A(OAI, 'OpenAI, Hot Chips 2026, slide ' + n);
const SRC = { oai: ['OpenAI Jalapeño slides, Hot Chips 2026 (ServeTheHome copy)', OAI], sk: ['SK hynix, Hot Chips 2026', SK], ss: ['Samsung, Hot Chips 2026', SS] };

/* ---------- Geometry (mm). Slide 32 has no dimensions. ----------
   The slide draws the three stacks of a side inside the length of the die edge, each across from its own dark block.
   Three 11 mm stacks need 33 mm of edge, so the die is drawn 26 x 33 mm, the reticle field. The proportions of the other parts are read off the slide. */
const W = 26, D = 33, X0 = -W / 2, Z0 = -D / 2;             // compute die
const IOD = 9, IOG = 0.5, IZ0 = Z0 - IOG - IOD;             // IO chiplet above the die
const SW = 12.8, SD = 11, GAP = 1.0, PITCH = 11.3;
const L = (x, z, w, d) => R(X0 + x, Z0 + z, w, d), LI = (x, z, w, d) => R(X0 + x, IZ0 + z, w, d);
const blocks = [], stacks = [];
[-1, 1].forEach((side, si) => [0, 1, 2].forEach(i => {
  const n = si * 3 + i + 1, cz = Z0 + D + 0.2 - SD / 2 - (2 - i) * PITCH;   // the bottom stack lines up with the bottom of the die
  stacks.push({ key: 's' + n, n, die: 'cdie', cx: side * (W / 2 + GAP + SW / 2), cz, face: side < 0 ? 'x+' : 'x-', on: true, gen: 'hbm4_12', parent: 'plan', zc: i === 1 ? cz : undefined });
  blocks.push(Object.assign({ key: 'hif' + n, part: 'hbmif', color: C.mc, label: ['HBM4 interface', 'HBM4 IF', 'IF'], die: 'cdie', parent: 'edge:s' + n, depth: 0, n }, R(side < 0 ? X0 + 1.6 : X0 + W - 2.5, cz - 3.95, 0.9, 7.9)));
}));
const all = union(R(X0, IZ0, W, D + IOG + IOD), ...stacks.map(s => R(s.cx - SW / 2, s.cz - SD / 2, SW, SD)));
blocks.unshift(Object.assign({ key: 'plan', part: 'plan', nomesh: true, stop: 'plan', depth: 0 }, grow(all, 0.5)));
// 64 core slices. Slide 25 gives the count. Slide 32 shows a grid with a spine down the middle, too small to count. Two columns of 32 is a stand-in.
const CX = [3.7, 13.4], CWD = 8.5, GRID = D - 2.3, CH = (GRID - 31 * 0.08) / 32;
for (let i = 0; i < 64; i++) {
  const col = i < 32 ? 0 : 1, row = i % 32;
  blocks.push(Object.assign({ key: 'c' + (i + 1), part: 'slice', color: C.core, label: ['Core slice ' + (i + 1), 'Slice ' + (i + 1), '' + (i + 1)], die: 'cdie', parent: 'plan', depth: 1, minPx: 3, stop: 'slice', n: i + 1, col, dark: 1 }, L(CX[col], 1.0 + row * (CH + 0.08), CWD, CH)));
}
blocks.push(Object.assign({ key: 'spine', part: 'spine', color: C.net, label: ['Centre spine', 'Spine'], die: 'cdie', parent: 'plan', depth: 0, dark: 1 }, L(12.35, 1.0, 0.9, GRID)));
// IO chiplet blocks, with the labels slide 32 prints on them
[['pm3', 'PM_3', 0.2, 4.2], ['pm2', 'PM_2', 4.5, 4.4], ['pm1', 'PM_1', 9.0, 4.2], ['pm0', 'PM_0', 13.3, 4.4]].forEach(([k, lbl, x, w]) =>
  blocks.push(Object.assign({ key: k, part: 'pm', color: C.link, label: [lbl], die: 'ioc', parent: 'plan', depth: 0, name: lbl }, LI(x, 0.2, w, 2.0))));
blocks.push(Object.assign({ key: 'pciess', part: 'pciess', color: C.host, label: ['pcie_ss'], die: 'ioc', parent: 'plan', depth: 0 }, LI(18.3, 0.2, 7.0, 2.0)));
blocks.push(Object.assign({ key: 'maxss', part: 'maxss', color: C.sched, label: ['max_ss'], die: 'ioc', parent: 'plan', depth: 0, dark: 1 }, LI(7.2, 7.7, 9.3, 1.1)));

// Inside one core slice, after slide 30 (a concept drawing): tensor, SIMD and scalar engines, an L1, and the fast local view to its HBM slice.
function sliceDetail(b) {
  const x0 = b.cx - b.w / 2, z0 = b.cz - b.d / 2, out = [], flip = b.col === 1;
  const F = (a, w) => { const x = flip ? 1 - a - w : a; return R(x0 + x * b.w, z0 + 0.12 * b.d, w * b.w, 0.76 * b.d); };
  const put = (id, part, color, r, label, o) => out.push(Object.assign({ key: b.key + '/' + id, part, color, label, die: 'cdie', parent: b.key, depth: 2 }, r, o || {}));
  put('lv', 'localview', C.phy, F(0.01, 0.12), ['Fast local view', 'Local view'], { dark: 1 });
  put('l1', 'jl1', C.cache, F(0.15, 0.13), ['L1'], { dark: 1 });
  put('te', 'jtensor', C.tensor, F(0.30, 0.34), ['Tensor engine', 'Tensor']);
  put('si', 'jsimd', C.fp, F(0.66, 0.18), ['SIMD engine', 'SIMD']);
  put('sc', 'jscalar', C.int, F(0.86, 0.13), ['Scalar engine', 'Scalar']);
  return out;
}

const S32 = 'OpenAI Hot Chips 2026, slide 32', S25 = 'OpenAI Hot Chips 2026, slide 25', S30 = 'OpenAI Hot Chips 2026, slide 30';
const parts = {
  pkg: { n: 'Jalapeño package', t: 'The Jalapeño package is OpenAI\'s inference ASIC (application-specific integrated circuit), a chip made for one job. The package holds the compute die, an IO chiplet and the memory stacks on one carrier. Slide 32 shows the package floor plan: one compute die in the middle, an IO chiplet above it, and six stacks of HBM4 (High Bandwidth Memory 4), three on each side. The slide gives no dimensions. Sizes here are read off the slide and are approximate.',
    k: () => [['HBM4 stacks', '6, three on each side', 'v'], ['Memory', '15.4 TB/s, 216 GiB', 'v'], ['Matrix compute', '3.4, 6.7 or 13.4 PFLOP/s by format', 'v'], ['Power', '700 W', 'v'], ['Scale-up network', '128 ASICs at 600 GB/s local, 2,048 at 200 GB/s global', 'v'], ['Package type and size', 'not stated', 'a']], s: [SRC.oai], f: S32 },
  plan: { n: 'Package floor plan', t: 'The package floor plan is a map of where each die sits in the package and of what is on the compute die. It is slide 32, redrawn. The compute die is a regular grid with a bright spine down the middle. Dark blocks on its left and right edges sit across from the six stacks of HBM4 (High Bandwidth Memory 4). The IO chiplet sits above the compute die. Slide 25 says there are 64 core slices, each paired with one slice of HBM, so most reads take a short local path. Slide 32 is too small to show where one core slice ends. The 64 strips drawn here, two columns of 32, are a stand-in.',
    k: () => [['Dies, stacks, edge blocks, spine, labels', 'placed as on slide 32', 'v'], ['Core slice layout', 'two columns of 32: a stand-in. The slide shows a grid of about 15 bands on each side of the spine', 'a'], ['Sizes', 'die 26 × 33 mm, IO chiplet 26 × 9 mm drawn', 'a'], ['Why 33 mm', 'three 11 mm stacks sit along each edge on the slide', 'd']], s: [SRC.oai, SRC.sk], f: S32 },
  cdie: { n: 'Compute die', t: 'The compute die is the piece of silicon that does all the math of the model. Jalapeño has one. Slide 32 shows it as a regular grid with a bright spine down the middle and dark blocks on the two edges that face the HBM4 (High Bandwidth Memory 4) stacks. It sits face down on micro-bumps. Drawn as glass.',
    k: () => [['Count', '1', 'v'], ['Size', '26 × 33 mm drawn', 'a'], ['Process', 'not stated on these slides', 'a']], s: [SRC.oai], f: S32 },
  ioc: { n: 'IO chiplet', t: 'The IO chiplet is a second, smaller die above the compute die on slide 32. IO means input and output, and a chiplet is a small die that does one part of the job of a large chip. From its name and labels, it holds the ports of the chip to the outside. The slide prints five labels on its outer edge (PM_3, PM_2, PM_1, PM_0, pcie_ss) and one near the compute die (max_ss). Slide 25 says the general NoC (network on chip) reaches a "scale-up Ethernet bridge". How the chiplet joins the compute die is not shown.',
    k: () => [['Count', '1', 'v'], ['Size', '26 × 9 mm drawn', 'a'], ['Link to the compute die', 'not shown', 'a']], s: [SRC.oai], f: S32 },
  slice: { n: 'Core slice', t: 'A core slice is one of 64 groups of compute on the die. Each one has its own slice of the HBM (High Bandwidth Memory), so its reads take a short local path. OpenAI splits the compute into 64 core slices and the memory into 64 HBM slices, and pairs them one to one. Each core slice gets a "low-latency, high-bandwidth local view" of its own HBM slice. That is the fastest path on the chip. Slide 30 draws each core with tensor, SIMD (single instruction, multiple data) and scalar engines and an L1 (level 1) block. The slides do not say how many cores a core slice holds, or what an HBM slice is: 64 slices do not divide evenly over 6 stacks.',
    k: c => [['Core slices', '64', 'v'], ['HBM slices', '64, one for each core slice', 'v'], ['Place and shape on the die', 'two columns of 32 strips: a stand-in', 'a'], ['Blocks inside', 'the parts slide 30 lists for one core. A slice may hold more than one core', 'a'], ['Cores per slice', 'not stated', 'a'], ['Numbering', 'mine', 'a']], s: [SRC.oai], f: S25 },
  localview: { n: 'Fast local view', t: 'The fast local view is the direct path from a core to its own slice of HBM (High Bandwidth Memory). It lets a core read its weights without a trip through a shared network. Slide 25: "Pair each core slice with an HBM slice to expose a low-latency, high-bandwidth local view." Slide 30 draws it inside each core. It is drawn on the side of the slice that faces the HBM edge.',
    k: () => [['Shown on', 'slides 25 and 30', 'v'], ['Place and size', 'conceptual', 'a']], s: [SRC.oai], f: S30 },
  jl1: { n: 'L1 (level 1)', t: 'L1 (level 1) is the usual name for the first and smallest cache of a core, the first place where the core looks for data. Slide 30: the engines of a core "share L1 and a fast local memory view". The size is not given.', k: () => [['Size', 'not stated', 'a'], ['Place', 'conceptual', 'a']], s: [SRC.oai], f: S30 },
  jtensor: { n: 'Tensor engine', t: 'The tensor engine is the matrix unit of a core. It multiplies matrices, which is most of the math of a neural network. The spec table gives matrix compute for three pairs of formats.',
    k: () => [['mxfp8 × mxfp8', '3.4 PFLOP/s', 'v'], ['mxfp8 × mxfp4', '6.7 PFLOP/s', 'v'], ['mxfp4 × mxfp4', '13.4 PFLOP/s', 'v'], ['Place and size', 'conceptual', 'a']], s: [SRC.oai], f: S30 },
  jsimd: { n: 'SIMD engine', t: 'The SIMD (single instruction, multiple data) engine is the vector unit of a core. It does the same operation on many numbers at once. Slide 30 lists it next to the tensor and scalar engines.', k: () => [['Place and size', 'conceptual', 'a']], s: [SRC.oai], f: S30 },
  jscalar: { n: 'Scalar engine', t: 'The scalar engine is the unit of a core that works on one number at a time. Slide 30 lists it next to the tensor and SIMD (single instruction, multiple data) engines. Gluon, OpenAI\'s language, programs each core like a thread block.', k: () => [['Place and size', 'conceptual', 'a']], s: [SRC.oai], f: S30 },
  spine: { n: 'Centre spine', t: 'The centre spine is a bright band down the middle of the core grid on slide 32. The slide does not label it, so its function is not known. Slide 25 names two shared fabrics under the core slices: a collective network ("high bandwidth, low latency") and a general NoC, which means network on chip ("lower bandwidth, higher latency, more flexible"). Where those run on the die is not published.',
    k: () => [['Shown on', 'slide 32, unlabeled', 'v'], ['What it is', 'not stated', 'a']], s: [SRC.oai], f: S32 },
  hbmif: { n: 'HBM4 interface block', t: 'The HBM4 interface block is where one stack of HBM4 (High Bandwidth Memory 4) joins the compute die. Every weight enters the die through one of these blocks. Slide 32 shows a dark block on the edge of the compute die across from each HBM4 stack, six in all. The slide does not label them. I read them as the HBM4 interface: the PHY (physical layer circuit) at the edge, which moves the bits, and the controller logic behind it. The PHY strip in front is drawn separately.',
    k: () => [['Shown on', 'slide 32, unlabeled', 'v'], ['Count', '6, one across from each stack', 'v'], ['What it is', 'my reading', 'a'], ['Size', 'the dark block is about 2.3 × 7.9 mm on the slide. Drawn as a 1.2 mm PHY strip and a 0.9 mm block behind it', 'a']], s: [SRC.oai, SRC.ss], f: S32 },
  edge: { n: 'How a stack connects', t: 'This view shows how one HBM4 (High Bandwidth Memory 4) stack joins the compute die. It is the path that every weight takes from memory to the compute units. Follow one byte. It leaves the HBM4 stack through the PHY (physical layer circuit) on its base die and crosses on wires in the package. It arrives at the dark block on the edge of the compute die. From there it goes straight to the core slice that owns that slice of HBM. It does not pass through a big shared cache. The shared networks are used "only when necessary".',
    k: () => [['Data wires per stack', '2,048 (HBM4)', 'v'], ['Per stack', '2.57 TB/s (15.4 ÷ 6), 36 GiB (216 ÷ 6)', 'd'], ['Implied pin speed', 'about 10 Gbps (2.57 TB/s × 8 ÷ 2,048)', 'd'], ['SK hynix HBM4 baseline', '8 Gbps, 2,048 GB/s', 'v'], ['Stack footprint', '11 × 12.8 mm (SK hynix slide 6, Samsung slide 10)', 'v']], s: [SRC.oai, SRC.sk, SRC.ss], f: S32 },
  stack: { n: 'HBM4 stack', t: 'An HBM4 stack is a pile of memory dies on a base die. HBM4 is the fourth generation of High Bandwidth Memory. The stack holds the weights of the model inside the package. This is one of six HBM4 stacks. It is drawn as one clear block on its base die. Its PHY (physical layer circuit) is the glow strip on the bottom face, on the side toward the compute die. OpenAI does not name the HBM vendor or the stack height.',
    k: () => [['Stacks', '6', 'v'], ['Per stack', '36 GiB (216 ÷ 6)', 'd'], ['Dies', '12-high drawn (36 GiB ÷ 24 Gb dies, SK hynix slide 5)', 'a'], ['Footprint', '11 × 12.8 mm', 'v'], ['Which way round', '12.8 mm side away from the die: the PHY is on an 11 mm side (Samsung slide 10), and slide 32 draws each site wider than tall', 'd']], s: [SRC.oai, SRC.sk] },
  pm: { n: 'PM_0 to PM_3', t: 'PM_0 to PM_3 are labels on four blocks along the outer edge of the IO chiplet. Slide 32 prints them as PM_3, PM_2, PM_1 and PM_0. The slide does not say what PM stands for. The spec table lists a scale-up network, and slide 25 a scale-up Ethernet bridge. These blocks may be its ports. That is a guess.',
    k: () => [['Labels', 'as printed on slide 32', 'v'], ['Meaning', 'not stated', 'a']], s: [SRC.oai], f: S32 },
  pciess: { n: 'pcie_ss', t: 'pcie_ss is a label on the outer edge of the IO chiplet on slide 32. It reads like a PCIe (Peripheral Component Interconnect Express) subsystem. PCIe is the standard link between a host computer and its devices. The slides do not describe it.', k: () => [['Label', 'as printed on slide 32', 'v'], ['Meaning', 'not stated', 'a']], s: [SRC.oai], f: S32 },
  maxss: { n: 'max_ss', t: 'max_ss is a label on the IO chiplet near the compute die on slide 32. The slides do not say what it is or what the name means.', k: () => [['Label', 'as printed on slide 32', 'v'], ['Meaning', 'not stated', 'a']], s: [SRC.oai], f: S32 }
};

const facts = [
  ['Package floor plan', 'one compute die, one IO chiplet above it, six HBM4 stacks, three per side', 'v', SL(32)],
  ['Specifications', 'matrix compute 3.4 / 6.7 / 13.4 PFLOP/s (mxfp8×mxfp8, mxfp8×mxfp4, mxfp4×mxfp4), memory 15.4 TB/s and 216 GiB, 700 W', 'v', SL(32)],
  ['Scale-up network', 'local: 128 ASICs at 600 GB/s. Global: 2,048 ASICs at 200 GB/s', 'v', SL(32)],
  ['System of 2,048 ASICs', '27 EFLOP/s (mxfp4×mxfp4), 32 PB/s, 432 TiB', 'v', SL(32)],
  ['Per stack', '2.57 TB/s and 36 GiB', 'd', '15.4 TB/s ÷ 6 and 216 GiB ÷ 6'],
  ['Implied pin speed', 'about 10 Gbps', 'd', '2.57 TB/s × 8 ÷ 2,048 IO. SK hynix\'s HBM4 baseline is 8 Gbps (' + A(SK, 'SK hynix slide 5') + ')'],
  ['HBM4 die count and height', '12-high, 775 µm drawn', 'a', 'OpenAI does not state them. 36 GB ÷ 24 Gb dies = 12 (' + A(SK, 'SK hynix slide 5') + ')'],
  ['Compute die size', '26 × 33 mm drawn', 'a', SL(32) + ' has no dimensions. It draws three stacks along each die edge, each across from its own edge block, inside the length of the edge. Three 11 mm stacks (' + A(SK, 'SK hynix slide 6') + ') need 33 mm. 26 × 33 mm is the reticle field. On the slide the die is about 0.85 times as wide as it is tall'],
  ['IO chiplet size and place', '26 × 9 mm, above the compute die', 'a', 'Place as on ' + SL(32) + '. Size from the proportions on the slide'],
  ['Stack orientation', '12.8 mm side away from the die, 11 mm side along the die edge', 'd', 'The HBM4 PHY sits on an 11 mm side of the base die (' + A(URL.SC, 'Samsung slide 10') + '). ' + SL(32) + ' draws each HBM4 site wider than tall'],
  ['Dark edge blocks', 'six blocks on the compute die edges, one across from each stack', 'v', SL(32) + ' (unlabeled)'],
  ['Dark edge blocks are the HBM4 interface', 'drawn as an interface block behind a PHY strip', 'a', 'My reading. The slide does not label them'],
  ['Core slices and HBM slices', '64 of each, paired one to one through a "local view"', 'v', SL(25)],
  ['Core slice layout', 'two columns of 32 strips, one each side of a centre spine', 'a', 'A stand-in. ' + SL(32) + ' shows a grid with a spine. I count about 15 bands on each side on the small image, which does not map onto 64 slices. Where one core slice ends is not published'],
  ['Shared fabrics', 'collective network (high bandwidth, low latency), general NoC (lower bandwidth, higher latency, more flexible), scale-up Ethernet bridge', 'v', SL(25)],
  ['Centre spine', 'drawn and named, not identified', 'a', SL(32) + ' shows it without a label'],
  ['Core contents', 'tensor, SIMD and scalar engines, an L1, a fast local view', 'v', SL(30)],
  ['Layout inside a core slice', 'five blocks in a row', 'a', SL(30) + ' is a concept drawing of one core. Cores per slice is not stated, so one core per slice is a stand-in'],
  ['IO chiplet labels', 'PM_3, PM_2, PM_1, PM_0, pcie_ss, max_ss', 'v', SL(32)],
  ['128-chip aggregate', '1+ PB/s of HBM4 bandwidth', 'v', SL(23)],
  ['Package technology, interposer, substrate size', 'silicon interposer drawn; substrate 62 × 50 mm drawn', 'a', 'Not stated on these slides'],
  ['Provenance', 'slide copies from ServeTheHome', 'v', 'The slides are OpenAI\'s own. hotchips.org has not posted the deck']
];

export default {
  id: 'jalapeno', name: 'Jalapeño', short: 'Jalapeño', vendor: 'OpenAI', year: 2026,
  blurb: 'One compute die, one IO chiplet, six HBM4 stacks. OpenAI.',
  gens: ['hbm4_12'], genNote: 'Jalapeño has 36 GiB per stack (216 ÷ 6). OpenAI does not give the die count. 12-high is drawn.',
  parts, facts, sources: SRC,
  // OpenAI gives totals only. Die count, per-stack capacity and pin speed are not OpenAI numbers.
  genOver: { hbm4_12: { nSt: 'a', cap: '36 GiB (216 GiB ÷ 6)', capSt: 'd', pin: 'about 10 Gbps implied (15.4 TB/s ÷ 6 × 8 ÷ 2,048). SK hynix lists 8 Gbps', pinSt: 'd' } },
  hatchNote: 'core slice layout: a stand-in',
  phyxNote: ['On Jalapeño', 'slide 32 shows an unlabeled dark block here for each stack', 'a'],
  interpNote: ['On Jalapeño', 'the slides do not name the package technology', 'a'],
  nameOf(key, b) {
    if (/^s\d$/.test(key)) return 'HBM4 stack ' + key[1];
    if (!b) return;
    if (b.part === 'slice') return 'Core slice ' + b.n;
    if (b.part === 'edge') return 'HBM edge, stack ' + b.n;
    if (b.part === 'pm') return b.name;
    if (b.part === 'hbmif') return 'HBM4 interface block, stack ' + b.n;
  },
  crumb(key, b) { if (!b) return; if (b.part === 'slice') return 'Core slice ' + b.n; if (b.part === 'edge') return 'HBM edge ' + b.n; },
  start: 'plan', // open on the floor plan
  order: ['pkg', 'plan', 'slice', 'edge', 'stack'],
  stops: {
    pkg: { name: 'Package', kind: 'iso', part: 'pkg', rect: grow(all, 3), h: 3, labels: ['pk'] },
    plan: { name: 'Floor plan', parent: 'pkg', kind: 'top', focus: 'plan', part: 'plan', labels: [] },
    slice: { name: 'Core slice', parent: 'plan', kind: 'top', multi: true, part: 'slice', margin: 1.25, labels: [], detail: true },
    edge: { name: 'HBM edge', parent: 'plan', kind: 'top', multi: true, part: 'edge', margin: 1.12, labels: ['phy'] },
    stack: { name: 'HBM stack', parent: 'pkg', scene: 'stack' }
  },
  geometry() {
    return {
      packages: [{ sub: { w: 62, d: 52 }, interp: { w: all.w + 3, d: all.d + 3 }, cz: all.cz, zc: stacks[1].cz }],
      dies: [
        { key: 'cdie', part: 'cdie', color: C.die, cx: 0, cz: 0, w: W, d: D, h: 0.78, up: 'plan', zc: stacks[1].cz, lab: [7, Z0 + 2] },
        { key: 'ioc', part: 'ioc', color: C.io, cx: 0, cz: IZ0 + IOD / 2, w: W, d: IOD, h: 0.78, up: 'plan', lab: [-6, IZ0 + 4] }
      ],
      blocks, stacks,
      labels: [['interp', 16, 0, all.cz - all.d / 2 - 1], ['sub', 28, -0.18, all.cz + 24]],
      cut: { axis: 'z', c: stacks[1].cz, from: 30, txt: 'Section through two HBM4 stacks and the compute die. The PHYs are on the bottom faces' }
    };
  },
  detail: b => (b.part === 'slice' ? sliceDetail(b) : null),
  legend: [['core', 'Core slice (layout: a stand-in)'], ['net', 'Centre spine'], ['mc', 'HBM4 interface block'], ['phy', 'PHY and wires'], ['link', 'PM_0 to PM_3'], ['host', 'pcie_ss'], ['sched', 'max_ss'], ['io', 'IO chiplet'], ['dram', 'HBM4 stack']],
  notes: [
    '<b>Everything is read off one slide.</b> OpenAI\'s slide 32 shows a small package floor plan with no dimensions. Which parts exist and where they sit come from it. Every size is approximate. The die is drawn 26 × 33 mm so that three 11 mm stacks fit along each edge, as the slide shows.',
    '<b>The core slice strips are a stand-in.</b> Slide 25 gives 64 core slices. Slide 32 shows a grid with a spine, too small to tell where one slice ends. Two columns of 32 is a guess.',
    '<b>Unlabeled things stay unlabeled.</b> The dark edge blocks, the spine, PM_0 to PM_3, pcie_ss and max_ss are drawn where the slide shows them. What they are is not stated. The text says where I am guessing.',
    '<b>Inside a core slice is a concept.</b> Slide 30 lists the engines of a core. It is not a layout.'
  ],
  tour: [
    { stop: 'stack', title: 'The stack', text: 'Jalapeño has six HBM4 (High Bandwidth Memory 4) stacks, 216 GiB in total. HBM4 doubles the data wires to 2,048 per stack.', ex: 1 },
    { stop: 'stack', sel: 'phy', title: 'The PHY on the base die', text: 'All bits leave through the base die. Its PHY (physical layer circuit) is on the bottom face, on the side toward the compute die. Samsung gives over 8 × 4 mm for the PHY of its HBM4 base die. OpenAI\'s slides do not say whose HBM4 this is.', ex: 1, layer: 'base' },
    { stop: 'stack', sel: 'wires', title: 'Wires in the package', text: 'The wires run under the gap between stack and die. Jalapeño moves 15.4 TB/s over six stacks, about 2.57 TB/s each. That is faster than SK hynix\'s 8 Gbps baseline.', ex: 0, cut: 'phy' },
    { stop: 'stack', sel: 'phyx', title: 'The PHY on the compute die', text: 'The matching PHY is at the edge of the compute die. Slide 32 shows a dark block there for each stack.', ex: 0, cut: 'phy' },
    { stop: 'edge', focus: 'edge:s1', sel: 'hif1', title: 'The interface block', text: 'Now from above. The dark block on the die edge sits across from its stack. The slide does not label it. It is drawn as the HBM4 interface.' },
    { stop: 'plan', sel: 'spine', title: 'No big shared cache', text: 'H100 puts a shared L2 (level 2) between memory and cores. Jalapeño does not show one. Shared networks exist, but OpenAI uses them "only when necessary".' },
    { stop: 'slice', focus: 'c1', sel: 'c1/lv', title: 'The core slice', text: 'Last hop. Each of the 64 core slices has a fast local view of its own slice of HBM. The tensor engine reads its operands from there.' }
  ]
};
