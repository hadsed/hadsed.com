---
title: Point tracking as a proxy for spatial intelligence
status: drafting
date: 2026-11-24
slug: draft-vlm-pointing-benchmark
summary: Draft preview
---
![[pointing-hero.gif]]
# Intro
Vision-language models (VLMs) are excellent at basic computer vision tasks like captioning images, detecting objects, reading charts, and many more.

But they are not yet fully "spatially intelligent". While they seem to understand the 3D nature of a scene from an image, they aren't able to fully reconstruct that scene in order to execute some task. For instance, VLMs cannot create a digital twin of a scene ([ReconSpatial](https://www.alphaxiv.org/abs/2611.02026), [SpatialScout](https://www.alphaxiv.org/abs/2610.26659)), or flawlessly control a robot without bumping into objects ([VLN-Safe](https://www.alphaxiv.org/abs/2610.14682), [VRBench](https://www.alphaxiv.org/abs/2611.41460)).
> Claude: citations added 2026-12-02. The numbers below come from the abstracts and were not checked against the papers. ReconSpatial (Nov 2026): the best model, GPT-6 Astra, scores 81.4% on relative structure but 58.7% on metric accuracy, and giving models the true map raises navigation success by 55 to 70 points. SpatialScout (Oct 2026): VLM agents explore and map 3D rooms; the best reaches 41.7% mean box IoU, with 3% of objects placed well. VLN-Safe ("Successful but Unsafe", Oct 2026): in 38 to 57% of successful navigation runs the agent still touches an obstacle; it tests navigation agents, not frontier chat models. VRBench (30 Nov 2026): nine frontier VLMs, GPT-6.2 Astra and Fable 5.2 among them, plan robot-arm motions; collision and motion checks find failures that task-level checks miss. "Flawlessly" matters here, because Astra does well on plain task success.

I wanted to find the most basic required capability to test how much VLMs understood about the 3D nature of objects and scenes. I argue **point correspondence** is a good proxy task. I like it because:
- It separates semantic from geometric understanding
- It's very simple to reason about and run ablations
- Synthesizing a great number of examples to test different scenarios is easy to do

Many studies like [RoboPoint](https://www.alphaxiv.org/abs/2406.10721) and [MolmoPoint](https://www.alphaxiv.org/abs/2603.28069) demonstrate that VLMs can implement semantic pointing, i.e., given an intent they can identify and point to objects in question and reason about them. But geometric understanding and precision pointing has been less of a focus.

This becomes important in applications where the intent can be subtle and complex in the spatial sense where an object's parts are hard to describe and the required precision is very high. For instance, the ability to identify a particular part within a drone assembly can be critical to setting up a physics simulation's grid and boundary conditions correctly.

![[pointing-figures/widgets.js|drone]]
> Claude: native figure for the drone sentence (2026-12-01). The X650 quadcopter from Subassembler (applied-realities `prototypes/subassembly-cutter`, `app/data/x650/geometry.glb`, baked from the STEP file; 305 parts), rendered in three.js from the real meshes. One propulsion arm is coloured by part and numbered: motor (MN4014), motor mount, carbon-fibre arm tube, tube clamp, folding lock sleeve, folding hinge seat, M2 to M3 cap screws. The CAD has no propellers. Part names are my reading of the CAD names (`dj_mn4014`, `x650_djzuo_*`, `x650jibi_tanguan_*`, `x650_arm_huan_*`, `x650_luotao_*`, `x650_zhedie_zuo_*`, `gb70_*`); edit the labels in `figure-build/widgets.js` (DRONE_PARTS). Render script: `figure-build/drone3d/`.

Camera pose-tracking in a sports video similarly relies on identifying high-quality keypoints for good 3D reconstruction results.
![[pointing-figures/widgets.js|goal]]
> Claude: rebuilt 2026-12-02 around your photo. Camera A is the photo with its six points. The top-down plan places camera A where a fit to those six points puts it: a telephoto, about 11° wide, high in the stand and looking along the goal line. The fit is rough, about 20 to 45 px off on the 2560 px photo (`figure-build/goal_fit.py`). Camera B is a made-up second view of the reconstructed scene, with the same six points. Point 6 is the top back corner of the goal frame. In the photo it sits at the right edge, where the net's top edge leaves the frame. The original photo is `![[Pasted image 20261201162608.png]]`.

In this article I'll describe a benchmark for point tracking using simple mechanical parts in two different scenes and report costs and performance on open- and closed-source VLMs in a single-shot scenario as well as in a coding harness.
# Experimental setup
For benchmarking VLM pointing capability, I chose a set of parts from [BenchCAD](https://benchcad.com/) and setup a few tasks that rely on painting a surface point in one view of the object and asking the VLM to recover the surface point given a different view that is unmarked.
![[pointing-figures/widgets.js|task]]
> Claude: native replacement for the explorer screenshot. One question per scenario (twisted bracket, workbench grease nipple), every target condition, the true point ringed in green. The one-line condition notes under the images are factual camera settings from the setup note below; edit or cut them in `figure-build/widgets.js` (TASK_NOTE).
This can be a little too hard of a task. Many mechanical parts have symmetries or smooth surfaces that can be hard even for humans to track. It's also not clear from a visual standpoint if a part rotated somehow or the camera did. To suss out those confounders I also tested on a workbench scene where parts sit on a table and shadows, bench features, and other parts give helpful landmarks to suggest a simple perspective shift in a static scene.
![[pointing-figures/widgets.js|answers]]
> Claude: native rebuild of the grease nipple figure with the current models (sealed test half, workbench small view change; this question is not on the dropped list). The toggle switches between the model classes of the results table; the zoom window is fixed so the picture holds still.

> Claude: camera setup for each case, for you to write up. Source: `benchmarks/point_correspond/data/render.py`, `exact2d.py` and `workbench.py` on the vision-agents branch `claude/fable-handoff-simplify-6b38a3`.
>
> - **3D unit.** Scenes are in metres, with each part at its native CAD scale (9 mm to 1.07 m). Camera distances are given in part diameters D, the diagonal of the part's bounding box, so a small part and a big part get the same framing. All images are 512 × 512 px.
> - **Single part, source view.** Random azimuth (0 to 360°), elevation 25 to 65° above the horizon, distance 2.2 to 3.0 D. The lens is set so that the part's bounding sphere fills 72% of the half-frame.
> - **Same image.** The target image is the source view itself. No camera change.
> - **Exact 2D transform (single part).** No new render. The source image is rotated 20° in the plane, scaled to 0.85 and shifted by 8% of the short side (41 px). This is a pure 2D warp.
> - **Small and large view change (single part).** The source camera orbits 20° (small) or 60° (large) about the vertical axis through the part centre. Distance, elevation and lens stay the same, so only the viewing direction changes. The direction (left or right) is random per part, and is the same for both.
> - **Workbench, source view.** A person standing at the front of the bench: eye height 1.3 to 1.8 m over a 0.9 m bench (scaled to the part), looking down 20 to 45°, from 20 to 60° to one side of straight on. Distance 2 to 7 D. The lens makes the part span 32 to 50% of the frame.
> - **Camera roll (workbench).** The workbench's version of the exact 2D case, as a real camera move: the source camera rolls 20° about its optical axis, moves 15% closer and shifts so the part moves 8% of the short side. No new 3D information.
> - **Small and large view change (workbench).** A new person-camera that steps across the front of the bench by 25 to 40° (small) or 50 to 80° (large) of azimuth. Each view draws its own eye height, pitch and lens, so the distance also changes inside the 2 to 7 D band.

# Losses and error

> Claude: units, for you to write up. Pixel distances are in pixels of the 512 × 512 image the model answered about (the diagonal is 724 px). Pixel loss is that distance as a fraction of the diagonal, so 1% ≈ 7.2 px, close to the 6.7 px precise radius r. Surface loss has no unit: the geodesic distance g and the part's geodesic diameter G are both in metres, and the ratio cancels them. The figures show both losses as percents (% of the image diagonal, % of the part's size along its surface). Grading classes use pixels, not surface distance, since 2026-09-10: in surface terms the human tolerance clicks varied 16× across parts, in pixels only 1.7×.

**Pixel loss** (conditions that stay in the image plane)

$$
\ell_{\text{px}} = \min\!\left(1,\ \frac{\lVert \hat{u} - u^{*} \rVert}{\sqrt{W^{2} + H^{2}}}\right)
$$

- $\hat{u}$: the pixel the system answered
- $u^{*}$: the marked point's pixel in the same image
- $W, H$: the image size, 512 × 512 here, so the divisor is the diagonal

**Surface loss** (conditions where the camera moves)

$$
\ell_{\text{surf}} = \min\!\left(1,\ \frac{g}{G}\right)
$$

- $g$: the geodesic distance across the part's surface, from where the answer's ray lands to the true point
- $G$: the part's geodesic diameter, the longest such distance anywhere on it

**Total loss** (the number in every cell)

$$
L = \operatorname*{mean}_{f \in F}\ \operatorname*{mean}_{a \in A_f}\ \ell(a)
$$

- $F$: the part families in the condition, the unit of independence
- $A_f$: the answers given on family $f$
- $\ell$: the pixel or surface loss, depending on the condition

**Grading classes**, with $d = \lVert \hat{u} - u^{*} \rVert$ in the answered image and $r = 6.7$ px:

$$
\text{class}(d) =
\begin{cases}
\text{precise} & d \le r \\
\text{near} & r < d \le 2r \\
\text{mid} & 2r < d \le 3r \\
\text{wrong place} & d > 3r \text{ (on the right object)} \\
\text{off the part} & \text{the ray meets no part of the object} \\
\text{wrong object} & \text{the ray lands on another object in the scene}
\end{cases}
$$

![[pointing-figures/widgets.js|grading]]
> Claude: the grading classes figure is now native, with one real test answer per class from the current data (picks in `figure-build/widgets.js`, GRADE_PICKS).

# Results
## Qualitative understanding
I've put a small explorer here to review individual samples easily. It's helpful to flip through this before trying to look at the aggregate results.

![[pointing-figures/widgets.js|explorer]]
## Single-shot experiments

![[pointing-figures/widgets.js|results-single-shot]]
> Claude: ten models added 2026-11-30 (GPT-6.2 Astra and Sol, GPT-6.1 Terra, GPT-6 Luna, Opus 5.5, Fable 5.2, Gemini 4 Carbon, Argon, Neon, Hydrogen), sealed test half, one answer per cell (the older rows have 1 to 5). Thinking is at the lowest level each API allows: low for GPT-6.2 and Gemini 4, off for Terra and Luna, adaptive for the two Claude models (they refuse disabled). Gemini 4 Neon and Hydrogen still think about 1,450 and 970 tokens per answer at low; Argon and Carbon about 30 and 100. Billed cost per answer: Astra $0.011, Sol $0.003, Terra $0.0009, Luna $0.0001, Opus 5.5 $0.017, Fable 5.2 $0.049, Carbon $0.0055, Argon $0.0048, Neon $0.029, Hydrogen $0.011 (Carbon and Argon at the price through 2026-11-30). Source: vision-agents branch `claude/project-thread-7frmvs`, `study/systems_addendum_v3.json`, rows under `/data/runs-2026-11-30` on the Modal volume.
>
> Claude: 16 single-part view questions dropped 2026-11-30 (Had's review of every missed view question): symmetry leaves the marked point ambiguous, with no texture, lighting or asymmetric feature to break it. Parts: bearing retainer cap, double simplex sprocket, impeller, motor end cap, pulley, sprocket, tee nut (both view changes); fan shroud and grease nipple (large view only). Single part now has N = 21 questions for Small view (was 28) and 16 for Large view (was 25); Same image and Exact 2D keep all 31, since a pixel copy is not ambiguous. No workbench questions dropped. Effect: Large view losses fall sharply for the top models (GPT-6.2 Astra 10.4% to 1.3%, Gemini 4 Neon 10.6% to 1.8%, GPT-6.2 Sol 11.9% to 4.3%) and the top three keep their order. List and reason: `figure-build/dropped.json` here and vision-agents `study/dropped_2026-11-30.json`.
>
> Claude: models excluded after the 42-fixture coordinate probe (no sealed test calls): LFM2.5-VL-3B (median 107 px in the 0-1000 frame, answers cluster at round values), Moondream 3.1 (0 of 42 parsed in the 0-1000 frame; 16 of 42 in pixels with a median of 324 px), CroPond-7B on its authors' eval path (median 78 px, 1 of 42 within 6.7 px, the same in all three coordinate frames; no better on 12 dev parts with two images, about 55 px, 0 precise). Source: vision-agents `study/systems_addendum_v2.json`, `_v3.json`, and `_v4.json` (branch `claude/project-thread-ftnmjk`).
>
> Claude: four open-weights models added 2026-11-30 through OpenRouter, one answer per cell, provider-default reasoning (no thinking field): Qwen3.8-27B and Qwen3.8 Flash (Alibaba), Muse Spark Open 816B-A42B and Muse Glimmer 30B (Meta). Each was probed in both coordinate conventions and run in the better one (pixels for Qwen3.8-27B; the 0 to 1000 frame for the other three). Coverage: 239 of 239 answers for Glimmer and Flash, 237 for Qwen3.8-27B, 228 for Muse Spark (two view lanes hit their caps). Unusable answers: Qwen3.8-27B 20, Qwen3.8 Flash 9, the Muse models 0. Billed cost per answer: Qwen3.8-27B $0.016 (long reasoning), Muse Spark $0.012, Qwen3.8 Flash $0.0025, Muse Glimmer $0.0023. Best of the four on the small view change: Qwen3.8-27B, 12.8% single part and 33.7% workbench (GPT-6.2 Astra: 0.8% and 2.2%). Five more were tried and left out after partial runs with 20 to 70% unparsed answers: Kimi K3.1 Pro, DeepSeek V4.1 Flash, Mistral Large 4, Nemotron 3.5 Super VL, GLM-5.3 Flash. Open-weights spend for the day: about $11.50 including probes and the partial runs.

# Discussion
## Progress within each maker
> Claude: discussion point 1 for you to write: how each maker's models improved, single part and workbench.

![[pointing-figures/widgets.js|progress]]
> Claude: three questions per maker and scenario where the oldest model of the chain misses and the newest lands within r; click a card for the source. Chains, old to new: GPT-5.5 → GPT-5.6 Sol → GPT-6.2 Astra; Claude Opus 5 → Fable 5 → Fable 5.2; Gemini 3.1 Pro → Gemini Robotics-ER 2 → Gemini 4 Neon (Neon, not Carbon, because it is Google's best here). Rule and picks: `figure-build/discussion_picks.py` (writes PROGRESS_PICKS in `widgets.js`). The older models have 3 to 5 answers per question, so the captions give their median. Surface loss on the view changes, oldest → newest. Single part, small / large view: OpenAI 31.3% / 48.0% → 0.85% / 1.3%; Anthropic 19.5% / 40.4% → 2.2% / 8.9%; Google 21.9% / 40.3% → 0.8% / 1.8%. Workbench, small / large view: OpenAI 34.3% / 40.6% → 2.2% / 3.8%; Anthropic 24.2% / 29.7% → 8.4% / 6.2%; Google 21.9% / 29.8% → 2.7% / 7.2%.

## What is still hard
> Claude: discussion point 2 for you to write: the mistakes of the best model of each maker.

![[pointing-figures/widgets.js|misses]]
> Claude: each maker's best model (GPT-6.2 Astra, Claude Fable 5.2, Gemini 4 Neon) and its five largest pixel errors over every condition of the test half, computed in `widgets.js` (no hand picks). Precise answers: single part Astra 94 / 99, Neon 94 / 99, Fable 5.2 82 / 99; workbench Astra 113 / 124, Neon 100 / 124, Fable 5.2 82 / 124. Astra's and Neon's worst single-part errors are about 21 px (just past 3r); Fable 5.2 has two misses near 150 px (wing nut and slotted plate, large view). The same questions recur across makers: worm screw (large view) and parallel key (large view) are in the top five of all three on the single part; twisted drill (large view) is in all three on the workbench. Of the thirty, two are not 3D view changes: Neon's duct elbow under the exact 2D transform (single part, 8.6 px) and its T pipe fitting under camera roll (workbench, 13.5 px).

## Open weights and Meta
> Claude: discussion point 3 for you to write: where open weights are, and Meta's two models against them.

![[pointing-figures/widgets.js|open-weights]]
> Claude: groups as in the results table. Open weights: Qwen3.8-27B, Qwen3.8 Flash, Gemma 4 31B, Qwen3-VL-235B, Qwen3-VL-8B, MolmoPoint-8B. Meta: Muse Spark Open 816B and Muse Glimmer 30B (also open weights, shown on their own). GPT-6.2 Astra is the reference row. Single part, small view surface loss: open weights 12.8% to 63.9% (best Qwen3.8-27B), Meta 25.6% and 40.3%; workbench small view: open weights 28.4% to 64.9%, Meta 35.1% and 37.2%. Meta's two models also miss on Same image, where the answer is the marked pixel itself: Muse Spark has 11 of 31 within r on the single part (median 11.5 px off), Muse Glimmer 1 of 31 (median 27 px); every open-weights model except Qwen3-VL-8B (1 of 31) gets most of them: 28 to 31 of 31, or 82 to 84 of 93 answers for Gemma 4 and Qwen3-VL-235B. The example question is a typical one, picked so both groups' median errors sit near their overall medians (`discussion_picks.py`, OPEN_PICK). I have no release dates for the Muse models in the data; the "newer" point needs your source.
