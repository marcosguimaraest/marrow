# Marrow architecture

Marrow runs a Vite, Svelte 5, and TypeScript interface inside a Tauri 2 shell on Windows. One webview window named `main` hosts the Hub and the concentration view. The native shell also renders a companion on eligible Windows taskbars while `main` is open or minimized. [Window and taskbar contract](specs/widget-pip.md)

## Startup and focus flow

1. The Rust entry point launches the Tauri shell. Its configuration declares `main` and preloads `sqlite:marrow.db`. The shell registers the SQL, notification, and single-instance plugins and sets up the tray. Left-clicking the tray icon, choosing **Abrir Marrow**, or launching a second instance restores and focuses `main`. [Rust entry point](../src-tauri/src/main.rs) · [Tauri configuration](../src-tauri/tauri.conf.json) · [Tauri shell](../src-tauri/src/lib.rs) · [Window contract](specs/widget-pip.md)
2. The frontend entry point mounts `App.svelte`. The app renders the Hub or the concentration view according to `windowStore`. The store composition root builds one session service with repositories, audio, notification, and window adapters that outlive either view. [Frontend entry point](../src/main.ts) · [App](../src/App.svelte) · [Store composition](../src/stores/index.ts)
3. The Hub starts a block from its main action or clock. The session store delegates to `SessionService`, which saves the initial record before starting `TimerEngine`. The service publishes live timer state through the store. Starting, pausing or resuming via the Hub clock, and recovering an interrupted block from **HISTÓRICO** all stay in the Hub. **VOLTAR AO FOCO** opens concentration for the same block. [Hub entry point](../src/components/ExpandedHubView.svelte) · [Session store](../src/stores/session-store.ts) · [Session service](../src/services/session-service.ts) · [Timer engine](../src/domain/timer-engine.ts)
4. When the timer expires, the service persists completion, plays the completion sound, and requests a notification. Its completion callback refreshes daily statistics, goals, and milestones and returns the app to the Hub. Sealing or interrupting a block early uses the session store's end callback for the same refresh and navigation. [Session repository](../src/infra/sqlite-session-repository.ts) · [Notification adapter](../src/infra/tauri-notification-adapter.ts) · [Store composition](../src/stores/index.ts)

## Runtime environments

| Boundary | Windows desktop | Browser development |
| --- | --- | --- |
| Records | Repositories use local SQLite through the Tauri SQL plugin. | The session repository uses `localStorage` with an in-memory fallback. Categories, goals, and milestones use in-memory state. |
| Notifications | The adapter uses the native Tauri notification plugin when permission is granted. | The adapter can use the browser Notification API when available and permitted. |
| Window controls | The window adapter restores or minimizes `main`. Rust handles tray and single-instance events. | View changes still work and native window commands are skipped. |
| Taskbar | A Rust worker draws and maintains the native taskbar surfaces. A headless publisher sends the current focus details and local color preferences through the Tauri adapter. | Native taskbar calls are skipped. |

[Record repositories](../src/infra/) · [Native permissions](../src-tauri/capabilities/default.json) · [Window adapter](../src/infra/tauri-window-adapter.ts)

Application records stay on the device. The shared stylesheet requests Clash Display from Fontshare and Plus Jakarta Sans, JetBrains Mono, and Material Symbols Outlined from Google Fonts. [App stylesheet](../src/app.css)

## Code boundaries

- `ExpandedHubView` connects stores, services, actions, modals, and keyboard shortcuts. Hub components receive state and callbacks through props. The presentation components can render without initializing global stores or native adapters. [Hub components](../src/components/hub/) · [Hub contract](specs/hub.md)
- Domain functions and the timer engine live in `src/domain/`. `SessionService` owns the session lifecycle through repository, audio, and notification interfaces. Web Audio synthesizes cues without bundled audio assets. The stores project service state for the UI and coordinate refreshes. [Domain](../src/domain/) · [Session service](../src/services/session-service.ts) · [Stores](../src/stores/)
- The taskbar publisher reads the shared session and planning state. The native worker owns taskbar discovery, placement, animation, and restoration of `main` when a widget is activated. [Taskbar publisher](../src/stores/taskbar-widget-publisher.ts) · [Tauri adapter](../src/infra/tauri-taskbar-widget-adapter.ts) · [Native worker](../src-tauri/src/taskbar/platform/mod.rs)
- Repositories and native adapters live in `src/infra/`. SQLite table and trigger definitions live with repository code. Migrations add missing columns before creating dependent indexes. Failed initialization clears the cached database promise so a later call can retry. [SQLite definitions](../src/infra/sqlite-schema.ts) · [SQL permissions decision](../.agents/notes/implemented/architecture/2026-10-20-tauri-sql-write-capability.md) · [Migration order decision](../.agents/notes/implemented/bug-fix/2026-10-27-order-sqlite-migrations-before-indexes.md)
- Root `DESIGN.md` governs Neo-Brutalism Pure. Tailwind maps its YAML frontmatter to utilities and CSS variables. PostCSS declares the design file as a dependency and rereads it on rebuild. CSS-only variables also contribute to the Tailwind configuration hash. [Design system](../DESIGN.md) · [Tailwind config](../tailwind.config.js) · [PostCSS config](../postcss.config.js) · [Hub and single-window decision](../.agents/notes/implemented/architecture/2026-11-12-composable-hub-and-single-window.md)

## Repository layout

Application code lives in `src/` and the native shell lives in `src-tauri/`. The testing guide maps the suites and tools under `tests/`. The package index lists repository-owned tools under `packages/`. [Suite layout](testing.md#suite-layout) · [Package index](../packages/README.md)

## Domain contracts

Read the specs for the behavior you are changing. Types, SQL, test expectations, and fixtures live in code.

| Area | Specification | Main implementation |
| --- | --- | --- |
| View navigation, tray, and taskbar widget | [Single window](specs/widget-pip.md) | [Window store](../src/stores/window-store.ts) and [Tauri shell](../src-tauri/src/lib.rs) |
| Planning, accessibility, and contained scrolling | [Hub](specs/hub.md) | [Hub container](../src/components/ExpandedHubView.svelte) |
| Countdown and technical pauses | [Timer](specs/timer.md) | [Timer engine](../src/domain/timer-engine.ts) and [session service](../src/services/session-service.ts) |
| Session history, local-day partitions, and completion | [Sessions](specs/sessions.md) | [Session repository](../src/infra/sqlite-session-repository.ts) and [daily statistics store](../src/stores/daily-stats-store.ts) |
| Category lifecycle and history | [Categories](specs/categories.md) | [Category repository](../src/infra/sqlite-category-repository.ts) |
| Goal recurrence, attribution, and completion | [Goals](specs/goals.md) | [Goal domain](../src/domain/goal.ts) and [goal repository](../src/infra/sqlite-goal-repository.ts) |
| Milestone progress and lifecycle cascades | [Milestones](specs/milestones.md) | [Milestone domain](../src/domain/milestone.ts) and [milestone repository](../src/infra/sqlite-milestone-repository.ts) |

For the rationale behind these boundaries, see the [implemented Agent Notes](../.agents/notes/implemented/). For editing and verification, see the [documentation guide](AGENTS.md) and [testing guide](testing.md).
