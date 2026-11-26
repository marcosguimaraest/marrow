---
title: Browser validation needs a stable tree and isolated artifacts
date: 2026-11-26
category: workflow-issues
module: Browser QA fixtures
problem_type: workflow_issue
component: development_workflow
severity: medium
applies_when:
  - Running Playwright while multiple agents or worktrees are active.
  - Repeating browser validation after a production or test-driver correction.
tags: [playwright, vite, hmr, worktrees, validation]
---

# Browser validation needs a stable tree and isolated artifacts

## Context

During card-snap verification, concurrent runs shared a Playwright output location and encountered an artifact error. A later full run was invalidated by a Vite reload while whitespace edits were still being made. Earlier targeted reruns passed after dense-list driver corrections, but they did not constitute a fresh full-suite pass.

## Guidance

Finish edits before starting the final browser run. Give concurrent runs distinct ports and output directories, and record which command completed against the final tree.

In [playwright.config.ts](../../../playwright.config.ts), setting `MARROW_E2E_PORT` selects the server port and disables reuse of an existing server. Playwright's `--output` option can separate run artifacts. For example, in PowerShell:

```powershell
$env:MARROW_E2E_PORT = '1452'
pnpm test:e2e --workers=4 --output=test-results-snap-check
```

Use a free port and an output directory reserved for that run. Clean up generated artifacts after inspecting the result.

## Why This Matters

A passing test must exercise the intended checkout and revision. Server isolation prevents accidental reuse; stable files prevent reloads from interrupting the flow; separate artifacts keep concurrent runs from interfering with each other's reports.

## When to Apply

Apply this when several workers validate Marrow or when preparing final evidence after fixes. The final stable card-snap run passed all 53 browser tests; the full unit run passed 282 tests. These are historical results from this change.

## Related Guidance

[Vite fixture module identity](../test-failures/vite-browser-fixtures-must-use-the-loaded-store-module-url.md) covers a separate source of misleading browser evidence: fixtures mutating a different store instance.
