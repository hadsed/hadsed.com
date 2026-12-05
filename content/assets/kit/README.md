# Figure kit

A small component system for the interactive figures in hadsed.com articles, built on the site's own
tokens (`src/css/site.css` in the site repo). Vault only for now; nothing here is mirrored to the site.

- `ui.css`: the parts. Segmented toggle (`.ui-seg`), controls (`.ui-bar`, `.ui-select`, `.ui-step`, `.ui-btn`),
  data table (`.ui-table`, with `th[data-sort]`, `th[data-info]` (column hover), `th[data-resize]` (a column the reader drags wider; its `.ui-clip` text is cut with …), `tr.ui-group` (a group head row; a sort keeps rows inside their group), and `.ui-table[data-pick]`, a table whose `.ui-check` boxes pick its rows, folded to the checked ones; a cell may hold a `.spark` chart and a `.spark.alt` one, and `data-spark="alt"` on an ancestor shows the alt), drawer (`.ui-drawer`), modal (`.ui-modal`, a native `<dialog>`),
  badge (`.ui-badge`), figure frame (`.ui-fig`, `.ui-fig.boxed` for a figure on one panel, `.ui-state`, `.ui-loader`, `.ui-skeleton`),
  math panel (`.katex-block`, the site's `$$…$$`, or `.ui-math` by hand).
  Panels (`.ui-panels`: square images side by side with a small head, `--n` / `--n-phone` columns, `.span-phone`, `.cards` for a set of captioned examples),
  diagram (`.ui-diagram`: an inline SVG line drawing in the site's colors, `.ln` `.faint` `.fill` `.frame` `.lbl`, numbered points `.pt` + `.pt-n`), and `.ui-swatch.dash` for a ring or line in a legend.
- `ui.js`: behavior, driven by attributes (`data-name`, `data-for` / `data-when`, `data-sort`, `data-info`, `data-drawer`, `data-modal`).
  It also turns each `.ui-select > select` into a themed menu.
  A draft needs no script of its own. Controls also fire a `ui:change` event for figures drawn in script.
- `index.html`: the mockup. Every part in its states, with markup to copy. Open it in a browser.
- `preview.png`: a picture of the mockup, since Obsidian does not render HTML.
- `build.py`: rebuilds `index.html` and `img/` from `page.html` and the pointing figures' real data.

On the site: a page with a `![[…/widgets.js|name]]` embed loads `ui.css` and `ui.js` once, ahead of the figure scripts;
a page with display math loads `ui.css` alone
(the site's `post.njk`; `scripts/draft-preview.mjs` copies the kit from here to `content/assets/kit/`).
The pointing figures' `widgets.js` draws everything with these classes.

![[preview.png]]

- A `.ui-bar` is one size: toggles (`.ui-seg`, with or without `.sm`) and menus (`.ui-select`) in a bar all render at 0.8rem. `.sm` only shrinks a toggle outside a bar.
