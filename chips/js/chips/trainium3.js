// AWS Trainium3. Eight NeuronCore-v4 cores, four HBM stacks.
// Facts: the AWS Neuron documentation (Trainium3 architecture page and its diagram, NeuronCore-v4 page and its diagram,
// the Trainium3 Architecture Guide for NKI, the base NKI architecture guide, the Trn3 instance page) and the AWS Trn3 announcement.
// The diagrams are block diagrams. They give which blocks exist and how many. No size and no place on the silicon is an AWS number.
import { C } from '../engine.js';
import { URL, A } from '../hbm.js';
import { R, union, grow } from '../pkg.js';

const ND = 'https://awsdocs-neuron.readthedocs-hosted.com/en/latest/';
const T3 = ND + 'about-neuron/arch/neuron-hardware/trainium3.html', NC4 = ND + 'about-neuron/arch/neuron-hardware/neuron-core-v4.html';
const NKI3 = ND + 'nki/guides/architecture/trainium3_arch.html', NKI1 = ND + 'nki/guides/architecture/trainium_inferentia2_arch.html', TRN3 = ND + 'about-neuron/arch/neuron-hardware/trn3-arch.html';
const ANN = 'https://aws.amazon.com/about-aws/whats-new/2025/12/amazon-ec2-trn3-ultraservers/';
const { SK, SS } = URL;
const aT3 = A(T3, 'AWS Neuron docs, Trainium3 architecture'), aNC = A(NC4, 'AWS Neuron docs, NeuronCore-v4 architecture'), aNK = A(NKI3, 'AWS Neuron docs, Trainium3 guide for NKI'), aN1 = A(NKI1, 'AWS Neuron docs, base NKI architecture guide'), aAN = A(ANN, 'AWS, Trn3 UltraServers announcement');
const SRC = { t3: ['AWS Neuron docs, Trainium3 architecture', T3], nc: ['AWS Neuron docs, NeuronCore-v4 architecture', NC4], nki: ['AWS Neuron docs, Trainium3 Architecture Guide for NKI', NKI3], nki1: ['AWS Neuron docs, Trainium and Inferentia2 Architecture Guide for NKI', NKI1], trn3: ['AWS Neuron docs, Amazon EC2 Trn3 architecture', TRN3], ann: ['AWS, Trn3 UltraServers announcement', ANN], sk: ['SK hynix, Hot Chips 2026', SK] };

/* ---------- Geometry (mm). No size is an AWS number. ----------
   The Trainium3 diagram draws two HBM blocks on each side of the cores. Two 11 mm stacks need about 23 mm of edge.
   The compute silicon is drawn as one outline of 28 x 31 mm. AWS does not say how many dies it is. */
const W = 28, D = 31, X0 = -W / 2, Z0 = -D / 2;
const ST = 11, GAP = 1.0, SX = W / 2 + GAP + ST / 2, SZL = [6.1, 17.7];
const L = (x, z, w, d) => R(X0 + x, Z0 + z, w, d);
const blocks = [], stacks = [];
[-1, 1].forEach((side, si) => SZL.forEach((zl, i) => {
  const n = si * 2 + i + 1;
  stacks.push({ key: 's' + n, n, die: 'cdie', cx: side * SX, cz: Z0 + zl, face: side < 0 ? 'x+' : 'x-', on: true, gen: 'hbm3e12', parent: 'plan', zc: n === 1 ? Z0 + zl : undefined });
}));
const all = union(R(X0, Z0, W, D), ...stacks.map(s => R(s.cx - ST / 2, s.cz - ST / 2, ST, ST)));
blocks.push(Object.assign({ key: 'plan', part: 'plan', nomesh: true, stop: 'plan', depth: 0 }, grow(all, 0.5)));
const put = (key, part, color, r, label, o) => blocks.push(Object.assign({ key, part, color, label, die: 'cdie', parent: 'plan', depth: 0 }, r, o || {}));
// Eight NeuronCore-v4, two columns of four, as the Trainium3 diagram draws them.
const CW = 11.6, CH = 5.5;
for (let i = 0; i < 8; i++) {
  const col = i % 2, row = Math.floor(i / 2), x = 2.2 + col * 12, z = 0.5 + row * 5.75, k = 'n' + i;
  put(k, 'core', 0x2f4f22, L(x, z, CW, CH), ['NeuronCore-v4'], { stop: 'core', n: i, cap: L(x, z, CW, 0.01) });
  const P = (id, part, color, px, pz, w, h, label, o) => blocks.push(Object.assign({ key: k + '.' + id, part, color, label, die: 'cdie', parent: k, depth: 1, minPx: 4, n: i }, L(x + px, z + pz, w, h), o || {}));
  P('sram', 'sram', C.cache, 0.2, 0.2, 3.8, 3.5, ['On-chip SRAM', 'SRAM'], { dark: 1 });
  P('ve', 've', C.sched, 4.2, 0.2, 3.5, 1.65, ['Vector Engine', 'Vector'], { dark: 1 });
  P('se', 'se', C.cpu, 4.2, 2.05, 3.5, 1.65, ['Scalar Engine', 'Scalar']);
  P('te', 'te', C.tensor, 7.9, 0.2, 3.5, 3.5, ['Tensor Engine', 'Tensor'], { stop: 'te' });
  P('gp', 'gp', C.reg, 0.2, 3.9, 11.2, 1.4, ['GPSIMD Engine', 'GPSIMD'], { cap: L(x + 0.2, z + 3.9, 3.3, 1.4) });
  for (let j = 0; j < 8; j++) blocks.push(Object.assign({ key: k + '.gp.p' + j, part: 'gpp', color: C.cu, label: ['' + (j + 1)], die: 'cdie', parent: k + '.gp', depth: 2, minPx: 3, n: j + 1 }, L(x + 3.6 + j * 0.97, z + 4.05, 0.89, 1.1)));
}
put('dmae', 'dmae', C.mc, L(2.2, 23.7, 8.4, 3.2), ['DMA (×128)', 'DMA']);
put('cc', 'cc', C.ace, L(11.0, 23.7, 8.4, 3.2), ['CC-Core (×20)', 'CC-Core'], { dark: 1 });
put('pcie', 'pcie', C.host, L(19.8, 23.7, 6.0, 3.2), ['Host PCIe', 'PCIe']);
for (let i = 0; i < 4; i++) put('nl' + i, 'nlink', C.link, L(2.2 + i * 5.95, 27.5, 5.75, 2.9), ['NeuronLink-v4', 'NL-v4'], { n: i + 1 });

// Inside one Tensor Engine: a systolic array of 128 x 128 processing elements. Drawn as 16 x 16 tiles, each standing for 8 x 8 elements.
function teDetail(b) {
  const out = [], N = 16, s = b.w * 0.94 / N, g = s * 0.12, x0 = b.cx - b.w / 2 + b.w * 0.03, z0 = b.cz - b.d / 2 + b.d * 0.03;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
    out.push(Object.assign({ key: b.key + '/c' + r + '_' + c, part: 'pe', color: C.tpc, label: null, die: 'cdie', parent: b.key, depth: 2, minPx: 2, r, c }, R(x0 + c * s, z0 + r * s, s - g, s - g)));
  return out;
}

const DT = 'AWS Neuron docs, Trainium3 diagram', DC = 'AWS Neuron docs, NeuronCore-v4 diagram';
const NOPLAN = ['Place and size on the die', 'a stand-in. The diagram is a block diagram', 'a'];
const parts = {
  interp: { n: 'Interposer (type not stated)', t: 'An interposer is a slab under the dies that carries the wires between them. Something under the dies has to carry the wires between each HBM (High Bandwidth Memory) stack and the compute silicon. On the other HBM packages here that is a silicon interposer, so one is drawn. AWS does not name the package technology in these sources. Read the slab as a stand-in.',
    k: () => [['Type', 'not stated. Drawn like a silicon interposer', 'a'], ['Size and thickness', 'a stand-in. 100 µm thick drawn', 'a']], s: [SRC.t3, SRC.nki] },
  pkg: { n: 'Trainium3 package', t: 'The Trainium3 package is one complete AWS AI chip: the compute cores and their memory on one carrier. Trainium3 is AWS\'s fourth machine learning chip. A Trainium3 device has eight NeuronCore-v4 cores and four HBM (High Bandwidth Memory) stacks, which hold the weights. AWS\'s docs draw it as a block diagram, with two HBM blocks on each side of the cores. AWS gives no dimensions and does not say how many compute dies the package holds. One outline is drawn. Every size is a stand-in.',
    k: () => [['NeuronCores', '8 (NeuronCore-v4)', 'v'], ['HBM', '4 stacks, 144 GiB, 4.9 TB/s. The NKI guide says 4.7 TB/s', 'v'], ['Dense compute', '2,517 TFLOPS MXFP8 or MXFP4, 671 TFLOPS BF16', 'v'], ['NeuronLink-v4', '2.56 TB/s per device, both directions added', 'v'], ['Process', '3 nm', 'v'], ['HBM type', 'HBM3e', 'v'], ['Compute dies in the package', 'not stated. One outline drawn', 'a'], ['Package type and size', 'not stated', 'a']], s: [SRC.t3, SRC.nki, SRC.ann], f: DT },
  plan: { n: 'Floor plan', t: 'The floor plan is a map of the blocks of the chip. It is the Trainium3 diagram from AWS\'s docs, redrawn on the package. Eight NeuronCore-v4 in two columns. Two HBM (High Bandwidth Memory) blocks on each side. Below the cores: DMA (direct memory access) engines that copy data, CC-Cores for collective communication, host PCIe (PCI Express), and four NeuronLink-v4 blocks. It is a block diagram. It says which blocks exist and how many. It does not say where they sit on the silicon. A second AWS diagram, in the guide to NKI (Neuron Kernel Interface), draws the same cores in two rows of four.',
    k: () => [['Blocks and counts', 'as in the Trainium3 diagram', 'v'], ['Places and sizes', 'a stand-in', 'a'], ['Compute silicon', '28 × 31 mm drawn, one outline', 'a'], ['Stacks', '11 × 11 mm, two on each side as in the diagram', 'a']], s: [SRC.t3, SRC.nki], f: DT },
  cdie: { n: 'Compute silicon', t: 'Compute silicon is the die or dies that hold the eight NeuronCores, the cores that do the math of the model. AWS\'s docs do not say how many dies there are, how big they are, or what the package is. One outline is drawn, wide enough for two 11 mm stacks on each side. It is drawn face down on micro-bumps, like the other chips with HBM (High Bandwidth Memory) here, and as glass.',
    k: () => [['Die count', 'not stated', 'a'], ['Size', '28 × 31 mm drawn', 'a'], ['Process', '3 nm', 'v']], s: [SRC.t3, SRC.ann] },
  core: { n: 'NeuronCore-v4', t: 'A NeuronCore-v4 is one compute core of Trainium3. The chip has eight, and the math of the model runs on them. AWS: "a fully-independent heterogenous compute unit consisting of 4 main engines: Tensor, Vector, Scalar, and GPSIMD, with on-chip software-managed SRAM memory". SRAM is static random-access memory, fast memory on the chip itself. GPSIMD stands for general purpose SIMD (single instruction, multiple data). Each engine has its own sequencer and runs its own instruction stream. The four run at the same time. Software can also join several physical cores into one logical core.',
    k: () => [['Per device', '8', 'v'], ['Engines', 'Tensor, Vector, Scalar, GPSIMD', 'v'], ['On-chip SRAM', '32 MiB SBUF and 2 MiB PSUM', 'v'], ['Arrangement of the eight', 'two columns of four, as in the Trainium3 diagram', 'a'], NOPLAN, ['Numbering', 'mine', 'a']], s: [SRC.nc, SRC.nki, SRC.nki1], f: DC },
  sram: { n: 'On-chip SRAM (SBUF and PSUM)', t: 'SBUF (state buffer) and PSUM (partial sum buffer) are the two memories inside each core. They are SRAM (static random-access memory), fast memory on the chip itself, and they hold the data that the engines work on. SBUF is the main data store. PSUM takes the output of the Tensor Engine. Both have 128 partitions, one for each row of the Tensor Engine. AWS calls the SRAM "software-managed": the program says what is in SBUF and when. DMA (direct memory access) engines copy data between HBM (High Bandwidth Memory) and SBUF while the engines compute.',
    k: () => [['SBUF', '32 MiB per core', 'v'], ['PSUM', '2 MiB per core', 'v'], ['AWS pages differ', 'the NKI guide gives 32 MiB SBUF and 2 MiB PSUM. The NeuronCore-v4 page says "a total of 32MiB of on-chip SRAM"', 'v'], ['SBUF per device', '256 MiB (8 × 32)', 'v'], ['Partitions', '128', 'v'], ['New in v4', 'a DMA can add into SBUF in one transfer', 'v'], NOPLAN], s: [SRC.nc, SRC.nki, SRC.nki1], f: DC },
  te: { n: 'Tensor Engine', t: 'The Tensor Engine is the unit that multiplies matrices, which is most of the math of a neural network. It is a systolic array of 128 × 128 processing elements: a grid of small multiply-and-add cells, each wired to its neighbours. It streams input from SBUF (state buffer) and writes output to PSUM (partial sum buffer). It does matrix multiplies, convolutions and transposes. MXFP8 and MXFP4 are 8-bit and 4-bit number formats. For these inputs each element does four multiplies per cycle, so the array acts like 512 × 128.',
    k: () => [['Array', '128 × 128 processing elements', 'v'], ['Per core', '315 TFLOPS MXFP8 or MXFP4, 79 TFLOPS BF16, 20 TFLOPS FP32', 'v'], ['Clock', '2.4 GHz', 'v'], ['MX inputs', '4 multiplies per element per cycle', 'v'], ['Drawn', '16 × 16 tiles. One tile stands for 8 × 8 elements', 'a'], NOPLAN], s: [SRC.nc, SRC.nki, SRC.nki1], f: DC },
  pe: { n: 'Processing elements', t: 'A processing element is one cell of the Tensor Engine, the unit that multiplies matrices. It multiplies two numbers and adds the product to a running sum. One tile here stands for 8 × 8 processing elements of the systolic array. One operand is loaded and stays in place. The other streams across. AWS calls the two "stationary" and "moving".',
    k: () => [['Elements in the array', '16,384 (128 × 128)', 'd'], ['Elements per tile drawn', '64 (8 × 8)', 'a']], s: [SRC.nki, SRC.nki1] },
  ve: { n: 'Vector Engine', t: 'The Vector Engine is the unit for work where each output element depends on several input elements: layer normalisation, pooling, axpy. On NeuronCore-v4 it also quantises data from the 16-bit format BF16 to the 8-bit format MXFP8 for the Tensor Engine, and has a fast exponential for softmax.',
    k: () => [['Per core', '1.2 TFLOPS FP32', 'v'], ['Clock', '1.2 GHz', 'v'], ['Width', '512 BF16, FP16 or FP8 elements per cycle', 'v'], NOPLAN], s: [SRC.nc, SRC.nki], f: DC },
  se: { n: 'Scalar Engine', t: 'The Scalar Engine is the unit for work where each output element depends on one input element, such as activation functions. An activation function is the simple step that a model applies to each number between its layers.',
    k: () => [['Per core', '1.2 TFLOPS FP32', 'v'], ['Clock', '1.2 GHz', 'v'], ['Width', '256 BF16, FP16 or FP8 elements per cycle', 'v'], NOPLAN], s: [SRC.nc, SRC.nki], f: DC },
  gp: { n: 'GPSIMD Engine', t: 'The GPSIMD Engine is a set of eight fully programmable vector processors, 512 bits wide. GPSIMD stands for general purpose SIMD (single instruction, multiple data): one instruction works on many numbers at once. They run general C or C++ code and can read the on-chip SRAM (static random-access memory). They are for operators that do not fit the other three engines.',
    k: () => [['Processors', '8, each 512 bits wide', 'v'], ['Clock', '1.2 GHz', 'v'], NOPLAN], s: [SRC.nc, SRC.nki], f: DC },
  gpp: { n: 'GPSIMD vector processor', t: 'A GPSIMD vector processor is one of the eight 512-bit vector processors of a GPSIMD Engine. GPSIMD stands for general purpose SIMD (single instruction, multiple data): one instruction works on many numbers at once. The processor runs general C or C++ code.', k: () => [['Per engine', '8', 'v'], ['Place and size', 'tokens', 'a']], s: [SRC.nc] },
  dmae: { n: 'DMA engines', t: 'DMA (direct memory access) engines are the circuits that move data. They copy tensors between HBM (High Bandwidth Memory) and the SBUF (state buffer) of a core, and to other devices, while the compute engines run. Every weight reaches a core through one of them. The program starts each transfer. On Trainium3 a DMA can also add into SBUF as it writes.',
    k: () => [['Count', '128', 'v'], ['Per NeuronCore, if shared evenly', '16 (128 ÷ 8)', 'd'], ['DMA bandwidth', '4.9 TB/s', 'v'], NOPLAN], s: [SRC.t3, SRC.nki], f: DT },
  cc: { n: 'CC-Cores', t: 'CC-Cores are cores for collective communication between Trainium3 devices, inside a server and across servers. Collective communication is the exchange of data among many chips that work on one job. The Trainium3 diagram and the guide to NKI (Neuron Kernel Interface) give 20. The table on the Trainium3 page says 16.',
    k: () => [['Count', '20 in the diagram and the NKI guide. 16 in the table on the same page', 'v'], NOPLAN], s: [SRC.t3, SRC.nki], f: DT },
  pcie: { n: 'Host PCIe', t: 'Host PCIe is the link to the host CPU. PCIe (Peripheral Component Interconnect Express) is the standard link between a computer and its devices. It is one block in the Trainium3 diagram.', k: () => [['Shown in', 'the Trainium3 diagram', 'v'], NOPLAN], s: [SRC.t3], f: DT },
  nlink: { n: 'NeuronLink-v4', t: 'NeuronLink-v4 is AWS\'s link between Trainium3 devices. It lets many chips work as one system. The diagram draws four blocks. Trn3 UltraServers join 64 or 144 chips all to all, through NeuronSwitch-v1 switches and some direct chip-to-chip links. The chips form one memory space. AWS counts the bandwidth as the sum of both directions.',
    k: () => [['Blocks in the diagram', '4', 'v'], ['Bandwidth', '2.56 TB/s per device, both directions added', 'v'], ['UltraServer', '64 chips (Gen1) or 144 chips (Gen2)', 'v'], NOPLAN], s: [SRC.t3, SRC.trn3], f: DT },
  edge: { n: 'How a stack connects', t: 'This view shows how one HBM (High Bandwidth Memory) stack joins the compute silicon. It is the path that every weight takes from memory to the compute units. Follow one byte. It leaves the HBM stack through the PHY (physical layer circuit) on its base die and crosses on wires in the package. It arrives at the edge of the compute silicon. A DMA (direct memory access) engine copies it into the SBUF (state buffer) of one NeuronCore. The Tensor Engine streams it from SBUF. SBUF is SRAM (static random-access memory), and it is software-managed: the program says when each copy runs. AWS\'s diagrams do not show an HBM controller or PHY on the die.',
    k: () => [['Data wires per stack', '1,024 (HBM3E)', 'v'], ['Per stack', '36 GiB (144 ÷ 4), about 1.2 TB/s (4.9 ÷ 4)', 'd'], ['Implied pin speed', 'about 9.6 Gbps (1.225 TB/s × 8 ÷ 1,024)', 'd'], ['SK hynix HBM3E', '8 Gbps and 1,024 GB/s on slide 5. Slide 17 says 1.18 TB/s', 'v'], ['Gap to the die', '1 mm drawn', 'a']], s: [SRC.t3, SRC.ann, SRC.sk], f: DT },
  stack: { n: 'HBM stack', t: 'An HBM stack is a pile of memory dies on a base die. HBM means High Bandwidth Memory. The stack holds the weights of the model inside the package. This is one of four HBM stacks. AWS says HBM3e, 144 GB in all. Drawn as one clear block on its base die. AWS does not give the die count, the stack size or the vendor.',
    k: () => [['Stacks', '4', 'v'], ['Per stack', '36 GiB (144 ÷ 4)', 'd'], ['Dies', '12-high drawn. 36 GB is SK hynix\'s 12-high HBM3E', 'a'], ['Footprint', '11 × 11 mm (SK hynix slide 5)', 'v'], ['Place', 'two on each side, as in the diagram', 'a']], s: [SRC.nki, SRC.ann, SRC.sk], f: DT }
};

const facts = [
  ['Device', '8 NeuronCore-v4, 4 HBM stacks, 128 DMA engines, 20 CC-Cores, 4 NeuronLink-v4', 'v', aNK],
  ['Device memory', '144 GiB, 4.9 TB/s', 'v', aT3 + '. ' + aNK + ' says 4.7 TB/s'],
  ['HBM type and process', 'HBM3e, 3 nm', 'v', aAN],
  ['Compute per device', '2,517 TFLOPS MXFP8 or MXFP4, 671 TFLOPS BF16, FP16 or TF32, 183 TFLOPS FP32', 'v', aT3],
  ['NeuronLink-v4', '2.56 TB/s per device, the sum of both directions', 'v', aT3 + '. ' + A(TRN3, 'AWS Neuron docs, Trn3 architecture') + ', footnote: "All NeuronLink-v4 bandwidth numbers on this page are the sum of both directions"'],
  ['CC-Cores', '20 (diagram, NKI guide) or 16 (table)', 'v', aT3 + ' gives both: "CC-Core (x20)" in the diagram, "16 CC-Cores" in the table. ' + aNK + ' says 20'],
  ['Per stack', '36 GiB and about 1.2 TB/s', 'd', '144 GiB ÷ 4 and 4.9 TB/s ÷ 4'],
  ['Implied pin speed', 'about 9.6 Gbps', 'd', '1.225 TB/s × 8 ÷ 1,024 IO. SK hynix lists 8 Gbps for HBM3E (' + A(SK, 'SK hynix slide 5') + ')'],
  ['HBM die count and height', '12-high, 720 µm drawn', 'a', 'AWS does not state them. 36 GB is the 12-high HBM3E of ' + A(SK, 'SK hynix slide 5')],
  ['NeuronCore-v4', '4 engines (Tensor, Vector, Scalar, GPSIMD) and software-managed on-chip SRAM', 'v', aNC],
  ['On-chip SRAM', 'SBUF 32 MiB and PSUM 2 MiB per core. 256 MiB of SBUF per device', 'v', aNK + ', ' + aT3 + '. ' + aNC + ' says "a total of 32MiB of on-chip SRAM"'],
  ['SBUF and PSUM', 'state buffer and partial sum buffer, 128 partitions each', 'v', aN1],
  ['Tensor Engine', 'systolic array of 128 × 128 processing elements, 2.4 GHz. 315 TFLOPS MXFP8 or MXFP4, 79 BF16, 20 FP32 per core', 'v', aNK + ', ' + aNC],
  ['Tensor Engine drawing', '16 × 16 tiles, each for 8 × 8 elements', 'a', 'A token. 16,384 elements are too many to draw'],
  ['Vector and Scalar Engines', '1.2 TFLOPS FP32 each, 1.2 GHz', 'v', aNC + ', ' + aNK],
  ['GPSIMD Engine', 'eight 512-bit vector processors', 'v', aNC],
  ['DMA engines per core, if shared evenly', '16', 'd', '128 ÷ 8. AWS does not say they are tied to cores'],
  ['UltraServer', '64 chips (Gen1) or 144 chips (Gen2), joined all to all through NeuronSwitch-v1 switches and direct links', 'v', A(TRN3, 'AWS Neuron docs, Trn3 architecture')],
  ['Arrangement of the blocks', 'cores in two columns of four, HBM two a side, DMA, CC-Core, PCIe and NeuronLink below', 'a', 'As drawn in the diagram on ' + aT3 + '. It is a block diagram, not a floor plan. The diagram in ' + aNK + ' draws two rows of four'],
  ['Layout inside a NeuronCore', 'SRAM, Vector, Scalar and Tensor in a row, GPSIMD below', 'a', 'A stand-in. The NeuronCore-v4 diagram on ' + aNC + ' is a block diagram'],
  ['Compute die count and size', 'one outline, 28 × 31 mm', 'a', 'Not stated by AWS in these sources. Nothing here says whether Trainium3 is one die or several'],
  ['HBM controller and PHY on the die', 'only the shared PHY strip is drawn', 'a', 'AWS\'s diagrams do not show them'],
  ['Package technology, interposer, substrate size', 'an interposer drawn; substrate 66 × 50 mm drawn', 'a', 'Not stated in these sources. The label on the model says "type not stated"'],
  ['Dies face down on micro-bumps', 'drawn', 'a', 'Not stated by AWS. Drawn like the other HBM packages here']
];

export default {
  id: 'trainium3', name: 'Trainium3', short: 'Trainium3', vendor: 'AWS', year: 2025,
  blurb: 'Eight NeuronCore-v4, four HBM3e stacks. AWS.',
  gens: ['hbm3e12'], genNote: 'Trainium3 has four HBM3e stacks, 36 GiB each (144 ÷ 4). AWS does not give the die count. 12-high is drawn.',
  parts, facts, sources: SRC,
  genOver: { hbm3e12: { nSt: 'a', cap: '36 GiB (144 GiB ÷ 4)', capSt: 'd', pin: 'about 9.6 Gbps implied (4.9 TB/s ÷ 4 × 8 ÷ 1,024). SK hynix lists 8 Gbps', pinSt: 'd' } },
  hatchNote: 'block places: a stand-in after AWS\'s block diagrams',
  phyxNote: ['On Trainium3', 'AWS\'s diagrams do not show a PHY or an HBM controller', 'a'],
  interpNote: ['On Trainium3', 'AWS does not name the package technology in these sources', 'a'],
  nameOf(key, b) {
    if (key === 'interp') return 'Interposer (type not stated)';
    if (/^s\d$/.test(key)) return 'HBM stack ' + key[1];
    if (!b) return;
    if (b.part === 'core') return 'NeuronCore-v4, core ' + b.n;
    if (b.part === 'te') return 'Tensor Engine, core ' + b.n;
    if (b.part === 'edge') return 'HBM edge, stack ' + b.n;
    if (b.part === 'nlink') return 'NeuronLink-v4, block ' + b.n;
    if (b.part === 'gpp') return 'GPSIMD vector processor ' + b.n;
    if (b.part === 'pe') return 'Processing elements, tile ' + (b.r + 1) + ' × ' + (b.c + 1);
  },
  crumb(key, b) { if (!b) return; if (b.part === 'core') return 'NeuronCore ' + b.n; if (b.part === 'te') return 'Tensor Engine'; if (b.part === 'edge') return 'HBM edge ' + b.n; },
  start: 'plan', // open on the floor plan
  order: ['pkg', 'plan', 'core', 'te', 'edge', 'stack'],
  stops: {
    pkg: { name: 'Package', kind: 'iso', part: 'pkg', rect: grow(all, 3), h: 3, labels: ['pk'] },
    plan: { name: 'Floor plan', parent: 'pkg', kind: 'top', focus: 'plan', part: 'plan', labels: [] },
    core: { name: 'NeuronCore', parent: 'plan', kind: 'top', multi: true, part: 'core', margin: 1.2, labels: [] },
    te: { name: 'Tensor Engine', parent: 'core', kind: 'top', multi: true, part: 'te', margin: 1.3, labels: [], detail: true },
    edge: { name: 'HBM edge', parent: 'plan', kind: 'top', multi: true, part: 'edge', margin: 1.12, labels: ['phy'] },
    stack: { name: 'HBM stack', parent: 'pkg', scene: 'stack' }
  },
  geometry() {
    return {
      packages: [{ sub: { w: 66, d: 50 }, interp: { w: all.w + 3, d: all.d + 3 }, cz: all.cz, zc: stacks[0].cz }],
      dies: [{ key: 'cdie', part: 'cdie', color: C.die, cx: 0, cz: 0, w: W, d: D, h: 0.78, up: 'plan', zc: stacks[0].cz, lab: [7, Z0 + 2] }],
      blocks, stacks,
      labels: [['interp', 16, 0, all.cz - all.d / 2 - 1], ['sub', 30, -0.18, all.cz + 22]],
      cut: { axis: 'z', c: stacks[0].cz, from: 30, txt: 'Section through two HBM stacks and the compute silicon. The PHYs are on the bottom faces' }
    };
  },
  detail: b => (b.part === 'te' ? teDetail(b) : null),
  legend: [['tensor', 'Tensor Engine'], ['tpc', 'Processing elements (tiles)'], ['sched', 'Vector Engine'], ['cpu', 'Scalar Engine'], ['reg', 'GPSIMD Engine'], ['cache', 'On-chip SRAM'], ['mc', 'DMA engines'], ['phy', 'PHY and wires'], ['ace', 'CC-Cores'], ['host', 'Host PCIe'], ['link', 'NeuronLink-v4'], ['dram', 'HBM stack']],
  notes: [
    '<b>Everything comes from block diagrams.</b> AWS\'s docs draw Trainium3 and one NeuronCore as boxes. Which blocks exist and how many is AWS\'s. No place and no size on the silicon is.',
    '<b>The die count is not stated.</b> The docs do not say whether the eight cores are on one die or more. One outline is drawn. Do not read it as one die.',
    '<b>Some AWS numbers differ between pages.</b> HBM bandwidth is 4.9 TB/s on the Trainium3 page and 4.7 TB/s in the NKI guide. CC-Cores are 20 in the diagram and 16 in the table. Both are shown.',
    '<b>A Tensor Engine is 16,384 elements.</b> It is drawn as 16 × 16 tiles. One tile stands for 8 × 8 elements.'
  ],
  tour: [
    { stop: 'stack', title: 'The stack', text: 'Trainium3 has four HBM3e (High Bandwidth Memory 3e) stacks, 144 GiB in total, 36 GiB each.', ex: 1 },
    { stop: 'stack', sel: 'phy', title: 'The PHY on the base die', text: 'All bits leave through the base die. Its PHY (physical layer circuit) is on the bottom face, on the side toward the compute die.', ex: 1, layer: 'base' },
    { stop: 'stack', sel: 'wires', title: 'Wires in the package', text: 'The wires run under the gap between stack and die. Trainium3 moves 4.9 TB/s over four stacks, about 1.2 TB/s each. That is faster than SK hynix\'s 8 Gbps baseline.', ex: 0, cut: 'phy' },
    { stop: 'stack', sel: 'phyx', title: 'The PHY on the compute die', text: 'The matching PHY is at the edge of the compute silicon. AWS\'s diagrams do not show it.', ex: 0, cut: 'phy' },
    { stop: 'plan', sel: 'dmae', title: 'The DMA engines', text: 'Now from above. Nothing fetches on demand. A DMA (direct memory access) engine copies a tensor from HBM into a core\'s SBUF (state buffer) when the program says so. There are 128 of them on the device.' },
    { stop: 'core', focus: 'n0', sel: 'n0.sram', title: 'SBUF', text: 'The tensor lands in SBUF, 32 MiB of SRAM (static random-access memory) in the core. It has 128 partitions, one for each row of the Tensor Engine.' },
    { stop: 'te', focus: 'n0.te', title: 'The Tensor Engine', text: 'Last hop. The Tensor Engine streams its operands from SBUF through a 128 × 128 systolic array and writes the sums to PSUM (partial sum buffer).' }
  ]
};
