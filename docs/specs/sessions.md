# Focus sessions and persistence

A session records a deliberate block of focus, its planned duration, the focus and pause time recorded, and its category and optional goal. [Session domain](../../src/domain/session.ts) · [Session service](../../src/services/session-service.ts)

## Lifecycle

- Start writes a running record before starting the timer. The service maintains live focus and pause counters. Sealing the block writes a completed record with the focus actually earned, even during a pause. Interrupting saves that focus and the optional reason from the Hub confirmation. A blank field uses the Hub's default reason.
- **HISTÓRICO** can recover an interrupted session when it belongs to the current local day and the Hub has no active session. Recovery reuses the same record and adds new focus to the previously accumulated time. The remaining countdown has a ten-second minimum.
- On expiry the service writes the session as completed with focus equal to the planned duration, plays the completion sound, and requests a notification through the platform adapter. The shared end flow refreshes statistics, goals, and milestones and asks the window adapter to restore the main window.
- The Hub handles start, pause, resume, completion, and interruption. Recovery from **HISTÓRICO** brings the same record back to the Hub clock. [Timer](timer.md) · [Hub](hub.md) · [Single window](widget-pip.md) · [Store composition](../../src/stores/index.ts)

## Local-day ledger

- A session's saved civil date is assigned when it starts using the system's local calendar. Daily statistics and recovery use the current local date, whose boundary is local midnight. Point-in-time stamps such as start and completion use UTC. Ordinary updates, restart, and time zone changes preserve the saved partition.
- Daily focus sums the stored focus for the selected day. Categories with recorded focus remain in the breakdown after deactivation. Focus without a category appears as **SEM CATEGORIA**, and focus whose category cannot be retrieved appears as **OUTROS**. The category breakdown accounts for the full total.
- Sessions count toward the linked goal by ID. The day governs daily goal calculations and cycle goals use the full linked history. The goal-ID lookup returns an empty list for empty input, deduplicates IDs, batches large SQLite queries, and returns sessions ordered by start time. The milestone aggregation can read the entire session history. [Date utilities](../../src/domain/date-utils.ts) · [Daily statistics store](../../src/stores/daily-stats-store.ts) · [Daily calculation](../../src/domain/daily-stats.ts) · [Goals](goals.md) · [Local date decision](../../.agents/notes/implemented/architecture/2026-10-21-local-session-day-partitions.md)

## Storage and compatibility

- Windows uses `sqlite:marrow.db` through the Tauri SQL plugin. The `main` capability must explicitly grant `sql:allow-execute` for writes and schema changes. [Native SQL decision](../../.agents/notes/implemented/architecture/2026-10-20-tauri-sql-write-capability.md) The browser session repository uses origin-local `localStorage` when available and keeps an in-memory cache. Browser writes reload and merge by session ID to preserve unrelated records across repository instances. Updating an existing record preserves its saved partition in both environments.
- A one-time repair applies to legacy records whose saved date matches the UTC day of their start timestamp and differs from the local day at migration time. Goal-linked records are exempt because goal linking was introduced with local partitions. SQLite records the repair in its migration table. The browser runs the same repair on first normal access and records the marker before saving new sessions.
- The migration uses the time zone present when it runs. For an ambiguous legacy record without a goal, a time zone change before the first migration can affect its repaired date. The repair only changes the date field and leaves focus and status intact.
- SQLite backfills missing categories from historical territory values. The legacy sub-activity field remains readable for compatibility with older records. New Hub blocks use categories and optional goals or their milestones for planning. [Session repository](../../src/infra/sqlite-session-repository.ts) · [SQLite definitions](../../src/infra/sqlite-schema.ts) · [Sub-activity removal decision](../../.agents/notes/implemented/feature/2026-10-22-milestone-lifecycle-and-sub-activity-removal.md)

Bombadil exercises session identity, time, pause, recovery, and completion through the browser fallback. [Bombadil session fixtures](../../packages/bombadil/README.md#fixtures)
