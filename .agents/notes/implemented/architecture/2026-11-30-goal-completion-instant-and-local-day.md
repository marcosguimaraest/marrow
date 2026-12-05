# Agent Note: Goal completion instant and saved local day

Status: implemented

## Problem

Direct completion once combined a local date with a UTC time, while a milestone cascade wrote a UTC instant. Both used the same field. In São Paulo, a completion at 22:30 on November 30 can already be December 1 in UTC.

## Decision

Record the UTC completion instant and local civil day from the same clock reading for direct and cascaded completion. Clear both when leaving the completed state; metadata edits preserve both. Evaluate recurring completion against the saved day even after a time zone change. For a legacy mark retain the instant and materialize its valid date prefix. With no usable date, evaluate the recurrence from logged focus. [Goals](../../../../docs/specs/goals.md#completion-and-deactivation) · [Completion helper](../../../../src/domain/goal-completion.ts) · [Atomic cascades](2026-11-30-atomic-milestone-status-cascades.md)

## Alternatives considered

One overloaded timestamp cannot represent both the real instant and the local date for daily evaluation on every time zone boundary. Converting legacy data in the current zone would reinterpret marks whose original write path and time zone are unknown.

## Consequences

Historical display remains stable and future marks carry enough information for local evaluation. Changing a legacy instant requires evidence about its origin. The milestone's completed-goal count follows daily evaluation while its effort stays historical. [Aggregation decision](2026-10-31-separate-milestone-effort-from-daily-evaluation.md) · [Session day partitions](2026-10-21-local-session-day-partitions.md)
