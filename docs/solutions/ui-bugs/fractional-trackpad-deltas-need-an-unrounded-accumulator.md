---
title: Fractional trackpad deltas need an unrounded accumulator
date: 2026-11-26
category: ui-bugs
module: Metas e Marcos scrolling
problem_type: ui_bug
component: frontend
severity: medium
symptoms:
  - Small wheel deltas fail to move the continuous interior of a tall card.
root_cause: logic_error
resolution_type: code_fix
tags: [trackpad, scroll-snap, precision, rounding, regression]
---

# Fractional trackpad deltas need an unrounded accumulator

## Problem

Tall-card scrolling repeatedly added each input delta to the DOM's reported scroll position. In the reviewer's Chromium reproduction, that position rounded away fractional progress.

## Symptoms

Starting at scrollTop 50, eighty eligible events with deltaY 0.25 left the list at 50 instead of advancing to 70. Large wheel deltas worked, so the original tests missed the defect.

## What Didn't Work

Reading `scrollTop` after every write made the rendered position the next calculation's source. Fractions lost on each write never accumulated. An exact floating-point test double concealed that behavior.

## Solution

The `createSnapController` function in [planning-scroll-snap.ts](../../../src/components/hub/planning-scroll-snap.ts) keeps an unrounded position for the current gesture. Each event updates and clamps that position before writing it. Cancellation discards it; a new gesture starts from the visible position.

## Why This Works

The controller retains fractional progress independently of DOM rounding. Clamping on every event also lets direction reversal move immediately away from a boundary without first consuming accumulated overshoot.

## Prevention

The regression in [planning-scroll-snap.test.ts](../../../src/components/hub/planning-scroll-snap.test.ts), named `retains fractional tall-card deltas despite rounded DOM writes and clamps reversal per event`, deliberately rounds writes and covers accumulation, reversal and restart.

This verifies arithmetic under rounded writes. Physical Windows precision-trackpad inertia remains unverified, as documented in [ADR 0019](../../adr/0019-desktop-planning-card-snap.md).
