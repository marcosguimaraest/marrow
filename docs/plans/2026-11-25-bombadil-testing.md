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
- [ ] Implement session navigation and concurrency properties with targeted generated actions. Confirm detection using a controlled failing case before completing the assertions.
- [ ] Implement pause/resume properties for both pause modes, including focus accounting and ticking tolerances.
- [ ] Implement early completion, natural expiry, interruption cancellation/confirmation, and same-day resumption properties with observable transition coverage.
- [ ] Run the complete session suite, investigate any failures, and complete pnpm test, pnpm check, and relevant pnpm test:e2e checks.
- [ ] Detail and implement Hub/modal coverage under R8-R9 using the shared harness and a failing case for each new behavior check.
- [ ] Detail and implement planning integrity coverage under R10 using seeded relationships and a failing case for each new behavior check.
- [ ] Verify all three suites, document their actual scope and runtime limitations, synchronize specs, record any important technical decision in an ADR, and remove this temporary plan.

### Outstanding questions

- Deferred to implementation verification. WSL distribution health, browser prerequisites, Bombadil timing behavior, and replay stability require a real smoke run.
- Deferred to planning for milestones 2 and 3. Define exact properties and action distributions from the verified shared harness and existing domain contracts.

### Sources

- AGENTS.md and docs/architecture.md.
- docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md and docs/adr/0017-fullscreen-hub-frame-and-contained-scroll.md.
- src/services/session-service.ts, src/stores/session-store.ts, src/stores/index.ts, and src/infra/sqlite-session-repository.ts.
- playwright.config.ts, e2e/hub-layout.spec.ts, e2e/hub-overlays.spec.ts, and e2e/helpers/hub-fixtures.ts.
- [Bombadil browser manual](https://antithesishq.github.io/bombadil/browser/1-introduction.html).
- [Runtime options and virtual time](https://antithesishq.github.io/bombadil/browser/5.1.1-bombadil-browser-test.html).
- [Failure reproduction limitations](https://antithesishq.github.io/bombadil/browser/4.1-reproducing-violations.html).
- [Bombadil v0.8.0 release](https://github.com/antithesishq/bombadil/releases/tag/v0.8.0).
