# Agent Note: Bind the focus block to the selected goal

Status: implemented

## Problem

A target mark on a planning card was easy to miss while the central trigger still showed generic categories and 45 minutes. The user could infer a different category or duration from the one intended for that target.

## Decision

The selected target is shown in the trigger, with its parent milestone if loaded. The goal locks the category and uses its remaining focus rounded up to minutes for the start action. Clearing the target restores free category choice and a 45-minute free duration. The [Hub redesign](../architecture/2026-11-12-composable-hub-and-single-window.md) retained the binding while changing the presentation. [Focus target](../../../../docs/specs/goals.md#focus-target)

## Alternatives considered

Keeping the generic trigger and merely marking the planning card hid what the next block would actually use. Allowing free category and duration changes during selection would create conflicting instructions for the targeted block.

## Consequences

A deliberate goal-linked block carries consistent attribution. Linking a goal to a different milestone leaves its accumulated focus and remaining time intact.
