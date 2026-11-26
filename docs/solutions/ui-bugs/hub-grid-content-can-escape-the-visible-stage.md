---
title: Hub grid content can escape the visible stage
date: 2026-11-26
category: ui-bugs
module: Hub desktop layout
problem_type: ui_bug
component: frontend
severity: medium
symptoms:
  - The last planning cards are clipped or unreachable at a short desktop height.
  - A selected goal or session controls extend below the visible central stage.
root_cause: layout_constraints
resolution_type: code_fix
tags: [css-grid, overflow, scrolling, playwright, svelte]
---

# Hub grid content can escape the visible stage

## Problem

At 1366×768, planning cards and the selected-goal summary could be cut off even though the planning list already had its own scroll container. The same problem was reproduced at a 1366×697 CSS viewport, representing a shorter usable window area.

## What went wrong

The central content could make the desktop grid's automatic row taller than the stage. The stage's outer `overflow-hidden` then clipped both columns: scrolling the list alone could not reveal the portion outside that ancestor. A card being mounted, having a bounding box, or intersecting the viewport was insufficient evidence that its controls were reachable through the clipped ancestors.

The first layout correction also applied to the shared component preview. Independent Chromium checks found that its center had acquired Hub-specific overflow behavior, so those rules were scoped to the Hub.

## Solution and prevention

In [SplitPlaneLayout.svelte](../../../src/components/hub/SplitPlaneLayout.svelte), the desktop Hub constrains the grid row with `minmax(0, 1fr)` and permits its grid items to shrink. The planning list remains within the available height; the central column has its own vertical overflow region. The new rules are scoped under `.hub-screen` because the component is also used in the development preview.

Preserve the real-browser coverage in [hub-layout.spec.ts](../../../e2e/hub-layout.spec.ts): exercise dense planning content and long target and session details at both heights, scroll using the intended surface, and check actual hit testing and keyboard access. Check the preview separately when changing shared Hub components. Unit tests alone cannot establish layout geometry.

The current input policy is recorded in [ADR 0019](../../adr/0019-desktop-planning-card-snap.md): the main desktop planning list uses card snapping, while the nested linked-goal list remains native. The [Hub specification](../../specs/hub.md) describes the current scroll boundaries.

For browser runs across worktrees, also follow [browser validation isolation](../workflow-issues/browser-validation-needs-a-stable-tree-and-isolated-artifacts.md); a reused server or shared output can produce misleading results.
