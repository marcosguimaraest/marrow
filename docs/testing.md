# Testing Marrow

Run commands from the repository root after installing dependencies. Use the supported Node version and platform setup in the README. [Prerequisites](../README.md#prerequisites) · [Package scripts](../package.json)

## Suite layout

Application suites and fixtures live under [`tests/`](../tests/).

| Location | Contents |
| --- | --- |
| `tests/` and its source-area directories | Vitest suites. Put a source-owned suite in the directory that mirrors its source area and keep the matching stem. For example, `src/domain/timer-engine.ts` maps to `tests/domain/timer-engine.test.ts`. Run `pnpm test` for the full Vitest suite. |
| [`tests/e2e/`](../tests/e2e/) | Playwright specs, fixtures, and configuration. Run `pnpm test:e2e` for the full Playwright suite. |
| [`tests/bombadil/`](../tests/bombadil/) | Bombadil specs, browser fixtures and observation code, and runner tests. The runner and WSL server live in [`packages/bombadil/`](../packages/bombadil/README.md). |
| [`tests/tools/`](../tests/tools/) | The changed-file gate and its routing tests. Run the gate with `pnpm check:changed`. |

## Choose the smallest proof

Read the affected domain spec and exercise the changed behavior through its normal entry point. For an ordinary code change, run the existing test that owns the behavior or reproduce the affected flow directly. Keep iterative runs to the affected files and behavior. For a visible change, review the token and component choices in code and inspect the affected viewport and state in a real browser or the desktop app. Record the steps, expected result and observed result, including a screenshot or rendered measurements where they establish the claim. [Runtime map and domain specs](architecture.md) · [Design system](../DESIGN.md)

Write or strengthen a focused regression test first when a silent failure would be costly, such as data loss, a partial write, a timer or session lifecycle regression, or a local gate that could miss a required check. Run it before the fix and confirm it fails for the intended reason. Run it again after the fix. Keep the durable assertion at the lowest layer that owns the invariant. Use fixed expected values derived from the contract and drive a normal entry point. Assert observable results such as state, saved rows or rendered output. Recomputing the expectation with the production code or letting a mock supply the result leaves the invariant untested.

| Change | Focused proof |
| --- | --- |
| Timer or domain rule | Run the owning Vitest file. `pnpm test tests/domain/timer-engine.test.ts` uses fake time to verify ticks, pause, resume and completion through `TimerEngine`. A timer change can also affect the session lifecycle. [Timer contract](specs/timer.md) · [Sessions contract](specs/sessions.md) · [Timer tests](../tests/domain/timer-engine.test.ts) |
| Service, store or component wiring | `pnpm test tests/services/session-service.test.ts` covers session orchestration. `pnpm test tests/stores/session-store.test.ts` drives the real service through the store. `pnpm test tests/components/ExpandedHubView.test.ts` mounts the Hub with real stores and in-memory repositories, drives its controls, and checks the resulting UI and state. Use jsdom for this wiring. Use a rendered browser or app for geometry, overflow and scroll evidence. [Vitest configuration](../vite.config.ts) · [Service tests](../tests/services/session-service.test.ts) · [Store tests](../tests/stores/session-store.test.ts) · [Hub integration tests](../tests/components/ExpandedHubView.test.ts) |
| SQL, migration, transaction or concurrency | Run `pnpm test tests/infra/goal-completion-atomicity.test.ts` for real SQLite goal and milestone regressions. Select the owning repository tests for other persistence changes. [Atomicity tests](../tests/infra/goal-completion-atomicity.test.ts) · [SQLite schema](../src/infra/sqlite-schema.ts) |
| Layout, focus, scrolling or a specific browser interaction | Run the matching Playwright case and inspect the affected state. See [Playwright](#playwright) below. |
| Invariant across a sequence of UI actions | Run the matching Bombadil spec and fixture. See [Bombadil](#bombadil) below. |
| Native integration or physical input | Reproduce the affected flow on Windows with `pnpm tauri dev`. See [Windows smoke](#windows-smoke) below. |
| Tokens, types or builds | Run `pnpm test tests/design-tokens.test.js` for root `DESIGN.md` and its token pipeline. Run `pnpm check` for affected TypeScript or Svelte contracts, `pnpm build` for frontend build or bundling changes, and `pnpm tauri build` when the Windows production bundle is the affected deliverable. [Token tests](../tests/design-tokens.test.js) · [Tailwind mapping](../tailwind.config.js) · [PostCSS integration](../postcss.config.js) · [Package scripts](../package.json) · [Tauri configuration](../src-tauri/tauri.conf.json) |

### Real SQLite

Exercise repository methods against the production schema and SQL using `node:sqlite`. For a race, open two connections to the same temporary database file, overlap the requests and assert the final parent and child rows. For rollback, force a child write to fail inside SQLite and verify the original status, completion marks and parent metadata survived. Remove the fault and verify the retry commits the complete update. The milestone suite uses separate cases for competing file-backed connections and for an in-memory SQLite database with a `RAISE(ABORT, ...)` trigger. An adapter rejection before SQL runs can prove error handling. The actual database error establishes statement atomicity. [Atomicity tests](../tests/infra/goal-completion-atomicity.test.ts) · [Milestone contract](specs/milestones.md)

### Playwright

Use `pnpm dev` for an interactive check in the browser. For Playwright, install Chromium with `pnpm exec playwright install chromium` after installing the project dependencies. The focused case below sends a wheel gesture followed by Tab and checks that focus enters the planning list and stays visible. [Hub layout spec](../tests/e2e/hub-layout.spec.ts) · [Playwright configuration](../tests/e2e/playwright.config.ts)

```sh
pnpm test:e2e tests/e2e/hub-layout.spec.ts -g "Tab entering the planning list"
```

Finish edits before the evidence run so Vite reloads cannot disturb the interaction. Use a distinct free `MARROW_E2E_PORT` and a separate `--output` directory for concurrent runs. Setting the port makes Playwright start its own Vite server for the current checkout. With no port override, a local run outside CI can reuse the server on port `1420`. The PowerShell example below gives artifacts a unique directory outside the checkout. [Playwright configuration](../tests/e2e/playwright.config.ts) · [Playwright CLI options](https://playwright.dev/docs/test-cli)

```powershell
$env:MARROW_E2E_PORT = '1452'
$marrowE2eOutput = Join-Path ([IO.Path]::GetTempPath()) ('marrow-e2e-' + [guid]::NewGuid())
pnpm test:e2e tests/e2e/hub-layout.spec.ts -g "Tab entering the planning list" --output "$marrowE2eOutput"
```

For layout, verify that controls can actually receive input after scrolling inside the intended surface. A bounding box can include content clipped by an ancestor. When shared Hub layout changes, exercise the development preview separately. For animation, verify the browser creates the animation and advances its transform. Svelte scopes local keyframes and the declaration in the component stylesheet together. Check a paused animation's time and transform on the same element, then verify that both advance after resume. [Hub browser regressions](../tests/e2e/hub-layout.spec.ts) · [Clock component](../src/components/hub/KineticClockCluster.svelte)

#### Fixtures that access the running app's stores

Prefer UI actions for user flows. Reuse the Hub fixture helpers when a setup needs state that is awkward to create through the UI. In a fresh isolated development page, wait for the app to load. In the page context, use `performance.getEntriesByType('resource')`, keep entries whose parsed pathname is `/src/stores/index.ts`, and deduplicate their full URLs. Require exactly one URL and import it unchanged, including any Vite timestamp query. [Hub fixtures](../tests/e2e/helpers/hub-fixtures.ts)

A guessed path can instantiate a second store and browser fallback repository. If no URL appears, check that the app loaded and that resource timing is available. If several query variants appear after HMR, reload the isolated page and resolve the URL again, or inspect the actual import graph. Pair fixture state checks with visible DOM assertions. This lookup uses the development module graph. [Store composition](../src/stores/index.ts)

### Bombadil

`pnpm test:bombadil` runs the `smoke` spec with `interrupted-session` to check the exploration environment, harness observation and basic timer values. Run `pnpm test:bombadil:violation` to confirm the runner detects the intentional violation. For action-sequence properties, pick the spec and fixture that reach the transitions you need. Exercise controls through the UI and check settled transitions against the read-only observation snapshot. Use the documented WSL setup and matching browser variant, and retain the trace when reporting a failure or missing transition. [Package scripts](../package.json) · [Smoke spec](../tests/bombadil/specs/smoke.ts) · [Bombadil setup and commands](../packages/bombadil/README.md#domain-suites)

| Behavior | Spec and fixture |
| --- | --- |
| Hub start, timed and indefinite pauses, interruption with a note, history recovery, and early completion | `session` with `interrupted-session`. [Session spec](../tests/bombadil/specs/session.ts) |
| Natural expiry after recovery with the timed-pause panel open | `session` with `session-expiry`. [Session spec](../tests/bombadil/specs/session.ts) |
| Dense drawer and panel scrolling, shortcuts and modal focus | `hub` with `hub-dense`. [Hub spec](../tests/bombadil/specs/hub.ts) |
| Category, goal or milestone editing and related data invariants | `planning` with `planning-categories`, `planning-goals` or `planning-milestones` respectively. [Planning spec](../tests/bombadil/specs/planning.ts) |

Session runs use Headless Shell. Hub and planning runs use full Chrome for nested wheel input. Use Playwright for the real browser two-click sequence. [Bombadil domain runs](../packages/bombadil/README.md#domain-suites) · [Bombadil scope](../packages/bombadil/README.md#scope-and-limitations)

### Windows smoke

Playwright and Bombadil exercise browser adapters. Real SQLite tests verify SQL behavior through Node's engine. For Tauri plugin behavior and physical input, use Windows and the configured desktop app. After `pnpm tauri dev`, exercise the affected flow. Restore and focus `main` via the tray or a second launch, allow notifications and let a focus timer expire to see the Windows toast, or save a session and reopen the app to verify it survives through native SQLite. For physical inertia, use a Windows precision trackpad on the Hub planning list and check that a gesture settles at the expected card while nested scroll and keyboard focus follow the Hub contract. Record the Windows environment, input device where relevant and observed result. [Windows setup](../README.md#prerequisites) · [Runtime boundaries](architecture.md#runtime-environments) · [Tauri entry point](../src-tauri/src/lib.rs) · [Notification adapter](../src/infra/tauri-notification-adapter.ts) · [Hub contract](specs/hub.md)

For taskbar changes, show the Windows taskbar on both displays. Check the widget's text, timer, and tint in idle, running, and paused states with Marrow open and minimized. Compare the color at both ends and the center of each taskbar over a steady desktop background. Verify that taskbar controls still receive input and that activating a widget on either display brings Marrow forward. Check that the surfaces persist through restore and disappear on exit, and that fullscreen suppresses the companion on the affected display. Record the Windows build, display scales and tested recovery cases with the captures. [Taskbar contract](specs/widget-pip.md#taskbar-widget)

## Local changed-file checks

Run `pnpm check:changed` or `pnpm check:changed --base <ref>` from the repository root. On Windows the package invocation supplies `npm_execpath`, which lets the gate run child pnpm commands with Node and pass arguments directly without a command shell. The default compares staged, unstaged and nonignored untracked paths against `HEAD`. With `--base <ref>`, it also includes committed changes from the merge base of `<ref>` and `HEAD` through `HEAD`. Routes include deletions and both paths of a rename. The command reports the actual comparison base, selected checks and any focused evidence still due from the reviewer. [Package script](../package.json) · [Gate entry point](../tests/tools/check-changed.mjs)

| Changes | Expected result |
| --- | --- |
| Empty diff or only ignored new files | Report the base and that no checks were selected. |
| Ordinary Markdown | Check whitespace in tracked diffs and new text files. Review the diff, follow changed links and anchors, and verify changed factual claims against source. This route selects zero application tests, typechecks or builds. |
| Root `DESIGN.md` | Select `pnpm test tests/design-tokens.test.js` for prose, tokens, rename or removal. A missing canonical design file fails visibly. |
| Edited test or recognized code or shared input | Select the existing owning tests and `pnpm check` where the TypeScript or Svelte route warrants it. Report focused follow-up where automated ownership is uncertain or runtime evidence is still due. |
| Edited Playwright spec | Run the selected spec with a unique temporary `--output` directory. The gate requests a free loopback port through `MARROW_E2E_PORT` to start a dedicated Vite server. Check the printed port and output path when reporting isolation. If no port is shown, use the explicit isolation procedure in [Playwright](#playwright) for the evidence run. |
| Mixed changes | Combine routes. A README edit together with a root `DESIGN.md` edit selects the token test once. |

The command checks working-tree contents. If a staged path has different unstaged content, it names the path and exits nonzero until the mismatch is resolved. Invalid refs, a missing merge base, detected unmerged entries, missing selected inputs and failed checks also produce a nonzero exit. The gate covers a small set of explicit routes. A zero exit means the selected automated checks reported success or the diff selected none. Link and claim review, rendered evidence, and Windows or other direct execution still need a human review where the change calls for them.

## GitHub Actions

The **CI** workflow runs on Windows for pull requests to `main` and pushes to `main`. A pull request runs both jobs against GitHub's merge commit for the event. A push to `main` runs **Full checks** against the pushed commit. [CI workflow](../.github/workflows/ci.yml)

- **Scoped gate** runs `pnpm check:changed --base <sha>` with the pull request event's base SHA. The step log shows the comparison base, selected checks, and any manual evidence due. [Changed-file checks](#local-changed-file-checks)
- **Full checks** runs `pnpm check`, `pnpm test`, `pnpm build`, and the Chromium Playwright suite via `pnpm test:e2e`. Some checks can run in both jobs on a pull request. The full job exercises the suites regardless of which paths changed. [Package scripts](../package.json)

Open the run in the repository's **Actions** tab to see the event commit, job results, and step logs. The **Set up job** log records the runner image. When reporting hosted evidence, link the run for the commit under review. Local results establish what ran on the local checkout. [GitHub workflow run logs](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs)

The **Release** workflow puts its job logs and installer artifact on its run page. In an installer-only run, verify that **Package installer** uploaded the x64 NSIS `.exe` and that **Draft release** was skipped. When the owner selects **Create release draft** on `main`, also verify that **Validate release request** and **Full checks** passed, the version tag points to the run's commit, and the draft holds the installer from that commit. Use the Windows smoke procedure to verify native integration and the release smoke to verify install, launch, and uninstall. Run Bombadil browser exploration separately using the documented WSL setup. [Release workflow](../.github/workflows/release.yml) · [Prepare a release](../README.md#prepare-a-release) · [Windows smoke](#windows-smoke) · [Bombadil](#bombadil)
