---
title: Molmo 3 is the first open-weight model with excellent point tracking capability
date: 2026-12-07
status: drafting
slug: draft-vlm-pointing-molmo3
summary: Draft preview
---
# Intro
This is a quick follow-up to my [point-tracking benchmark article](link it). I found that no open-weight model performed the task sufficiently well. I'm very excited to see that Molmo 3 is the first as far as I know! In fact it beats every closed model I evaluated except Astra-6.2.

Interestingly, Molmo 3 was published the day before I published my benchmark, so things are developing very quickly in this area.

This will just be a quick presentation of results since most of the background and investigation was explained in the previous post. Molmo 3 shares the same pointing head as MolmoPoint in the previous study. Importantly, MolmoPoint did not perform well, so there's more to the performance gain than the pointing adapter.
# How Molmo 3 points
Molmo 3 is a vision-language model (VLM) that works differently than other VLMs for this task. For most VLMs we draw the cross-hairs on the source image and ask it to output coordinates in pixel space in the target image. [You can see the prompts we use here.](https://hadsed.com/blog/2026-12-04-vlm-pointing-benchmark/#model-prompts)

Molmo 3 borrows a different mechanism from MolmoPoint. [The MolmoPoint paper does a good job of explaining it.](https://www.alphaxiv.org/abs/2603.28069) Simply put, it does a coarse selection into a patch, refines with a subpatch, then selects a location.

The below diagram follows [Sebastian Raschka's style of LLM architectures](https://sebastianraschka.com/llm-architecture-gallery/?compare=olmo-3-7b,#card-olmo-3-7b), which makes the architecture super clear in my view. As an added bonus, I've made the components interactive so you can click into the code directly.

![[molmo3-figures/widgets.js|architecture]]



> Claude: Had writes. The card above: every part links to its line in huggingface/transformers (commit 6368664, main on Dec 18), every number to the Molmo3-8B config. Decoder = Qwen3 8B layout (36 layers, GQA 32/8 heads); the pointer head scores image tokens in three steps (patch, subpatch, 4 × 4 location) instead of writing coordinates.

# Results
Note that [results from MolmoPoint were quite poor](https://hadsed.com/blog/2026-12-04-vlm-pointing-benchmark/#model-prompts). This shows that just having the pointing mechanism doesn't automatically get you a guess that's good enough.
![[molmo3-figures/widgets.js|results-smartest]]

![[molmo3-figures/widgets.js|results-open-weights]]

![[molmo3-figures/widgets.js|results-pointing-head]]

> Claude: Had writes. The figure above is new (Dec 23): the two models with the pointing head next to models that write coordinates as text. MolmoPoint-8B now gets the point as input, like Molmo 3; the original post gave it the crosshair, which exaggerated the gap. Medians in px, an unanswered question counts as a full miss (the notes above leave those out for Qwen):
>
> | | exact 2D | 20° | 60° | roll | small | large |
> | --- | --- | --- | --- | --- | --- | --- |
> | Molmo3-8B (head) | 8.5 | 12.2 | 36.4 | 6.8 | 3.7 | 6.6 |
> | MolmoPoint-8B (head) | 21.2 | 21.9 | 68.5 | 19.8 | 14.1 | 27.8 |
> | MolmoPoint-8B, crosshair (original post) | 55.3 | 118.2 | 136.0 | 73.5 | 76.5 | no answer |
> | Qwen3.8-27B (text) | 9.6 | 8.5 | 107.1 | 18.3 | 17.2 | 29.1 |
> | Gemini 4 Neon (text) | 0.9 | 1.8 | 4.5 | 2.0 | 2.9 | 6.1 |
> | GPT-6.2 Astra (text) | 0.8 | 1.8 | 2.1 | 1.7 | 2.2 | 2.7 |
>
> - Not the only component: with the same kind of input, MolmoPoint is 1.8 to 4.2 times further off than Molmo 3, and Molmo 3 is closer on 139 of 161 questions. The gap is smallest at 60° on single parts, where both miss badly (mean 79 px and 88 px).
> - Not a necessary one: Astra answers in text and has the lower median in all six columns. OpenAI and Google don't publish how their models work inside, so the safe claim is "answers in text", not "has no pointing head". Qwen3.8-27B is the open check: no head, a similar median to Molmo 3 on exact 2D and 20° but with more bad misses, and well behind on the workbench. Ai2 also tested this directly: swapping the head for text coordinates cost Molmo 3 only 2.8 F1 points on single-image pointing (86.5 to 83.7, Table 10a of the report).
> - Likely missing piece: training data. [The Molmo 3 report](https://allenai.org/papers/molmo3) trains on MultiViewPoints, 1.5M points matched across views (9.3% of its second training stage). The MolmoPoint paper lists no such set. I found no Ai2 run that leaves the whole set out, so this is a lead, not a result.
> - The head is not identical either: Molmo 3 builds its subpatch and location keys differently and uses a 4 × 4 location grid instead of 3 × 3. The intro's "shares the same pointing head" could say "builds on".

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

## How MolmoPoint was run
MolmoPoint-8B (allenai/MolmoPoint-8B, revision 188130f) ran on my own GPU on Modal (one L4), greedy decoding, one answer per question, on the same test half and grading. Its same-image answers are the ones from the original post.

Every two-image condition was run again for this post, so that both models get the point the same way: the source image without the marker, the marked point as MolmoPoint's own point tokens, and the sentence "Point to the same physical point as [point] in the second image." The released code can't read point tokens in a prompt, so they were fed in one at a time after the images. With no input point, the same loop gave exactly the model's normal output on all 67 development questions.

The format was chosen on development parts out of four: two wordings, the point as the start of the model's own answer, and the two images as a two-frame video to track through. This was the only one that answered in the second image on all 67 questions. The crosshair got an answer on 47 of 67.

Source: vision-agents PR #42 (`benchmarks/point_correspond/modal_molmo3.py`, aliases `molmo3-8b` and `molmo3-8b-ref`). Figure data: `figure-build/add_molmo3.py` and `figure-build/add_molmopoint_ref.py`, built on copies of the original post's test-half slices.
