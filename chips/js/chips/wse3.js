// Cerebras WSE-3. One wafer as one chip: 84 dies, 900,000 cores, 44 GB of SRAM. No HBM.
// Facts: Sean Lie (Cerebras), "Wafer-Scale AI", Hot Chips 2024, the deck on hotchips.org: slide 3 (specifications), 29 (WSE-3 core),
// 30 (core, die, wafer), 31 (interconnect), 32 (SRAM memory), 35 and 36 (per-die and per-wafer bandwidth). Slide numbers are page numbers of the PDF. The slides carry no printed numbers.
import { C, box } from '../engine.js';
import { A } from '../hbm.js';
import { R, grow } from '../pkg.js';

const HC = 'https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf';
const SL = n => A(HC, 'Cerebras, Hot Chips 2024, slide ' + n);
const SRC = { hc: ['Cerebras, "Wafer-Scale AI", Hot Chips 2024 (hotchips.org)', HC] };

/* ---------- Geometry (mm) ----------
   46,225 mm2 is 215 x 215 mm. Slide 30 draws the 84 dies as 12 columns by 7 rows, so one die takes 17.9 x 30.7 mm of the wafer.
   10.7k cores per die: drawn as a lattice of 80 x 134 (10,720), a stand-in. Cerebras does not give the grid or the core size. */
const WAF = 215, NC = 12, NR = 7, PX = WAF / NC, PZ = WAF / NR, GAP = 0.4, DW = PX - GAP, DD = PZ - GAP, X0 = -WAF / 2, Z0 = -WAF / 2;
const GX = 80, GZ = 134, PATCH = 16;
const blocks = [], links = [];
blocks.push(Object.assign({ key: 'grid', part: 'grid', nomesh: true, stop: 'grid', depth: 0 }, grow(R(X0, Z0, WAF, WAF), 2)));
for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
  const n = r * NC + c + 1, x = X0 + c * PX + GAP / 2, z = Z0 + r * PZ + GAP / 2;
  blocks.push(Object.assign({ key: 'd' + n, part: 'die', color: C.net, label: ['Die ' + n, '' + n], at: ['grid', 'die', 'core'], parent: 'grid', depth: 0, stop: 'die', n, row: r + 1, col: c + 1, grid: [GX, GZ], dark: 1, cap: R(x, z, DW, 2.4) }, R(x, z, DW, DD)));
  // Token links across the scribe lines, to the die on the right and the die below
  if (c < NC - 1) [0.3, 0.7].forEach(f => links.push(R(x + DW - 0.3, z + DD * f - 0.6, GAP + 0.6, 1.2)));
  if (r < NR - 1) links.push(R(x + DW / 2 - 0.6, z + DD - 0.3, 1.2, GAP + 0.6));
}
const tokens = [{ key: 'xd', part: 'xdie', color: C.link, at: 'board', y: 0.25, up: 'grid', rects: links }];
function wafer({ root, upOf }) { box(root, 'wafer', 0x4a4436, WAF, 0.9, WAF, 0, 0.12 - 0.9, 0, { part: 'wafer', roughness: 0.35, metalness: 0.3 }); upOf.wafer = 'grid'; }

// Inside one die: 256 of its cores as single tiles, at their real pitch. The lattice on the die stands for the rest.
function dieDetail(b) {
  const out = [], cw = b.w / GX, cd = b.d / GZ, c0 = (GX - PATCH) / 2, r0 = (GZ - PATCH) / 2, x0 = b.cx - b.w / 2, z0 = b.cz - b.d / 2;
  for (let r = 0; r < PATCH; r++) for (let c = 0; c < PATCH; c++)
    out.push(Object.assign({ key: b.key + '/c' + (r * PATCH + c + 1), part: 'core', color: C.core, label: null, parent: b.key, depth: 1, minPx: 2, stop: 'core', n: r * PATCH + c + 1, die: undefined, dn: b.n }, R(x0 + (c0 + c) * cw + cw * 0.06, z0 + (r0 + r) * cd + cd * 0.06, cw * 0.88, cd * 0.88)));
  // The note comes after the tiles, so the swatch of the part in the panel takes the colour of a core.
  out.push(Object.assign({ key: b.key + '/note', part: 'core', nomesh: true, parent: b.key, depth: 1, plate: 1, label: ['256 cores drawn one by one', '256 cores drawn'] }, R(x0 + (c0 - 14) * cw, z0 + (r0 - 7) * cd, (PATCH + 28) * cw, 6 * cd)));
  return out;
}
// Inside one core, after the block diagram on slide 29: fabric, memory, registers, two rows of SIMD units.
function coreDetail(b) {
  const out = [], x0 = b.cx - b.w / 2, z0 = b.cz - b.d / 2;
  const put = (id, part, color, x, z, w, h, label, o) => out.push(Object.assign({ key: b.key + '/' + id, part, color, label, parent: b.key, depth: 2, minPx: 2 }, R(x0 + x * b.w, z0 + z * b.d, w * b.w, h * b.d), o || {}));
  put('fab', 'fabric', C.link, 0.05, 0.04, 0.90, 0.09, ['Fabric']);
  put('sram', 'sram', C.cache, 0.05, 0.17, 0.68, 0.27, ['SRAM 48 kB', 'SRAM'], { dark: 1 });
  put('cache', 'cache', C.l2, 0.75, 0.17, 0.20, 0.27, ['Cache 512 B', 'Cache'], { dark: 1 });
  put('gp', 'regs', C.reg, 0.05, 0.48, 0.44, 0.12, ['16 General Purpose', '16 GP']);
  put('ds', 'regs', C.reg, 0.51, 0.48, 0.44, 0.12, ['48 Data Structure', '48 DS']);
  for (let i = 0; i < 8; i++) put('s16_' + i, 'simd16', C.fp, 0.05 + i * 0.1125, 0.64, 0.1025, 0.14, null, { n: i + 1 });
  for (let i = 0; i < 16; i++) put('s8_' + i, 'simd8', C.int, 0.05 + i * 0.05625, 0.82, 0.04725, 0.14, null, { n: i + 1 });
  return out;
}

const S3 = 'Cerebras Hot Chips 2024, slide 3', S29 = 'Cerebras Hot Chips 2024, slide 29', S30 = 'Cerebras Hot Chips 2024, slide 30', S31 = 'Cerebras Hot Chips 2024, slide 31', S34 = 'Cerebras Hot Chips 2024, slides 35 and 36';
const CONCEPT = ['Place and size', 'after the block diagram on slide 29. Not a layout', 'a'];
const parts = {
  wafer: { n: 'WSE-3 wafer', t: 'The WSE-3 (Wafer Scale Engine 3) is a chip made from one whole wafer. A wafer is the round slice of silicon on which chips are made. Cerebras does not cut the wafer into dies and package them. It keeps the square of 84 dies in one piece and wires the dies to each other across the lines where a saw would go. There is no HBM (High Bandwidth Memory) beside it. The memory is SRAM (static random-access memory) inside every core, 44 GB across the wafer. The compute dies of the other chips here are 23 to 33 mm on a side. This one is 215 mm.',
    k: () => [['Silicon', '46,225 mm²', 'v'], ['Side', '215 mm (√46,225)', 'd'], ['Transistors', '4 trillion', 'v'], ['Cores', '900,000', 'v'], ['On-chip memory', '44 GB of SRAM', 'v'], ['Memory bandwidth', '21 PB/s', 'v'], ['Fabric bandwidth', '214 Pbit/s', 'v'], ['Process', 'TSMC 5 nm', 'v'], ['Dies', '84', 'v'], ['HBM', 'none', 'v'], ['Thickness, mounting, power and cooling', 'not drawn', 'a']], s: [SRC.hc], f: S3 },
  grid: { n: 'Die grid', t: 'The die grid is the pattern of 84 identical dies that make up the wafer. A die is one exposure of the mask, so every die is the same. Slide 30 draws the wafer as 84 dies, 12 across and 7 down. Cerebras: "Each die has 2D mesh fabric connecting all cores", and the fabric goes on "across die boundaries at full performance". Software sees one uniform 2D mesh. Cerebras: "Built-in redundancy to route around failures".',
    k: () => [['Dies', '84, drawn 12 × 7 on slide 30', 'v'], ['Die pitch', '17.9 × 30.7 mm (215 ÷ 12, 215 ÷ 7), if the 84 dies fill the square', 'd'], ['Cores per die', '10.7k', 'v'], ['Check', '84 × 10.7k = 899k', 'd'], ['Gap between dies', '0.4 mm drawn', 'a'], ['Numbering', 'mine', 'a']], s: [SRC.hc], f: S30 },
  die: { n: 'Die', t: 'A die here is one of 84 identical tiles of the wafer, each made by one exposure of the mask. It is a grid of about 10,700 cores, joined by a 2D mesh. The mesh carries on into the next die. The lattice on the tile stands for the cores. Cerebras does not give the rows and columns, so 80 × 134 is a stand-in. 256 cores in the middle are drawn one by one.',
    k: () => [['Cores', '10.7k', 'v'], ['Size', '17.9 × 30.7 mm of wafer per die (215 ÷ 12, 215 ÷ 7). Slide 30 draws one die taller than that, about 1 to 2.3', 'd'], ['Memory bandwidth', '255 TB/s', 'v'], ['Inter-die IO', '2,880 GB/s, 480 × 24 Gb/s parallel', 'v'], ['SRAM', 'about 0.5 GB (44 GB ÷ 84)', 'd'], ['Core lattice', '80 × 134 drawn', 'a'], ['Core pitch', 'about 0.23 mm (√(17.9 × 30.7 ÷ 10,700))', 'd']], s: [SRC.hc], f: S30 },
  core: { n: 'Core', t: 'A core is the smallest complete processor on the wafer: its own arithmetic, its own memory and a port to its neighbours. It is the unit that repeats 900,000 times. Slide 29 draws it as four layers: a fabric port, memory, registers, and SIMD (single instruction, multiple data) arithmetic. The memory is 48 kB of SRAM (static random-access memory) plus a 512-byte cache, and it belongs to this core alone. That is the answer to the memory wall here: every core keeps its own data inside the core, next to its own arithmetic. A core is about 0.23 mm across. Cerebras calls it "tightly coupled compute and memory".',
    k: () => [['SRAM', '48 kB per core', 'v'], ['Local cache', '512 B per core', 'v'], ['Registers', '16 general purpose, 48 data structure', 'v'], ['SIMD', '8-way for 16-bit data, 16-way for 8-bit data', 'v'], ['Check', '900,000 × 48 kB = 43 GB', 'd'], ['Size', 'about 0.22 × 0.23 mm drawn', 'a'], ['Layout inside', 'after the block diagram on slide 29', 'a']], s: [SRC.hc], f: S29 },
  fabric: { n: 'Fabric', t: 'The fabric is the network that carries data from core to core. This block is the port of the core to that network. Each die has a 2D mesh that joins all its cores, and the mesh carries on across die boundaries. Slide 29 lists "Fine-grained dataflow scheduling" among the core\'s features. It does not say more about how the fabric starts work.',
    k: () => [['Mesh', '2D, across the whole wafer', 'v'], ['Wafer fabric bandwidth', '214 Pbit/s', 'v'], CONCEPT], s: [SRC.hc], f: S29 },
  sram: { n: 'SRAM, 48 kB', t: 'SRAM (static random-access memory) is fast memory on the chip itself. This 48 kB block is the core\'s own memory, and it holds the part of the model that this core works on. Slide 32 draws the layers of a model held in SRAM, next to the compute cores. There is no memory stack beside the chip. Cerebras: "Full bandwidth for full SIMD performance".',
    k: () => [['Per core', '48 kB', 'v'], ['Wafer', '44 GB', 'v'], ['Wafer memory bandwidth', '21 PB/s', 'v'], CONCEPT], s: [SRC.hc], f: S29 },
  cache: { n: 'Cache, 512 B', t: 'The cache is a small, fast memory of 512 bytes next to the SRAM (static random-access memory) of the core. A cache keeps the data in use close to the arithmetic. Slide 29 lists it as "512B local cache per core".', k: () => [['Per core', '512 B', 'v'], CONCEPT], s: [SRC.hc], f: S29 },
  regs: { n: 'Registers', t: 'Registers are the smallest and fastest storage in the core. They hold the values that the arithmetic works on at this moment. Slide 29 draws two groups: 16 general purpose registers and 48 data structure registers.', k: () => [['General purpose', '16', 'v'], ['Data structure', '48', 'v'], CONCEPT], s: [SRC.hc], f: S29 },
  simd16: { n: '8-way 16-bit SIMD', t: 'SIMD (single instruction, multiple data) means that one instruction works on several numbers at once. This block is eight arithmetic units for 16-bit data, so one instruction does eight operations. Slide 29: "8-way SIMD for 16b data (FP/BF16)".', k: () => [['Units', '8', 'v'], ['Data', 'FP16 and BF16', 'v'], CONCEPT], s: [SRC.hc], f: S29 },
  simd8: { n: '16-way 8-bit SIMD', t: 'SIMD (single instruction, multiple data) means that one instruction works on several numbers at once. This block is sixteen arithmetic units for 8-bit data, so one instruction does sixteen operations. Slide 29: "16-way SIMD for 8b data (Fixed/INT8)".', k: () => [['Units', '16', 'v'], ['Data', 'fixed point and INT8', 'v'], CONCEPT], s: [SRC.hc], f: S29 },
  xdie: { n: 'Links across die boundaries', t: 'These links are wires that join one die to the next, so that the 84 dies work as one chip. They cross the scribe lines, the lines where a saw cuts a normal wafer into dies. On a normal wafer nothing crosses them, because the dies are cut apart there. Cerebras invented the process for its first wafer and took it to 5 nm with TSMC. The links are short and parallel: "Connect <1mm on silicon". The bars here are tokens.',
    k: () => [['Per die', '2,880 GB/s, 480 × 24 Gb/s parallel', 'v'], ['All 84 dies', '242 TB/s, 40,320 × 24 Gb/s', 'v'], ['Power for one die\'s links', '1.1 W. 97 W for all 84 dies', 'v'], ['Length', 'under 1 mm', 'v'], ['Drawn', 'tokens, far fewer and far too big', 'a']], s: [SRC.hc], f: S34 }
};

const facts = [
  ['Wafer', '46,225 mm² of silicon, 4 trillion transistors, TSMC 5 nm', 'v', SL(3)],
  ['Wafer side', '215 mm', 'd', '√46,225 = 215. The photo on ' + SL(3) + ' shows a square'],
  ['Cores', '900,000', 'v', SL(3)],
  ['Memory', '44 GB on-chip, 21 PB/s memory bandwidth', 'v', SL(3) + ', ' + SL(32) + ' ("SRAM Memory")'],
  ['Compute and fabric', '125 petaflops, 214 Pbit/s fabric bandwidth', 'v', SL(3)],
  ['Dies', '84, with 10.7k cores each', 'v', SL(30)],
  ['Die arrangement', '12 columns × 7 rows', 'v', SL(30) + ' draws the wafer this way'],
  ['Die pitch', '17.9 × 30.7 mm', 'd', '215 ÷ 12 and 215 ÷ 7. It assumes the 84 dies fill the square with no border. On ' + SL(30) + ' the wafer drawing has a border and gaps, and the die drawn alone is about 1 to 2.3, taller than 1 to 1.7. The drawings are not to scale, so the pitch is an estimate'],
  ['Gap between dies', '0.4 mm', 'a', 'Not stated. Drawn so the dies read as tiles'],
  ['Core lattice on a die', '80 × 134', 'a', 'A stand-in for 10.7k. Cerebras gives the count, not the rows and columns'],
  ['Core pitch', 'about 0.23 mm', 'd', '√(17.9 × 30.7 ÷ 10,700). Cores drawn 0.22 × 0.23 mm'],
  ['Cores drawn one by one', '256 in the middle of the open die', 'a', 'A sample. All cores are the same'],
  ['Core contents', 'fabric, 48 kB SRAM, 512 B cache, 16 general purpose and 48 data structure registers, 8-way 16-bit SIMD, 16-way 8-bit SIMD', 'v', SL(29)],
  ['Layout inside a core', 'rows, as the block diagram draws them', 'a', SL(29) + ' is a block diagram, not a layout'],
  ['SRAM check', '900,000 × 48 kB = 43 GB', 'd', 'Cerebras gives 44 GB'],
  ['Fabric', '2D mesh in each die, extended across die boundaries, with redundancy to route around failures', 'v', SL(31)],
  ['How many neighbours a core has', 'not stated', 'a', SL(31) + ' says 2D mesh. It does not give the links per core'],
  ['Per die', '255 TB/s memory bandwidth, 2,880 GB/s inter-die IO (480 × 24 Gb/s parallel), 1.1 W', 'v', SL(35)],
  ['All dies', '21 PB/s, 242 TB/s inter-die IO (40,320 × 24 Gb/s), 97 W', 'v', SL(35)],
  ['Links across die boundaries', 'under 1 mm on silicon', 'v', SL(36) + ': "Connect <1mm on silicon"'],
  ['Link drawing', 'two bars on each long die edge, one on each short edge', 'a', 'Tokens'],
  ['Wafer thickness, mounting, power delivery, cooling, edge IO', 'not drawn', 'a', 'Not used from these slides']
];

export default {
  id: 'wse3', name: 'WSE-3', short: 'WSE-3', vendor: 'Cerebras', year: 2024,
  blurb: 'One wafer as one chip. 84 dies, 900,000 cores, 44 GB of SRAM. No HBM.',
  gens: [], parts, facts, sources: SRC,
  tourName: 'Where is the memory?', tourTitle: 'A guided path in five steps: the WSE-3 has no HBM, so where do the weights live?',
  ownNotes: true,
  isoNote: 'The wafer is 215 mm on a side. The compute dies of the other chips here are 23 to 33 mm. Thickness is not to scale.',
  topNote: 'Top view of the circuit side.',
  hatchNote: 'the lattice on a die stands for its 10.7k cores',
  nameOf(key, b) {
    if (!b) return;
    if (b.part === 'die') return 'Die ' + b.n + ' (row ' + b.row + ', column ' + b.col + ')';
    if (b.part === 'core' && b.n) return 'Core ' + b.n + ' of the 256 drawn';
    if (b.part === 'simd16') return '16-bit SIMD unit ' + b.n + ' of 8';
    if (b.part === 'simd8') return '8-bit SIMD unit ' + b.n + ' of 16';
  },
  crumb(key, b) { if (!b) return; if (b.part === 'die') return 'Die ' + b.n; if (b.part === 'core') return 'Core'; },
  start: 'grid', // open on the floor plan
  order: ['wafer', 'grid', 'die', 'core'],
  stops: {
    wafer: { name: 'Wafer', kind: 'iso', part: 'wafer', rect: R(X0, Z0, WAF, WAF), h: 1, labels: ['pk'], margin: 1.02 },
    grid: { name: 'Die grid', parent: 'wafer', kind: 'top', focus: 'grid', part: 'grid', labels: [], margin: 1.02 },
    die: { name: 'Die', parent: 'grid', kind: 'top', multi: true, part: 'die', labels: [], detail: true },
    core: { name: 'Core', parent: 'die', kind: 'top', multi: true, part: 'core', margin: 1.25, labels: [], detail: true }
  },
  geometry() { return { packages: [], dies: [], blocks, stacks: [], tokens, extra: wafer, labels: [['wafer', X0 + 12, 0.03, Z0 + WAF - 4, 'pk']] }; },
  detail: b => (b.part === 'die' ? dieDetail(b) : b.part === 'core' && b.n ? coreDetail(b) : null),
  legend: [['net', 'Die. The lattice stands for its cores'], ['core', 'Core'], ['link', 'Fabric, links across dies'], ['cache', 'SRAM'], ['l2', 'Cache'], ['reg', 'Registers'], ['fp', '16-bit SIMD'], ['int', '8-bit SIMD']],
  notes: [
    '<b>This chip is far bigger than the others.</b> The wafer is 215 mm on a side. A core is about 0.23 mm. The four stops span three orders of magnitude, so each stop shows only its own level.',
    '<b>Die sizes are derived.</b> Cerebras gives the area, 84 dies and a 12 × 7 drawing. 215 ÷ 12 and 215 ÷ 7 give the die pitch. It assumes the dies fill the square. The slide draws one die taller than that.',
    '<b>The core lattice is a stand-in.</b> Cerebras gives 10.7k cores per die, not the rows and columns. 80 × 134 is drawn. 256 cores are drawn one by one.',
    '<b>Inside a core is a block diagram.</b> Slide 29 lists what a core holds. It is not a layout.',
    '<b>There is no HBM to draw.</b> The memory is 48 kB of SRAM in every core. What holds, powers and cools the wafer is not drawn.'
  ],
  tour: [
    { stop: 'wafer', title: 'No HBM. One wafer', text: 'There is no memory stack next to this chip. The wafer is not cut into dies. The whole wafer is the chip. It holds 44 GB of SRAM (static random-access memory), spread over 900,000 cores.' },
    { stop: 'grid', sel: 'xd', title: 'Wires across the dies', text: 'The wafer is 84 dies. Wires cross the lines where a saw would cut. Each die has 2,880 GB/s to its neighbours over links shorter than a millimetre.' },
    { stop: 'die', focus: 'd42', title: 'One die', text: 'A die is a 2D mesh of about 10,700 cores. The lattice stands for the cores. 256 of them are drawn one by one.' },
    { stop: 'core', focus: 'd42/c120', sel: 'd42/c120/sram', title: 'The memory is in the core', text: 'Each core has 48 kB of SRAM of its own, right next to its arithmetic. A model\'s weights are spread across the cores that use them.' },
    { stop: 'core', focus: 'd42/c120', sel: 'd42/c120/fab', title: 'The fabric', text: 'A core gets its inputs from its neighbours over the fabric, and sends its results on. Summed over the wafer the memory bandwidth is 21 PB/s. Cerebras compares that with about 3 TB/s for one H100.' }
  ]
};
