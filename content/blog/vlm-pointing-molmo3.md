---
title: Molmo 3 is the first open-weight model with point tracking capability
date: 2026-12-24
summary: Open-weight models previously failed to track points across large view changes. Ai2's Molmo 3 is the first to do so accurately and reliably thanks to high-quality pointing data and a specialized pointer head.
hero_image: "[[molmo3-patch-scores.gif]]"
hero_image_alt: A camera circles a handwheel on a grid of image patches. Each patch rises as a block by a pointer head's score from Molmo 3, from blue (low) to gold (high), and the tallest block follows the target point (the tip of the handle).
share_image: "[[molmo3-patch-scores-share.jpg]]"
share_image_alt: Blocks on a grid of image patches, coloured from blue to gold by Molmo 3's score. The tallest gold block, with a target on top, marks the tip of a handwheel's handle.
---
![[molmo3-patch-scores.gif]]
# Intro
This is a quick follow-up to my [point-tracking benchmark article](https://hadsed.com/blog/2026-12-04-vlm-pointing-benchmark/). I found that no open-weight model performed the task sufficiently well. I'm very excited to see that Molmo 3 is the first as far as I know! In fact it beats every closed model I evaluated except Astra-6.2 and Gemini 4 Neon on the most sophisticated version of the task (large camera moves in the workbench scene). It also does better than open-weight models on the single-part scene, but is not competitive with the best closed models on that variant.

Coincidentally, Molmo 3 was published the day before I published my benchmark. Clearly things are developing very quickly in this area.

This will just be a quick presentation of results since most of the background and investigation was explained in the previous post. Molmo 3 has a pointing head similar to MolmoPoint in the previous study. Importantly, MolmoPoint did not perform well, so there's more to the performance gain than the pointing adapter.
# Results
Below I've grouped the results in comparison with the smartest models on this task overall and separately the best open-weight models. There is also the option to view both open and closed weights.

Molmo 3 is competitive with all the best models for the workbench scene variant of the task, among the best after Astra. And it is clearly the only open-weight model in this list that does even reasonably on the task. The 4B and 8B models are indistinguishable in performance.

For the single-part variant it is not able to compete with the best models (almost entirely closed models), though it does quite well and generally does much better than any other open-weight model on large camera moves. The best way to view the data in support of the latter point is to look at grading class and use the median. This way we can see that Molmo 3 makes less egregious mistakes, which is important for consistency.

Click any cell to explore the data samples in detail.
![[molmo3-figures/widgets.js|results-models]]

Note that [results from MolmoPoint were quite poor](https://hadsed.com/blog/2026-12-04-vlm-pointing-benchmark/#performance-table). This shows that just having the pointing mechanism isn't a cheat code because of some dataset idiosyncrasies.
# Model lineage
Molmo 3 is a fine-tuning of the Qwen 3 post-trained model and SigLIP 2 vision encoder. They add a connector to pool image patches into visual tokens and the pointing and segmentation heads. Everything is trained except Qwen's word embeddings.

Training is done in two stages:
1. 12.9M examples, one image per example. Around 16% of the data mixture relates to pointing. About 600 GPU hours of training for the 8B.
2. 40.5M examples which are up to 128 video frames or 8 images per example. This is where cross-view pointing, video pointing and tracking, and robotics pointing is included. About 4300 GPU hours worth of training for the 8B.

See the later section on [[#Relevant training data|training data]] for details on the pointing-related datasets.
# Pointing head
Molmo 3 is a vision-language model (VLM) that works differently than other VLMs for this task. For most VLMs we draw the cross-hairs on the source image and ask it to output coordinates in pixel space in the target image. [You can see the prompts we use here.](https://hadsed.com/blog/2026-12-04-vlm-pointing-benchmark/#model-prompts)

Molmo 3 borrows a different mechanism from MolmoPoint. [The MolmoPoint paper does a good job of explaining it.](https://www.alphaxiv.org/abs/2603.28069) You can also look at [Section B.2 in the Appendix for Molmo 3](https://allenai.org/papers/molmo3#page=48). Simply put, the pointing head does a coarse selection into a patch, refines with a subpatch, then selects a location. When a `<PATCH>` token is generated, the final hidden state $h_t$ is projected into a query vector:
$$
q = W_q h_t
$$
Then the visual tokens $v_i$ are projected into keys:
$$
k_i = W_k v_i
$$
Then the pointing head computes a similarity function between them:
$$
s_i = q^Tk_i
$$
And the chosen point is selected by taking the argmax. This process is repeated for the next two refinements to get the final point coordinates in pixel space.

The below diagram follows [Sebastian Raschka's style of LLM architectures](https://sebastianraschka.com/llm-architecture-gallery/?compare=olmo-3-7b,#card-olmo-3-7b), which I think nicely visualizes the architecture. I've made the components interactive so clicking a component goes directly to the code.

![[molmo3-figures/widgets.js|architecture]]

Caption: Click any part to open its code in [huggingface/transformers](https://github.com/huggingface/transformers/tree/6368664fd8ed7853c222ca878bb3210842a905a2/src/transformers/models/molmo3) (main on Dec 18, 2026); numbers open the Molmo3-8B [config](https://huggingface.co/allenai/Molmo3-8B/blob/41612eb8cacef77d4e635c7c4b934c659fd9e41b/config.json). Drawn after Sebastian Raschka's [LLM Architecture Gallery](https://sebastianraschka.com/llm-architecture-gallery/).
# Relevant training data
If there's any magic bullet to improving model capabilities it would be the data. I'll describe how Molmo 3 was taught to point through its training data. Pointing is not all there is to building a good geometric representation of a 3D scene, but it's a good starting point. 

Molmo 3 learns to point from three kinds of data. The numbers come from the [Molmo 3 report](https://allenai.org/papers/molmo3). Ai2 plans to [release the full training set](https://allenai.org/blog/molmo3) early in 2027, so the new Molmo3 datasets are not public yet.

![[molmo3-figures/widgets.js|training-data]]

| Dataset | Size | Description |
| --- | --- | --- |
| **Semantic pointing** |  |  |
| PixMo-Points ([huggingface](https://huggingface.co/datasets/allenai/pixmo-points), [ai2](https://docs.allenai.org/training_data/pixmo)) | 2.3M questions, 223K images | Point to objects and parts that match a phrase. Human labels. |
| PixMo-Count ([huggingface](https://huggingface.co/datasets/allenai/pixmo-count), [ai2](https://docs.allenai.org/training_data/pixmo)) | 36K images | Point to every object of one type, to count them. Detector labels. |
| CoSyn-point ([huggingface](https://huggingface.co/datasets/allenai/CoSyn-point), [paper](https://arxiv.org/abs/2502.14846)) | 68K images | Point to items in synthetic documents, charts and screens. Labels come from the code. |
| MolmoPoint-GUISyn ([huggingface](https://huggingface.co/datasets/allenai/MolmoPoint-GUISyn), [ai2](https://allenai.org/blog/molmopoint)) | 36K screenshots, 2M points | Point to buttons and fields in synthetic apps. Labels come from the HTML. |
| COCO, LVIS ([coco](https://cocodataset.org/#explore), [lvis](https://www.lvisdataset.org)) |  | Point to common objects. Existing labels. |
| **Point tracking** |  |  |
| Molmo3-MultiViewPoints ([ai2](https://allenai.org/blog/molmo3)) | 372K source rows, 1.5M points | Track one point across up to 8 views, or say "not visible". Labels come from 3D geometry. |
| CrossPoint-378K ([huggingface](https://huggingface.co/datasets/WangYipu2002/CrossPoint-378K), [paper](https://arxiv.org/abs/2512.04686)) | 174K of the MultiViewPoints rows | Track one point between two views of a room. |
| Point-to-point ([report](https://allenai.org/papers/molmo3)) |  | Repeat the point in the prompt, on normal, stretched and tiled images. It trains the model to read input points. |
| **Point-and-act** |  |  |
| Molmo3-ObjectAffordance ([report](https://allenai.org/papers/molmo3)) | 174K questions, 63K images | Point to the part to grip, press or pour from. Built from HOVA-500K ([huggingface](https://huggingface.co/datasets/JiaaZ/HOVA-500K), [project](https://teleema.github.io/projects/GLOVER++/)) and ReasonAff ([paper](https://arxiv.org/abs/2508.06206)). |
| Molmo3-DoPoints ([ai2](https://allenai.org/blog/molmo3)) | 47K images, 141K points | Point to each step of a task, with a direction of motion. People placed nearly all the points. Half of the images are generated. |

These are the shares of examples drawn in the second and last training stage:

| Group | Share | Unique examples |
| --- | --- | --- |
| Multi-view points | 9.3% | 0.51M |
| Image pointing | 5.6% | 1.98M |
| Depth at a point | 5.6% | 0.25M |
| Surface normal at a point | 4.1% | 0.67M |
| Affordance and DoPoints | 3.2% | 0.22M |
# Discussion
Molmo 3 is a relatively small model that does exceptionally well at a realistic-scene point tracking task. Perhaps this is unsurprising as it is trained on a few million samples of pointing-related tasks, but I'm happy to see that this capability is possible in such a small and fast model.

Earlier this year I identified pointing as a fundamental capability necessary for spatial intelligence. I'm very humbled to see the amount of work and resources necessary to take that insight and turn it into a working model. I continue to be impressed with the research at Ai2.

Molmo 3's datasets show where pointing might connect to realistic tasks like localization or path planning. My curiosity in pointing started from imagining vision agents which can do 3D reconstruction. While the best frontier models can now do this, it remains slow and costly, and I continue to wonder whether something like Molmo 3 can have a place in making that faster and cheaper to run. Having an open model with a deeper spatial intelligence also makes a whole host of interpretability research available to the community. I'm excited to dig into those things next!
