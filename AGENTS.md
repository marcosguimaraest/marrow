# Marrow contributor instructions

Marrow is a Windows focus timer and time ledger built with Tauri 2, Vite, Svelte 5, and TypeScript. Use the [README](README.md#setup) for setup and [PRODUCT.md](PRODUCT.md) for product direction.

## Before changing behavior

- Read the [runtime map](docs/architecture.md) and the [affected domain specs](docs/architecture.md#domain-contracts) before changing domain behavior. For timer changes, read both the [timer](docs/specs/timer.md) and [session](docs/specs/sessions.md) contracts.
- Research the mechanism and any accepted decisions in [Agent Notes](.agents/notes/README.md), starting with implemented and proposed notes. Get explicit owner approval before reversing an accepted decision.
- For any documentation edit, including root files such as `README.md`, `PRODUCT.md`, `DESIGN.md`, and this file, follow [docs/AGENTS.md](docs/AGENTS.md).

## Owner approval

- For consequential work, such as a feature, a nontrivial refactor, or a change to a shared contract, schema, or persistence boundary, write a proposal under `.agents/notes/proposed/`. Include the objective, affected files, contract or schema changes, alternatives, and a testable checklist. Get explicit approval from the human owner before implementation.
- Follow the [Agent Notes format and lifecycle](.agents/notes/README.md#paths-and-lifecycle). Implement and verify the approved steps, then update affected current references and keep lasting rationale in an implemented note. [Planning and handoff](docs/AGENTS.md#planning-and-handoff)

## Design and code review

- Read the [UI styleguide](docs/STYLEGUIDE.md) before the first concept or any UI interaction change, including work that starts with a sketch or mockup. Apply its relevant topic guides to visual and interaction choices. Use the tokens from root [DESIGN.md](DESIGN.md). A copy edit in an existing view only brings the copy into scope. Get explicit owner approval before a design departure.
- For visible work, review token and component choices in code and inspect the affected viewport and state in a real browser or the desktop app. Record the rendering and interaction evidence. [Rendered verification](docs/testing.md#playwright)
- Keep state, timers, and services headless and pass state and callbacks to composable presentation components. Use the Tauri notification plugin for native Windows notifications. In Svelte 5 legacy modal forms, keep the open check, initialization, and both `wasOpen` assignments in one reactive block. [Code boundaries](docs/architecture.md#code-boundaries) · [Runtime environments](docs/architecture.md#runtime-environments) · [Modal lifecycle](docs/specs/hub.md#planning-and-dialogs)
- Name new modules for their responsibility. Use kebab-case for TypeScript files and PascalCase for Svelte components. Put tests under `tests/` and group source-owned Vitest suites by the source area they exercise. Keep matching stems, such as `tests/domain/timer-engine.test.ts` and `tests/components/ExpandedHubView.test.ts`. Use code comments to explain rationale or constraints. [Suite layout](docs/testing.md#suite-layout)
- Review the diff against the agreed scope, affected contracts, and the evidence for changed behavior.

## Verification

- Execute the affected behavior through its normal entry point for ordinary code changes. During iteration, select only tests that own the edited files or affected behavior. Write or strengthen a focused test first when a silent regression would be costly, verify the intended failure, then verify the fix. [Test selection](docs/testing.md#choose-the-smallest-proof) · [Real SQLite](docs/testing.md#real-sqlite)
- Use `pnpm check:changed` for scoped local checks. For ordinary prose, review the diff, resolve changed links and anchors, and verify changed factual claims against source. Every root `DESIGN.md` edit also requires `pnpm test tests/design-tokens.test.js`. Mixed changes combine the applicable checks. [Gate behavior and evidence](docs/testing.md#local-changed-file-checks)
