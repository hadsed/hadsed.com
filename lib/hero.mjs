// Hero images: the picture at the top of a project, post or note, and on its card in lists.
//
// An animated hero (a GIF or animated WebP) shows a still first frame until someone hovers its
// card or the image itself; only then does the motion download and play. The motion ships as a
// small MP4 made at build time (the 4 MB home tour GIF is about 250 KB as MP4); without ffmpeg
// it falls back to an animated WebP. Touch screens have no hover, so there the motion plays while
// the image is mostly on screen (src/assets/hero.js).
//
// Where a hero comes from: `hero_image:` in front matter, or else an image embed on the body's first
// line (Obsidian: a line with just ![[tour.gif]]); the page templates show that one as the hero.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";

const IMAGE = /\.(gif|png|jpe?g|webp|avif|svg)$/i;

// "[[tour.gif|600]]", "![[tour.gif]]", "/assets/tour.gif" and "tour.gif" all name tour.gif.
export const heroName = (value) =>
  value ? String(value).trim().replace(/^!?\[\[/, "").replace(/(\|[^\]]*)?\]\]$/, "").replace(/^\/?(assets\/)?/, "").trim() : null;

// The image embed on a body's first line, if any: the same rule as the leadImage filter in
// eleventy.config.js, which shows it as the hero on post and project pages.
export function leadImage(body) {
  const first = String(body).split("\n").find((line) => line.trim());
  const m = first && first.trim().match(/^!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/);
  return m && IMAGE.test(m[1].trim()) ? m[1].trim() : null;
}

const assetPath = (name) => [`content/assets/${name}`, `src/assets/${name}`].find((p) => existsSync(p));
const url = (name) => `/assets/${encodeURI(name)}`;
const escapeAttr = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

let hasFfmpeg;
const ffmpegAvailable = () => {
  if (hasFfmpeg === undefined) {
    try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); hasFfmpeg = true; } catch { hasFfmpeg = false; }
  }
  return hasFfmpeg;
};

const CARD_WIDTHS = [480, 800];

// name -> { width, height, still?, motion?, motionSmall?, cards }. Kept across rebuilds while the file is unchanged.
const heroes = new Map();

// Reads every hero's size and, for animated ones, writes the still and the motion into the
// site output under /assets/_hero/. A name that isn't in assets fails the build.
export async function prepareHeroes(names, outDir) {
  for (const name of new Set(names.filter(Boolean))) {
    const path = assetPath(name);
    if (!path) throw new Error(`Hero image ${name} is not in content/assets`);
    const mtime = statSync(path).mtimeMs;
    const known = heroes.get(name);
    if (known && known.mtime === mtime && (!known.still || existsSync(`${outDir}${decodeURI(known.still)}`))) continue;

    // A file sharp can't read (a test stub, an odd SVG) is shown as is, without a size.
    const meta = await sharp(path, { animated: true }).metadata().catch(() => ({}));
    const hero = { mtime, width: meta.width, height: meta.pageHeight || meta.height };
    // A blurred 24 px wide copy of the first frame, inline in the page (a few hundred bytes), so the
    // picture area paints with the text instead of as an empty box while the still downloads.
    // Only for opaque pictures: behind a transparent one the blur would stay visible.
    if (meta.width && (await sharp(path).stats().catch(() => ({}))).isOpaque) {
      const tiny = await sharp(path).resize(24).blur(0.6).webp({ quality: 40 }).toBuffer().catch(() => null);
      if (tiny) hero.preview = `data:image/webp;base64,${tiny.toString("base64")}`;
    }
    const base = `_hero/${name.replace(/\.[^.]+$/, "")}`;
    const out = (ext) => `${outDir}/assets/${base}.${ext}`;
    // Card copies: a card shows the hero at 6.5 to 26 rem, so a phone list or a desktop row would
    // otherwise download the full 1200+ px file for a thumbnail. First frame, webp, 480 and 800 wide
    // where the source is wider; heroHtml offers them in srcset and the browser picks.
    hero.cards = [];
    if (meta.width && meta.format !== "svg") {
      for (const w of CARD_WIDTHS.filter((w) => w < meta.width * 0.9)) {
        mkdirSync(dirname(out("webp")), { recursive: true });
        const ok = await sharp(path).resize(w).webp({ quality: 78 }).toFile(out(`${w}.webp`)).then(() => true, () => false);
        if (ok) hero.cards.push({ w, src: url(`${base}.${w}.webp`) });
      }
    }
    if ((meta.pages || 1) > 1) {
      mkdirSync(dirname(out("webp")), { recursive: true });
      await sharp(path).webp({ quality: 82 }).toFile(out("webp"));
      hero.still = url(`${base}.webp`);
      // Link previews get a JPEG of the first frame: small, and every unfurler reads JPEG.
      await sharp(path).flatten({ background: "#1c2433" }).jpeg({ quality: 85, mozjpeg: true }).toFile(out("jpg"));
      hero.share = url(`${base}.jpg`);
      if (ffmpegAvailable()) {
        execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path, "-an", "-movflags", "+faststart", "-pix_fmt", "yuv420p",
          "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-crf", "24", "-preset", "slow", out("mp4")]);
        hero.motion = url(`${base}.mp4`);
        // A small motion for small cards (hero.js picks it when the card is at most 480 device px wide).
        if (meta.width > CARD_WIDTHS[0] * 1.2) {
          execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path, "-an", "-movflags", "+faststart", "-pix_fmt", "yuv420p",
            "-vf", `scale=${CARD_WIDTHS[0]}:-2`, "-c:v", "libx264", "-crf", "26", "-preset", "slow", out(`${CARD_WIDTHS[0]}.mp4`)]);
          hero.motionSmall = url(`${base}.${CARD_WIDTHS[0]}.mp4`);
        }
      } else {
        await sharp(path, { animated: true }).webp({ quality: 70 }).toFile(out("anim.webp"));
        hero.motion = url(`${base}.anim.webp`);
      }
    }
    heroes.set(name, hero);
  }
}

// The hero's markup. `card` heroes are thumbnails in lists: decorative (the card's title says what it
// is), lazy unless `lazy` is false (the first cards of a list), and played by hovering anywhere on
// the card. `width` caps the size, like ![[x.gif|600]].
// `sizes` (cards only) is the card's display width as a sizes attribute, for picking a card copy.
export function heroHtml(value, { alt = "", card = false, lazy = card, width = null, className = "hero", sizes = null } = {}) {
  const name = heroName(value);
  if (!name) return "";
  const hero = heroes.get(name);
  if (!hero) throw new Error(`Hero image ${name} was not prepared (is it hero_image or the body's first line?)`);
  const altText = card ? "" : escapeAttr(alt);
  const size = !hero.width ? "" : `width="${width || hero.width}" height="${width ? Math.round((hero.height * width) / hero.width) : hero.height}"`;
  const load = lazy ? ` loading="lazy"` : "";
  const blur = hero.preview ? ` style="background-image:url(${hero.preview})"` : "";
  const full = hero.still || url(name);
  const set = card && sizes && hero.cards && hero.cards.length
    ? ` srcset="${hero.cards.map((c) => `${c.src} ${c.w}w`).join(", ")}, ${full} ${hero.width}w" sizes="${sizes}"` : "";
  if (!hero.still) return `<img class="${className}" src="${full}"${set} alt="${altText}" ${size}${load} decoding="async"${blur}>`;
  const small = card && hero.motionSmall ? ` data-motion-small="${hero.motionSmall}"` : "";
  return `<span class="${className} hero-anim" data-motion="${hero.motion}"${small}${blur}>` +
    `<img src="${full}"${set} alt="${altText}" ${size}${load} decoding="async"></span>`;
}

// The link-preview image for a hero: the first-frame JPEG when it is animated (a GIF hero would
// otherwise send the whole multi-MB file to every unfurler), else the file itself.
export function heroShareUrl(value) {
  const name = heroName(value);
  if (!name) return "";
  const hero = heroes.get(name);
  return hero && hero.share ? hero.share : url(name);
}
