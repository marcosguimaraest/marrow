# Agent Note: Marrow UI styleguide

Status: implemented

## Problem

Marrow's root design document defines tokens and the visual identity. Contributors needed a starting point for applying those choices to components, interactions, and short windows. The owner reported that the Hub's active-focus card was cut off on a 1366×768 monitor. In a Chromium viewport of the same size in CSS pixels, a short mission with the drawer closed clipped about 29 pixels from the card and 16 from each action before any scrolling. The existing browser test passed because it allows the center to scroll to reveal actions. [Hub scroll contract](../../../../docs/specs/hub.md#fullscreen-frame-and-scroll-regions) · [Hub layout test](../../../../tests/e2e/hub-layout.spec.ts)

## Decision

The [UI styleguide](../../../../docs/STYLEGUIDE.md) is the starting point for visual and interaction work. Following Orca's documentation structure, it links to topic guides for token roles, component selection, layout, keyboard behavior, and rendered review. Root `DESIGN.md` remains the sole source of token values used by Tailwind and PostCSS. The owner approved the written documentation proposal on 2026-12-14. [Orca styleguide](https://github.com/stablyai/orca/blob/main/docs/STYLEGUIDE.md) · [Contributor instructions](../../../../AGENTS.md#design-and-code-review) · [Document owners](../../../../docs/AGENTS.md#document-owners) · [Design tokens](../../../../DESIGN.md) · [Token pipeline decision](../architecture/2026-11-12-composable-hub-and-single-window.md)

## Alternatives considered

- A single expanded `DESIGN.md` would put contributor guidance beside the build input and make readers search one long file for the rules that apply.
- A Hub-specific note would document the clipping and leave shared token roles, component choices, and interaction guidance scattered.
- A reachability check that scrolls to each control would miss cases where the primary task and its actions should fit together at the initial scroll position.

## Consequences

The layout guide defines reflow and makes the active Hub at 1366×768 a first-render acceptance example. It records the known Chromium clipping and requires full visibility before scroll or focus, followed by pointer and keyboard verification. The reachability test still covers center overflow. Native Windows webview fit is unverified, and correcting the Hub layout is a separate change. [Layout example](../../../../docs/styleguide/layout.md#active-hub-acceptance-example) · [Rendered review](../../../../docs/styleguide/interaction-and-review.md#rendered-review)

Chromium review at 1366×768 exercised the development catalog and the existing active-summary reachability case with synthetic data. Review also checked the goal dialog's focus and retry behavior and identified three existing visual differences now called out in the guides: small-text contrast on the Terracota fill, the projecting interruption stamp, and button translation with reduced motion. [Visual foundations](../../../../docs/styleguide/foundations.md) · [Component patterns](../../../../docs/styleguide/components.md)
