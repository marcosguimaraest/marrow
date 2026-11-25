---
title: Bombadil coverage for Marrow
date: 2026-11-25
type: test
status: in-progress
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Bombadil coverage for Marrow

## Goal Capsule

Make unexpected UI action sequences expose reproducible failures in session control, Hub interactions, and planning data integrity.

The user requested all three areas, with session lifecycle delivered first. Completing the first milestone leaves the overall task open.

The means is Bombadil browser exploration against the Vite application. The user approved execution on 2026-11-25.

## Product Contract

### Summary

Add bounded exploratory runs with application-specific properties, targeted action generators, isolated browser data, and saved failure traces. Deliver session lifecycle first, then Hub/modal interactions, then planning data integrity.

### Requirements

- R1. Each run uses isolated browser state and repeatable initial fixtures so it can be investigated without changing personal app data.
- R2. Failures retain a trace and the commands needed to inspect and attempt reproduction against the same initial state and runtime options.
- R3. Session actions cover starting, navigating between Hub and concentration, defined and free pauses, resuming, early completion, natural expiry, interruption confirmation/cancellation, and same-day interrupted-session resumption.
- R4. A session retains its identity and focus accounting across navigation and pause/resume, and user actions cannot create concurrent active sessions.
- R5. Focus stays frozen during pause and all timer values stay finite and nonnegative, allowing ticks between observations.
- R6. Completion and interruption settle into the expected history record and Hub state without duplicate records or further ticking of the ended session.
- R7. Interrupted-session resumption retains the existing record and accumulated focus for an eligible same-day session.
- R8. Hub exploration covers drawers, panels, dialogs, context menus, shortcuts, modal reopening, keyboard focus containment, and focus restoration.
- R9. Hub geometry checks use the supported 1336x768 and 1920x1080 viewports established by ADR 0017.
- R10. Planning exploration covers category, goal, and milestone creation/editing, deactivation protections, goal linking/unlinking, lifecycle changes, and resulting progress consistency.
- R11. A run reports which required transitions it exercised so an unreached flow cannot silently count as covered.
- R12. Properties report uncaught errors and application contract violations while permitting expected user validation states.

### Decisions and constraints

- Deliver all three milestones in order. Session lifecycle is the first implementation focus (session-settled: user-directed — chosen over selecting only one suite as the task scope).
- Use the existing browser fallbacks and headless domain/service boundaries. Browser results cover those adapters, with native SQLite, Windows notifications, and native window behavior requiring their own verification.
- Follow ADR 0016's single-window behavior. The widget descriptions in docs/specs/timer.md conflict with this accepted ADR and need correction during documentation closure.
- Prefer user-visible interactions for generated actions. Read-only state observations may reuse the existing store/repository access pattern in e2e/helpers/hub-fixtures.ts.
- Exercise natural expiry within a bounded run through a validated timing strategy. Bombadil documents Chrome virtual time, whose behavior with Marrow still needs verification.
- Use local exploratory runs initially. CI adoption remains a separate decision.
- Bombadil v0.8.0 release assets provide Linux and macOS binaries. This Windows machine has an Ubuntu WSL distribution listed, making WSL the first runtime candidate to verify.

### Success criteria

- Each milestone has a passing bounded exploration run and evidence that its required transitions were reached.
- A deliberately introduced property violation is detected, produces a failing process result, and leaves an inspectable trace before the property is restored.
- Session checks distinguish transient asynchronous updates from settled violations and account for real timer ticks.
- A saved session failure trace can be investigated with the documented replay procedure. Divergence is reported because Bombadil reproduction is best-effort.
- Existing Vitest, Svelte checks, and relevant Playwright tests pass after implementation.

### Work relationships

<!-- ce-section: work-relationships -->

Milestone 1 establishes the runtime, isolation, observation, and trace handling shared by milestones 2 and 3. Hub/modal robustness and planning integrity remain required deliverables after session coverage passes. They will receive detailed implementation steps against the shared harness before their production changes begin.

### Affected files

- package.json and pnpm-lock.yaml for the dependency and test commands.
- Proposed bombadil/ specifications, action generators, fixtures, and runner support.
- .gitignore for generated trace files if needed.
- Existing e2e/helpers/hub-fixtures.ts as a reuse reference.
- Relevant src/ components or services only where a demonstrated regression requires a minimal fix or a test observation boundary is necessary.
- README.md for runtime and investigation commands.
- docs/specs/sessions.md, docs/specs/timer.md, and docs/specs/hub.md for verified testing coverage and the timer documentation correction.
- docs/specs/categories.md, docs/specs/goals.md, and docs/specs/milestones.md for milestone 3 coverage.

### Contract and schema impact

No data schema change is proposed. Any test-only observation contract must remain read-only and be explicitly gated from normal production use. Existing user-facing behavior remains governed by the accepted specifications and ADRs.

### Testable checklist

- [x] Verify Bombadil and Chromium launch in the selected local runtime, including WSL-to-app connectivity, and pin a compatible Bombadil version.
- [x] Establish isolated fixtures, bounded execution, trace capture, inspect/reproduce commands, and process cleanup. Demonstrate detection of an intentional violation.
- [x] Map the session controls and verify the read-only observation of committed browser session records alongside live focus and daily history.
- [x] Implement session navigation and concurrency properties with targeted generated actions. Confirm detection using a controlled failing case before completing the assertions.
- [x] Implement pause/resume properties for both pause modes, including focus accounting and ticking tolerances.
- [x] Implement early completion, natural expiry, interruption cancellation/confirmation, and same-day resumption properties with observable transition coverage.
- [x] Run the complete session suite, investigate any failures, and complete pnpm test, pnpm check, and relevant pnpm test:e2e checks.
- [x] Map Hub overlays, keyboard paths, and fullscreen measurements for the next suite.
- [x] Implement and run Hub/modal coverage under R8-R9 using the shared harness and a failing case for each new behavior check.
- [x] Map planning edits and relationships. Verify that editing a milestone's lifecycle refreshes the linked goal cards and clears a completed target.
- [ ] Implement and run planning integrity coverage under R10 using seeded relationships and a failing case for each new behavior check.
- [ ] Verify all three suites, document their actual scope and runtime limitations, synchronize specs, record any important technical decision in an ADR, and remove this temporary plan.

### Shared action and observation rules

- Use the fixture-only `bombadil/specs/harness.ts` as the extraction reference. Domain suites should export their own actions and properties so fixture-stability assertions and unconstrained defaults such as Reload stay out of mutable scenarios. Extract control coordinates, normalized visible text or accessible labels, and the read-only snapshot. Check enabled state, ancestor `inert`/`aria-hidden`, viewport intersection, and the hit target before offering a click. Use native clicks, typing, single-key actions, and wheel actions scoped to the scroll owner. Standard v0.8.0 browser actions offer single-key `PressKey` codes and left clicks. Use Playwright for genuine right-click or modifier combinations such as Shift+Tab when supplementing Bombadil coverage. [Pinned browser action types](https://github.com/antithesishq/bombadil/blob/v0.8.0/lib/bombadil/src/specification/browser/index.ts)
- Give required transitions bounded, state-dependent paths. Offer variations only where the prerequisite state is observable. Record coverage from effects as well as action names. Fail a run that misses a required transition. Capture an intentional failure for each new behavior check, then restore it before the passing run.
- `__MARROW_BOMBADIL__.read()` returns a detached snapshot on demand. `session` is live, `persistedSessions` reads all committed browser fallback session records, and `sessions` and `stats` reflect the latest daily history refresh. Inspect these independently at the corresponding transition boundaries. After starting or resuming, wait for a consistent active ID and persisted `RUNNING` record. After ending, wait for the Hub, a refreshed history record, and removal of active controls before checking final parity. [Bombadil extractors](https://antithesishq.github.io/bombadil/browser/3.4.2-extractors.html)
- Planning arrays are store projections. `goals` uses today's sessions and omits deactivated goals, archived/abandoned goals, and other dates' `DAILY` goals. `milestones` includes all lifecycle states for active records, with historical goal progress under `linkedGoals`. The browser stores categories, goals, and milestones in memory. Use IDs across mutations and inspect the relevant surface after it settles. Disappearance from the projection verifies UI removal. To assert the soft-delete flag, look up a known ID through a fixture-scoped, read-only repository observation, since the active-list APIs omit those rows.

### Session actions and checkpoints

| Transition | User-visible action | Checkpoint |
| --- | --- | --- |
| Start and return | `button[aria-label^="INICIAR FOCO"]`, concentration's `HUB INICIAL`, then `button[aria-label="VOLTAR AO FOCO"]` | Use `view` for `HUB`/`ACTIVE_SESSION` and `.hub-screen` to confirm rendering. Try a second activation while starting or after returning. Keep one active ID and exactly one persisted record for that start. |
| Defined pause | Concentration `+5m Café`, `+10m Respirar`, `+15m Alongar`, or `PAUSAR SESSÃO` for 10m. Hub `PAUSA 5 MIN`, `PAUSA 10 MIN`, or `PAUSA 20 MIN` inside `[aria-label="Controles da sessão ativa"]`. | Check `isPaused`, `pauseMode`, starting countdown within tick tolerance, and exact equality of focus across two paused observations with a pause tick between them. Pause state lives in the timer and the committed record retains `RUNNING` until the session ends. |
| Free pause and resume | `Pausa Livre` in concentration or `PAUSA LIVRE` in Hub. Concentration `RETOMAR FOCO` or `RETOMAR CONCENTRAÇÃO AGORA`. Hub `RETOMAR` scoped to active controls. | Check the same ID, free-pause count-up with zero pause remaining, and running focus ticks after resume. Compare pause elapsed against its previous value since it accumulates across pauses. |
| Cancel and confirm interruption | Concentration `Interromper / Abortar Sessão`, `#interrupt-reason-input`, `Voltar ao Foco` or `Confirmar Interrupção`. Hub `INTERROMPER`, then the dialog named `INTERROMPER BLOCO` and `Cancelar` or `Interromper Sessão`. | Cancellation leaves the same live ID and no final history update. Confirmation produces one `INTERRUPTED` record with the final focus/pause totals and the typed note or the Hub's `Interrompido via Hub`, then settled Hub/history. The concentration overlay is identified by `#interrupt-reason-input`. The Hub overlay has dialog semantics. |
| Resume from history | Hub `HISTÓRICO` → `[role="dialog"][aria-labelledby]` named `HISTÓRICO DE HOJE` → `button[aria-label="Retomar: <mission>"]`. | With `interrupted-session`, compare the single fixture ID and at least 600s focus before/after. Test that resume buttons are disabled with a live session. A transition to concentration may precede the next daily history refresh. |
| Early finish and expiry | Concentration `CONCLUIR BLOCO [HONK!]` or `CONCLUIR BLOCO & VOLTAR AO HUB` while paused. Hub `CONCLUIR BLOCO`. For real-time expiry, add a separate same-day interrupted fixture with 10 seconds remaining, resume through history, and wait without pausing. | Early completion saves accumulated focus and expiry saves exactly the planned focus. Both settle to one `COMPLETED` record, no active ID, and stable record/focus after more elapsed time. Timebox the real-time run above 10s plus startup and measure it. Virtual time remains optional pending runtime validation. |

### Hub implementation steps

1. Open/close the planning drawer via `button[aria-controls="hub-planning-drawer"]`. Check `aria-expanded` and the containing `aside[aria-label="Painel de Metas e Marcos"]` for matching `inert` and `aria-hidden`. Exercise `[data-tab="METAS"]` and `[data-tab="MARCOS"]` with click, ArrowLeft, ArrowRight, Home, and End. Check `aria-selected`, focus, and the expected `[role="tabpanel"]` content. Filter through `[data-goal-filter]` or `[data-milestone-filter]`. `CICLOS` should open the drawer on `METAS` with `CYCLE` pressed. Reopen it and verify the filter persists within the Hub.
2. Open settings (`AJUSTES` or `CONFIGURAR BLOCO`), stats (`ESTATÍSTICAS` or `DASHBOARD`), and history (`HISTÓRICO`). Check the respective `AJUSTES DO BLOCO`, `ESTATÍSTICAS DO DIA`, and `HISTÓRICO DE HOJE` dialogs. Close with `Fechar painel` and Escape. For nested settings coverage, open `[data-new-category]`, check `#cat-name-input` receives focus and the settings wrapper becomes inert, and verify Tab wraps at the top dialog's enabled controls. Use the existing `e2e/hub-overlays.spec.ts` for the Shift+Tab check. Check Escape restores focus to `[data-new-category]`, then Escape again to the settings trigger. Exercise re-opening and cancelled draft reset for category, `NOVA META`, and `NOVO MARCO` using the initialized form values. Use `aria-label` when present and normalize text when a decorative icon is part of a button's text.
3. Open each card's context menu through its `Abrir menu da meta:` or `Abrir menu do marco:` button scoped by `[data-goal-id]` or `[data-milestone-id]`. Check initial menuitem focus under `[role="menu"][aria-label="Ações do planejamento"]`, Escape dismissal and return to trigger, and outside-click dismissal. Choose `EDITAR META` / `EDITAR MARCO`, check initial focus uses the correct title input, then cancel and verify focus returns to the card trigger. Check that Space in a mission input (`input[id$="-focus-mission"]`) types without starting focus, and that overlay/menu and interactive-control ownership suppress the global shortcut. Finish with a positive Space activation from an idle, non-interactive target and verify the session transition.
4. At 1336×768 and 1920×1080, use dense seeding like `seedPlanning` and `seedPanelContent` in `e2e/helpers/hub-fixtures.ts`. With drawer closed/open, compare `.hub-screen`, `.split-plane`, `.hub-screen > div` and `.hub-screen > footer` bounds and verify the launch and nav actions stay hittable. Wait until drawer animation settles. Assert document/body scroll extent, offsets and containment to within 1px. Exercise wheel on the drawer `[role="tabpanel"]`, expanded `[data-linked-goal-scroll]` and panel `[data-panel-scroll]`. Require scrollTop to change on the intended owner, the last content to become reachable, and document scroll and the relevant surrounding header/action coordinates to stay fixed. Scope this geometry to the surfaces accepted by ADR 0017.

### Planning implementation steps

1. Seed distinct IDs for a protected custom category with an active goal, an unlinked custom category with settled history, an active milestone with a category, and at least two goals with known nonzero session focus across two dates. Seed separate IDs or use separate runs for destructive paths. Keep counts small enough that records are reachable, preserving the dense fixture for Hub geometry. Build fixture dates with the same local calendar helper as the app.
2. In settings, create with `[data-new-category]` → `#cat-name-input` → `Escolher ícone` → `[data-category-icon]` → `Salvar Categoria`. Check blank input disables advance, `Voltar` preserves the draft and icon choice, and saving yields one uppercase name with the chosen icon. Edit using `Editar categoria: <name>` and `Salvar Alterações`, then re-open and verify the same ID and current values. For `Desativar categoria: <name>`, a default and the seeded active-goal category show `CATEGORIA PADRÃO` and `BLOQUEIO DE CATEGORIA` with `Entendido`. Both records remain available. Cancel, then confirm `DESATIVAR CATEGORIA` for the unlinked custom category. Check it exits the active list, selected category falls back if needed, focus goes to Nova Categoria if its trigger disappears, and its history record and category breakdown remain.
3. On `METAS`, `[data-create]` opens `NOVA META`. Fill `#goal-title-input` and `#goal-desc-input`, select `#goal-category-select`, choose one of `FIXA DIÁRIA` / `SÓ HOJE` / `CICLO`, duration and color, then `Salvar Meta`. Use the goal menu `EDITAR META` and `Salvar Alterações`. Link an existing goal through `#goal-ms-select` and check category inheritance on selection, then unlink via `Nenhum (Meta Avulsa)` (empty option) and check the ID leaves `linkedGoals` without removing its focus history. Also exercise the milestone's `VINCULAR META` or `[data-link-goal]` path, which opens a new goal with the milestone preselected. Goal-card selection and `Desvincular Meta` in the summary separately set/clear the launch target and restore 45 minutes. `CONCLUIR META`/`REABRIR META` update goal and milestone progress without altering focus, and completion clears the active target. After `DESATIVAR META` confirmation, check active lists and milestone aggregation exclude the goal while prior sessions stay intact.
4. On `MARCOS`, `[data-create]` opens `NOVO MARCO`. Set `#ms-title-input`, `#ms-desc-input`, `#ms-category-select` and `#ms-target-date`, then `Salvar Milestone`. Verify values and same ID after `EDITAR MARCO`. Clear optional fields and check the saved values. Exercise `CONCLUIR MARCO`, `ARQUIVAR MARCO`, `ABANDONAR MARCO` and `REABRIR MARCO` via the menu and editor lifecycle buttons. Use `[data-milestone-filter="ALL"]` to keep the card reachable between status changes. Verify linked statuses and refreshed DOM and store progress. Archived/abandoned children are absent from the main goal list and still observable under the milestone. Check cancel/confirm on `DESATIVAR MARCO` and that linked goals and session history remain.
5. Compare known seeded focus by goal ID with the milestone's summed all-date focus and goal counts before and after link, unlink, goal deactivation and parent lifecycle changes. Use the daily projection for today's `FIXED_DAILY` percentage and completion, and check `aria-valuenow` on the base card progressbar against the expected values. Account for manual completion at 100% with unchanged accumulated seconds. For archived/abandoned and completed historical goals, derive expectations for each projection using its documented date and lifecycle rules. Keep expected validation dialogs and disabled save controls in run coverage; classify uncaught exceptions and unexpected save failures separately.

### Outstanding questions

- WSL and the pinned Chromium/Bombadil runtime passed the fixture smoke. The bounded natural-expiry path, action distribution and replay stability of the domain suites still require verification.

### UI integration evidence

- Running the new browser test against `2bbe218` left the linked goal at 0% after marking its milestone complete in the editor. Adding the milestone store refresh alone produced 100% while leaving the launch target bound. With both fixes, the completed target clears and the free duration returns to 45 minutes.
- The new observation test against `2bbe218` found no `persistedSessions` field. With the read-on-demand snapshot, it sees the saved `RUNNING` record before the daily history refresh and observes the same record's terminal update. The standard Vite build omits the observation API.

### Sources

- AGENTS.md and docs/architecture.md.
- docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md and docs/adr/0017-fullscreen-hub-frame-and-contained-scroll.md.
- src/services/session-service.ts, src/stores/session-store.ts, src/stores/index.ts, and src/infra/sqlite-session-repository.ts.
- playwright.config.ts, e2e/hub-layout.spec.ts, e2e/hub-overlays.spec.ts, and e2e/helpers/hub-fixtures.ts.
- [Bombadil browser manual](https://antithesishq.github.io/bombadil/browser/1-introduction.html).
- [Runtime options and virtual time](https://antithesishq.github.io/bombadil/browser/5.1.1-bombadil-browser-test.html).
- [Failure reproduction limitations](https://antithesishq.github.io/bombadil/browser/4.1-reproducing-violations.html).
- [Bombadil v0.8.0 release](https://github.com/antithesishq/bombadil/releases/tag/v0.8.0).
