---
title: Pointing benchmark
summary: How precisely vision models find the same point on a 3D part when the camera moves.
started: 2026-07
status: active
hero_image: "[[pointing-hero.gif]]"
hero_image_alt: A single target point is marked on part on a workbench from one camera angle. The animation zooms out and shifts to a second camera angle with predicted points marked over a target bullseye to visualize accuracy.
posts:
  - "[[vlm-pointing-benchmark]]"
---
<!-- Placeholder. Rewrite freely. -->

A benchmark for one geometric skill: a vision model sees a CAD part with a marked point on its surface, then the same part from another camera, and has to mark the same point again. It separates geometric understanding from semantic understanding, and it is cheap to generate many examples and run ablations.
