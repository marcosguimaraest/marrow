# Agent Note: Manual goal completion and reopening

Status: implemented

## Problem

A commitment can be finished before its planned focus time is reached. Requiring the target time encouraged recording focus that did not happen.

## Decision

The goal action menu offers early completion and reopening. When the goal is complete, the card shows actual credited focus with its full theme and the goal is cleared as the selected focus target. A fixed daily goal's manual completion belongs to one calendar day. The [completion stamp decision](../architecture/2026-11-30-goal-completion-instant-and-local-day.md) supplies that day explicitly and defines compatibility for earlier marks. [Goal completion](../../../../docs/specs/goals.md#completion-and-deactivation) · [Card themes](2026-10-31-solid-themed-goal-progress.md)

## Alternatives considered

Automatic completion based on elapsed focus alone could report that finished work was still open. A single mandatory completion color would discard the user's palette choice.

## Consequences

Users can close the goal without inventing a focus block. Reopening leaves logged sessions available to calculate progress, so elapsed focus can still satisfy the target.
