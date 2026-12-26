# Design review: chip explorer

Reviewed on 2026-12-15, on branch `claude/chip-explorer`. Every chip (H100, GB200, MI300X, Jalapeño) and every stop, at 1400 × 1000, 1024 × 768, 1920 × 1080 and 390 × 900, in dark and light, plus the sources page. Screenshots are in `review/design/`: `before-*.png` is the page as found, `after-*.png` is the page after the changes below.

The brief: too much information, spacing, affordances. Also from earlier notes: zoom is too free and hard to steer, and too much is grey on grey.

No fact, number, status tag or source was changed or removed. Text that moved went into a section that opens on demand.

## Findings, ranked by impact

### 1. The model is not the hero. A third of the first screen is header, and the controls and colour key fall off it.

Seen in: `before-h100-die.png`, `before-h100-stack.png`, `before-1024-h100-die.png`.

- The model starts 283 px down the page. Above it: a kicker row, a 42 px title, a two-line lede, a chip row, a stops row.
- The Section, Layers and Camera controls sit below the model and the panel, cut by the fold at 1000 px. In the stack view they are the main tools and you cannot see them.
- The colour key is also under the fold. So is the note that says what hatched means.
- At 1024 × 768 the model gets 350 px of height.

Change made:
- Title, chip switcher, chip line and guided path share one row. The lede is one quiet line. The model now starts at 185 px.
- The stage fills the window under the header. Left column: model, then this stop's controls, then caption and colour key. Right column: the panel, full height, scrolling inside itself. Everything a stop needs is on one screen at all four widths (`after-h100-die.png`, `after-h100-stack.png`, `after-1024-h100-die.png`).
- Page width went from 86 rem to 96 rem, so a wide window gives the model more room.

### 2. The panel is a wall of text. The summary, the numbers and the parts list compete, and the parts list is pushed out of sight.

Seen in: `before-h100-sm.png` (13 lines of body text, then 7 rows of numbers, parts list far below), `before-h100-die.png`, `before-mi300x-dies.png`.

Change made, progressive disclosure:
- The first sentence or two of each text shows as a lead. "Read more" opens the rest. The split is automatic, at a sentence end, never inside a quote or a link, and it does not split "Fig. 3".
- The first four numbers show. "3 more numbers" opens the rest. Five rows or fewer show whole.
- An opened section stays open as you move from part to part, so a reader who wants everything opens it once.
- The action buttons ("Zoom in", "Open the stack view", "Clear selection") moved up, right under the lead.
- The line "Click a block to zoom in. Click a small block to see what it is." left the panel. The model now says this itself (finding 3).
- Number rows have hairlines between them, so a wrapped value still reads as one row.
- Result: the parts list is visible without scrolling on most stops (`after-h100-die.png`, `after-h100-gpc.png`; opened state in `after-more-h100-sm.png`).

### 3. You cannot tell what a click will do. Zoom and select look the same.

Seen in: `before-h100-die.png`, `before-h100-gpc.png`. Every block gives the same pointer cursor and a name tag. Some clicks move the camera a long way, some only fill the panel.

Change made:
- The tag at the pointer now has a second line: "Click to zoom in" (in glow), "Click to read", or "Click to go to GPC 3" for a neighbour (`after-hover-h100-die.png`).
- The cursor is a zoom-in lens over a block that zooms, and a pointer over one that selects.
- "Zoom in" in the stops row is now "Zoom in to", each stop has a + mark, and the count reads "×8" not a bare "8".
- Crumbs you can go back to are underlined. The current one is a glow chip and is no longer a link.
- When something is selected, the panel's top line says "Selected" in glow.

### 4. Zoom is too free. The stops exist, but the wheel ignores them.

Seen in use, and in the limits in `js/app.js`: on a floor plan you could zoom in 5× past the stop and out 1.35×, and nothing told you that you had left the stop. This is the "I just don't know how to navigate it" problem.

Change made:
- The limits are tight now: 0.55× to 1.15× of the stop's framing on floor plans, 0.5× to 1.2× on angled views, and the stack view no longer zooms out to a dot. Free movement is a look around. The stops are the zoom.
- If the wheel keeps turning at a limit, the view steps one stop: in, to the block under the pointer, or out, to the parent. One long scroll moves one stop, then the wheel rests for a moment. So the wheel now walks the same path as the stops row.
- "Reset view" left the stops row, where it read as a stop. It is on the model, top right, and shows only after you have moved.
- Not changed: the LOD hysteresis and the log depth buffer in `js/engine.js`.

### 5. Grey on grey.

Seen in: `before-h100-die.png` (HBM stacks are grey-blue glass on a grey-blue interposer), `before-h100-edge.png`, and the hint and caption chips (grey text on a grey chip, over the model).

Change made:
- The interposer is a darker slate (`#56627a`, was `#8e9cb3`). Dies and stacks now stand off it.
- On floor plans the HBM stack bodies keep half their colour. They used to fade to 10% like the compute die, but they have no floor plan to show. They now read as blue blocks (`after-h100-die.png`, `after-gb200-dies.png`, `after-mi300x-dies.png`).
- Leader labels are bright text on a solid chip with a soft shadow, with a brighter leader line.
- The two grey chips on the model are gone. The caption is a line of normal text under the model. The hint is one bright pill (finding 6).
- Panel labels moved from muted grey to the body colour. The "not enabled" swatch in the colour key is hatched, like the blocks it stands for.

### 6. Permanent hints sit on the model and repeat what the panel says.

Seen in: `before-h100-gpc.png`, `before-h100-sm.png`. Two chips cover the bottom of the floor plan at all times. On a phone the hint was hidden, so touch users got none.

Change made:
- One hint pill, bottom centre, in the words of the device ("Tap", "Pinch" on touch). It leaves on the first touch of the model and stays gone for that kind of view. It is remembered between visits.
- A ? button on the model brings it back, with the keys and a line on how stops work (`after-help-h100-gpc.png`). The Keys note moved there from the list at the bottom of the page.
- The state line ("XCD layer in full colour, the rest faded", "Section along ...") stays on the model, top left, in glow, because it is state.

### 7. Too many leader labels on the package view.

Seen in: `before-h100-pkg.png`, `before-mi300x-pkg.png`, `before-jalapeno-pkg.png`. Four pills stack up over the left stacks. Three of them (both PHYs, the wires) belong to the HBM edge stop, where they are shown again.

Change made: package stops label the die, a stack and the substrate. The PHY and wire labels show at the HBM edge stop and in the stack view (`after-h100-pkg.png`).

### 8. The stack view shows the wrong colour key.

Seen in: `before-h100-stack.png` (cut off) and in the first pass of this work: GPC, TPC, SM under a view that has none. Change made: the colour key hides in the stack view. Its parts list in the panel is the key there.

### 9. The guided path is easy to miss, and gives no sense of length.

Seen in: `before-h100-pkg.png` (a button at the far right of the chip row), `before-tour-h100-3.png`.

Change made: the button carries a small "Guided path" label. The tour card has a seven-segment step bar (`after-tour-h100-3.png`).

### 10. Touch targets are under 44 px. The phone figure wastes height.

Seen in: `before-phone-h100-die.png`. Crumbs 32 px, steppers 30 px, part buttons 30 px. The model sits in a tall frame with empty bands above and below.

Change made: on touch devices crumbs, buttons, part buttons and summaries are at least 44 px. The phone figure is as tall as it is wide. The panel follows the colour key (`after-phone-h100-die.png`, `after-phone-h100-sm.png`).

### 11. Sources page: the lede is a paragraph with three tags lost in it.

Seen in: `before-sources.png`. Change made: the three statuses are a three-row key, same words (`after-sources.png`, `after-sources-phone.png`). The second paragraph has a measure of 74 characters.

## Checked and left alone

- The kit files `css/ui.css` and `js/ui.js` are untouched.
- "What is to scale and what is not" stays as a list under the stage. It is already below the fold and reads well there.
- The framing of the GPC stop (the focus block is not centred when it sits at a die edge) is the pan clamp doing its job. The white rim marks the focus.
- Block colours on the floor plans. They are distinct and match the vendor figures' families.
- The duplicate between the colour key and the panel's parts list. They do different jobs: one decodes colour at a glance, one selects.

## Proposals that need Had's call

1. Scroll past the limit steps a stop. It is on. If it feels jumpy on your trackpad, the threshold is one number (`push < 180` in `js/engine.js`), or it can be turned off and the tight limits kept.
2. The interposer colour change also shows in the stack view. Say so if you want the old lighter slab back there.
3. Kit proposal, not done: a `.ui-details` disclosure in the figure kit. The panel's "Read more" is styled in `site.css` for now.
4. The chip line ("NVIDIA · One GH100 die, six HBM3 sites. NVIDIA Hopper.") repeats what the package panel says. It could go, which would make the header two rows at 1024 wide too.
5. Opening the page could start on the floor plan stop, not the angled package. The floor plan is where the learning is.
