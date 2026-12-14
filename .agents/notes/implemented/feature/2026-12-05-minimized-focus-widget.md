# Agent Note: Minimized focus widget

Status: implemented

## Problem

Minimizing Marrow keeps a focus block running. The user needed a way to see the goal, milestone, and timer without opening Marrow, and to distinguish a running block from a paused or idle one at a glance. The Windows Widgets entry informed the placement. [Windows taskbar customization](https://support.microsoft.com/en-us/windows/experience/personalization/customize-the-taskbar-in-windows)

## Decision

Marrow renders an input-transparent tint and a separate clickable 🪿 widget on each eligible Explorer taskbar. A single native clock synchronizes the tint across displays. Running and idle have independent local color preferences, and a paused block uses steady amber. The renderer borrows the Hub Meta card's goal, milestone badge, and timer hierarchy. [Current widget contract](../../../../docs/specs/widget-pip.md#taskbar-widget) · [Meta card](../../../../src/components/hub/GoalCard.svelte) · [Native worker](../../../../src-tauri/src/taskbar/platform/mod.rs)

A headless publisher projects the existing session and planning state into the native widget. The widget surfaces use Win32 child windows, and `main` remains the sole Tauri webview. The owner approved this limited extension of the [single-window decision](../architecture/2026-11-12-composable-hub-and-single-window.md) and requested all-monitor coverage on 2026-12-06. [Publisher](../../../../src/stores/taskbar-widget-publisher.ts) · [Runtime map](../../../../docs/architecture.md)

The [open-window visibility decision](2026-12-14-taskbar-widget-while-marrow-is-open.md) governs when the widget appears and what happens on restore. The layered windows, shared native clock, and verified placement remain part of the widget design.

## Alternatives considered

- A third-party Windows Widgets Board card needs the user to open the board to see its content. A tray icon can animate, but its tooltip only displays the goal on demand. [Microsoft Widgets overview](https://learn.microsoft.com/windows/apps/design/widgets/) · [RunCat365 source](https://github.com/runcat-dev/RunCat365/blob/180608e62b821b862e22740787f1f422eda0927c/RunCat365/ContextMenuManager.cs#L446-L472)
- A separate top-level preview was quick to position, but Explorer covered it during a stacking change. A layered child window follows its taskbar parent. BatteryHub's taskbar strip and ElevenClock's fullscreen behavior informed the experiments. [BatteryHub source](https://github.com/ferloom/Wireless-Device-Battery-Monitor/blob/fd6f057f49ccad6da761478d9e71db99850c791d/src/bin/taskbar.rs#L8386-L8455) · [ElevenClock visibility](https://github.com/marticliment/ElevenClock/blob/f967218e95b6f3c15e26f840e6090a6720528e39/elevenclock/__init__.py#L1219-L1253) · [Win32 window stacking](https://learn.microsoft.com/en-us/windows/win32/winmsg/window-features#z-order)

## Consequences

Explorer can rearrange or recreate taskbar windows. Marrow validates taskbar identity and available space before placing a widget, keeps its tint and card in the correct sibling order, and recreates layered resources when Windows reports a color-depth change. The tint can still appear on an eligible taskbar when the widget does not fit. [Discovery](../../../../src-tauri/src/taskbar/platform/discovery.rs) · [Surface lifecycle](../../../../src-tauri/src/taskbar/platform/surface.rs)

The original minimized-only smoke run rendered all three states on Windows 11 build 26300 at 100% scaling on 1920 × 1080 and 1366 × 768 displays. Captured pixels changed at the left, center, and right of both bars during running and idle, and stayed stable while paused. Hit-tested clicks on either display restored Marrow and cleared both bars under that visibility rule. UI Automation exposed the paused state, goal, milestone, and elapsed time on both displays and invoked the restore action. The live app recovered from 16 forced sibling restacks and rebuilt both monitors' layers after a simulated display-depth notification. Live mixed DPI, physical depth changes, Explorer restart, auto-hide, and fullscreen transitions were outside that smoke run. [Windows smoke procedure](../../../../docs/testing.md#windows-smoke) · [Native regression tests](../../../../src-tauri/src/taskbar/platform/mod.rs) · [Publisher tests](../../../../tests/stores/taskbar-widget-publisher.test.ts)
