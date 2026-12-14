# Single-window behavior

The native app declares one webview window, `main`, and grants its native capabilities to that window. The single-window design retired picture-in-picture and moved the controls to the main window. PiP had required a second webview and cross-window state synchronization. Tauri, headless session state, and native notifications still govern the application. [Single-window decision](../../.agents/notes/implemented/architecture/2026-11-12-composable-hub-and-single-window.md) · [Original stack decision](../../.agents/notes/implemented/architecture/2026-10-20-tauri-headless-runtime.md)

## Navigation

- `main` hosts the Hub, which handles the active block and its controls. Development builds also offer a component catalog. [Hub](hub.md) · [App entry point](../../src/App.svelte)
- Losing focus or minimizing keeps the block alive. When the session ends, the shared flow refreshes the Hub and asks the window adapter to restore `main`. [Background session decision](../../.agents/notes/implemented/architecture/2026-10-30-background-session-navigation.md) · [Session lifecycle](sessions.md) · [Store composition](../../src/stores/index.ts)

## Native controls

- The tray offers **Abrir Marrow** and **Sair**. Left-clicking the tray icon, choosing **Abrir Marrow**, or launching a second instance unminimizes, shows, and focuses the existing `main` window. **Sair** exits the app.
- The window adapter unminimizes, shows, and focuses `main` on restore. It skips native commands in a browser. The Tauri notification adapter requests a Windows notification at timer expiry when permission is available. [Window configuration](../../src-tauri/tauri.conf.json) · [Capabilities](../../src-tauri/capabilities/default.json) · [Tray and single-instance handler](../../src-tauri/src/lib.rs) · [Window adapter](../../src/infra/tauri-window-adapter.ts) · [Notification adapter](../../src/infra/tauri-notification-adapter.ts)

## Taskbar widget

- At launch and while `main` is open or minimized, each eligible Windows taskbar shows the same focus state. The full-width tint leaves Windows input targets available. A widget appears where it fits in a verified free segment. The companion yields to hidden taskbars and fullscreen apps on the affected monitor. Activating a widget restores `main` if minimized and requests foreground focus. Hiding `main` or exiting Marrow clears the surfaces from all displays. [Visibility decision](../../.agents/notes/implemented/feature/2026-12-14-taskbar-widget-while-marrow-is-open.md) · [Native worker](../../src-tauri/src/taskbar/platform/mod.rs) · [Placement](../../src-tauri/src/taskbar/layout.rs)
- Running focus shows 🪿, the linked goal and its milestone when available, and remaining focus time. It uses the session mission if the goal cannot be resolved. Paused focus shows the elapsed time of the current pause, including after the timed alert. When idle, the widget shows 🪿 and **PRONTO**. [Widget projection](../../src/domain/taskbar-widget.ts) · [Taskbar publisher](../../src/stores/taskbar-widget-publisher.ts)
- Running and idle pulse in sync across displays. Their defaults are forest green and terracotta. Paused uses steady amber. Disabling Windows animation effects leaves the tint steady. Users can set and reset the running and idle colors independently under **AJUSTES**. Marrow saves them locally across restarts. [Native animation](../../src-tauri/src/taskbar/animation.rs) · [Color preferences](../../src/domain/taskbar-widget-preferences.ts) · [Focus setup](../../src/components/hub/FocusSetup.svelte)

Earlier PiP behavior is recorded in the [secondary window decision](../../.agents/notes/archived/architecture/2026-10-27-secondary-pip-and-window-sync.md), the [PiP presentation decision](../../.agents/notes/archived/simplification/2026-10-28-minimal-pip-card.md), and the [PiP coexistence record](../../.agents/notes/archived/architecture/2026-10-30-hub-and-pip-coexistence.md).
