# Agent Note: Remove the standalone focus screen

Status: implemented

## Problem

The concentration screen duplicated the Hub clock, completion, and interruption controls. It was also the only place to start a timed pause or add a custom interruption note, so deleting it outright would have removed those capabilities.

## Decision

The Hub is the single production view. Its footer starts a block when ready and opens **PAUSA TEMPORIZADA** while a block is running. The timed-pause panel offers the existing 5-, 10-, and 15-minute presets. The interruption confirmation accepts the optional reason. The clock handles indefinite pauses and resumption. Unmodified Space outside interactive elements starts a block only when ready. [Hub contract](../../../../docs/specs/hub.md#focus-and-navigation) · [Timer contract](../../../../docs/specs/timer.md) · [Session contract](../../../../docs/specs/sessions.md#lifecycle)

This decision supersedes the two-view navigation clauses of the background-session and single-window decisions. The session service still owns the timer and persistence, and the shared end flow refreshes the ledger and planning data before invoking the native window adapter. Sessions retain their storage format and local-day partition. [Background session](../architecture/2026-10-30-background-session-navigation.md) · [Single window](../architecture/2026-11-12-composable-hub-and-single-window.md) · [Store composition](../../../../src/stores/index.ts)

## Alternatives considered

Deleting the timed-pause controls and interruption reason along with the view would remove existing session behavior. Putting the pause presets inline in the active summary would make them visible at once and add height to the short-window layout. A Hub panel preserves the presets and leaves room for the clock and session actions.

## Consequences

The panel is tied to its opening session and closes as soon as the countdown reaches zero, even while completion persistence is pending. Dismissal restores the footer trigger. Selecting a preset or reaching zero moves focus to the clock. The development component catalog retains its own route. [Hub integration tests](../../../../tests/components/ExpandedHubView.test.ts) · [App tests](../../../../tests/App.test.ts)

Chromium verification at 1366 × 768 used a short mission with the drawer closed. It exercised the footer by pointer, the panel by keyboard, and confirmed that the running and paused clocks and full summary fit with the center at scroll position zero. The compact clock size applies during active blocks at short desktop heights to make room for the pause readout. [Browser cases](../../../../tests/e2e/hub-layout.spec.ts) · [Layout guide](../../../../docs/styleguide/layout.md#active-hub-acceptance-example)

The Bombadil runs reached 29 of 29 interrupted-session, 6 of 6 session-expiry, and 68 of 68 hub-dense checkpoints with zero violations. A run-local DNS override let Chromium proceed when the Fontshare host was unreachable. [Session spec](../../../../tests/bombadil/specs/session.ts) · [Hub spec](../../../../tests/bombadil/specs/hub.ts)

The Windows 11 build 26300 smoke test used an isolated SQLite store and a 1366 × 810 WebView2 viewport at 100% scaling. A recovered session expired while the window was minimized. The adapter restored and focused the window, the completed record showed 300 seconds of focus in SQLite and the refreshed ledger, and Windows recorded one completion notification for the test session. [Desktop smoke procedure](../../../../docs/testing.md#windows-smoke)
