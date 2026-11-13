---
title: Vite browser fixtures can mutate a second store instance
date: 2026-11-13
category: test-failures
module: Browser QA fixtures
problem_type: test_failure
component: development_workflow
severity: medium
symptoms:
  - Injected fixture state changes while the rendered Hub remains unchanged.
  - A browser goal-count check fails after its real-store integration regression passes.
root_cause: test_isolation
resolution_type: test_fix
tags: [vite, browser-qa, svelte-stores, module-identity, hmr]
---

# Vite browser fixtures can mutate a second store instance

## Problem

During Hub regression QA, a temporary browser script imported `/src/stores/index.ts` while the rendered application used a timestamped URL for that module. The script changed a separate store instance, making a correctly fixed daily-goal counter appear broken. The correction belongs to the fixture harness; it requires no production state changes.

## Symptoms

- The injected goal appeared in the script's store subscription, but the rendered Hub count did not change.
- Waiting for another render did not reconcile the discrepancy.
- Using the application's loaded module URL made the corrected browser regression pass: both Hub and drawer counted the recurring goal.

These describe the investigation in this session, rather than a claim that every development load duplicates stores.

## What Didn't Work

Guessing a source path did not establish that the fixture used the running application's singleton:

```js
const { goalStore } = await import('/src/stores/index.ts');
```

This import is safe only if it resolves to the same module URL used by the UI. A render delay cannot connect separate instances. Changing the application filter in response to this harness failure would have targeted the wrong cause.

## Solution

Use a fresh isolated QA page. After the Hub has loaded, inspect its resource entries and import the exact store module URL, preserving the query string:

```js
const urls = [...new Set(
  performance.getEntriesByType('resource')
    .map(entry => entry.name)
    .filter(name => new URL(name).pathname === '/src/stores/index.ts')
)];

if (urls.length !== 1) {
  throw new Error('Expected one loaded store module; inspect requests and reload QA page');
}

const stores = await import(urls[0]);
// Use stores.goalStore and stores.goalRepository for fixture setup.
```

Run this in the browser page context, for example through CDP evaluation. An empty result can mean the module has not loaded or resource timing entries are unavailable. Multiple query variants can remain after HMR; do not assume the first or last entry identifies the currently rendered component. Reload the isolated QA page and resolve again, or inspect its actual import graph.

The corrected temporary smoke script passed the contextual daily-count scenario and its DOM assertions. A fresh-browser reproduction during documentation also compared the exports directly: importing the same URL twice returned the same `goalStore`; adding a different `t` query to that URL returned a different `goalStore`. This was verified against the project's Vite 5.4.21 development server.

## Why This Works

The Hub imports the shared stores at `src/components/ExpandedHubView.svelte:3`. Their module constructs repositories at module scope (`src/stores/index.ts:16`), constructs the session service (`src/stores/index.ts:33`), and constructs the goal store (`src/stores/index.ts:48`). Re-evaluating that module therefore creates another set of objects; these exports are not lookups in a process-global registry.

In the verified browser reproduction, URLs differing only in the timestamp query produced distinct module instances. Importing the exact already-loaded URL reused its exported objects.

Browser fallback makes this particularly misleading: `SqliteGoalRepository` owns an instance-local `memoryGoals` map (`src/infra/sqlite-goal-repository.ts:35`) and selects native behavior by checking `__TAURI_INTERNALS__` (`src/infra/sqlite-goal-repository.ts:39`). A successful write through a second fallback repository does not prove that the UI's repository changed.

## Prevention

- Prefer UI actions for end-user flows. Reserve store injection for fixtures such as historical goal completion that are awkward to create interactively.
- Resolve the loaded URL before importing a module that constructs shared state. Preserve query parameters.
- Pair fixture-level assertions with visible DOM assertions; a successful repository write alone does not prove the intended instance changed.
- When injected state changes but the UI does not, check module identity before editing production reactivity or adding longer waits.
- Treat this as development-browser guidance. The source URL lookup is not a production-bundle API.

## Related Issues

- [Hub specification](../../specs/hub.md): the store-backed Hub and its separate mock preview.
- [Architecture](../../architecture.md): the smart container and shared store boundary.
