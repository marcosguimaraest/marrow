# Agent Note: Multi-day milestone history and day-specific goal evaluation

Status: implemented

## Problem

Loading only today's sessions made a multi-day milestone appear to lose effort at midnight. Counting every historical session as effort toward today's recurrence would make fixed daily goals appear complete too early.

## Decision

Milestone aggregation reads the session history and includes all attributed effort in each linked goal's accumulated time. Daily completion and percentage still evaluate the applicable date; one-day goals use their assigned day and cycle goals use the full linked history. Milestone completion counts are calculated from that evaluated progress. [Milestone progress](../../../../docs/specs/milestones.md#progress) · [Goal progress](../../../../docs/specs/goals.md#progress-and-local-dates) · [Completion stamps](2026-11-30-goal-completion-instant-and-local-day.md)

## Alternatives considered

Today's subset loses accumulated effort. An all-time completion calculation for recurring goals loses the daily boundary. The two questions need distinct calculations over the history.

## Consequences

A milestone can show effort from earlier dates while a linked recurring goal still needs today's focus. Existing session attribution supplies the history without adding a second persisted effort total.
