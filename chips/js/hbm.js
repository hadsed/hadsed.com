// What every chip shares: the HBM generations, the stack view, the parts of a stack and of a 2.5D package,
// and their sources. Carried over from the audited HBM model (review/ledger.md, section "Carried over").
import { C, BH, TB, SIDE, T_INT, T_RDL, T_C4, T_SUB, box, pins, seq, cross, lab, group, mover, hideWhenExploded, setLV, getRoot } from './engine.js';

/* ---------- Sources ---------- */
export const URL = {
  SK: 'https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/',
  SS: 'https://www.servethehome.com/samsung-evolving-hbm-base-die-at-hot-chips-2026/',
  SC: 'https://chipsandcheese.com/p/hot-chips-2026-samsung-and-hbm-base',
  SKN: 'https://news.skhynix.com/rulebreaker-revolutions-mr-muf-unlocks-hbm-heat-control/',
  SSN: 'https://news.samsung.com/global/samsung-develops-industry-first-36gb-hbm3e-12h-dram',
  NV: 'https://www.nvidia.com/en-us/data-center/technologies/blackwell-architecture/',
  NVL: 'https://www.nvidia.com/en-us/data-center/gb200-nvl72/',
  NVU: 'https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/',
  NVH: 'https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/',
  AMD: 'https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/white-papers/amd-cdna-3-white-paper.pdf',
  ROC: 'https://rocm.docs.amd.com/en/docs-7.14.1/reference/gpu-arch/mi300.html',
  OAI: 'https://www.servethehome.com/openai-jalapeno-asic-at-hot-chips-2026/'
};
export const A = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
export const ST = { v: '<span class="st v">vendor</span>', d: '<span class="st d">derived</span>', a: '<span class="st a">approximate</span>' };
const { SK, SS, SC, SKN, SSN } = URL;

/* ---------- HBM generations ----------
   dx: size across the PHY-to-processor axis. dz: size along the die edge. H: stack height in mm. */
export const GEN = {
  hbm3_8: { name: 'HBM3 8-high', n: 8, dx: 11, dz: 11, H: 0.72, Htxt: '720 µm', Hst: 'a', phyX: 3, phyZ: 8, chDepth: 4.5, tsvW: 1.6, phyTxt: '8 × 3 mm', phySt: 'v', io: 1024, pin: 'up to 5.6 Gbps', cap: '16 GB (8 × 16 Gb)', capSt: 'd', gap: 0.012 },
  hbm3_12: { name: 'HBM3 12-high', n: 12, dx: 11, dz: 11, H: 0.72, Htxt: '720 µm', Hst: 'v', phyX: 3, phyZ: 8, chDepth: 4.5, tsvW: 1.6, phyTxt: '8 × 3 mm', phySt: 'v', io: 1024, pin: 'up to 5.6 Gbps', cap: '24 GB', capSt: 'v', gap: 0.012 },
  hbm3e8: { name: 'HBM3E 8-high', n: 8, dx: 11, dz: 11, H: 0.72, Htxt: '720 µm', Hst: 'v', phyX: 3, phyZ: 8, chDepth: 4.5, tsvW: 1.6, phyTxt: '8 × 3 mm drawn (Samsung\'s HBM3 value)', phySt: 'a', io: 1024, pin: '8 Gbps', cap: '24 GB (8 × 24 Gb)', capSt: 'd', gap: 0.012 },
  hbm3e12: { name: 'HBM3E 12-high', n: 12, dx: 11, dz: 11, H: 0.72, Htxt: '720 µm', Hst: 'v', phyX: 3, phyZ: 8, chDepth: 4.5, tsvW: 1.6, phyTxt: '8 × 3 mm drawn (Samsung\'s HBM3 value)', phySt: 'a', io: 1024, pin: '8 Gbps', cap: '36 GB', capSt: 'v', gap: 0.012 },
  hbm4_12: { name: 'HBM4 12-high', n: 12, dx: 12.8, dz: 11, H: 0.775, Htxt: '775 µm', Hst: 'v', phyX: 4, phyZ: 8, chDepth: 5.5, tsvW: 2.0, phyTxt: 'over 8 × 4 mm', phySt: 'v', io: 2048, pin: '8 Gbps', cap: '36 GB', capSt: 'v', gap: 0.012 },
  hbm4: { name: 'HBM4 16-high', n: 16, dx: 12.8, dz: 11, H: 0.775, Htxt: '775 µm', Hst: 'v', phyX: 4, phyZ: 8, chDepth: 5.5, tsvW: 2.0, phyTxt: 'over 8 × 4 mm', phySt: 'v', io: 2048, pin: '8 Gbps', cap: 'up to 48 GB', capSt: 'v', gap: 0.006 }
};
export const TC = g => (g.H - TB - g.n * g.gap) / g.n; // core die thickness: what is left of the stack height, shared equally
for (const k in GEN) GEN[k].tcTxt = 'about ' + Math.round(TC(GEN[k]) * 1000 - 0.01) + ' µm';

/* ---------- Shared parts: a stack, and the 2.5D package around it ----------
   n name, t text, k(ctx) key numbers [label, value, status], s source line. ctx: { g, chip, scene } */
export const PARTS = {
  phy: { n: 'PHY on the HBM base die', t: 'A PHY (physical layer circuit) is the circuit at each end of a wire that sends and samples bits at full pin speed. Every bit that leaves the HBM (High Bandwidth Memory) stack passes through it. This one drives bits onto the interposer wires and samples the bits that come back. Samsung calls it the largest block on the base die. It is on the bottom face of the base die, right above the micro-bumps, on the side toward the processor, so the wires stay short. The base die is drawn as glass so the PHY shows from above.',
    k: c => [['Size', c.g.phyTxt, c.g.phySt], ['Set back from the die edge', '1.5 mm (' + c.g.chDepth + ' − ' + c.g.phyX + ')', 'd'], ['Face', 'bottom, toward the bumps', 'v'], ['Data IO', c.g.io.toLocaleString(), 'v'], ['Pin speed', c.g.pin, c.g.pinSt || 'v']], s: 'Samsung slides 10 and 11, SK hynix slides 5, 18 and 19' },
  phyx: { n: 'PHY on the processor', t: 'This is the matching PHY (physical layer circuit) on the processor die. A PHY is the circuit at each end of a wire that sends and samples bits at full pin speed. Every bit from the memory enters the processor here. Samsung slide 13 draws it at the edge of the xPU (its word for any processor), across from the PHY on the base die. A flip-chip die has its circuits on the bump side, so the PHY is on the bottom face, right above the micro-bumps. The die is drawn as glass so it shows. Each stack needs its own stretch of die edge. People call that limit beachfront. The word is not from these sources.',
    k: c => [['Size', 'not published', 'a'], ['Face', 'bottom, toward the bumps', 'v']].concat(c.chip && c.chip.phyxNote ? [c.chip.phyxNote] : []), s: 'Samsung slide 13, SK hynix slides 2 and 19' },
  mc: { n: 'Memory controller', t: 'A memory controller is the logic that turns reads and writes into DRAM (dynamic random-access memory) commands and puts them in order. It sits next to the PHY (physical layer circuit) of the processor, which only moves the bits. That definition is the standard one, not from these sources. Samsung slide 13 labels it HBM Ctrl and draws it behind the PHY on the xPU (its word for any processor). Samsung\'s custom HBM (cHBM) moves this block onto the base die of the stack. HBM is High Bandwidth Memory. Drawn on the bottom face of the die, like the PHY.',
    k: () => [['Blackwell Ultra', '16 × 512-bit controllers, 8,192 bits', 'v'], ['GH100 (Hopper)', '12 × 512-bit controllers for 6 stacks', 'v'], ['Size', 'not published', 'a']], s: 'Samsung slide 13, NVIDIA Blackwell Ultra blog, NVIDIA Hopper blog' },
  wires: { n: 'Interposer wires, PHY to PHY', t: 'These wires are the copper lines that carry the bits between a memory stack and the processor. Each one runs from one PHY (physical layer circuit) to the other. They lie in the wiring layers at the top of the interposer, the slab under the dies. They run from the bumps under one PHY to the bumps under the other. SK hynix slide 2 draws them there. The top layer of the interposer is drawn as glass so the wires show. The model draws a few. The real bus is far wider.',
    k: c => [['Data wires per stack', c.g.io.toLocaleString(), 'v'], ['Drawn', 'a token few', 'a']], s: 'SK hynix slides 2, 5 and 19' },
  core: { n: 'DRAM core dies', t: 'DRAM (dynamic random-access memory) core dies are the dies that store the data. This is the memory itself: the weights of a model are kept here. Each die holds banks of DRAM cells on both sides of the strip of TSVs (through-silicon vias), the copper posts that join the dies. Every die reaches the base die through the TSVs. SK hynix slide 13 draws each die with its front side down. The core dies are a little smaller than the base die, with mold on the sides.',
    k: c => [['Dies', c.g.n + '-high', c.g.nSt || 'v'], ['Capacity', c.g.cap, c.g.capSt], ['Die thickness', c.g.tcTxt, 'a'], ['Side mold', '0.3 mm drawn', 'a']], s: 'SK hynix slides 5, 6, 10 and 13, Samsung slide 22' },
  base: { n: 'Base die (logic die)', t: 'The base die is the die at the bottom of the stack. It joins the memory dies above it to the processor beside it. Its circuits are on the bottom face, toward the interposer bumps. From the processor side back: the PHY (physical layer circuit) that drives the wires, then the area of the TSVs (through-silicon vias) where the stack connects, then test logic. Samsung says most of the rest is used for routing. On HBM4 (High Bandwidth Memory 4) it is made on a logic process. Drawn as glass so the bands on the bottom face show.',
    k: c => [['Footprint', c.g.dx + ' × ' + c.g.dz + ' mm', 'v'], ['Thickness', '60 µm drawn', 'a'], ['Base micro-bumps (HBM4)', '16,148', 'v']], s: 'Samsung slides 10 and 15, SK hynix slides 2, 6 and 18' },
  tsvband: { n: 'TSV area on the base die', t: 'The TSV area is the band on the base die where the TSVs (through-silicon vias) from the core dies land. A TSV is a copper post through a die. All the data of the stack comes down through this band. The band is behind the PHY (physical layer circuit). It lies near the middle of the die, under the TSV strip of every core die. On Samsung\'s HBM4 (High Bandwidth Memory 4) die photo it starts where the PHY ends, 5.5 mm in from the edge.',
    k: c => [['Width', c.g.tsvW + ' mm drawn', 'a']], s: 'Samsung slides 10 and 22, SK hynix slide 2' },
  test: { n: 'Test logic (DA, MBIST)', t: 'Test logic is the set of circuits that check the stack for faults. The test blocks are at the back of the base die. SK hynix slide 2 labels them DA and MBIST. Samsung\'s die photo labels them DA and "MBIST & IEEE1500". MBIST is memory built-in self test. The slides do not spell out DA. In the standards for HBM (High Bandwidth Memory) it is the direct access test port.',
    k: () => [['Width', '2 mm drawn', 'a']], s: 'Samsung slide 10, SK hynix slide 2' },
  tsv: { n: 'Data TSVs', t: 'A TSV (through-silicon via) is a copper post that goes through a die. TSVs let the dies of a stack pass signals straight down. The data TSVs sit in one strip across the middle of each core die. They go on down through the base die to its circuit layer. They carry every bit between the core dies and the base die.',
    k: () => [['Count', 'over 20K TSVs in HBM4, data and power together. The slide gives no split', 'v'], ['Drawn', 'tokens, much too thick', 'a']], s: 'Samsung slide 22, SK hynix slides 6 and 18' },
  ptsv: { n: 'Power TSVs', t: 'Power TSVs (through-silicon vias) are copper posts through the dies that carry power and ground. SK hynix moved them from a few rows to the whole die on HBM3E (High Bandwidth Memory 3E), for a "75% PDN improvement". PDN is the power delivery network. Drawn as a coarse grid.',
    k: () => [['Since', 'HBM3E', 'v'], ['Drawn', 'tokens', 'a']], s: 'SK hynix slide 18' },
  bump: { n: 'Micro-bumps between dies', t: 'Micro-bumps are small solder joints between one die and the next. They carry the signals and the power from die to die. They sit under the TSVs (through-silicon vias). The MR-MUF (Mass Reflow Molded Underfill) process also adds thermal dummy bumps that only carry heat. From 12-high to 16-high the gap height halves and the bump pitch goes to 0.9×.',
    k: c => [['Gap, 16-high', '0.5× the 12-high gap', 'v'], ['Gap drawn', Math.round(c.g.gap * 1000) + ' µm', 'a'], ['Samsung HBM3E 12H gap', '7 µm', 'v']], s: 'SK hynix slide 10, SK hynix and Samsung newsrooms' },
  bbump: { n: 'Micro-bumps to the interposer', t: 'These micro-bumps are the small solder joints under the base die and under the processor. They join each die to the interposer, the slab below. The dense field under each PHY (physical layer circuit) carries the data bus: Samsung sizes the PHY "based on the bump map". The rest are drawn sparse. The slides do not map them.',
    k: () => [['Base micro-bumps (HBM4)', '16,148', 'v'], ['Drawn', 'tokens, much too big', 'a']], s: 'SK hynix slides 2 and 6, Samsung slide 11' },
  c4: { n: 'C4 bumps', t: 'C4 (controlled collapse chip connection) bumps are the larger solder bumps between the interposer and the package substrate. They carry power and signals between the two. TSVs (through-silicon vias) through the interposer silicon join them to the wiring layers on top. Those interposer TSVs are not drawn.',
    k: () => [['Size and count', 'tokens', 'a']], s: 'SK hynix slides 2 and 19' },
  mold: { n: 'Mold (MR-MUF)', t: 'Mold is epoxy mold compound, a hard plastic. It fills the gaps between the dies and covers the sides of the stack. The top is bare silicon. SK hynix uses MR-MUF (Mass Reflow Molded Underfill): reflow the whole stack at once, then mold. Samsung\'s HBM3E (High Bandwidth Memory 3E) 12H uses TC-NCF (thermal compression non-conductive film), a film laid between the dies. Shown when assembled.',
    k: c => [['Total height', c.g.Htxt, c.g.Hst], ['Side mold', '0.3 mm drawn', 'a']], s: 'SK hynix slides 6, 7 and 10, Samsung newsroom' },
  interp: { n: 'Silicon interposer', t: 'A silicon interposer is a slab of silicon under the processor and the stacks. It carries the wires that join them. Wiring layers on its top face carry the bus from one PHY (physical layer circuit) to the other. TSVs (through-silicon vias) through the silicon reach the C4 bumps below. The wiring layer is drawn as glass.',
    k: c => [['Thickness', '100 µm drawn, wiring layer 20 µm', 'a']].concat(c.scene === 'pkg' && c.chip && c.chip.interpNote ? [c.chip.interpNote] : []), s: 'SK hynix slides 2, 6 and 19' },
  sub: { n: 'Package substrate', t: 'The package substrate is the organic board under the interposer. It is the base of the whole package. It joins the package to the system board through package balls, which are not drawn.',
    k: () => [['Size and thickness', 'approximate', 'a']], s: 'SK hynix slides 2 and 19' },
  xpu: { n: 'Processor die', t: 'The processor die is the compute die that the stack feeds. The weights go from the stack into this die. It sits face down on its micro-bumps. Only its edge is drawn here. Drawn as glass so the PHY (physical layer circuit) and the memory controller on its bottom face show. Go back to the package to see the whole chip.',
    k: () => [['Gap to stack', '1 mm drawn', 'a'], ['Height', '720 µm drawn', 'a']], s: 'SK hynix slides 2 and 6' }
};

/* ---------- Ledger rows that hold for every chip ---------- */
export const HBM_FACTS = [
  ['HBM3 footprint', '11 × 11 mm', 'v', A(SK, 'SK hynix, Hot Chips 2026, slide 5')],
  ['HBM3 per stack', '1,024 IO, up to 5.6 Gbps, 717 GB/s, 16 Gb dies, up to 24 GB', 'v', A(SK, 'SK hynix slide 5')],
  ['HBM3E footprint', '11 × 11 mm', 'v', A(SK, 'SK hynix slide 5')],
  ['HBM3E per stack', '1,024 IO, 8 Gbps, 1,024 GB/s, up to 36 GB (slide 17 of the same talk says 1.18 TB/s)', 'v', A(SK, 'SK hynix slide 5')],
  ['HBM3E 8-high capacity', '24 GB', 'd', '8 dies × 24 Gb (' + A(SK, 'SK hynix slide 5') + ') ÷ 8 bits per byte'],
  ['Stack height, 12-high HBM3 and HBM3E', '720 µm', 'v', A(SK, 'SK hynix slide 10')],
  ['Stack height, 8-high HBM3', '720 µm drawn', 'a', A(SK, 'SK hynix slide 10') + ' draws 8-high (HBM2E) and 12-high (HBM3) at the same 720 µm. It does not show an 8-high HBM3'],
  ['Stack height, HBM4', '775 µm', 'v', A(SK, 'SK hynix slides 6 and 10')],
  ['12-high to 16-high', 'gap height 0.5×, chip thickness 0.9×, bump pitch 0.9×', 'v', A(SK, 'SK hynix slide 10')],
  ['Die and gap thickness', Object.keys(GEN).map(k => GEN[k].name + ': ' + GEN[k].tcTxt.replace(' µm', '') + ' and ' + Math.round(GEN[k].gap * 1000) + ' µm').join('. '), 'a', 'My split: (height − 60 µm base die − gaps) ÷ dies, all core dies equal. A 12 µm gap is the value that meets slide 10 (39 ÷ 43 = 0.9, 6 ÷ 12 = 0.5). It also fits "40% thinner" for 12-layer against 8-layer HBM3 dies (' + A(SKN, 'SK hynix newsroom') + '): 43 ÷ 70 = 0.61. The one vendor gap number is Samsung\'s 7 µm for HBM3E 12H (' + A(SSN, 'Samsung newsroom') + ')'],
  ['HBM4 footprint', '11 × 12.8 mm (SK hynix slide 5 says 12.4)', 'v', A(SK, 'SK hynix slide 6') + ', ' + A(SC, 'Samsung slide 10')],
  ['HBM4 per stack', '2,048 IO, 8 Gbps, 2,048 GB/s, 36 GB, up to 48 GB (16-high, "under qual"), 16,148 base micro-bumps, over 20K TSVs', 'v', A(SK, 'SK hynix slides 5 and 6')],
  ['HBM3 PHY on the base die', '8 × 3 mm, reaching 4.5 mm in from the die edge ("CH depth")', 'v', A(SS, 'Samsung, Hot Chips 2026, slide 11')],
  ['HBM4 PHY on the base die', 'over 8 × 4 mm, reaching 5.5 mm in from the die edge', 'v', A(SC, 'Samsung slide 10') + ', ' + A(SS, 'slide 11')],
  ['PHY set back from the die edge', '1.5 mm', 'd', '4.5 − 3 mm (HBM3) and 5.5 − 4 mm (HBM4), from the two rows above'],
  ['HBM3E PHY size', 'drawn as HBM3: 8 × 3 mm', 'a', 'No vendor number for HBM3E found'],
  ['Base-die bands', 'PHY, then TSV area, then test (DA, MBIST)', 'v', A(SC, 'Samsung slide 10') + ' (die photo and floor plan), ' + A(SK, 'SK hynix slide 2')],
  ['Width of the TSV area and test bands', 'about 2 mm each on HBM4', 'a', 'Read off the floor plan drawing on ' + A(SC, 'Samsung slide 10') + '. Same layout assumed for HBM3 and HBM3E'],
  ['Circuit face of the base die', 'down, toward the interposer bumps', 'v', A(SK, 'SK hynix slide 18') + ' draws the PHY on the bottom of the logic die, over its bumps. Slide 13 draws each die with its front side down'],
  ['Circuit face of the processor', 'down, toward its micro-bumps', 'v', A(SK, 'SK hynix slide 2') + ' draws the processor\'s wiring layers at the bottom of the die. No chip vendor here states it for its own die. All are drawn the same way'],
  ['PHY and controller on the processor', 'PHY at the die edge, HBM controller behind it', 'v', A(SS, 'Samsung slide 13') + ' (a generic xPU)'],
  ['Processor PHY size and setback', 'stack view: the size of the HBM PHY, 0.5 mm from the edge. Floor plans: a 1.2 mm strip at the edge', 'a', 'No vendor number'],
  ['Data TSVs on a core die', 'one strip across the middle, banks on both sides', 'v', A(SC, 'Samsung slide 22')],
  ['Power TSVs', 'spread over the whole die from HBM3E on, "75% PDN improvement"', 'v', A(SK, 'SK hynix slide 18')],
  ['Bumps between dies', 'under the TSVs, plus thermal dummy bumps (up to 4× more with MR-MUF)', 'v', A(SKN, 'SK hynix newsroom')],
  ['Mold', 'on the sides and in the gaps. The top is bare silicon', 'v', A(SK, 'SK hynix slide 6') + ' ("Side Mold", "Topside Si")'],
  ['Core dies smaller than the base die', 'side mold drawn 0.3 mm wide', 'a', A(SK, 'SK hynix slides 18 and 19') + ' draw a wider base die. No width is given'],
  ['Interposer build', 'wiring layers (RDL) on top, TSVs through the silicon, C4 bumps to the substrate', 'v', A(SK, 'SK hynix slide 2')],
  ['Interposer, wiring layer, C4 and substrate thickness. Gap from stack to processor', '100, 20, 80 and 300 µm. 1 mm', 'a', 'Placeholders. No vendor number used']
];

/* ---------- Stack view: one HBM stack on the interposer, next to the processor edge ----------
   All dies that sit on bumps are face down: their circuits (PHY, controller, test) are thin inlays on the bottom face.
   The bulk silicon of those dies is drawn as glass so the inlays show from above. */
export function buildStack(g) {
  const root = getRoot(), V = 6, s = y => y * V; setLV(0);
  const { n, dx, dz, H } = g;
  const gap = g.gap, tc = TC(g), ta = 0.02;            // gap between dies, core die thickness, drawn circuit layer (mm)
  const hx = dx / 2, xGap = 1.0, xpW = 7, xp0 = hx + xGap, xEnd = xp0 + xpW;
  const yb = s(BH), yIn = yb + 0.004;
  // Bands on the bottom face of the base die, from the processor edge back (Samsung slide 10)
  const xPhy = hx - (g.chDepth - g.phyX) - g.phyX / 2;    // the PHY ends chDepth in from the edge
  const xT = hx - g.chDepth - 0.1 - g.tsvW / 2;           // TSV area starts where the PHY ends
  const testW = 2.0, xTest = xT - g.tsvW / 2 - 0.1 - testW / 2, bandZ = 8.8;
  // Processor: PHY near the edge, controller behind it (Samsung slide 13)
  const xpPhy = xp0 + 0.5 + g.phyX / 2, mcW = 2.0, xMc = xpPhy + g.phyX / 2 + 0.2 + mcW / 2;
  // Data TSV rows. The PHY-to-PHY section runs through row 10, so bumps, wires and power TSVs get a row there too.
  const tsvL = 8.4, zc = -tsvL / 2 + tsvL * 10 / 21;
  // substrate, C4 bumps, interposer (silicon body, then the wiring layer on top as glass)
  const iW0 = -hx - 1.0, iW1 = xEnd + 0.4, iW = iW1 - iW0, iX = (iW0 + iW1) / 2;
  box(root, 'sub', C.sub, iW + 1.4, s(T_SUB), dz + 6, iX, s(-T_INT - T_C4 - T_SUB), 0);
  pins(root, 'c4', C.bump, 0.3, s(T_C4), cross(seq(iW0 + 1, iW1 - 1, 9), seq(-dz / 2 - 1.2, dz / 2 + 1.2, 7, zc)), s(-T_INT - T_C4));
  box(root, 'interp', C.interp, iW, s(T_INT - T_RDL), dz + 4, iX, s(-T_INT), 0, { roughness: 0.3, metalness: 0.25 });
  box(root, 'interp', C.interp, iW, s(T_RDL), dz + 4, iX, s(-T_RDL), 0, { glass: 0.4 });
  // PHY-to-PHY wires, inside the wiring layer
  const wz = seq(-g.phyZ / 2 + 0.2, g.phyZ / 2 - 0.2, 28, zc), wt = s(T_RDL) * 0.45;
  wz.forEach(z => box(root, 'wires', C.phy, xpPhy - xPhy, wt, 0.07, (xpPhy + xPhy) / 2, s(-T_RDL) + (s(T_RDL) - wt) / 2, z, { emissive: 0x4a3a0a, inlay: 1 }));
  // micro-bumps under the base die: dense under the PHY, sparse elsewhere
  const bz = seq(-g.phyZ / 2 + 0.2, g.phyZ / 2 - 0.2, 20, zc), sz = seq(-dz / 2 + 0.6, dz / 2 - 0.6, 9, zc);
  pins(root, 'bbump', C.bump, 0.11, s(BH), cross(seq(xPhy - g.phyX / 2 + 0.2, xPhy + g.phyX / 2 - 0.2, 8), bz)
    .concat(cross(seq(-hx + 0.6, xPhy - g.phyX / 2 - 0.5, 7).concat([hx - 0.6]), sz)), 0);
  // base die: glass body, bands on the bottom face, TSVs down to the circuit layer
  setLV(1); const base = group(root);
  box(base, 'base', C.base, dx, s(TB), dz, 0, yb, 0, { glass: 0.45 });
  box(base, 'phy', C.phy, g.phyX, s(ta), g.phyZ, xPhy, yIn, 0, { inlay: 1 });
  box(base, 'tsvband', C.tsv, g.tsvW, s(ta), bandZ, xT, yIn, 0, { inlay: 1, metalness: 0.4, roughness: 0.4 });
  box(base, 'test', C.test, testW, s(ta), bandZ, xTest, yIn, 0, { inlay: 1 });
  const tsvPts = cross([xT - 0.32, xT, xT + 0.32], seq(-tsvL / 2, tsvL / 2, 22));
  pins(base, 'tsv', C.tsv, 0.07, s(TB - ta) - 0.004, tsvPts, yIn + s(ta));
  mover(base, 0);
  lab('phy', base, xPhy, yIn + s(ta), 0, 'phy');
  lab('base', base, -hx + 1.0, yb + s(TB), -dz / 2 + 0.6);
  lab('tsvband', base, xT, yIn + s(ta), bandZ / 2 - 0.3);
  lab('test', base, xTest, yIn + s(ta), bandZ / 2 - 0.6);
  lab('bbump', root, xPhy - g.phyX / 2 + 0.2, s(BH) * 0.5, -g.phyZ / 2 + 0.2);
  // core dies: smaller than the base die (side mold), data TSV strip in the middle, power TSVs all over
  const cdx = dx - 2 * SIDE, cdz = dz - 2 * SIDE;
  const pPts = cross(seq(-cdx / 2 + 0.9, cdx / 2 - 0.9, 6), seq(-cdz / 2 + 0.9, cdz / 2 - 0.9, 6, zc)).filter(p => Math.abs(p[0] - xT) > 1.1);
  const bumpPts = tsvPts.concat(pPts);
  let y = yb + s(TB);
  for (let i = 0; i < n; i++) {
    const d = group(root); setLV(i === 0 ? 2 : 3);
    const y0 = y + s(gap);
    pins(d, 'bump', C.bump, 0.1, s(gap), bumpPts, y);
    box(d, 'core', C.dram, cdx, s(tc), cdz, 0, y0, 0);
    pins(d, 'tsv', C.tsv, 0.07, s(tc) + 0.02, tsvPts, y0 - 0.01);
    pins(d, 'ptsv', C.tsv, 0.07, s(tc) + 0.02, pPts, y0 - 0.01);
    mover(d, i + 1);
    if (i === n - 1) { lab('core', d, -cdx / 2 + 2, y0 + s(tc), cdz / 2 - 1.5); lab('tsv', d, xT, y0 + s(tc), -tsvL / 2 + 0.6); lab('ptsv', d, pPts[0][0], y0 + s(tc), pPts[0][1]); }
    if (i === 0) lab('bump', d, xT, y + s(gap) * 0.5, tsvL / 2);
    y = y0 + s(tc);
  }
  // mold: between the dies and on the sides, out to the base-die outline. The top of the stack is bare silicon
  setLV(3); const mold = box(root, 'mold', C.mold, dx, s(H - TB) - 0.012, dz, 0, yb + s(TB), 0, { transparent: true, opacity: 0.2, depthWrite: false });
  hideWhenExploded(mold);
  lab('mold', mold, hx, s(H - TB) / 2, dz / 2);
  // processor edge, face down: micro-bumps, glass die, PHY and controller on the bottom face
  setLV(0);
  pins(root, 'bbump', C.bump, 0.11, s(BH), cross(seq(xpPhy - g.phyX / 2 + 0.2, xpPhy + g.phyX / 2 - 0.2, 8), bz)
    .concat(cross(seq(xpPhy + g.phyX / 2 + 0.7, xEnd - 0.5, 4), seq(-dz / 2 - 0.4, dz / 2 + 0.4, 9, zc))), 0);
  setLV(1); box(root, 'xpu', C.die, xpW, s(0.72), dz + 2, xp0 + xpW / 2, yb, 0, { glass: 0.4 });
  box(root, 'phyx', C.phy, g.phyX, s(ta), g.phyZ, xpPhy, yIn, 0, { inlay: 1 });
  box(root, 'mc', C.mc, mcW, s(ta), g.phyZ, xMc, yIn, 0, { inlay: 1 });
  lab('phyx', root, xpPhy, yIn + s(ta), 0, 'phy');
  lab('mc', root, xMc, yIn + s(ta), g.phyZ / 2 - 0.5);
  lab('xpu', root, xEnd - 1.2, yb + s(0.72), -dz / 2);
  lab('wires', root, hx + xGap / 2, s(-T_RDL / 2), wz[2], 'phy');
  lab('interp', root, -hx - 0.5, 0, dz / 2 + 1.6);
  lab('c4', root, iW0 + 1, s(-T_INT - T_C4 / 2), dz / 2 + 1.2);
  lab('sub', root, iW0 - 0.3, s(-T_INT - T_C4), -dz / 2 - 2.6);
  // Sections. z: through one row of data TSVs, along the PHY-to-PHY axis. x: along the data TSV strip, through its middle column.
  return {
    pos: [-6, 22, 44], tgt: [3, 3.2, 0],
    box: { cx: iX, cz: 0, w: iW + 1.4, d: dz + 6 },
    scale: g.name + ' · heights drawn 6× real · dies on bumps drawn as glass',
    cuts: {
      phy: { axis: 'z', c: zc, from: dz / 2 + 3.2, txt: 'Section along the PHY-to-PHY axis. Both PHYs are on the bottom face of their die' },
      tsv: { axis: 'x', c: xT, from: iW0 - 1, txt: 'Section along the data TSV strip' } }
  };
}

/* ---------- Package helpers ---------- */
export const PV = 4, sp = y => y * PV, PTA = 0.12, PY = sp(BH) + 0.01; // heights 4x; drawn circuit layer and its height
// Substrate, C4 bumps and interposer of one package, centered at (x, z). The top wiring layer is glass.
export function carrier(par, sw, sd, iw, id, x, z, zc, xc) {
  box(par, 'sub', C.sub, sw, sp(0.5), sd, x, sp(-T_INT - T_C4 - 0.5), z);
  pins(par, 'c4', C.bump, 0.5, sp(T_C4), cross(seq(x - iw / 2 + 2, x + iw / 2 - 2, 10, xc), seq(z - id / 2 + 2, z + id / 2 - 2, 10, zc)), sp(-T_INT - T_C4));
  box(par, 'interp', C.interp, iw, sp(T_INT - 0.03), id, x, sp(-T_INT), z, { roughness: 0.3, metalness: 0.25 });
  box(par, 'interp', C.interp, iw, sp(0.03), id, x, sp(-0.03), z, { glass: 0.4 });
}
