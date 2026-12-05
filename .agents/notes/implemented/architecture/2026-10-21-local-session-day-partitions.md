# Agent Note: Local calendar partitions for sessions

Status: implemented

## Problem

Using the UTC date as the ledger key moved the day boundary to 21:00 in Brasília, cleared daily totals three hours early, and made interruptions unavailable to recover that evening.

## Decision

Persist the session's local calendar date at creation and use the local calendar for daily queries and recovery. Retain UTC instants for point-in-time stamps. The one-time SQLite and browser repair changes only eligible legacy day keys, leaves goal-linked rows out of the repair, and records completion of the migration. [Local-day ledger](../../../../docs/specs/sessions.md#local-day-ledger) · [Storage and compatibility](../../../../docs/specs/sessions.md#storage-and-compatibility)

## Alternatives considered

Deriving the day from the UTC instant gives a boundary that can differ from local midnight. Recalculating the partition on each read would move history when the system time zone changes.

## Consequences

New sessions follow the current local time zone and saved day keys remain stable after creation or repair. A legacy UTC-partitioned row may be repaired using a different zone from the one where it was recorded. Goal completion has a distinct [calendar compatibility decision](2026-11-30-goal-completion-instant-and-local-day.md).
