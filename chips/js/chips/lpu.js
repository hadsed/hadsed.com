// Groq LPU: the first-generation chip, which Groq's papers call the Tensor Streaming Processor (TSP). No HBM. 220 MiB of SRAM on the die.
// Facts: Groq's slides "Groq's Tensor Streaming Processor (TSP): From Chips to Systems" (Dennis Abts, Groq Chief Architect, ISC 2020 ML Hardware Workshop):
// slide 5, slide 7 (the annotated die photo), slide 8 (one superlane), slide 12 (memory addressing), slides 13, 19 and 20 (node and system).
// slide 19 (the photo of the open chassis). Also the abstracts of Groq's ISCA 2020 and ISCA 2022 papers, and Groq's own LPU blog post. The full text of the two papers was not read for this file.
import { C, box } from '../engine.js';
import { A, sp } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const DECK = 'https://mlhardware.github.io/2020/groq.pdf', I20 = 'https://doi.org/10.1109/ISCA45697.2020.00023', I22 = 'https://doi.org/10.1145/3470496.3527405', BLOG = 'https://groq.com/blog/the-groq-lpu-explained';
const SL = n => A(DECK, 'Groq, ISC 2020 workshop slides, slide ' + n);
const P20 = A(I20, 'Groq, ISCA 2020 paper, abstract'), P22 = A(I22, 'Groq, ISCA 2022 paper, abstract'), BL = A(BLOG, 'Groq blog, "What is a Language Processing Unit?"');
const SRC = { deck: ['Groq, "Groq\'s Tensor Streaming Processor (TSP): From Chips to Systems", ISC 2020 ML Hardware Workshop', DECK], i20: ['Groq, "Think Fast: A Tensor Streaming Processor (TSP)", ISCA 2020', I20], i22: ['Groq, "A Software-defined Tensor Streaming Multiprocessor", ISCA 2022', I22], blog: ['Groq blog, "What is a Language Processing Unit?"', BLOG] };

/* ---------- Geometry (mm). The die is 25 x 29 mm (ISCA 2020 abstract). ----------
   Block places are measured on the annotated die photo of slide 7, at about 31 px per mm. The photo fits 25 x 29 mm to within 3%. */
const W = 25, D = 29, X0 = -W / 2, Z0 = -D / 2, AZ = 2.2, AH = 24.2, NSL = 20, SLP = AH / NSL;   // the array of superlanes: top and height
const L = (x, z, w, d) => R(X0 + x, Z0 + z, w, d);
// Functional slices, west to east, as labelled on the die photo: [id, part, x, width, hemisphere]
const COLS = [['mxmw0', 'mxm', 0.1, 1.73, 'West'], ['mxmw1', 'mxm', 1.9, 1.73, 'West'], ['sxmw', 'sxm', 4.34, 1.06, 'West'], ['memw', 'mem', 5.53, 6.04, 'West'], ['vxm', 'vxm', 11.6, 1.77, ''],
  ['meme', 'mem', 13.44, 6.1, 'East'], ['sxme', 'sxm', 19.6, 1.07, 'East'], ['mxme0', 'mxm', 21.3, 1.78, 'East'], ['mxme1', 'mxm', 23.14, 1.76, 'East']];
const COL = { mxm: C.tensor, sxm: C.link, mem: C.cache, vxm: C.fp };
const LBL = { mxm: ['MXM 320 × 320', 'MXM'], sxm: ['SXM', 'S'], vxm: ['VXM'] };
const blocks = [];
const dieRect = R(X0, Z0, W, D);
blocks.push(Object.assign({ key: 'die', part: 'die', nomesh: true, stop: 'die', depth: 0 }, grow(dieRect, 0.5)));
// 20 superlanes, 19 at the top and 0 at the bottom as on the photo. Each is one row across every functional slice.
for (let n = 0; n < NSL; n++) {
  const z = AZ + (NSL - 1 - n) * SLP, k = 'sl' + n;
  blocks.push(Object.assign({ key: k, part: 'superlane', color: 0x2c3440, label: null, parent: 'die', depth: 0, stop: 'superlane', n }, L(0.05, z, W - 0.1, SLP - 0.08)));
  COLS.forEach(([id, part, x, w, hem]) => blocks.push(Object.assign({ key: k + '.' + id, part, color: COL[part], label: null, parent: k, depth: 1, minPx: 2, n, hem, seg: id }, L(x, z + 0.04, w, SLP - 0.16))));
}
// Column names, as on the die photo. Shown on the die stop only. Each sits on one superlane row (superlane 10), so the text is on a tile and not on the gap between two rows.
// They come after the tiles, so the colour swatch of a part in the panel is the colour of its tiles.
COLS.forEach(([id, part, x, w, hem]) => blocks.push(Object.assign({ key: 'col.' + id, part, nomesh: true, parent: 'die', depth: 0, at: ['die'],
  label: part === 'mem' ? [hem + ' MEM, 44 slices', hem + ' MEM', 'MEM'] : LBL[part] }, L(x, AZ + 9 * SLP, w, SLP - 0.08))));
const put = (key, part, color, r, label, o) => blocks.push(Object.assign({ key, part, color, label, parent: 'die', depth: 0 }, r, o || {}));
put('icu', 'icu', C.sched, L(2.1, AZ + AH + 0.05, 20.9, 0.5), ['Instruction Control Units (ICUs)', 'ICUs'], { dark: 1 });
// Chip-to-chip blocks: ten on the top edge, six on the bottom edge, each labelled "C2C x4" on the photo.
const c2c = [];
for (let i = 0; i < 5; i++) c2c.push([0.16 + i * 2.09, 0.1], [14.46 + i * 2.1, 0.1]);
c2c.push([8.0, 27.0]); for (let i = 0; i < 5; i++) c2c.push([14.46 + i * 2.1, 27.0]);
c2c.forEach(([x, z], i) => put('c2c' + (i + 1), 'c2c', C.net, L(x, z, 1.95, 1.9), ['C2C x4', 'C2C'], { n: i + 1, dark: 1 }));
put('pcie', 'pcie', C.host, L(0.1, 27.0, 4.4, 1.9), ['PCIe Gen4', 'PCIe']);

// Eight TSP cards of one node. A schematic: Groq gives the count, not the layout of the chassis.
const CARD = { w: 38, d: 52 }, PX = 46, PZ = 62;
const cardAt = i => [(i % 4) * PX, Math.floor(i / 4) * PZ];
const nodeRect = union(...[0, 7].map(i => { const [x, z] = cardAt(i); return R(x - CARD.w / 2, z - CARD.d / 2, CARD.w, CARD.d); }));
function node({ root, upOf }) {
  for (let i = 0; i < 8; i++) {
    const [x, z] = cardAt(i), k = 'tsp' + (i + 1);
    box(root, 'card', C.board, CARD.w, sp(0.4), CARD.d, x, sp(-0.75), z, { roughness: 0.8, part: 'card' });
    box(root, k, i ? 0x3d4654 : 0x1b2029, W, sp(0.3), D, x, 0.12 - sp(0.3), z, { part: 'tsp', roughness: 0.4 });
    upOf[k] = i ? null : 'die';
  }
}

// Inside one superlane: its piece of each of the 88 memory slices, and the names of the functional slices it crosses.
function slDetail(b) {
  const out = [], z = b.cz - b.d / 2 + 0.04, h = b.d - 0.08;
  COLS.forEach(([id, part, x, w, hem]) => {
    out.push(Object.assign({ key: b.key + '/L' + id, part, nomesh: true, parent: b.key, depth: 1, label: part === 'mem' ? [hem + ' MEM, 44 slices', hem + ' MEM', 'MEM'] : part === 'vxm' ? ['VXM', 'V'] : part === 'mxm' ? ['MXM'] : ['SXM', 'S'] }, R(X0 + x, z, w, h)));
    if (part !== 'mem') return;
    const p = w / 44;
    for (let i = 0; i < 44; i++) out.push(Object.assign({ key: b.key + '/' + id + i, part: 'memslice', color: 0x8fc4ea, label: null, parent: b.key + '.' + id, depth: 2, minPx: 2, hem, i }, R(X0 + x + i * p + p * 0.1, z + 0.05, p * 0.8, h - 0.1)));
  });
  return out;
}

const S7 = 'Groq ISC 2020 slides, slide 7 (die photo)', S8 = 'Groq ISC 2020 slides, slide 8', S12 = 'Groq ISC 2020 slides, slide 12', S20 = 'Groq ISC 2020 slides, slides 19 and 20';
const PHOTO = ['Place', 'as labelled on Groq\'s die photo', 'v'], SIZE = ['Size', 'measured on the photo', 'a'];
const parts = {
  node: { n: 'A node of eight chips', t: 'A node is one chassis that holds eight Groq chips, which work as one machine. Groq does not add memory to a chip. It adds chips. One node holds eight TSP (Tensor Streaming Processor) cards in a 4U chassis. Each chip brings 220 MiB of SRAM (static random-access memory), fast memory on the chip itself, and all of it is one address space. The chips talk over chip-to-chip links with no switch chip in between. The compiler plans every transfer. Groq\'s photo of the open chassis on slide 19 shows the cards standing on edge in slots, in two groups of four. Here they lie flat, so the die faces you. That is a schematic. The count is Groq\'s.',
    k: () => [['Chips per node', '8 TSP cards in a 4U chassis', 'v'], ['SRAM per chip', '220 MiB', 'v'], ['SRAM per node', '1.72 GiB (8 × 220 MiB)', 'd'], ['Link bandwidth in a node', '240 GB/s bisection', 'v'], ['Largest system in the 2022 paper', '10,440 TSPs, over 2 TB of global memory', 'v'], ['HBM', 'none', 'v'], ['Card size, spacing and lying flat', 'schematic. In Groq\'s photo the cards stand in slots, two groups of four', 'a'], ['Links between the cards', 'not drawn. The compiler sets the pattern', 'a']], s: [SRC.deck, SRC.i22, SRC.blog], f: S20 },
  card: { n: 'TSP card', t: 'A TSP card is one accelerator card that carries one TSP (Tensor Streaming Processor), which is Groq\'s chip. Groq\'s slides call it the TSP 100 card and say eight fit in a 4U chassis. The slides give no card dimensions, and no picture of one card. The board here is a token.',
    k: () => [['Per node', '8', 'v'], ['Size', 'a token', 'a']], s: [SRC.deck], f: S20 },
  tsp: { n: 'TSP die', t: 'The TSP (Tensor Streaming Processor) die is Groq\'s chip: one piece of silicon that holds both the compute and the memory for inference. It is Groq\'s first chip. The papers call it the Tensor Streaming Processor. Groq now calls its processors LPUs (Language Processing Units) and says the current chips are built on 14 nm. This die is 14 nm, 25 × 29 mm. The floor plan is drawn on one of the eight. The other seven are the same chip. Which face of the die is up in the package is not stated. It is drawn from the circuit side.',
    k: () => [['Die', '25 × 29 mm', 'v'], ['Area', '725 mm² (25 × 29)', 'd'], ['Process', '14 nm', 'v'], ['Clock', '900 MHz nominal', 'v'], ['On-chip SRAM', '220 MiB', 'v'], ['Same die as today\'s LPU', 'assumed. Groq says the current chips are 14 nm', 'a'], ['Package', 'not stated', 'a']], s: [SRC.i20, SRC.deck, SRC.blog], f: S7 },
  die: { n: 'Die floor plan', t: 'The die floor plan is a map of where each block of circuits sits on the chip. It is Groq\'s annotated die photo, redrawn. The chip is cut two ways. Top to bottom it is cut into columns called functional slices. Each column does one kind of work: matrix (MXM, matrix execution module), switch (SXM, switch execution module), memory (MEM), vector (VXM, vector execution module). Left to right it is cut into 20 rows called superlanes. Data streams east and west along a superlane, from slice to slice. The two halves, West and East, mirror each other around the VXM. There is no cache and no arbiter. The compiler knows where every byte is on every clock cycle.',
    k: () => [['Die', '25 × 29 mm, 14 nm', 'v'], ['Order of slices, west to east', 'MXM, MXM, SXM, MEM, VXM, MEM, SXM, MXM, MXM', 'v'], ['Superlanes', '20, each 16 lanes wide', 'v'], ['Vector length', '320 elements (20 × 16)', 'v'], ['Streams', '64: 32 eastward, 32 westward', 'v'], ['SRAM', '220 MiB, globally shared', 'v'], ['Block places', 'as on the die photo', 'v'], ['Block sizes', 'measured on the photo, to about 0.2 mm', 'a']], s: [SRC.deck, SRC.i20], f: S7 },
  superlane: { n: 'Superlane', t: 'A superlane is one row of the chip, and the smallest unit of computation on it. Data streams east and west along a superlane, through every kind of unit. Groq: one row of the on-chip mesh "is treated as a superlane and represents the minimum unit of computation". A superlane is 16 lanes, so it carries 16 bytes of each 320-byte vector. It crosses every functional slice: matrix units at both ends, then switch units, then 44 memory slices on each side, and the vector unit in the middle. All 20 superlanes step together, cycle by cycle. The view opens on the west half and the VXM (vector execution module). The east half mirrors it: pan right or zoom out to see it.',
    k: () => [['Count', '20', 'v'], ['Lanes each', '16', 'v'], ['Numbering', '0 at the bottom, 19 at the top, as on the photo', 'v'], ['Crosses', 'MXM, SXM, 44 MEM slices, VXM, 44 MEM slices, SXM, MXM', 'v'], ['Height', '1.2 mm drawn (24.2 mm ÷ 20)', 'a']], s: [SRC.deck], f: S8 },
  mem: { n: 'MEM (memory slices)', t: 'MEM is Groq\'s name for the memory of the chip: columns of SRAM (static random-access memory) called memory slices. SRAM is fast memory on the chip itself. This is where the weights live. There is no HBM (High Bandwidth Memory) and no DRAM (dynamic random-access memory) beside the chip. Each hemisphere has 44 memory slices of SRAM, 88 in all, 220 MiB. Groq calls it "a large, single-level scratchpad SRAM". A read puts a 320-byte vector onto a stream. The stream then flows east or west toward the unit that needs it. The memory slices sit right beside the vector unit and between it and the matrix units, so the trip is short.',
    k: () => [['Slices', '44 in each hemisphere, 88 in all', 'v'], ['Total', '220 MiB', 'v'], ['Per slice', '2.5 MiB (220 ÷ 88). Slide 12 prints "2.560 MiBytes per slice"', 'd'], ['Banks per slice', '2, for concurrency', 'v'], ['Address', '[device, hemisphere, slice, bank, offset]', 'v'], ['Check', '2 × 44 × 2 × 4,096 × 320 bytes = 220 MiB', 'd'], PHOTO, SIZE], s: [SRC.deck, SRC.i22], f: S12 },
  memslice: { n: 'Memory slice, in one superlane', t: 'A memory slice is a tall strip of SRAM (static random-access memory) that holds weights and data. It runs through all 20 superlanes. A superlane is one row of the chip. This tile is its piece in one superlane. A read of one address gives 320 bytes across the 20 superlanes, 16 bytes here. Slide 8 gives the memory 44 instruction queues on each side, the same number as slices.',
    k: () => [['Slices per hemisphere', '44, numbered 0 to 43', 'v'], ['Bytes per address in one superlane', '16 (320 ÷ 20)', 'd'], ['Width', '0.14 mm drawn (6 mm ÷ 44)', 'a'], ['Which end is slice 0', 'not stated on the slides', 'a']], s: [SRC.deck], f: S12 },
  vxm: { n: 'VXM (vector execution module)', t: 'The VXM (vector execution module) is the vector unit of the chip. It does point-wise arithmetic, which is math on each number of a vector on its own: add, multiply, ReLU, tanh, type conversions. It sits in the middle of the chip, with memory on both sides. Groq: "The center VXM has 16 PEs per lane". Read PE as processing element. The PEs are the 16 ALUs (arithmetic logic units) of each lane.',
    k: () => [['ALUs', '16 per lane', 'v'], ['Per cycle', '5,120 32-bit operations (320 × 16)', 'v'], PHOTO, SIZE], s: [SRC.deck], f: S7 },
  mxm: { n: 'MXM (matrix execution module)', t: 'An MXM (matrix execution module) is a matrix unit of the chip. It multiplies a stream of activations by weights that it holds, which is most of the math of a neural network. The matrix units sit at the west and east ends. The photo labels four, two at each end, each "320 x 320". Weights are loaded into an MXM and stay there while activations stream past. Together the four hold 409,600 weights.',
    k: () => [['Planes', '4, two at each end', 'v'], ['Each', '320 lanes × 320 features', 'v'], ['Weights held', '409,600 (4 × 320 × 320)', 'v'], ['Numerics', 'INT8 and FP16', 'v'], PHOTO, SIZE], s: [SRC.deck], f: S7 },
  sxm: { n: 'SXM (switch execution module)', t: 'The SXM (switch execution module) is the unit that rearranges data as it flows. It can shift lanes up or down, permute, rotate and transpose. The switch units sit between the matrix units and the memory. Slide 8 calls them "Transposer, Permutor & Shifters" and adds "PCIe & IO" in the same box.',
    k: () => [['Count', '2, one in each hemisphere', 'v'], PHOTO, SIZE], s: [SRC.deck], f: S8 },
  icu: { n: 'Instruction Control Units', t: 'An ICU (Instruction Control Unit) is the circuit that issues instructions to one column of the chip. The ICUs are a strip under the superlanes, the rows of the chip. The photo labels it "Instruction Control Units (ICUs)". Slide 8 gives each functional slice its own instruction queues and says there are 144 on the chip. Each one issues instructions to its column on a schedule the compiler fixed in advance. Nothing on the chip reacts at run time: no arbiter and no cache.',
    k: () => [['Instruction queues', '144', 'v'], ['By slice, slide 8', 'C2C 3, MXM 6, SXM 14 and MEM 44 on each side, VXM 16', 'v'], ['Sum', 'without the C2C: 6 + 14 + 44 + 16 + 44 + 14 + 6 = 144. With the two 3s of the C2C it is 150', 'd'], ['Which count is right', 'the slide says 144 and lists numbers that add to 150. Not settled here', 'a'], PHOTO, SIZE], s: [SRC.deck, SRC.i20], f: S8 },
  c2c: { n: 'C2C (chip-to-chip)', t: 'C2C (chip-to-chip) links join this chip to other chips. This is how the memory grows: a tensor that does not fit on one chip lives on the next one. The die photo shows sixteen blocks labelled "C2C x4": ten on the top edge and six on the bottom edge. The drawing follows the photo. Slide 8 is a diagram, and it puts a C2C box at the west and east ends of a superlane. A chip sends and receives 320-byte vectors over them. Groq: "Device ringed with 480 GB/s off chip bandwidth".',
    k: () => [['Blocks', '16, each "x4"', 'v'], ['Off-chip bandwidth', '480 GB/s', 'v'], ['Top edge, bottom edge', '10 and 6, as on the photo', 'v'], ['What "x4" counts', 'not spelled out on the slides', 'a'], SIZE], s: [SRC.deck], f: S7 },
  pcie: { n: 'PCIe Gen4', t: 'PCIe (Peripheral Component Interconnect Express) is the standard link between a host computer and its devices. Here it is the host link, generation 4. It is in the bottom left corner of the die photo.', k: () => [PHOTO, SIZE], s: [SRC.deck], f: S7 }
};

const facts = [
  ['Die', '25 × 29 mm, 14 nm, 900 MHz nominal clock', 'v', P20],
  ['Die area', '725 mm²', 'd', '25 × 29'],
  ['Compute density', 'more than 1 TeraOp/s per mm²', 'v', P20],
  ['No reactive parts', 'determinism "by eliminating all reactive elements in the hardware (e.g. arbiters, and caches)"', 'v', P20],
  ['Functional slices, west to east', 'MXM, MXM, SXM, MEM, VXM, MEM, SXM, MXM, MXM', 'v', SL(7) + ', labels on the die photo'],
  ['Superlanes', '20, numbered 0 (bottom) to 19 (top), 16 lanes each, 320 elements together', 'v', SL(7) + ', ' + SL(8)],
  ['On-chip SRAM', '220 MiB, "globally shared"', 'v', SL(8) + ', ' + P22],
  ['Memory slices', '44 per hemisphere, two banks each', 'v', SL(7) + ', ' + SL(12)],
  ['Per memory slice', '2.5 MiB', 'd', '220 MiB ÷ 88. Also 2 banks × 4,096 addresses × 320 bytes, from the shape [N, 2, 44, 2, 4096] on ' + SL(12) + '. The same slide prints "8K words x 16 bytes per word x 20 SRAMs per slice = 2.560 MiBytes per slice". 8,192 × 16 × 20 bytes is 2.5 MiB'],
  ['Address offset', '0 to 4,095 per bank in the shape, 0 to 8,191 in the text', 'v', SL(12) + ' gives both: the shape [N, 2, 44, 2, 4096] and "Address offset (0..8191) -- each SRAM stores 8K 16-byte words". Two banks of 4,096 make 8,192. The page uses the shape'],
  ['VXM', '16 PEs per lane, up to 5,120 32-bit operations per cycle', 'v', SL(7)],
  ['MXM', '320 lanes × 320 features, 409,600 weights, about 750 TeraOps peak (INT8). Four planes labelled on the photo', 'v', SL(7)],
  ['SXM', 'transposer, permutor and shifters', 'v', SL(8)],
  ['Instruction queues', '144 ICUs', 'v', SL(8) + '. The row of ICU boxes on the same slide reads 3, 6, 14, 44, 16, 44, 14, 6, 3. That adds to 150. Without the two 3s under the C2C boxes it is 144'],
  ['Streams', '64 logical streams, 32 eastward and 32 westward', 'v', SL(8)],
  ['C2C', '16 blocks of x4 on the die photo, 480 GB/s off-chip', 'v', SL(7) + ' (10 on the top edge, 6 on the bottom), ' + SL(8) + ' ("16x4"). ' + SL(8) + ' is a diagram and draws a C2C box at each end of a superlane. The photo is followed. What "x4" counts is not spelled out'],
  ['PCIe', 'Gen4, bottom left of the die', 'v', SL(7)],
  ['Block sizes on the die', 'to about 0.2 mm', 'a', 'Measured on the die photo of ' + SL(7) + ' at about 31 px per mm. The photo fits 25 × 29 mm to within 3%'],
  ['Superlane height', '1.2 mm', 'a', '24.2 mm of array height on the photo ÷ 20. The five superlane bands the slide draws are wider than that and are not to scale'],
  ['Memory slice width and numbering', '0.14 mm, slice 0 at the west end of each hemisphere', 'a', '6 mm ÷ 44. The slides do not show single slices or say which end is slice 0'],
  ['Node', '8 TSP 100 cards in a 4U chassis, 240 GB/s bisection bandwidth', 'v', SL(19) + ', ' + SL(20) + ', ' + SL(21)],
  ['SRAM per node', '1.72 GiB', 'd', '8 × 220 MiB'],
  ['Largest system', 'up to 10,440 TSPs in a software-defined Dragonfly, over 2 TB of global memory, under 3 microseconds end to end', 'v', P22],
  ['Card layout in the node', 'two rows of four, lying flat', 'a', 'A schematic. The photo of the open chassis on ' + SL(19) + ' shows the cards standing on edge in slots, in two groups of four. They are drawn flat so the die can be seen'],
  ['The LPU is this die', 'assumed', 'a', BL + ' says the current chips are built on 14 nm and keep memory on the chip. It does not name the TSP. The die here is the 14 nm TSP of ' + P20],
  ['Which face of the die is up, package type', 'drawn from the circuit side, no package', 'a', 'Not stated in these sources'],
  ['Provenance', 'slides from the ISC 2020 ML Hardware Workshop site, paper abstracts from the publishers', 'v', 'The slides are Groq\'s own, by its chief architect. The body of the two ISCA papers was not available to this build or to the review after it: groq.com returns 404 for both PDFs and the publishers do not serve them. Only their abstracts are used']
];

export default {
  id: 'lpu', name: 'LPU (the TSP of Groq\'s papers)', short: 'Groq LPU', vendor: 'Groq', year: 2020,
  blurb: 'No HBM. 220 MiB of SRAM on the die, in 88 memory slices. Many chips.',
  gens: [], parts, facts, sources: SRC,
  tourName: 'Where is the memory?', tourTitle: 'A guided path in seven steps: the LPU has no HBM, so where do the weights live?',
  ownNotes: true,
  isoNote: 'A schematic of one node. Card sizes and spacing are not Groq numbers. Heights drawn 4× real.',
  topNote: 'Top view of the circuit side. Block places follow Groq\'s annotated die photo.',
  nameOf(key, b) {
    if (/^tsp\d$/.test(key)) return 'TSP ' + key[3] + (key === 'tsp1' ? ' (floor plan drawn)' : '');
    if (!b) return;
    if (b.part === 'superlane') return 'Superlane ' + b.n;
    if (b.part === 'memslice') return b.hem + ' memory slice ' + b.i + ', superlane part';
    if (b.part === 'c2c') return 'C2C x4, block ' + b.n;
    if (b.hem && b.part === 'mem') return b.hem + ' MEM';
    if (b.hem && (b.part === 'mxm' || b.part === 'sxm')) return b.hem + ' ' + b.part.toUpperCase();
  },
  crumb(key, b) { if (b && b.part === 'superlane') return 'Superlane ' + b.n; },
  start: 'die', // open on the floor plan
  order: ['node', 'die', 'superlane'],
  stops: {
    node: { name: 'Node', kind: 'iso', part: 'node', rect: grow(nodeRect, 2), h: 3, labels: ['bd'], dir: [-0.22, 0.8, 0.9] },
    die: { name: 'Die floor plan', parent: 'node', kind: 'top', focus: 'die', part: 'die', labels: [] },
    superlane: { name: 'Superlane', parent: 'die', kind: 'top', multi: true, part: 'superlane', margin: 1.06, labels: [], detail: true,
      frame: b => R(X0, b.cz - b.d / 2 - 1.5 * SLP, 13.45, b.d + 3 * SLP) } // the west half and the VXM, with a row and a half above and below. The whole row is 25 mm wide and 1.2 mm tall
  },
  geometry() {
    return { packages: [], dies: [], blocks, stacks: [], extra: node,
      labels: [['tsp1', 0, 0.04, Z0 + 3, 'bd'], ['tsp2', PX, 0.04, Z0 + 3, 'bd'], ['card', PX * 3 + 14, -0.1, PZ + 22, 'bd']] };
  },
  detail: b => (b.part === 'superlane' ? slDetail(b) : null),
  legend: [['tensor', 'MXM, matrix'], ['link', 'SXM, switch'], ['cache', 'MEM, SRAM'], ['fp', 'VXM, vector'], ['sched', 'ICUs'], ['net', 'C2C, chip to chip'], ['host', 'PCIe'], ['board', 'Card (token)']],
  notes: [
    '<b>The die is to scale. The node is not.</b> The die is 25 × 29 mm, Groq\'s number. Block places and sizes are measured on Groq\'s annotated die photo. The eight cards are a schematic: in Groq\'s photo they stand in slots.',
    '<b>There is no HBM to draw.</b> The memory is SRAM on the die: 88 memory slices, 220 MiB. More memory means more chips, joined by the C2C links.',
    '<b>Columns and rows.</b> A functional slice is a column. A superlane is a row. The coloured tiles are where one crosses the other.',
    '<b>Heights are stretched 4×.</b> The die is drawn from the circuit side. Groq does not say which face is up in the package.',
    '<b>What was read.</b> Groq\'s own ISC 2020 slides, the abstracts of its two ISCA papers, and its LPU blog post. The body of the papers was not available. Anything only the papers would settle is tagged approximate.'
  ],
  tour: [
    { stop: 'node', title: 'No HBM. More chips', text: 'There is no memory stack next to this chip. Each TSP (Tensor Streaming Processor) carries 220 MiB of SRAM (static random-access memory). A node has eight, 1.72 GiB. A big model is spread over many chips.' },
    { stop: 'die', sel: 'part:mem', title: 'The memory slices', text: 'The SRAM sits in two blocks of 44 memory slices, West and East, on both sides of the vector unit. Each slice is a column of the die.' },
    { stop: 'superlane', focus: 'sl10', sel: 'sl10.memw', title: 'A read starts a stream', text: 'One superlane, from above. A read puts a vector onto a stream. In this row that is 16 bytes of the 320. The stream moves east or west along the superlane.' },
    { stop: 'superlane', focus: 'sl10', sel: 'sl10.vxm', title: 'The vector unit', text: 'The VXM (vector execution module) is in the middle, with memory on both sides. It has 16 ALUs (arithmetic logic units) for each lane. The result goes back onto a stream.' },
    { stop: 'superlane', focus: 'sl10', sel: 'sl10.mxmw1', title: 'The matrix units', text: 'The MXMs (matrix execution modules) are at the two ends. Weights are loaded and stay put. Activations stream past and are multiplied.' },
    { stop: 'die', sel: 'icu', title: 'No cache, no arbiter', text: 'Nothing waits for memory, so nothing needs a cache. The 144 instruction queues issue on a schedule the compiler fixed. It knows where every vector is on every cycle.' },
    { stop: 'die', sel: 'part:c2c', title: 'Off the chip', text: 'When a tensor lives on another chip, it crosses a C2C (chip-to-chip) link. Sixteen blocks, each labelled "x4", sit on the top and bottom edges of the die. The compiler schedules those too.' }
  ]
};
