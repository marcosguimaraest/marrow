---
title: Keep keyboard focus on the hub clock while a command is pending
date: 2026-11-26
category: ui-bugs
module: Hub clock integration
problem_type: ui_bug
component: frontend
severity: medium
symptoms:
  - Starting a block with Enter can move keyboard focus off the clock while persistence is pending.
root_cause: async_timing
resolution_type: code_fix
tags: [svelte, keyboard, focus, accessibility, playwright]
---

# Keep keyboard focus on the hub clock while a command is pending

## Problem

The hub uses one clock button for start, pause and resume. After pressing Enter to start, the user should be able to press Space on that same button to pause.

## Root cause

The original hub integration mapped both unavailability and a pending command to native `disabled`. Chromium can move focus to the document body when a focused button becomes disabled. The hub's window-level Space shortcut ignores events from interactive controls, so losing focus also changes which handler can receive the user's next Space press. During an active session, that shortcut can open the concentration view.

## Solution

Pass `disabled={!initialized}` and `busy={busy}` independently from [ExpandedHubView.svelte](../../../src/components/ExpandedHubView.svelte). [KineticClockCluster.svelte](../../../src/components/hub/KineticClockCluster.svelte) uses native `disabled` for unavailability, exposes pending commands with `aria-disabled`, and checks both flags before invoking the callback. The hub's synchronous pending guard also protects the shared command when it comes from another control.

## Prevention

Gate persistence in a browser test so it can inspect focus while the command is still pending. In the [hub layout regression](../../../e2e/hub-layout.spec.ts), Enter starts the gated command, the clock remains focused with `aria-disabled`, and Space pauses the same session after release. Restoring the old native-disabled binding in an isolated copy failed during the gate at both fullscreen sizes. At 1336×768 the focused element was already off the clock, while at 1920×1080 the sample caught the clock with native `disabled` still set.
