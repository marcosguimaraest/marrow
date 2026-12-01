---
title: Keeping milestone and goal updates atomic through Tauri SQL
date: 2026-11-30
module: Milestone and goal persistence
problem_type: database_issue
component: database
severity: high
symptoms:
  - Concurrent completion and archival could leave an archived milestone with a completed goal.
  - A failed goal update could persist the milestone title from an editor save that reported failure.
root_cause: non_atomic_writes
resolution_type: code_fix
tags: [sqlite, tauri, transactions, milestones]
---

# Keeping milestone and goal updates atomic through Tauri SQL

A two-connection replay exposed a failure the in-memory rollback test missed. The first request committed the milestone as completed. A second request archived it and its goals. The first request then resumed and completed the goals. Both requests succeeded, leaving an archived milestone with completed goals. A compensating update could also fail, leaving a partially saved edit.

The native plugin runs individual JavaScript SQL calls against a connection pool. Calling `BEGIN`, issuing several updates and calling `COMMIT` through separate IPC requests gives the caller no connection handle to keep them in one transaction. Marrow performs the goal updates in an SQLite trigger on the milestone status transition. SQLite then rolls back the whole parent statement if a child write fails, including a title changed in the same editor save.

For a similar change, exercise the production SQL against two connections to the same temporary file. Force a child write to fail inside SQLite and check both tables from the second connection. A mock that rejects before issuing SQL can verify error propagation while missing this failure. The regression suite also covers a metadata-only save racing with a completion. [SQLite atomicity tests](../../../src/infra/goal-completion-atomicity.test.ts)
