# Agent Note: Composable Hub and one native window

Status: implemented

## Problem

A large Hub component mixed presentation, stores and platform integration. Duplicated tokens drifted, and PiP required a second webview and a cross-window bridge to project a session it did not own.

## Decision

Use root DESIGN as the sole design-token source. Tailwind maps its frontmatter and PostCSS reloads changes as a dependency, including CSS variable inputs in the configuration hash. The Hub container composes headless state and services with presentation components through props and callbacks. The native shell declares only `main`; the tray and single-instance handler restore it. PiP commands, positioning, on-top control, pill state and cross-window bridge were removed. [Runtime map](../../../../docs/architecture.md) · [Window contract](../../../../docs/specs/widget-pip.md) · [Design](../../../../DESIGN.md)

This decision replaces the window modes in the [original stack decision](2026-10-20-tauri-headless-runtime.md) and the PiP clauses in the [background session decision](2026-10-30-background-session-navigation.md). The [planning foundation](../feature/2026-10-22-categories-and-goal-attribution.md) still governs category and goal attribution; only its earlier visual identity was replaced here. The [earlier visual foundation](../../archived/feature/2026-10-22-analog-brutalism-planning-foundation.md) preserves that presentation as history. The [local SQLite architecture](2026-10-20-local-sqlite-and-session-boundaries.md) still governs persistence and the session lifecycle; the blur-to-widget behavior is retired. [Modal lifecycle](../bug-fix/2026-10-28-guard-modal-initialization-and-preserve-explicit-edits.md), [target binding](../feature/2026-10-31-bind-focus-block-to-selected-goal.md), and [solid themed progress](../feature/2026-10-31-solid-themed-goal-progress.md) remain applicable.

The [minimized focus widget decision](../feature/2026-12-05-minimized-focus-widget.md) extends the native surface policy with Win32 taskbar children. The single webview and shared session remain the application boundary.

The focus-screen removal supersedes navigation between the Hub and concentration inside `main`. The headless session, composable Hub, native restore behavior, and one webview still govern the app. [Focus-screen removal](../simplification/2026-12-14-remove-standalone-focus-screen.md)

## Alternatives considered

Resizing the main window caused layout and keyboard-focus problems. A [separate PiP window](../../archived/architecture/2026-10-27-secondary-pip-and-window-sync.md) avoided resizing but needed IPC and duplicated presentation. The [minimalist overlay](../../archived/simplification/2026-10-28-minimal-pip-card.md) reduced controls without removing the synchronization cost. Coexistence kept the overlay visible while planning, an affordance given up with the move to one window.

## Consequences

One session persists across Hub navigation and minimization without a second webview. Components can mount with supplied state during tests and in the development preview. The Hub's cycle allocation meter derives its value from planned durations and the existing daily balance. The [product direction](../../../../PRODUCT.md#future-work) tracks the deferred planning-dialog decomposition.
