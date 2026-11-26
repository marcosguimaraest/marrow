---
title: Pending card snapping can hide incoming keyboard focus
date: 2026-11-26
category: ui-bugs
module: Metas e Marcos scrolling
problem_type: ui_bug
component: frontend
severity: medium
symptoms:
  - Tab enters the first planning card and a pending snap moves it out of view.
root_cause: async_timing
resolution_type: code_fix
tags: [scroll-snap, keyboard, focus, accessibility, svelte]
---

# Pending card snapping can hide incoming keyboard focus

## Problem

A pending wheel gesture could scroll a newly focused card out of view. Listening for keyboard events inside the list did not cover keyboard navigation entering from a sibling control.

## Symptoms

The reviewer reproduced this in Chromium at 1336×768: focus the CYCLE filter, wheel downward over the list, then immediately press Tab. The pending snap finished at scrollTop 153; the focused card ended above the visible list.

## What Didn't Work

The list's local `keydown` cancellation did not receive the Tab event originating on the filter. Passing ordinary wheel tests therefore did not establish safe keyboard entry.

## Solution

The `planningSnap` action in [planning-scroll-action.ts](../../../src/components/hub/planning-scroll-action.ts) cancels pending timers and animation frames on local `focusin`, and removes that listener during teardown. Native focus scrolling remains available.

## Why This Works

Focus entry identifies the handover from animated scrolling to keyboard navigation even when the initiating key event occurred outside the list.

## Prevention

Preserve the real wheel-plus-Tab regression in [hub-layout.spec.ts](../../../e2e/hub-layout.spec.ts), named `Tab entering the planning list cancels a pending wheel snap`. The action tests in [PlanningDrawer.test.ts](../../../src/components/hub/PlanningDrawer.test.ts) also cover focus cancellation and teardown.

The desktop interaction contract is recorded in [ADR 0019](../../adr/0019-desktop-planning-card-snap.md).
