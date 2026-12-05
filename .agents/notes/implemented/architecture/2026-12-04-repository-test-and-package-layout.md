# Agent Note: Repository test and package layout

Status: implemented

## Problem

Marrow's tests were spread across `src/`, `tests/`, `e2e/`, and `bombadil/`. Contributors needed one place to find the suites, fixtures, and tools that verify a change. The Bombadil runner needed a dedicated home, and the old design exports occupied a root directory after the design system moved to `DESIGN.md`.

## Decision

Put all suites under `tests/`. Source-owned Vitest files mirror the source directories and keep matching stems. Playwright's configuration, specs, and fixtures live in `tests/e2e/`. Bombadil's Marrow-specific specs, fixtures, and browser observation hook live under `tests/bombadil/`. The application loads the hook only in Bombadil build mode. The changed-file gate lives in `tests/tools/` and routes edited source and shared inputs to the right tests. [Suite layout](../../../../docs/testing.md#suite-layout) · [Marrow bootstrap](../../../../src/main.ts) · [Orca test layout](https://github.com/stablyai/orca/tree/main/tests)

Put the Bombadil runner, WSL server, configuration, and guide in `packages/bombadil/`. The package index gives contributors a place to find the runner and the tests it exercises. [Marrow package index](../../../../packages/README.md) · [DeepSeek package index](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/README.md) · [DeepSeek architecture](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md)

Remove `marrow_design/` and preserve the old design reference through its Git revision. The root design system owns the production tokens. [Historical design reference](../feature/2026-10-22-categories-and-goal-attribution.md#consequences) · [Design system](../../../../DESIGN.md)

## Alternatives considered

- Keeping unit and component tests beside their source would preserve nearby imports. The owner chose one place for all suites, and the changed-file gate preserves the source-to-test lookup through the mirrored directories.
- Putting Marrow-specific Bombadil suites inside the runner package would keep them next to the runner. Keeping those suites under `tests/` puts them alongside Marrow's other coverage.

## Consequences

The same repository-root `pnpm` commands run the suites and the changed-file gate. New Bombadil traces go under `packages/bombadil/traces/`. Older traces can still be inspected by passing their path to the runner. [Test commands and gate](../../../../docs/testing.md) · [Bombadil guide](../../../../packages/bombadil/README.md)

The changed-file gate uses `pnpm exec playwright` with the relocated config to pass exact file filters. The pnpm package-script wrapper changed the regex escapes on Windows and Playwright found zero tests. [Gate implementation](../../../../tests/tools/check-changed.mjs) · [Gate regressions](../../../../tests/tools/check-changed.test.js)

Verification on Windows found all 479 original Vitest cases and 65 Playwright cases at their new paths. The 483-case Vitest suite includes focused routing regressions for relocated suites, and all 65 Playwright cases passed. Bombadil smoke passed in WSL, its negative control caught the intended violation, and the relocated runner inspected the smoke trace. The production Vite build excluded the Bombadil observation hook. [Gate regressions](../../../../tests/tools/check-changed.test.js) · [Runtime setup](../testing/2026-11-25-bombadil-browser-runtime.md)
