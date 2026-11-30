---
title: Point tracking as a proxy for spatial intelligence
status: drafting
date: 2026-11-24
slug: draft-vlm-pointing-benchmark
summary: Draft preview
---
![[pointing-hero.gif]]

Vision-language models (VLMs) are excellent at basic computer vision tasks like captioning images, detecting objects, reading charts, and many more.

But they are not yet fully "spatially intelligent". While they seem to understand the 3D nature of a scene from an image, they aren't able to fully reconstruct that scene in order to execute some task. For instance, VLMs cannot create a digital twin of a scene, or flawlessly control a robot without bumping into objects.

I wanted to find the most basic required capability to test how much VLMs understood about the 3D nature of objects and scenes. I argue **point correspondence** is a good proxy task.

Many studies like [CroPond](https://www.alphaxiv.org/abs/2512.04686) and [MolmoPoint](https://www.alphaxiv.org/abs/2603.28069) demonstrate that VLMs can implement semantic pointing, i.e., given an intent they can identify and point to objects in question and reason about them.

But there are many applications where the intent is complex, the objects are hard to describe, and the precision required from pointing is very high. For instance, the ability to identify a particular part within a drone assembly can be critical to setting up a physics simulation correctly. Camera pose-tracking in a video similarly relies on identifying high-quality keypoints for good results.

< show an image or diagram of a soccer goal in a video clip that needs reconstruction requiring camera pose estimation >
![[Pasted image 20261123173359.png]]
In this article I'll describe a benchmark for point tracking using simple mechanical parts in two different scenes and report costs and performance on open- and closed-source VLMs in a single-shot scenario as well as in a coding harness.
# Experimental setup
For benchmarking VLM pointing capability, I chose a set of parts from [BenchCAD](https://benchcad.com/) and setup a few tasks that rely on painting a surface point in one view of the object and asking the VLM to recover the surface point given a different view that is unmarked.
![[CleanShot 2026-11-23 at 17.54.25@2x.png]]
This can be a little too hard of a task. Many mechanical parts have symmetries or smooth surfaces that can be hard even for humans to track. It's also not clear from a visual standpoint if a part rotated somehow or the camera did. To suss out those confounders I also tested on a workbench scene where parts sit on a table and shadows, bench features, and other parts give helpful landmarks to suggest a simple perspective shift in a static scene.
![[home-from-an-address/plan/pointing-grease-nipple-all.png|Pointing benchmark example]]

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

![[pointing-grading-classes.png]]

# Results
## Qualitative understanding
I've put a small explorer here to review individual samples easily. It's helpful to flip through this before trying to look at the aggregate results.

![[pointing-figures/widgets.js|explorer]]
## Single-shot experiments

![[pointing-figures/widgets.js|results-single-shot]]
> Claude: ten models added 2026-11-30 (GPT-6.2 Astra and Sol, GPT-6.1 Terra, GPT-6 Luna, Opus 5.5, Fable 5.2, Gemini 4 Carbon, Argon, Neon, Hydrogen), sealed test half, one answer per cell (the older rows have 1 to 5). Thinking is at the lowest level each API allows: low for GPT-6.2 and Gemini 4, off for Terra and Luna, adaptive for the two Claude models (they refuse disabled). Gemini 4 Neon and Hydrogen still think about 1,450 and 970 tokens per answer at low; Argon and Carbon about 30 and 100. Billed cost per answer: Astra $0.011, Sol $0.003, Terra $0.0009, Luna $0.0001, Opus 5.5 $0.017, Fable 5.2 $0.049, Carbon $0.0055, Argon $0.0048, Neon $0.029, Hydrogen $0.011 (Carbon and Argon at the price through 2026-11-30). Source: vision-agents branch `claude/project-thread-7frmvs`, `study/systems_addendum_v3.json`, rows under `/data/runs-2026-11-30` on the Modal volume.
>
> Claude: 16 single-part view questions dropped 2026-11-30 (Had's review of every missed view question): symmetry leaves the marked point ambiguous, with no texture, lighting or asymmetric feature to break it. Parts: bearing retainer cap, double simplex sprocket, impeller, motor end cap, pulley, sprocket, tee nut (both view changes); fan shroud and grease nipple (large view only). Single part now has N = 21 questions for Small view (was 28) and 16 for Large view (was 25); Same image and Exact 2D keep all 31, since a pixel copy is not ambiguous. No workbench questions dropped. Effect: Large view losses fall sharply for the top models (GPT-6.2 Astra 10.4% to 1.3%, Gemini 4 Neon 10.6% to 1.8%, GPT-6.2 Sol 11.9% to 4.3%) and the top three keep their order. List and reason: `figure-build/dropped.json` here and vision-agents `study/dropped_2026-11-30.json`.

## Harness workbench scene

![[pointing-figures/widgets.js|results-harness-workbench]]
> Claude: harness explainer, facts for your wording. What a harness run is: the model runs inside an off-the-shelf coding agent (Claude Code 2.1.233, or 2.1.272 for Fable 5.1; Codex 0.150.0) in a sealed sandbox. The working directory holds only `source.png`, `target.png` and `task.md` (the marker's source pixel, "same object from another camera", write `answer.json` as `{"u","v"}` in target pixels). The agent may write and run any code (Python with PIL, OpenCV and so on) and may view images; network is limited to the model's own API. No skill, no extra prompt, no helper tools: the task text is byte-identical for every row. The truth is never in the sandbox, and the runner checks that before each run. Cross pairings (GPT-5.6 Sol in Claude Code, Opus 5 in Codex) go through a LiteLLM gateway or OpenRouter. Effort is the harness's own low or high setting. Cost is priced from tokens (Claude Code reports its own for native Claude).
>
> Why the dev set: a full test-half run for four systems was estimated at about $2,400 (2026-09-11), so the rule was to rank systems on a mini dev set first (ten dev questions: five parts, each as single-part `view20` and workbench `view_small`) and run only a shortlist on half of the test set. The shortlist was never approved or run, so harness numbers exist only for the mini dev set. This table shows its workbench half (5 questions); the single-part half is in the explorer. The five parts were picked to span dev difficulty, all labelled `clear` for symmetry: connecting rod, u-channel, pipe elbow, vented panel, heat sink.
>
> Not in this table: plan 38's skill ablation (a `pointing` skill distilled from GPT-6 Astra's traces, bundled scripts for face homography and tube fits, and a helper that asks Astra low for checks; it lifted Terra, Sonnet 5 and GLM-5.3-Flash to 8 or 9 of 10, but on the same ten questions it was written from) and plan 41's grid (Opus 5.5 and GPT-6 Sol at high, plus the pi harness). Source: vision-agents `plans/pointing-study/32`, `33`, `38`, `41`; `study/harness_minidev_v1/README.md`.

# Discussion
