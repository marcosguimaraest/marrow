# Agent Note: Modal initialization and explicit edits

Status: implemented

## Problem

In Svelte 5 legacy reactivity, editing a selection could reinitialize an open form and erase the draft. A later split between the opening condition and the `wasOpen` assignment could make the compiler set the guard before initialization. Optional links and fields were also impossible to clear through an update that only represented omission.

## Decision

Keep the open check and both assignments to `wasOpen` in one reactive block and initialize only on opening. Use explicit select handlers where changing a relationship also changes a dependent field. Omission preserves optional values, and explicit `null` clears supported relationships and milestone fields. A pending save guards duplicate submission; an error leaves the form open with the draft and allows retry. The composition root refreshes milestone progress after goal mutations and refreshes goals after milestone lifecycle changes. [Hub form contract](../../../../docs/specs/hub.md#planning-and-dialogs) · [Store composition](../../../../src/stores/index.ts) · [Persistence decision](../architecture/2026-11-30-atomic-milestone-status-cascades.md)

## Alternatives considered

Reinitializing on all reactive changes erases user input. A separate reactive assignment to `wasOpen` allows dependency sorting to run that assignment first. Treating a cleared selection as omission leaves the old saved association intact.

## Consequences

Opening a form, store updates while editing, intentional unlinking, and a failed save are separate cases to verify. SQLite and in-memory updates must agree on the meaning of omission and explicit clearing. [Goal editor contract](../../../../docs/specs/goals.md#editing-and-compatibility) · [Milestone lifecycle](../../../../docs/specs/milestones.md#lifecycle)
