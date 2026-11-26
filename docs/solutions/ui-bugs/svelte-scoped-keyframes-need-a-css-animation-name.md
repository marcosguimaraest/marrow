---
title: Reference Svelte scoped keyframes from component CSS
date: 2026-11-26
category: ui-bugs
last_updated: 2026-11-26
module: Hub clock motion
problem_type: best_practice
component: frontend
severity: medium
applies_when:
  - A Svelte component selects a locally defined CSS animation based on UI state.
  - Browser tests need to distinguish an assigned animation name from an animation that runs.
tags: [svelte, css-animation, svg, playwright, reduced-motion]
---

# Reference Svelte scoped keyframes from component CSS

## Context

The [Hub clock](../../../src/components/hub/KineticClockCluster.svelte) rotates one dashed SVG ring during focus and freezes it during a pause. Its first implementation set `style:animation-name` from a JavaScript string. The unit tests passed by inspecting inline styles and matching the keyframe declaration in the source. In Chromium, Svelte emitted a scoped keyframe name while the inline declaration still named `clock-ring-spin`. The ring returned zero animations from `getAnimations()` and its transform stayed `none`.

## Guidance

Declare `animation-name` beside the keyframes in the component stylesheet so Svelte can scope both names together. The active and paused classes share that declaration on the same SVG element. The paused class changes `animation-play-state` to freeze the current angle. Key only the circle by session ID so a new session starts from zero and the surrounding button keeps its DOM identity.

Playwright against the corrected component confirmed a single linear animation with a 60-second duration and a `160px 160px` origin. Two samples during the same pause had identical transform matrices and animation times. Time advanced again after resume. A new session replaced only the ring and began at zero. Reduced motion yielded zero animations.

## Browser coverage

When testing a state-controlled Svelte animation, assert that the browser creates the animation and that its transform changes between running samples. Sample the same element's `getAnimations()[0].currentTime` and transform across pause and resume. A computed CSS name and play state can look correct even when the browser found no matching keyframes.
