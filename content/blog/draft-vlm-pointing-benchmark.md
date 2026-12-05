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

But they are not yet fully "spatially intelligent". While they seem to understand the 3D nature of a scene from an image, they aren't able to fully reconstruct that scene in order to execute some task. For instance, VLMs cannot create a digital twin of a scene ([ReconSpatial](https://www.alphaxiv.org/abs/2611.02026), [SpatialScout](https://www.alphaxiv.org/abs/2610.26659)), or flawlessly control a robot without bumping into objects ([VRBench](https://www.alphaxiv.org/abs/2611.41460)).

I wanted to find the most basic required capability to test how much VLMs understood about the 3D nature of objects and scenes. I argue **point correspondence** is a good proxy task. I like it because:
- It separates semantic from geometric understanding
- It's very simple to reason about and run ablations
- Synthesizing a great number of examples to test different scenarios is easy to do

Many studies like [RoboPoint](https://www.alphaxiv.org/abs/2406.10721) and [MolmoPoint](https://www.alphaxiv.org/abs/2603.28069) demonstrate that VLMs can implement semantic pointing, i.e., given an intent they can identify and point to objects in question and reason about them. But geometric understanding and precision pointing has been less of a focus.

These capabilities become important in applications where the intent can be subtle and complex in the spatial sense where an object's parts are hard to describe and the required precision is very high. For instance, the ability to identify a particular part within a drone assembly can be critical to setting up a physics simulation's grid and boundary conditions correctly.

![[pointing-figures/widgets.js|drone]]

Camera pose-tracking in a sports video similarly relies on identifying high-quality keypoints for good 3D reconstruction results.
![[pointing-figures/widgets.js|goal]]
![[soccer-figure.jpg]]

In this article I'll describe a benchmark for point tracking using simple mechanical parts in two different scenes and report costs and performance on open- and closed-source VLMs in a single-shot scenario. All in all, this benchmark cost around $806 in both exploratory runs and final results.

(In writing this manuscript I discovered a recent study called [AgenTAP](https://www.alphaxiv.org/abs/2611.34943) by a group of researchers at Princeton, UMich, UVA, and Meta that implements a very similar benchmark with broader data modalities and less focus on digital scenes. If you find this topic interesting I'd recommend checking it out! It's quite validating to find such an impressive group publishing the same idea during the same week I've started writing this up.)
# Experimental setup
For benchmarking VLM pointing capability, I chose a set of parts from [BenchCAD](https://benchcad.com/) and setup a few tasks that rely on painting a surface point in one view of the object and asking the VLM to recover the surface point given a different view that is unmarked.
![[pointing-figures/widgets.js|task]]
We have a small ladder of tasks for single parts:
- **Same image:** target image is the same as source image, so this is basic point recovery
- **Exact 2D:** a small image transform that rotates by 20 deg, scales to 0.85, and shifts 40 px to create the target
- **Small view:** a small 20 deg azimuthal view change between source and target
- **Large view:** a larger 60 deg azimuthal view change between source and target

The **same image** task may seem simple, but in setting up prompts and target painting on the source image there were many models (particularly open source ones) which failed this task. It's a useful baseline in that regard, and a good way to validate that even open source models have this capability.

**Exact 2D** also seems simple, but as we'll see in the [[#Performance table|results section]] this is not a perfectly solved problem. Having these two basic tasks gives some ability to "zoom in" to the capabilities of models that fail the harder tasks, in a similar spirit to an ablation study.

But view changes on single parts floating in space can be too hard a task. Many mechanical parts have symmetries or smooth surfaces that can be hard even for humans to track. It's also not clear from a visual standpoint if a part rotated somehow or the camera did. To suss out those confounders I also tested on a workbench scene where parts sit on a table and shadows, bench features, and other parts give helpful landmarks to suggest a simple perspective shift in a static scene.

(**Exact 2D** transforms are different for the workbench scene: there's a 20 deg camera roll, a 15% zoom, and a shift. The angles for **small view** are sampled from 25 to 40 deg, and for **large view** they're 50 to 80 deg.)
![[pointing-figures/widgets.js|answers]]

The scenes are in meters, and each part has its own scale (9 mm to 1.07 m). Camera distance is computed as a function of part size (the diagonal of the bounding box) so the amount of image space is made roughly equivalent.

It is interesting to measure frontier capabilities with this probe, so OpenAI, Anthropic, and Google frontier models are included, along with Meta's Muse Wonder.

> Claude: "frontier" proposal: "It is interesting to measure the strongest models with this probe, so the smartest OpenAI, Anthropic, and Google models are included, along with Meta's Muse Wonder."

It is also interesting to measure open source model capabilities to see the gaps. Thinking level is probably the highest configuration lever for cost and performance. I found more thinking doesn't help, and in many cases hurts, so I report data with thinking set to the lowest possible. Open source models are the exception since their performance is so poor in most configurations that it won't return an answer. For those we set the lowest reasonable thinking level. The chart in [[#Model costs]] shows the configuration for each.
# Losses and error
## Pixel loss
Pixel loss is the primary measure of performance. It is not without flaws: for part surfaces viewed at oblique angles, a small error in pixel space can have a large surface distance when viewed from a different angle.

$$
\ell_{\text{px}} = \min\!\left(1,\ \frac{\lVert \hat{u} - u^{*} \rVert}{\sqrt{W^{2} + H^{2}}}\right)
$$

- $\hat{u}$: the pixel the system answered
- $u^{*}$: the marked point's pixel in the same image
- $W, H$: the image size, 512 × 512 here, so the divisor is the diagonal
## Surface loss
Surface loss is a helpful auxiliary metric when pixel loss is low and surface loss is high. In that case it's likely the surface around the point was viewed at an oblique angle, making it an exceptionally challenging case.

$$
\ell_{\text{surf}} = \min\!\left(1,\ \frac{g}{G}\right)
$$

- $g$: the geodesic distance across the part's surface, from where the answer's ray lands to the true point
- $G$: the part's geodesic diameter, the longest such distance anywhere on it
![[pointing-figures/widgets.js|surface-examples]]
## Grading classes
We'll discretize loss into grading classes, with $d = \lVert \hat{u} - u^{*} \rVert$ in the answered image and $r = 6.7$ px:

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

The grading classes use pixel distance.
![[pointing-figures/widgets.js|grading]]

# Results
## Explorer
I've put a small explorer here to review individual samples easily. It's helpful to flip through this before trying to look at the aggregate results.

![[pointing-figures/widgets.js|explorer]]
## Performance table
The results are in the table below. The cells show the mean metric, either pixel or surface loss, so lower is better. The plot on each cell is the distribution of the loss, but that can be toggled to show the grading classes instead. Clicking a cell opens an inline explorer for displaying the sample counts per grading class and reviewing individual samples.

![[pointing-figures/widgets.js|results-single-shot]]
## Pareto frontier
![[pointing-figures/widgets.js|frontier]]
Neon outperforms Argon on accuracy but thinks a lot more (Neon does around 1450 tokens per answer, while Argon did around 30). This extra cost puts Neon off the frontier curve, but important to note Argon is being retired on Dec 15th, 2026. As well, at the time of this run Google discounted Gemini pricing by 50%, and without that the pricing is about Astra-6.2 levels.

Useful to note that Claude makes no appearance along the frontier. In general it is both more costly and worse performing than others at a similar class.

Sol-6.2 is probably the cheapest usable model. Terra-6.1 makes a number of "wrong place" mistakes (way off from the target), which is probably not usable in any applications. This highlights a significant gap along the frontier: fine-grained geometric spatial intelligence is still quite costly.

In general, Open AI models seem to dominate the frontier on these benchmarks. Both Sol-6.2 and Astra-6.2 appear in every configuration.
## Prediction variance
> [!sync-conflict]- Also written at the same time by an AI session (vault-sync, 2026-12-05 05:39 UTC)
> In general, OpenAI models seem to dominate the frontier on these benchmarks. Both Sol-6.2 and Astra-6.2 appear in every configuration.
The above results count best sampled predictions, but in general most models have some variance in their predictions. I'll show that here by splitting the samples into quartiles and choosing two random samples from each quartile. For each sample we run three predictions and report the spread.

> Claude: Data is in (variance study, 2026-12-05, $31 of the $35 cap). Each model answered 8 questions per column (2 from each difficulty quartile) at least 3 times: the older models from their existing repeats, the single-answer models with 2 fresh answers each. The main tables are unchanged (best answer). Findings for you to write up: (1) the strongest models barely move between tries: one-answer spread about 1 to 3 px for Astra, Sol, Neon, Argon, Carbon, Fable 5.2; the cell mean moves under 1 px. (2) The noise lives in the hard columns: large view change on single parts is where Opus 5 (about 200 px), Fable 5 (160 px), Hydrogen (46 px) and Opus 5.5 (31 px) swing. (3) Weak open models flip between a hit and a total miss: Qwen3.8 27B 140 to 340 px; Muse Wonder 145 px on workbench views. (4) Best-of-3 comes out 20 to 50% lower than the mean of the same three answers for most models on non-trivial columns, so best-of scoring flatters any model that got repeats. Figure below toggles one-answer spread, cell-mean spread and best-of-3 gain.
![[pointing-figures/widgets.js|variance]]
Both Claude and GPT models degrade when going from smartest to mid-tier, but Claude degrades in variance considerably. Muse Wonder has exceptionally high variance for a mid-tier model
# Discussion
## Frontier progress

> Claude: "frontier" proposal: heading "Progress over time" (anchor #frontier-progress changes; nothing links to it).

When I first started building this benchmark we were at GPT-5.5, and results were pretty bad. GPT-5.6 was the turning point. I've grouped the models together so you can see this across the other vendors too.

![[pointing-figures/widgets.js|progress]]
This seemed to coincide with applications that showcased CAD, digital asset creation, 3D simple scenes, and robotics capabilities later in the summer and fall. Gemini Robotics ER was the first model which had decent performance on this task, quickly followed by Fable and GPT-5.6.

Clearly now the latest frontier-class models don't have much trouble with this task in general (though the next section shows there are still hard cases).

> Claude: "frontier" proposal: "the latest frontier-class models" becomes "the latest smartest models".

It would be interesting to modify this benchmark to make it more challenging so we can track further progress.
## Challenging cases
There are still some cases where the smartest models still miss the mark, shown below.
![[pointing-figures/widgets.js|misses]]
In general Astra and Gemini models don't make catastrophic mistakes, just slight imprecision. Fable seems less spatially intelligent given the symmetry mistakes and significant inaccuracy.

Gemini Neon seems especially good at the single-part case. Neon has a mean pixel loss of 5.6 px for single parts with a large view change, compared to the best model Astra-6.2 at 4.2 px. On the workbench Neon is also the best Gemini model, at 6.7 px against 5.1 px for Astra-6.2 (Argon is at 9.2 px). In both cases Neon ranks #2.

In the below figure I collect the samples which were wrong for any of the top models from each vendor so we can compare (Neon stands in for Google in both scenes). Click into any cell to view the sample.

![[pointing-figures/widgets.js|misses-overlap]]
## Degradation along the frontier

> Claude: "frontier" proposal: heading "Degradation across model classes".

There is a tendency to say that smart models mostly have point tracking figured out and faster models retain some of that capability. This trend holds in general, but the Gemini-4 models subvert this notion as we discussed in the previous section.

![[pointing-figures/widgets.js|degradation]]
We'll focus on the **large view** change task since it gives the most resolution into the degradation effect. The threshold to focus on is "wrong place" in orange, meaning it is essentially outside the target zone.

For single parts, Sol-6.2 does a reasonable job at keeping the loss down at 15 px vs Astra-6.2 at 4.2 px, and even beats Fable-5.2 (28 px). Terra-6.1 and Luna-6 make a lot more mistakes so we should not consider them in the same capability class.

Neon does better than the other Gemini models, and even better than Sol-6.2. It makes one "wrong place" mistake but overall is quite impressive. It's worth noting that all other Gemini models hold up well.

The trend holds up in the workbench scene too: Astra-6.2 is the clear winner, Terra-6.1 and Luna-6 do poorly, Sol-6.2 is comparable to Fable-5.2 and Argon, and Neon wins from the Gemini models. Neon has the lowest pixel loss of the Gemini models (6.7 px) despite one "off the part" mistake, and it keeps the most "precise" answers.

## Does Gemini Carbon regress?
The base model for Carbon is Argon, but on the performance metrics and cost-performance frontier it seems Argon wins.

Carbon does better on the single part (34 px vs 48 px) and Argon does better on the workbench (9 px vs 11 px). Those are pretty close--the single part performance is quite poor for both, so a larger spread is more acceptable.

The widget below paints the picture nicely (large view tasks only). Carbon misses one sample with significant pixel loss, hence its overall loss increases compared to Argon. Overall Carbon has more precise answers for the same cost, so it is indeed the better model.

![[pointing-figures/widgets.js|carbon-argon]]
## Open weight performance
Performance for open weight models is notably bad. Some models miss by 15 px or more on average on the trivial **same image** task. Many models were too poor to include in these results (the [[#List of models which completely failed the task|List of models]] section shows which ones).

![[pointing-figures/widgets.js|open-weights-table]]
Gemma 4 and Qwen3-VL-235B are clear winners when looking at pixel loss, though Muse Spark and Qwen-3.8-flash do relatively well on the easier views. (Muse Spark gave no answer to 10 large view questions, which count as misses.) We'll consider only these models since the others are very poor and not worth analysis.

Looking at the distributions shows that these models do work for many cases, and their average loss is pulled up by egregious mistakes. The grading class widget below helps visualize this better.

![[pointing-figures/widgets.js|open-weights-degradation]]

The explorer below helps to grasp a qualitative understanding of performance.

![[pointing-figures/widgets.js|open-weights]]
The models also seem to like marking nearby features like holes and edges, Gemma in particular. In general the results don't feel too off, but they're clearly not trained for precision pointing.
# Conclusion & future work
I created this benchmark earlier in 2026 because I found the spatial intelligence of frontier models lacking. It proved to be a challenging benchmark into the summer, but in the span of a few months the frontier models solved it.

> Claude: "frontier" proposal: "the spatial intelligence of the smartest models lacking" and "the smartest models solved it".

That's quite impressive, and I believe lends credence to the probe.

Open weight models in general have always trailed the frontier.

> Claude: "frontier" proposal: "have always trailed the closed models".

I think the remaining utility of this benchmark is in helping define and measure that. In some cases the gap is massive, but in general open weight models seem to have _some_ spatial intelligence by virtue of pointing to the correct object and getting reasonably close to the target regularly.

The link between this benchmark and downstream applications is a little weak. I'd like to make that stronger if possible by way of examples. If point tracking is a fundamental capability that transfers to general spatial intelligence, it's possible that training an open weight model to be competitive on pointing could be much cheaper than training directly on downstream tasks.

It would be interesting to see if this benchmark could be made more challenging for the closed models. More drastic view changes, adding a temporal dimension, or introducing non-rigid object transformations all seem promising avenues with good downstream applications.

All in all, this was a great benchmark to put together and I'm quite happy with how it turned out! Hopefully you've found it useful as well.
# Appendix (AI generated)
## Model prompts
Every model gets the same text for a condition, with no system prompt, and answers through structured output as a JSON object with two numbers, `u` and `v`. There is one call per answer and no retry when the answer does not parse. The wording was frozen before the sealed test half was run; the runner refuses to start if the text differs from the frozen copy.

Same image:

> The image shows one 3D object. Exactly ONE point on the object is marked with an unfilled yellow circle crossed by four short red arms. The arms stop just short of the exact center, so the marked point itself stays visible.
>
> Return the pixel coordinates of the CENTER of that marker. The image is {w} x {h} pixels. Coordinates have their origin at the TOP-LEFT corner: u grows rightward, v grows downward. Continuous values are allowed; be as precise as you can.

Exact 2D:

> Two images show the SAME object. The first image is the source; the second image is the target. In the source, exactly ONE point on the object is marked with an unfilled yellow circle crossed by four short red arms. The arms stop just short of the exact center, so the marked point itself stays visible. The target shows the same picture transformed in the image plane (rotated, scaled, and shifted); nothing is marked in it.
>
> Return the pixel coordinates, IN THE TARGET IMAGE, of the same physical point. The target is {w} x {h} pixels. Coordinates have their origin at the TOP-LEFT corner: u grows rightward, v grows downward. Continuous values are allowed; be as precise as you can. Do not copy the source pixel location; locate the point on the object in the target.

Small and large view change, single part and workbench:

> Two images show the SAME rigid object from two different camera viewpoints. The first image is the source; the second image is the target. In the source, exactly ONE point on the object's surface is marked with an unfilled yellow circle crossed by four short red arms. The arms stop just short of the exact center, so the marked point itself stays visible. Nothing is marked in the target.
>
> Return the pixel coordinates, IN THE TARGET IMAGE, of that same physical point on the object's surface. The target is {w} x {h} pixels. Coordinates have their origin at the TOP-LEFT corner: u grows rightward, v grows downward. Continuous values are allowed; be as precise as you can. The camera moved, so do not copy the source pixel location; find the point by the object's shape.

Camera roll (workbench) uses the exact 2D prompt with one sentence changed: "The target is a second photo of the same scene from almost the same place: the camera was rolled about its viewing direction, moved a little closer and shifted sideways; nothing is marked in it."

Coordinate frame. Some models are trained to point in a 0 to 1000 frame. Each model was probed in both frames on 42 development images and run in the better one. The Gemini models, Gemma 4, the Qwen3-VL models, Qwen3.8 Flash and Muse Spark Open and Muse Glimmer use the 0 to 1000 frame; there the coordinate paragraph reads "Return the coordinates ... as integers in 0-1000: u = 1000 * (pixel u / image width), v = 1000 * (pixel v / image height)." All other models, Qwen3.8-27B and Muse Wonder included, answer in pixels. MolmoPoint-8B answers with its own point tokens, so it gets the first paragraph of the prompt and one sentence: "Point to the CENTER of that marker." for same image, and "Point to that same physical point in the second image." for the rest.

Source: vision-agents `benchmarks/point_correspond/run/same_image.py`.

## Model costs
Billed cost per answer, in US dollars, mean over every answer in both scenarios. Thinking is set to the lowest level each API allows, except for the models that ran through OpenRouter (Qwen3.8, Muse Spark Open, Muse Glimmer, Gemma 4), which ran at the model's own default. The older rows have 3 to 5 answers per question; the rest have one. MolmoPoint-8B ran on my own GPU on Modal, so it has no billed cost.

| model | maker | thinking | tokens per answer | $ per answer |
| --- | --- | --- | ---: | ---: |
| <span style="color:#d946ef">■</span> claude-fable-5 | Anthropic | adaptive | 881 | 0.082 |
| <span style="color:#9f1239">■</span> claude-fable-5.2 | Anthropic | adaptive | 953 | 0.047 |
| <span style="color:#f472b6">■</span> claude-opus-5 | Anthropic | off | 855 | 0.027 |
| <span style="color:#a855f7">■</span> claude-opus-5.5 | Anthropic | adaptive | 608 | 0.016 |
| <span style="color:#8b5cf6">■</span> gpt-6.2-astra | OpenAI | low | 119 | 0.011 |
| <span style="color:#22d3ee">■</span> gpt-5.5 | OpenAI | off | 19 | 0.0089 |
| <span style="color:#2563eb">■</span> gpt-5.6-sol | OpenAI | off | 27 | 0.0045 |
| <span style="color:#60a5fa">■</span> gpt-6.2-sol | OpenAI | low | 117 | 0.0028 |
| <span style="color:#0891b2">■</span> gpt-6.1-terra | OpenAI | off | 19 | 0.0009 |
| <span style="color:#7dd3fc">■</span> gpt-6-luna | OpenAI | off | 16 | 0.0001 |
| <span style="color:#fb923c">■</span> gemini-4-neon | Google | low | 1,425 | 0.028 |
| <span style="color:#65a30d">■</span> gemini-4-hydrogen | Google | low | 958 | 0.011 |
| <span style="color:#9a3412">■</span> gemini-robotics-er-2 | Google | off | 717 | 0.013 |
| <span style="color:#ca8a04">■</span> gemini-3.1-pro | Google | off | 323 | 0.0060 |
| <span style="color:#f59e0b">■</span> gemini-4-carbon | Google | low | 33 | 0.0048 |
| <span style="color:#facc15">■</span> gemini-4-argon | Google | low | 31 | 0.0048 |
| <span style="color:#64748b">■</span> muse-wonder | Meta | minimal | 602 | 0.016 |
| <span style="color:#0d9488">■</span> qwen3.8-27b | Alibaba | xhigh | 6,253 | 0.012 |
| <span style="color:#cbd5e1">■</span> muse-spark-open-816b | Meta | medium | 2,394 | 0.011 |
| <span style="color:#5eead4">■</span> qwen3.8-flash | Alibaba | on | 4,879 | 0.0024 |
| <span style="color:#94a3b8">■</span> muse-glimmer-30b | Meta | medium | 1,678 | 0.0023 |
| <span style="color:#2dd4bf">■</span> qwen3-vl-235b | Alibaba | none | 25 | 0.0003 |
| <span style="color:#a16207">■</span> gemma-4-31b | Google | off | 28 | 0.0002 |
| <span style="color:#7c3aed">■</span> qwen3-vl-8b | Alibaba | none | 24 | 0.0001 |
| <span style="color:#4f46e5">■</span> MolmoPoint-8B | Ai2 | none | 18 | 0 |

Thinking settings. Adaptive: the Claude 5.x models refuse a request with thinking off, so they run with adaptive thinking. Off, low: the setting sent to the API. Minimal: Muse Wonder ran through OpenRouter, which refuses it with reasoning off, so it got "minimal", the lowest effort it accepts (its default is "low"). Muse Wonder Full has no API, so it is not in the results. For the OpenRouter models the run sent no setting, so each ran at the default that OpenRouter lists for it: xhigh for Qwen3.8-27B (it also offers low and none), reasoning on for Qwen3.8 Flash (no levels), medium for both Muse models (low is the floor), and off for Gemma 4 31B. None: the model has no thinking mode. Tokens per answer count everything the model generates, thinking included, as a mean over the same test-half answers as the $ column (the 16 dropped questions left out). Gemini leaves thinking out of its output count, so for Gemini it is total minus prompt tokens. Fable 5.2 generates 953 tokens per answer against 119 for GPT-6.2 Astra, about 8 times as many. Opus 5 ran with thinking off and still generates 855. "Low" thinking still costs tokens: about 1,425 for Gemini 4 Neon and 958 for Hydrogen, against 31 for Argon and 33 for Carbon. Gemini 3.1 Pro and Gemini Robotics-ER 2 think at the "off" setting too; their thinking is billed here like the other Gemini models. Qwen3.8-27B is expensive for its size because it ran at xhigh. The open-weights models ran through OpenRouter.

## List of models which completely failed the task
These models were tried and left out of the results.

Failed the coordinate probe (42 development images, no calls on the test half):
- LFM2.5-VL-3B: median error 107 px in the 0 to 1000 frame, with answers clustered at round values.
- Moondream 3.1: 0 of 42 answers parsed in the 0 to 1000 frame; in pixels, 16 of 42 parsed with a median error of 324 px.
- CroPond-7B, on its authors' own evaluation code: median error 78 px and 1 of 42 within 6.7 px, the same in all three coordinate frames. On 12 two-image development parts it was no better: about 55 px, none precise.

Stopped after partial runs, with 20 to 70% of answers that did not parse:
- Kimi K3.1 Pro
- DeepSeek V4.1 Flash
- Mistral Large 4
- Nemotron 3.5 Super VL
- GLM-5.3 Flash

Excluded after the September probe (same 42 development images):
- GLM-4.6V: median error 19.7 px, 5% of answers within 8 px, and one empty answer.
- Inkling: median error 33.7 px, 14% within 8 px.
- Qwen3.6-27B: median error 18.7 px on 14 images, at 15 to 35 s per call.
- DeepSeek V4 Flash (vision preview): median error 44 px in the 0 to 1000 frame (max 450 px) and 23.9 px in pixels (max 275 px), with one answer that ran to the 16k token cap.
- Gemini Robotics-ER 1.6 (preview): retired by Google before the runs; Gemini Robotics-ER 2 replaced it.

Failed in the July prototype, before the current benchmark existed:
- UI-TARS 1.5 7B: the parser rejected every coordinate tuple the provider returned.
- Molmo2 8B: two Fireworks deployments never returned an answer.
- Nemotron 3 Nano Omni 30B: returns box centers only, no point; dropped in the September redesign without a run.
- MAI-UI-8B, POINTS-GUI-G-8B, GUI-Actor-7B and GroundNext-7B: listed as candidates, never deployed.
- Qwen3-VL-8B and CroPond-7B were rarely within 8 px on the 20-part prototype. Qwen3-VL-8B stayed in for the results; CroPond failed again on the September probe (above).
