# Agent Note: Keep focus on the busy Hub clock

Status: implemented

## Problem

Pressing Enter on the clock starts a block. While persistence is pending, turning that clock into a natively disabled button could move focus to the page. The next Space could then invoke the window shortcut and open concentration instead of pausing on the clock.

## Decision

Use native `disabled` for an unavailable clock and `aria-disabled` plus activation guards while a command is pending. Keep the container's synchronous pending guard for the shared action across controls. [Hub behavior](../../../../docs/specs/hub.md#focus-and-navigation) · [Clock](../../../../src/components/hub/KineticClockCluster.svelte)

## Alternatives considered

Using native `disabled` for both states blocks repeated clicks but can lose focus. Styling the busy state or adding ARIA alone does not guard activation.

## Consequences

Enter can start, focus stays on the clock while persistence is pending, and the next Space can pause the same block when the busy state clears. Verify the pending interval by gating persistence in Chromium. [Browser regression](../../../../tests/e2e/hub-layout.spec.ts)
