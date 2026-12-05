# Agent Note: Fullscreen Hub frame and contained scrolling

Status: implemented

## Problem

Opening dense planning content could grow the document and push navigation and focus controls beyond the viewport. At shorter desktop heights a child could have a bounding box and still be clipped by the grid's outer stage.

## Decision

The desktop frame bounds the stage between top and bottom bars in normal flow. Each designated surface owns its overflow: the main planning list, the separate linked-goal list, the center column as needed, and the bodies of statistics, history and settings. Milestone headers, panel titles and their outer controls stay outside those scroll regions. Bound the desktop grid row and permit its children to shrink. The Hub owns these constraints; its shared development preview keeps its own layout. [Hub scroll contract](../../../../docs/specs/hub.md#fullscreen-frame-and-scroll-regions) · [Layout](../../../../src/components/hub/SplitPlaneLayout.svelte)

The [desktop card snap exception](../feature/2026-11-25-snap-desktop-planning-cards.md) changes only the default continuous wheel behavior and wheel interception in the open main planning list, at desktop widths. Other regions retain native scrolling, existing scrollbar styling and position behavior. The frame decision leaves the internals of `FocusSummary`, the confirmation dialog and the context menu outside its scope, along with compact windows, small screens, concentration, timers, stores, domain contracts and native window behavior.

## Alternatives considered

Page scroll moves the primary controls. A scrollable list inside an unconstrained CSS grid can still be clipped by a taller automatic row. Applying the desktop Hub constraints to the shared preview changed its separate layout.

## Consequences

Use Chromium for usable geometry, actual hit testing and keyboard access in dense states at the agreed fullscreen and shorter desktop heights. DOM existence, a bounding box, and jsdom do not establish reachability through clipped ancestors. [Browser cases](../../../../tests/e2e/hub-layout.spec.ts) · [Browser testing guide](../../../../docs/testing.md#playwright)
