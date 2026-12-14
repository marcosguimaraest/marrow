# Marrow

Marrow is a personal focus timer and time ledger for Windows. Plan focus blocks around categories, goals, and milestones, then see how much time you recorded today.

## What ships

- Start a focus block with **INICIAR FOCO** or the Hub clock. Use the clock to pause indefinitely or resume, and use **PAUSA TEMPORIZADA** for a 5-, 10-, or 15-minute pause. Complete or interrupt the block from the active summary. [Hub](docs/specs/hub.md) · [Timer](docs/specs/timer.md) · [Window behavior](docs/specs/widget-pip.md)
- Marrow shows the 🪿 focus widget and synchronized tint on eligible Windows taskbars at launch and while minimized. Select a widget to bring Marrow forward, or use **AJUSTES** to customize the running and idle pulse colors. [Taskbar widget](docs/specs/widget-pip.md#taskbar-widget)
- Organize focus with work categories, recurring or one-day goals, and multi-day cycle goals. Use goals on their own or link them to milestones. Choosing a goal as the focus target sets the category and block length. [Goals](docs/specs/goals.md) · [Milestones](docs/specs/milestones.md) · [Categories](docs/specs/categories.md)
- Review focus by category and recover an interrupted block from **HISTÓRICO** on the same local day. Marrow saves focus records to SQLite on the desktop and requests a Windows notification when a timer expires. The interface requests fonts and icons from Fontshare and Google Fonts. [Sessions and local storage](docs/specs/sessions.md) · [Architecture](docs/architecture.md)

## Install on Windows

When a release is published, open it on GitHub and download the Windows x64 NSIS installer (`.exe`) under **Assets**. Run the installer and launch Marrow. The installer is unsigned. [Marrow releases](https://github.com/marcosguimaraest/marrow/releases)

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

## Contributor verification and delivery

GitHub Actions runs scoped and full checks on pull requests to `main` and full checks on pushes to `main`. Find job output in the **CI** workflow run. [GitHub Actions checks](docs/testing.md#github-actions)

### Build an installer

Use **Actions** → **Release** → **Run workflow** and select the branch to build. Leave **Create release draft** unchecked. Open the successful run and download the Windows x64 NSIS installer from **Artifacts**. [Release workflow](.github/workflows/release.yml) · [Manual workflow runs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [Download artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)

To build the same installer locally on Windows, install dependencies with `pnpm install --frozen-lockfile` and run the packaging command.

```sh
node node_modules/@tauri-apps/cli/tauri.js build --target x86_64-pc-windows-msvc --bundles nsis --no-sign -- --locked
```

### Prepare a release

Commit the release version to `main` in `package.json`, `src-tauri/tauri.conf.json`, and the Marrow package in `src-tauri/Cargo.toml`. Use matching numeric `MAJOR.MINOR.PATCH` versions without leading zeroes.

As the repository owner, open **Actions** → **Release** → **Run workflow**, select `main`, and check **Create release draft**. The workflow validates the version, runs the full checks, and builds the installer from the commit selected at dispatch. It then creates the `vMAJOR.MINOR.PATCH` tag at that commit and attaches the installer to a draft GitHub Release. A rerun can reuse the tag at the same commit. A tag pointing to a different commit stops the run. [CI workflow](.github/workflows/ci.yml) · [Release workflow](.github/workflows/release.yml)

The owner downloads the installer attached to the draft and checks that Marrow installs, launches, and uninstalls on Windows x64. Record the smoke result before publishing the draft. [Windows smoke](docs/testing.md#windows-smoke)

## Contributor references

- [Product direction](PRODUCT.md)
- [Runtime map and domain specs](docs/architecture.md)
- [Repository packages](packages/README.md)
- [Design system](DESIGN.md)
- [Agent Notes](.agents/notes/README.md)
- [Repository workflow](AGENTS.md)
- [Documentation guide](docs/AGENTS.md)
- [Testing guide](docs/testing.md)
