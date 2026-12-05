# Single-window behavior

The native app declares one webview window, `main`, and grants its native capabilities to that window. The single-window design retired picture-in-picture and moved the controls to the main window. PiP had required a second webview and cross-window state synchronization. Tauri, headless session state, and native notifications still govern the application. [Single-window decision](../../.agents/notes/implemented/architecture/2026-11-12-composable-hub-and-single-window.md) · [Original stack decision](../../.agents/notes/implemented/architecture/2026-10-20-tauri-headless-runtime.md)

## Navigation

- `windowStore` switches `main` between `HUB` and `ACTIVE_SESSION`. Starting a block, pausing or resuming from the clock, and recovering a same-day interruption from **HISTÓRICO** stay in the Hub. **VOLTAR AO FOCO** opens concentration for the current block.
- Both views use the same store and session service. The [background session decision](../../.agents/notes/implemented/architecture/2026-10-30-background-session-navigation.md) explains this lifetime. Returning to the Hub, losing focus, or minimizing keeps the block alive. When the session ends, the shared flow returns to the Hub and asks the window adapter to restore `main`. [Hub](hub.md) · [Session lifecycle](sessions.md) · [Window store](../../src/stores/window-store.ts)

## Native controls

- The tray offers **Abrir Marrow** and **Sair**. Left-clicking the tray icon, choosing **Abrir Marrow**, or launching a second instance unminimizes, shows, and focuses the existing `main` window. **Sair** exits the app.
- The window adapter handles restoring and minimizing `main` from the frontend. The same view navigation works in a browser, where these native calls are skipped. The Tauri notification adapter requests a Windows notification at timer expiry when permission is available. [Window configuration](../../src-tauri/tauri.conf.json) · [Capabilities](../../src-tauri/capabilities/default.json) · [Tray and single-instance handler](../../src-tauri/src/lib.rs) · [Window adapter](../../src/infra/tauri-window-adapter.ts) · [Notification adapter](../../src/infra/tauri-notification-adapter.ts)

Earlier PiP behavior is recorded in the [secondary window decision](../../.agents/notes/archived/architecture/2026-10-27-secondary-pip-and-window-sync.md), the [PiP presentation decision](../../.agents/notes/archived/simplification/2026-10-28-minimal-pip-card.md), and the [PiP coexistence record](../../.agents/notes/archived/architecture/2026-10-30-hub-and-pip-coexistence.md).
