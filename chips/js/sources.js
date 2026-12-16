// The ledger: every fact the explorer uses, per chip, with its status and source.
import { HBM_FACTS, ST } from './hbm.js';
import { CHIPS, CHIP_ORDER } from './chips/index.js';

const rows = f => f.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${ST[r[2]]}</td><td>${r[3]}</td></tr>`).join('');
const count = f => { const n = { v: 0, d: 0, a: 0 }; f.forEach(r => n[r[2]]++); return `${f.length} rows: ${n.v} vendor, ${n.d} derived, ${n.a} approximate`; };
const table = f => `<p class="count">${count(f)}</p><div class="tablewrap"><table class="src-t"><thead><tr><th>Fact</th><th>Value</th><th>Status</th><th>Source</th></tr></thead><tbody>${rows(f)}</tbody></table></div>`;
// What is drawn to scale and what is not. These notes used to sit under the model.
const SHARED = ['<b>Heights are stretched</b>, 6× in the stack view and 4× in the package view. A 720 µm stack on an 11 mm footprint is too flat to read.',
  '<b>The circuits are on the bottom faces.</b> A die that sits on bumps is face down. Its blocks are drawn as thin tiles on the bottom face, and the silicon above them is drawn as glass.',
  '<b>TSVs, bumps and wires are tokens.</b> The model draws far fewer than the real count, in the right regions, and far too thick.'];
const notes = c => `<h3>What is to scale</h3><ul class="notes">${c.notes.concat(c.ownNotes ? [] : SHARED).map(n => `<li>${n}</li>`).join('')}</ul>`;
const secs = CHIP_ORDER.map(id => { const c = CHIPS[id]; return `<section id="${id}"><h2>${c.vendor} ${c.name}</h2><p><a href="index.html#${id}">Open ${c.short} in the explorer</a></p>${notes(c)}${table(c.facts)}</section>`; });
secs.push(`<section id="hbm"><h2>HBM stacks and the package, all chips</h2>${table(HBM_FACTS)}</section>`);
document.querySelector('#ledger').innerHTML = secs.join('');
document.querySelector('#chipnav').innerHTML = CHIP_ORDER.map(id => `<a class="ui-btn" href="#${id}">${CHIPS[id].short}</a>`).join('') + '<a class="ui-btn" href="#hbm">HBM and package</a>';
if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
