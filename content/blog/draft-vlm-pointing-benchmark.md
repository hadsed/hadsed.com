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

In this article I'll describe a benchmark for point tracking using simple mechanical parts in two different scenes and report costs and performance on open- and closed-source VLMs in a single-shot scenario.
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

It is interesting to measure frontier capabilities with this probe, so Open AI, Anthropic, and Gemini frontier models are included. It is also interesting to measure open source model capabilities to see the gaps. Thinking level is probably the highest configuration lever for cost and performance. I found more thinking doesn't help, and in many cases hurts, so I report data with thinking set to the lowest possible. Open source models are the exception since their performance is so poor in most configurations that it won't return an answer. For those we set the lowest reasonable thinking level. The chart in [[#Model costs]] shows the configuration for each.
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
The results are in the table below. The cells show the mean metric, either pixel or surface loss. The histogram in each cell shows the distribution of that metric for that model-task pair. Clicking a cell opens an inline explorer for reviewing individual samples. Lower is better.

![[pointing-figures/widgets.js|results-single-shot]]
## Pareto frontier
![[pointing-figures/widgets.js|frontier]]

> Claude: Pareto notes for you to rewrite. Only models on the frontier. Default view: single part, small view change, surface loss. Costs are list prices on Nov 30, 2026.
>
> Claude: Neon is the top of the frontier at 0.76% and 21/21 precise, but it costs $0.037 per answer, 2.5 times Astra-6.2 ($0.015, 0.85%). Two things stack. Neon's price is $3/$15 per million tokens, against $2/$10 for Carbon and Argon on the run date. And at the "low" setting Neon still thinks about 1,450 tokens per answer, which Google bills as output; Argon thinks about 30. So most of Neon's cost is thinking, and the last tenth of a percent of loss costs 2.5 times as much.
>
> Claude: Argon ($0.005, 1.36%) and Sol-6.2 ($0.004, 1.56%) are the value picks. Argon's cost is almost all input (two images and the prompt), because it barely thinks. Argon is retiring on Dec 15 and Carbon/Argon prices doubled on Dec 1, so at today's prices Argon would cost about the same as Astra-6.2.
>
> Claude: Terra-6.1 at $0.001 (3.4%) is the cheapest model that is usable on this view. Below it, Luna-6 and the two cheap open-weights models (Gemma 4 31B and Qwen3-VL-235B, under $0.0003) are on the frontier only because they are cheap: 11 to 17% loss.
>
> Claude: On the large view change and on the workbench, Neon drops off the frontier and Astra-6.2 is the top (1.3% single part, 3.8% workbench). Sol-6.2 stays on the frontier in every view, and Argon or Carbon hold the middle on the workbench.

# Discussion
## Frontier progress
When I first started building this benchmark we were at GPT-5.5, and results were pretty bad. GPT-5.6 was the turning point. I've grouped the models together so you can see this across the other vendors too.

![[pointing-figures/widgets.js|progress]]
This seemed to coincide with applications that showcased CAD, digital asset creation, 3D simple scenes, and robotics capabilities later in the summer and fall. Gemini Robotics ER was the first model which had decent performance on this task, quickly followed by Fable and GPT-5.6.

> Claude: Neon/Argon flag. The progress figure's Google chain is Gemini 3.1 Pro → Robotics-ER 2 → Argon → Neon, so it ends on the mid-tier model and skips Carbon, the current top tier. If the story is Neon vs Carbon, consider Carbon in the chain, or say why Neon is there (it is Google's best on the single part).

Clearly now the latest frontier-class models don't have much trouble with this task in general (though the next section shows there are still hard cases). It would be interesting to modify this benchmark to make it more challenging so we can track further progress.
## Challenging cases
There are still some cases where the smartest models still miss the mark, shown below.
![[pointing-figures/widgets.js|misses]]
In general Astra and Gemini models don't make catastrophic mistakes, just slight imprecision. Fable seems less spatially intelligent given the symmetry mistakes and significant inaccuracy.

Gemini Neon and Argon seem to specialize. The [[#Performance table|single-shot experiment results]] show that. Neon has a total loss of 1.8% for single-part with large view change, compared to the best model Astra-6.2 at 1.3%. For the workbench scene, Argon achieves the best loss at 5.4% compared to Astra-6.2 at 3.8%. In both cases they rank #2, which is impressive for two models that are not technically the smartest.

> Claude: Neon/Argon flag, with the facts for reframing. All four are Gemini 4, one generation. Argon came first: limited release Sep 30, GA Oct 13, launched as Google's "most powerful model yet", a new model, not a fine-tune. Carbon is built on Argon (limited Oct 28, GA Nov 10) and is now Google's top model; Argon is deprecated and its API calls go to Carbon from Dec 15. Hydrogen (fast tier) came Nov 12 and Neon (mid tier) Nov 18, so Neon is the newest of the four. Sources: ([Wikipedia](https://en.wikipedia.org/wiki/Gemini_(language_model)), [TechCrunch](https://techcrunch.com/2026/09/30/google-releases-gemini-4-argon-called-its-most-powerful-model-yet/), [Google's model list](https://aistudio.google.com/docs/models)).
>
> Claude: Neon vs Carbon, from the tables (surface loss, precise answers). Single part: small view 0.8% vs 1.6% (21/21 vs 18/21), large view 1.8% vs 10.5% (12/16 vs 7/16). Workbench: small view 2.7% vs 3.2% (23/31 vs 22/31), large view 7.2% vs 6.4% (18/31 vs 12/31). So Neon beats Carbon on precise answers in every view and on loss in three of four; the workbench large-view loss is the exception. Caveat: at "low" Neon thinks about 1,450 tokens per answer and Carbon about 100.
>
> Claude: Argon vs Carbon does not show a regression. Single part large view: Carbon 10.5%, Argon 14.2%. Workbench large view: Argon 5.4%, Carbon 6.4%. The small views are within half a point. With 16 to 31 questions per cell that is noise, and it fits Carbon being built on Argon. Argon is not a previous generation; it is Carbon's base model.

In the below figure I collect the samples which were wrong for any of the top models from each vendor so we can compare (note that Neon is present for single part and Argon for the workbench). Click into any cell to view the sample.

> Claude: Neon/Argon flag. Both miss figures (above and below) use Neon as Google's best on the single part and Argon on the workbench (lowest workbench large-view loss: Argon 5.4%, Carbon 6.4%, Neon 7.2%). If the comparison is Neon vs Carbon, Argon here needs a line of context, or the workbench row could be Carbon.

![[pointing-figures/widgets.js|misses-overlap]]
## Degradation along the frontier
There is a tendency to say that smart models mostly have point tracking figured out and faster models retain some of that capability. This trend holds in general, but the Gemini-4 models subvert this notion as we discussed in the previous section.

> Claude: Neon/Argon flag. The degradation figure orders Google as Carbon, Argon, Neon, Hydrogen, "largest class to smallest". Argon is Carbon's base model, not a class between Carbon and Neon, so the order could read Carbon (and Argon as its older version), Neon, Hydrogen.
![[pointing-figures/widgets.js|degradation]]
We'll focus on the **large view** change task since it gives the most resolution into the degradation effect. The threshold to focus on is "wrong place" in orange, meaning it is essentially outside the target zone.

For single parts, Sol-6.2 does a reasonable job at keeping the loss down at 4.3% vs Astra-6.2 at 1.3%, and even beats Fable-5.2. Terra-6.1 and Luna-6 make a lot more mistakes so we should not consider them in the same capability class.

Neon does better than the other Gemini models, and even better than Sol-6.2. It makes one "wrong place" mistake but overall is quite impressive. It's worth noting that all other Gemini models hold up well, and Hydrogen does comparably to Sol-6.2.

> Claude: Neon/Argon flag. Single part, large view: Neon 1.8% (12/16 precise), Carbon 10.5% (7/16), Argon 14.2% (5/16), Hydrogen 9.5% (5/16), Sol-6.2 4.3% (11/16). This is the strongest Neon-beats-Carbon result.

The trend holds up in the workbench scene too: Astra-6.2 is the clear winner, Terra-6.1 and Luna-6 do poorly, Sol-6.2 is comparable to Fable-5.2 and Argon, and Neon wins from the Gemini models. Neon technically does worse on loss due to one "off the part" mistake, but it maintains a larger set of "precise" answers than the others.

> Claude: Neon/Argon flag. Workbench, large view: Argon 5.4% (10/31 precise), Carbon 6.4% (12/31), Neon 7.2% (18/31), Sol-6.2 7.8% (13/31). Neon wins on precise answers, but Carbon and Argon have lower loss here.
## Open weight performance
Performance for open weight models are notably bad. Some models have several percentage point errors on the trivial **same image** task. Many models were too poor to include in these results (the [[#List of models which completely failed the task|List of models]] section shows which ones).

![[pointing-figures/widgets.js|open-weights-table]]
> Claude: Muse Wonder (Meta, closed, added Dec 3) now sits in the Meta group of this table and the open-weights figures below, marked closed; it does not compete for the gold. It is in the results table, Pareto and degradation figures too. Surface loss, Wonder vs Muse Spark Open: single part small view 16.7% vs 25.6%, large view 32.9% vs 40.6%; workbench small 22.8% vs 35.1%, large 37.9% vs 44.3%. Same image pixel loss 1.3% (19/31 precise). It ranks 12th to 21st of 25 across the eight columns, near Luna-6 and Gemma 4 on view changes. Run at "minimal" thinking (reasoning cannot be turned off), 615 tokens and $0.016 per answer.
Muse Spark and Gemma are clear winners when looking at pixel loss, though Qwen-3.8-27b and Qwen-3.8-flash do relatively well. We'll consider only these models since the others are very poor and not worth analysis.

Looking at the distributions shows that these models do work for many cases, and their average loss is pulled up by egregious mistakes. The grading class widget below helps visualize this better:

![[pointing-figures/widgets.js|open-weights-degradation]]

The explorer below helps to grasp a qualitative understanding of performance.

![[pointing-figures/widgets.js|open-weights]]
The models also seem to like marking nearby features like holes and edges, Gemma in particular. In general the results don't feel too off, but they're clearly not trained for precision pointing.
# Conclusion
I created this benchmark earlier in 2026 because I found the spatial intelligence of frontier models lacking. It proved to be a challenging benchmark into the summer, but in the span of a few months the frontier models solved it. That's quite impressive, and I believe lends credence to the probe.

Open weight models trail the frontier, and this benchmark shows by how much. In some cases the gap is massive, but in general open weight models seem to have _some_ spatial intelligence by virtue of pointing to the correct object and get 

- This benchmark is pretty much solved, although not for Fable yet
- Something works in the open weight models, but they make a lot of very bad mistakes
- Order of magnitude improvement in five months between summer and winter 2026 for closed models
- 

> Claude: candidate conclusions for you to keep, rewrite or delete. Numbers are single part, large view change, surface loss, as the tables show them, unless noted.
>
> Claude: 1. An order of magnitude in five months. The summer models sat at 15 to 36% (Gemini 3.1 Pro 15.1%, Fable 5 25.0%, GPT-5.6 31.6%, GPT-5.5 36.4%). Now Astra-6.2 is at 1.3%, Neon 1.8%, Sol-6.2 4.3%. On exact 2D, GPT-5.5 got 3/31 precise and GPT-5.6 6/31; Astra-6.2 and Sol-6.2 now get 31/31.
>
> Claude: 6. The open-weights gap starts before 3D. On same image, Muse Glimmer gets 1/31 precise, Qwen3-VL-8B 1/31, Muse Spark 11/31. MolmoPoint, which is trained to point, gets 31/31 on same image but 58.7% on small view. Pointing training fixes localization, not correspondence. The data for correspondence is cheap to make (this benchmark's own generator does it), so this looks like a training-data gap more than a capability ceiling.
>
> Claude: 7. Other work agrees. AgenTAP ([arXiv 2611.34943](https://arxiv.org/abs/2611.34943), Nov 25) found that a GPT-6 Astra agent beats expert point trackers on video without correspondence fine-tuning.


# Appendix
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
| <span style="color:#d946ef">■</span> claude-fable-5 | Anthropic | adaptive | 878 | 0.082 |
| <span style="color:#9f1239">■</span> claude-fable-5.2 | Anthropic | adaptive | 1,011 | 0.047 |
| <span style="color:#f472b6">■</span> claude-opus-5 | Anthropic | off | 806 | 0.027 |
| <span style="color:#a855f7">■</span> claude-opus-5.5 | Anthropic | adaptive | 622 | 0.016 |
| <span style="color:#8b5cf6">■</span> gpt-6.2-astra | OpenAI | low | 118 | 0.011 |
| <span style="color:#22d3ee">■</span> gpt-5.5 | OpenAI | off | 19 | 0.0089 |
| <span style="color:#2563eb">■</span> gpt-5.6-sol | OpenAI | off | 27 | 0.0045 |
| <span style="color:#60a5fa">■</span> gpt-6.2-sol | OpenAI | low | 118 | 0.0028 |
| <span style="color:#0891b2">■</span> gpt-6.1-terra | OpenAI | off | 19 | 0.0009 |
| <span style="color:#7dd3fc">■</span> gpt-6-luna | OpenAI | off | 16 | 0.0001 |
| <span style="color:#fb923c">■</span> gemini-4-neon | Google | low | 1,451 | 0.028 |
| <span style="color:#65a30d">■</span> gemini-4-hydrogen | Google | low | 966 | 0.011 |
| <span style="color:#f59e0b">■</span> gemini-4-carbon | Google | low | 100 | 0.0048 |
| <span style="color:#facc15">■</span> gemini-4-argon | Google | low | 31 | 0.0048 |
| <span style="color:#9a3412">■</span> gemini-robotics-er-2 | Google | off | 734 | 0.0047 |
| <span style="color:#ca8a04">■</span> gemini-3.1-pro | Google | off | 305 | 0.0030 |
| <span style="color:#64748b">■</span> muse-wonder | Meta | minimal | 615 | 0.016 |
| <span style="color:#0d9488">■</span> qwen3.8-27b | Alibaba | xhigh | 6,533 | 0.012 |
| <span style="color:#cbd5e1">■</span> muse-spark-open-816b | Meta | medium | 2,417 | 0.011 |
| <span style="color:#5eead4">■</span> qwen3.8-flash | Alibaba | on | 5,023 | 0.0024 |
| <span style="color:#94a3b8">■</span> muse-glimmer-30b | Meta | medium | 1,697 | 0.0023 |
| <span style="color:#2dd4bf">■</span> qwen3-vl-235b | Alibaba | none | 25 | 0.0003 |
| <span style="color:#a16207">■</span> gemma-4-31b | Google | off | 28 | 0.0002 |
| <span style="color:#7c3aed">■</span> qwen3-vl-8b | Alibaba | none | 24 | 0.0001 |
| <span style="color:#4f46e5">■</span> MolmoPoint-8B | Ai2 | none | 18 | 0 |

Thinking settings. Adaptive: the Claude 5.x models refuse a request with thinking off, so they run with adaptive thinking. Off, low: the setting sent to the API. Minimal: Muse Wonder ran through OpenRouter, which refuses it with reasoning off, so it got "minimal", the lowest effort it accepts (its default is "low"). Muse Wonder Full has no API, so it is not in the results. For the OpenRouter models the run sent no setting, so each ran at the default that OpenRouter lists for it: xhigh for Qwen3.8-27B (it also offers low and none), reasoning on for Qwen3.8 Flash (no levels), medium for both Muse models (low is the floor), and off for Gemma 4 31B. None: the model has no thinking mode. Tokens per answer count everything the model generates, thinking included, as a mean over the test-half answers. Gemini leaves thinking out of its output count, so for Gemini it is total minus prompt tokens. Fable 5.2 generates 1,011 tokens per answer against 118 for GPT-6.2 Astra, about 8.5 times as many. Opus 5 ran with thinking off and still generates 806. "Low" thinking still costs tokens: about 1,450 for Gemini 4 Neon and 970 for Hydrogen, against 30 for Argon and 100 for Carbon. Gemini 3.1 Pro and Gemini Robotics-ER 2 think at the "off" setting too, and their $ per answer was computed before the billing fix that counts Gemini thinking, so it is low: with thinking billed, Gemini 3.1 Pro is about $0.0058 per answer. Qwen3.8-27B is expensive for its size because it ran at xhigh. The open-weights models ran through OpenRouter.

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
