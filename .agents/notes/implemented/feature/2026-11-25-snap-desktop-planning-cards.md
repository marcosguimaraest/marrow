# Agent Note: Snap the open desktop Hub's main planning list

Status: implemented

## Problem

The owner wanted one vertical wheel or trackpad gesture to settle at the neighboring planning card while preserving access to tall cards, nested lists and keyboard navigation.

## Decision

The owner approved an exception to items 2 and 4 of the original [fullscreen frame decision](../architecture/2026-11-13-contain-desktop-hub-scroll.md). Only the open Hub's main planning list opts in at desktop widths from 768 CSS pixels. Nested linked goals keep continuous native wheel scrolling and edge chaining. Keyboard, touch, scrollbar and preview behavior remain native. The DOM action measures direct card roots in layout coordinates and passes eligible input to a headless controller. Measure once for a gesture and discard pending work on cancellation or teardown. [Hub snap contract](../../../../docs/specs/hub.md#desktop-planning-list-snap) · [Controller](../../../../src/components/hub/planning-scroll-snap.ts) · [Input action](../../../../src/components/hub/planning-scroll-action.ts)

## Alternatives considered

Always-native wheel scrolling is still the default across the rest of the Hub. Intercepting the entire drawer would override the approved native behavior of nested surfaces. A local `keydown` listener misses Tab entering from outside the list; cancel on `focusin` before queued motion can hide the focused card. Reading rounded DOM scroll position on each tall-card event loses fractional trackpad deltas; retain a per-gesture unrounded position and clamp on each event so reversal works at an edge.

## Consequences

Tall cards keep proportional scrolling inside the card before a subsequent gesture leaves it. Reduced motion removes the preview and applies the chosen destination without animation. Unit and Chromium regressions exercise geometry, rounded writes and wheel-followed-by-Tab. Physical Windows precision-trackpad inertia remains unverified, including after the rounding fix. [Controller tests](../../../../tests/components/hub/planning-scroll-snap.test.ts) · [Browser cases](../../../../tests/e2e/hub-layout.spec.ts) · [Windows smoke](../../../../docs/testing.md#windows-smoke) · [Bombadil runtime](../testing/2026-11-25-bombadil-browser-runtime.md)
