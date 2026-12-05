# Marrow

Marrow is a personal focus timer and time ledger for Windows. Plan focus blocks around categories, goals, and milestones, then see how much time you recorded today.

## What ships

- Start a focus block with **INICIAR FOCO** or the Hub clock. The clock pauses and resumes focus in the Hub. **VOLTAR AO FOCO** opens the concentration view, which also offers timed pauses. Both views control the same session. [Hub](docs/specs/hub.md) · [Timer](docs/specs/timer.md) · [Window behavior](docs/specs/widget-pip.md)
- Organize focus with work categories, recurring or one-day goals, and multi-day cycle goals. Use goals on their own or link them to milestones. Choosing a goal as the focus target sets the category and block length. [Goals](docs/specs/goals.md) · [Milestones](docs/specs/milestones.md) · [Categories](docs/specs/categories.md)
- Review focus by category and recover an interrupted block from **HISTÓRICO** on the same local day. Marrow saves focus records to SQLite on the desktop and requests a Windows notification when a timer expires. The interface requests fonts and icons from Fontshare and Google Fonts. [Sessions and local storage](docs/specs/sessions.md) · [Architecture](docs/architecture.md)

## Setup

### Prerequisites

- Node.js 22.22.2 or later in 22.x, 24.15.0 or later in 24.x, or 26.0.0 and later, plus pnpm. The ranges come from the locked jsdom version. The SQLite regression tests use Node's built-in `node:sqlite` API. [Dependency lockfile](pnpm-lock.yaml) · [SQLite atomicity tests](tests/infra/goal-completion-atomicity.test.ts)
- For the Windows desktop app, install Rust and Cargo with the MSVC toolchain, Microsoft C++ Build Tools, and Microsoft Edge WebView2. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/#windows)

### Run locally

```sh
git clone https://github.com/marcosguimaraest/marrow.git
cd marrow
pnpm install
pnpm tauri dev
```

Run `pnpm dev` for the browser version. Its session storage and platform integrations differ from the desktop app. Build the frontend with `pnpm build` or the Windows app with `pnpm tauri build`. [Runtime environments](docs/architecture.md#runtime-environments)

## Contributor references

- [Product direction](PRODUCT.md)
- [Runtime map and domain specs](docs/architecture.md)
- [Repository packages](packages/README.md)
- [Design system](DESIGN.md)
- [Agent Notes](.agents/notes/README.md)
- [Repository workflow](AGENTS.md)
- [Documentation guide](docs/AGENTS.md)
- [Testing guide](docs/testing.md)
