// Speed check for hadsed.com: measures a candidate site (a branch preview) and a reference
// (production) the same way, on the same machine, in the same run, and compares them.
//
//   node scripts/perf.mjs --target https://<slug>.hadsed-com.pages.dev --base https://hadsed.com
//
// What it measures, per page, as a real visitor (normal Chrome UA, so the edge function serves
// the live-sky wrapper with the page inside it, the way people see it):
//   text      when the page's own text paints (the framed page's first contentful paint),
//             measured from the start of navigation. Had's rule: text on solid navy paints first.
//   cards     on the homepage, when the card images (Latest posts, Selected Projects) on screen have loaded.
//   siteKB    bytes from the site itself (HTML, CSS, fonts, images), unthrottled, after it settles.
//   htmlKB    bytes of the first response (the HTML with inlined CSS): all of it sits before text.
// Networks: Slow 3G (DevTools preset: 2 s latency, 400 kbps) on a phone, Slow 4G on a phone,
// and unthrottled desktop. Plus Lighthouse (mobile) on the page itself, with the
// "Chrome-Lighthouse" UA so the edge serves the page and not the wrapper.
//
// Timing comes from PerformanceObservers inside each frame, read after the fact. Never time the
// framed page by polling it from outside: the backdrop's main-thread work delays the probe.
//
// Budgets live in perf-budget.json (--budget <file> for another). Exit code: 1 if a hard budget fails and --enforce is given,
// otherwise 0. The report is written to <out>/report.md and <out>/report.json.

import { chromium, devices } from "playwright";
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, appendFileSync } from "node:fs";
import { promisify } from "node:util";

const run = promisify(execFile);
const args = Object.fromEntries(process.argv.slice(2).join(" ").split(/\s*--/).filter(Boolean)
  .map((a) => { const [k, ...v] = a.split(/\s+/); return [k, v.join(" ") || true]; }));
const target = (args.target || "https://hadsed.com").replace(/\/$/, "");
const base = args.base && args.base !== true ? args.base.replace(/\/$/, "") : null;
const runs = Number(args.runs || 3);
const out = args.out || "perf-report";
const budget = JSON.parse(readFileSync(args.budget && args.budget !== true ? args.budget : new URL("../perf-budget.json", import.meta.url), "utf8"));
const pages = args.pages ? args.pages.split(",") : budget.pages;
const skipLighthouse = !!args["no-lighthouse"];
const lhRuns = Number(args["lighthouse-runs"] || 3);
mkdirSync(out, { recursive: true });

const CHROME_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
const DESKTOP_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
// DevTools presets. Latency is the round trip; throughput is bytes per second.
const NETS = {
  slow3g: { latency: 2000, downloadThroughput: 400 * 1024 / 8 * 0.9, uploadThroughput: 400 * 1024 / 8 * 0.9, phone: true },
  slow4g: { latency: 562.5, downloadThroughput: 1.6 * 1024 * 1024 / 8 * 0.9, uploadThroughput: 750 * 1024 / 8 * 0.9, phone: true },
  desktop: null,
};

// Runs in every frame (the wrapper, the srcdoc page, the backdrop). Times are absolute (epoch ms)
// so frames with different time origins can be compared with the top page's navigation start.
const PROBE = () => {
  const T = performance.timeOrigin;
  const p = (window.__perf = { origin: T, fcp: null, lcp: null, imgs: [] });
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") p.fcp = T + e.startTime; })
      .observe({ type: "paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) p.lcp = T + e.startTime; })
      .observe({ type: "largest-contentful-paint", buffered: true });
  } catch {}
  document.addEventListener("load", (e) => {
    const t = e.target;
    if (t && t.tagName === "IMG") p.imgs.push({ el: t, t: T + performance.now() });
  }, true);
};

const median = (xs) => { if (xs.every((x) => x === undefined)) return undefined; const v = xs.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };

async function visit(browser, site, path, net) {
  const phone = net && net.phone;
  const context = await browser.newContext(phone
    ? { ...devices["Pixel 7"], userAgent: CHROME_UA }
    : { viewport: { width: 1440, height: 900 }, userAgent: DESKTOP_UA });
  await context.addInitScript(PROBE);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (net) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...net, phone: undefined });
  const host = new URL(site).host;
  const bytes = { site: 0, html: 0, other: 0 };
  const urls = new Map();
  cdp.on("Network.responseReceived", (e) => urls.set(e.requestId, { url: e.response.url, type: e.type }));
  cdp.on("Network.loadingFinished", (e) => {
    const r = urls.get(e.requestId); if (!r) return;
    const h = new URL(r.url).host;
    if (h === host) { bytes.site += e.encodedDataLength; if (r.type === "Document" && !bytes.html) bytes.html = e.encodedDataLength; }
    else bytes.other += e.encodedDataLength;
  });

  const started = Date.now();
  await page.goto(site + path, { waitUntil: "commit", timeout: 120000 });
  const navStart = await page.evaluate(() => performance.timeOrigin);
  // The page's own frame: the srcdoc frame #site when the wrapper is served, else the top page.
  const pageFrame = async () => {
    const el = await page.$("iframe#site");
    return el ? (await el.contentFrame()) || page.mainFrame() : page.mainFrame();
  };
  // Read results after the fact. Wait until text has painted and on-screen cards have loaded,
  // or the cap passes. Reading this way never feeds into the timestamps.
  const cap = net ? (net.latency >= 2000 ? 45000 : 20000) : 15000;
  let res = null, scrolled = false;
  while (Date.now() - started < cap) {
    await page.waitForTimeout(1000);
    const f = await pageFrame();
    res = await f.evaluate(() => {
      const p = window.__perf; if (!p) return null;
      const cards = [...document.querySelectorAll(".latest img, .projects .panels img")]
        .filter((i) => { const r = i.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0; });
      const times = cards.map((i) => (p.imgs.find((x) => x.el === i) || {}).t ?? null);
      return { fcp: p.fcp, lcp: p.lcp, onScreenCards: cards.length, cardTimes: times, wrapped: window !== top };
    }).catch(() => null);
    // A phone shows Selected Projects below the fold: once the text is up, scroll there the way
    // a visitor would, so lazy or late card stills show up in the number.
    if (res && res.fcp && !res.onScreenCards && !scrolled && path === "/") {
      scrolled = true;
      await f.evaluate(() => document.querySelector(".latest, .projects")?.scrollIntoView()).catch(() => {});
      continue;
    }
    if (res && res.fcp && res.cardTimes.every((t) => t != null)) break;
  }
  if (!net) { await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {}); }
  await context.close();
  if (!res) return { text: null };
  const rel = (t) => (t == null ? null : Math.round(t - navStart));
  return {
    text: rel(res.fcp),
    lcp: rel(res.lcp),
    cards: res.onScreenCards ? (res.cardTimes.some((t) => t == null) ? null : rel(Math.max(...res.cardTimes))) : undefined,
    onScreenCards: res.onScreenCards,
    wrapped: res.wrapped,
    siteKB: Math.round(bytes.site / 1024),
    htmlKB: Math.round(bytes.html / 1024 * 10) / 10,
    otherKB: Math.round(bytes.other / 1024),
  };
}

async function lighthouse(site, path) {
  const exe = chromium.executablePath();
  try {
    // CI installs lighthouse@13.7.0 up front; npx fetches it otherwise.
    const { stdout } = await run("npx", ["--yes", "lighthouse@13.7.0", site + path, "--quiet", "--output=json",
      "--only-categories=performance", `--chrome-path=${exe}`, "--chrome-flags=--headless=new --no-sandbox",
      "--emulated-user-agent=Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse"],
      { maxBuffer: 64 * 1024 * 1024, timeout: 180000 });
    const r = JSON.parse(stdout), a = r.audits;
    return {
      score: Math.round(r.categories.performance.score * 100),
      fcp: Math.round(a["first-contentful-paint"].numericValue),
      lcp: Math.round(a["largest-contentful-paint"].numericValue),
      tbt: Math.round(a["total-blocking-time"].numericValue),
      cls: Math.round(a["cumulative-layout-shift"].numericValue * 1000) / 1000,
    };
  } catch (e) { return { error: String(e.message || e).slice(0, 200) }; }
}

// Target and reference take turns, visit by visit, so any slowdown of the runner (or the edge)
// lands on both sides alike and shows up in neither comparison.
async function measure(sites, only = pages) {
  const browser = await chromium.launch({
    // Keep cross-origin frames (the backdrop) in this process so the network throttle covers
    // them too: on a real phone they share the same thin pipe with the text.
    args: ["--disable-features=IsolateOrigins,site-per-process"],
  });
  const results = sites.map(() => ({}));
  const sum = (samples) => {
    const pick = (k) => median(samples.map((x) => x[k]));
    return { text: pick("text"), lcp: pick("lcp"), cards: pick("cards"),
      onScreenCards: samples[0].onScreenCards, wrapped: samples[0].wrapped,
      siteKB: pick("siteKB"), htmlKB: pick("htmlKB"), otherKB: pick("otherKB"), samples };
  };
  for (const path of only) {
    results.forEach((r) => (r[path] = {}));
    for (const [name, net] of Object.entries(NETS)) {
      const samples = sites.map(() => []);
      for (let i = 0; i < runs; i++) for (const [j, site] of sites.entries()) samples[j].push(await visit(browser, site, path, net));
      sites.forEach((site, j) => {
        const r = (results[j][path][name] = sum(samples[j]));
        console.error(`${site}${path} ${name}: text ${r.text} ms, cards ${r.cards ?? "-"} ms`);
      });
    }
    if (!skipLighthouse) {
      // Lighthouse's blocking time swings run to run on a small runner: median of several.
      const lh = sites.map(() => []);
      for (let i = 0; i < lhRuns; i++) for (const [j, site] of sites.entries()) lh[j].push(await lighthouse(site, path));
      sites.forEach((_, j) => {
        const ok = lh[j].filter((x) => !x.error);
        results[j][path].lighthouse = ok.length ? Object.fromEntries(["score", "fcp", "lcp", "tbt", "cls"].map((k) => [k, median(ok.map((x) => x[k]))])) : lh[j][0];
      });
    }
  }
  await browser.close();
  return results;
}

// Budgets: "max"/"min" is the limit (a failure when "hard", else a warning). "worse" is how much
// slower than the reference (fraction, plus a floor so small numbers don't flap) before it is
// flagged: a failure when the check is "hard" and "regress", else a warning.
function judge(cand, ref) {
  const rows = [], fails = [], warns = [];
  for (const path of pages) {
    for (const check of budget.checks) {
      if (check.pages && !check.pages.includes(path)) continue;
      const get = (r) => check.net === "lighthouse" ? r?.[path]?.lighthouse?.[check.metric] : r?.[path]?.[check.net]?.[check.metric];
      const v = get(cand), b = ref ? get(ref) : undefined;
      if (v === undefined) continue;
      let status = "ok";
      const higherIsBetter = check.metric === "score";
      if (v === null) status = "fail";
      else if (check.max != null && v > check.max) status = check.hard ? "fail" : "warn";
      else if (check.min != null && v < check.min) status = check.hard ? "fail" : "warn";
      if (status === "ok" && b != null && v != null && check.worse != null) {
        const slack = Math.max(Math.abs(b) * check.worse, check.floor || 0);
        if (higherIsBetter ? v < b - slack : v > b + slack) status = check.hard && check.regress ? "fail" : "warn";
      }
      const row = { path, net: check.net, metric: check.metric, value: v, ref: b, limit: check.max ?? check.min, status };
      rows.push(row);
      if (status === "fail") fails.push(row); else if (status === "warn") warns.push(row);
    }
  }
  return { rows, fails, warns };
}

const fmt = (m, v) => v == null ? "none" : /KB$/.test(m) ? `${v} KB` : m === "score" || m === "cls" ? String(v) : `${(v / 1000).toFixed(2)} s`;

const [cand, ref = null] = await measure(base ? [target, base] : [target]);
let { rows, fails, warns } = judge(cand, ref);
// Before failing, measure the failing pages once more and keep the better of the two medians, so
// one noisy stretch on the runner can't block a merge. A real slowdown fails both times.
if (fails.length) {
  const again = [...new Set(fails.map((r) => r.path))];
  console.error(`Re-measuring ${again.join(", ")} before failing`);
  const [cand2, ref2 = null] = await measure(base ? [target, base] : [target], again);
  for (const path of again) for (const k of Object.keys(cand[path])) {
    const a = cand[path][k], b2 = cand2[path][k];
    for (const m of Object.keys(b2 || {})) if (typeof b2[m] === "number" && typeof a[m] === "number")
      a[m] = m === "score" ? Math.max(a[m], b2[m]) : Math.min(a[m], b2[m]);
    if (ref && ref2) { const r = ref[path][k], r2 = ref2[path][k];
      for (const m of Object.keys(r2 || {})) if (typeof r2[m] === "number" && typeof r[m] === "number")
        r[m] = m === "score" ? Math.max(r[m], r2[m]) : Math.min(r[m], r2[m]); }
  }
  ({ rows, fails, warns } = judge(cand, ref));
}
const icon = { ok: "✅", warn: "⚠️", fail: "❌" };
let md = `## Speed check\n\n${fails.length ? `❌ ${fails.length} budget(s) broken` : warns.length ? `⚠️ ${warns.length} slower than ${base ? "production" : "budget"}` : "✅ Within budget"}` +
  ` · target ${target}${base ? ` · compared with ${base}` : ""} · median of ${runs}\n\n` +
  `| Page | Network | Measure | This build | ${base ? "Production | " : ""}Limit | |\n|---|---|---|---|${base ? "---|" : ""}---|---|\n`;
for (const r of rows) md += `| ${r.path} | ${r.net} | ${r.metric} | ${fmt(r.metric, r.value)} | ${base ? fmt(r.metric, r.ref) + " | " : ""}${r.limit == null ? "" : fmt(r.metric, r.limit)} | ${icon[r.status]} |\n`;
md += `\nslow3g: 2 s latency, 400 kbps, phone. slow4g: 562 ms, 1.6 Mbps, phone. desktop: no throttle, 1440 wide. ` +
  `text: the page's own text paints. cards: on-screen home card images (Latest posts, Selected Projects) loaded. lighthouse: mobile, page itself.\n`;
writeFileSync(`${out}/report.md`, md);
writeFileSync(`${out}/report.json`, JSON.stringify({ target, base, cand, ref, rows }, null, 2));
if (process.env.GITHUB_ACTIONS) for (const r of [...fails, ...warns])
  console.log(`::warning title=Speed ${r.status}::${r.path} ${r.net} ${r.metric} ${fmt(r.metric, r.value)}${r.ref != null ? ` (production ${fmt(r.metric, r.ref)})` : ""}, limit ${r.limit == null ? "-" : fmt(r.metric, r.limit)}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(md);
process.exit(fails.length && args.enforce ? 1 : 0);
