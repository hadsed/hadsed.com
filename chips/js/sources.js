// The ledger: every fact the explorer uses, per chip, with its status and source.
import { HBM_FACTS, ST } from './hbm.js';
import { CHIPS, CHIP_ORDER } from './chips/index.js';

const rows = f => f.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${ST[r[2]]}</td><td>${r[3]}</td></tr>`).join('');
const count = f => { const n = { v: 0, d: 0, a: 0 }; f.forEach(r => n[r[2]]++); return `${f.length} rows: ${n.v} vendor, ${n.d} derived, ${n.a} approximate`; };
const table = f => `<p class="count">${count(f)}</p><div class="tablewrap"><table class="src-t"><thead><tr><th>Fact</th><th>Value</th><th>Status</th><th>Source</th></tr></thead><tbody>${rows(f)}</tbody></table></div>`;
const secs = CHIP_ORDER.map(id => { const c = CHIPS[id]; return `<section id="${id}"><h2>${c.vendor} ${c.name}</h2><p><a href="index.html#${id}">Open ${c.short} in the explorer</a></p>${table(c.facts)}</section>`; });
secs.push(`<section id="hbm"><h2>HBM stacks and the package, all chips</h2>${table(HBM_FACTS)}</section>`);
document.querySelector('#ledger').innerHTML = secs.join('');
document.querySelector('#chipnav').innerHTML = CHIP_ORDER.map(id => `<a class="ui-btn" href="#${id}">${CHIPS[id].short}</a>`).join('') + '<a class="ui-btn" href="#hbm">HBM and package</a>';
if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
