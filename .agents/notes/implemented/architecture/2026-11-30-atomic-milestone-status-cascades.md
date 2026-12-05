# Agent Note: Atomic milestone status cascades through Tauri SQL

Status: implemented

## Problem

A two-connection replay left an archived milestone with completed linked goals. One request completed the milestone, another archived it and its goals, and the first then completed the goals. A separate goal write failure could also persist the title from an editor save that reported failure.

## Decision

Execute the milestone update and its dependent goal writes within one SQLite statement using a trigger on status transitions. Apply the cascade to enabled linked goals and carry the completion stamp only on transitions into completed status. A child write failure aborts the parent statement, including metadata supplied in that save. Evaluate transitions against the current database row and leave metadata-only edits out of the cascade. Install the trigger after its dependent migrations. [Milestone contract](../../../../docs/specs/milestones.md#lifecycle) · [SQLite schema](../../../../src/infra/sqlite-schema.ts) · [Completion semantics](2026-11-30-goal-completion-instant-and-local-day.md)

## Alternatives considered

Separate writes permit interleavings and compensating updates can themselves fail. The Tauri SQL plugin pools connections and the frontend has no handle to pin separate IPC requests for `BEGIN`, updates and `COMMIT` to one connection. In-memory rollback tests and mocks that reject before sending SQL cannot establish database atomicity.

## Consequences

Competing transitions are serialized through the parent statement. Exercise the production SQL with two connections to one temporary file, force a child write to fail in SQLite, and inspect both tables through the second connection. Preserve the race coverage for a metadata-only save and competing status changes. [Atomicity tests](../../../../tests/infra/goal-completion-atomicity.test.ts) · [SQLite testing](../../../../docs/testing.md#real-sqlite)
