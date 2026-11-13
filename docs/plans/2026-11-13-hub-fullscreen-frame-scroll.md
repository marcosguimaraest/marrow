# Hub Fullscreen Frame and Scroll Subset

## Objective

Implement the approved fullscreen hub frame and contained scrolling at 1336×768 and 1920×1080. Keep the existing desktop clock/planning composition, reserved focus/navigation controls, design tokens, and all timer/domain contracts. Implement only SC1 B, SC2 C, and SC4–SC6 B; leave SC3, SC10, SC11, and the three forms unchanged.

## Files Affected

- `src/App.svelte`, `src/app.css`, `src/components/ExpandedHubView.svelte`
- `src/components/hub/SplitPlaneLayout.svelte`, `PlanningDrawer.svelte`, `MilestoneCard.svelte`, `HubPanel.svelte`, and their focused tests
- `playwright.config.ts`, `e2e/hub-layout.spec.ts`, `e2e/helpers/hub-fixtures.ts`, `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `.gitignore`
- `docs/specs/hub.md`, `docs/architecture.md`, `docs/adr/0017-fullscreen-hub-frame-and-contained-scroll.md`

Do not edit `src/components/modals/*` or modal tests.

## Contracts and Scope

- No domain, store, persistence, schema, timer, or native-window contract changes.
- Hub document/frame is bounded to the viewport; focus/start-return and navigation stay in the normal layout.
- Scroll owners: planning list; linked-goal list within an expanded milestone with milestone heading outside; content subregions in stats/history/setup panels with heading and close action outside.
- Scrolling remains continuous and native, with inherited scrollbar presentation. No custom wheel handling, snapping, new scroll motion, restyling, reset policy, compact layout, or extra scroll owner.
- Preserve `ActiveSessionView`, development component catalog scrolling, FocusSummary, ConfirmModal, context menu, keyboard/modal ownership, closed-drawer inertness, and existing application state behavior.

## Test-First Checklist

- [x] Inventory current feature-branch files and dependencies; identify Chromium/Playwright availability and preserve unrelated changes.
- [x] Add isolated rendering-browser infrastructure and focused geometry/reachability/ownership regressions; run them first and record the expected failures.
- [ ] Bound the hub shell, reserve top/bottom navigation, and constrain the central stage to remaining height; keep desktop two-column composition.
- [ ] Implement the approved SC1/SC2/SC4–SC6 scroll boundaries and add focused component tests for stationary headings/actions and independently reachable final content.
- [ ] Run rendering-browser proof at exactly 1336×768 and 1920×1080, including document/root geometry, control hit testing before auto-scroll, native scrolling and last-item reachability, dock stability, closed-drawer inertness, keyboard/modal ownership, state/timer continuity, reduced motion, and route/CSS isolation.
- [ ] Run focused Vitest, `pnpm test`, `pnpm check`, and `pnpm build`; attempt native verification only if the environment supports it.
- [ ] Update hub/architecture documentation and an ADR to describe only this verified subset; remove this temporary plan after documentation synchronization.

## Verification Notes

Vitest/jsdom is not layout evidence. Use an isolated Chromium/Playwright suite. Preserve the exact fixture module URL identity described in `docs/solutions/test-failures/vite-browser-fixtures-must-use-the-loaded-store-module-url.md`. Overall undecided SC3/SC10 and separate form-worker integration remain outside this subset and must not be described as completed.
