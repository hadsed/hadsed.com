---
title: "Follow-up: Molmo 3 on the pointing benchmark"
date: 2026-12-07
summary: 
status: drafting
---
# Intro
> Claude: Had writes. Context: Ai2 released Molmo 3 (4B and 8B, Apache 2.0) on 2026-12-03, trained for multi-view correspondence. Link back to the original post: https://hadsed.com/blog/2026-12-04-vlm-pointing-benchmark/

# How Molmo 3 points
> Claude: Had writes. Facts: Molmo 3 has a pointing head, not coordinate text. It also accepts points as input (its own point tokens). With the drawn crosshair from the original post it fails across views (median 52 to 85 px on single parts). Given the reference point as its own point input on the unmarked source image, it works. Here it runs the way Ai2 meant it to be used; the method is in the appendix.

# Results
![[molmo3-figures/widgets.js|results-smartest]]

![[molmo3-figures/widgets.js|results-open-weights]]

> Claude: Had writes. Medians in px (test half, same questions as the original post):
> - Molmo3-8B, single part: same image 1.5, exact 2D 8.5, 20° 12.2, 60° 36.4.
> - Molmo3-8B, workbench: same image 1.6, roll 6.8, small 3.7, large 6.6.
> - For comparison, Gemini 4 Argon: single part 3.1 / 4.2 / 8.9; workbench 2.9 / 5.0 / 9.6. GPT-6.2 Astra: single part 0.8 / 1.8 / 2.1; workbench 1.7 / 2.2 / 2.7.
> - Best open model in the original post, Qwen3.8-27B: single part 9.3 / 8.2 / 30.5; workbench 17.8 / 17.0 / 16.5.
> - On the workbench Molmo3-8B (an 8B open model) beats Argon and Opus 5.5 on the view changes; only Astra and Gemini 4 Neon do better. On single parts it is close to Qwen3.8-27B and far behind the closed leaders at 60°.

# Does the input format help the other models?
> Claude: Had writes. Dev-only check (12 parts, 8 models, $6.49): an unmarked source plus the coordinate as text, instead of the crosshair, gave no consistent gain for any chat model (Astra, Argon, Qwen3.8-27B, Muse Spark Open, Gemma 4 31B, Qwen3-VL 235B and 8B, Muse Glimmer). Molmo 3's gain comes from getting the point in its own trained input format.

# Appendix
## How Molmo 3 was run
Molmo3-8B (allenai/Molmo3-8B, revision b00d957) ran on my own GPU on Modal (one L40S), greedy decoding, one answer per question, on the same sealed test half and grading as the original post. It has no billed cost; the whole test run used about $1 of GPU time.

Same image: the marked image and the same native prompt MolmoPoint-8B got in the original post (the frozen description paragraph, then "Point to the CENTER of that marker."). Molmo 3 finds the marker: 42 of 42 probe images within 4.8 px.

Every two-image condition: the source image without the marker, the marked point passed as Molmo 3's own point input (its processor's `encode_document`), and the sentence "Find the point [point] from the first image in the second image." This input and wording were chosen on 12 development parts before any test call: with the crosshair and the native sentence, Molmo 3 read the sentence as an object name and pointed near the middle of the part (median 73 to 115 px on development parts; 52 to 85 px on the test half's single parts).

Source: vision-agents PR #42 (`benchmarks/point_correspond/modal_molmo3.py`, aliases `molmo3-8b` and `molmo3-8b-ref`). Figure data: `figure-build/add_molmo3.py`, built on copies of the original post's test-half slices.
