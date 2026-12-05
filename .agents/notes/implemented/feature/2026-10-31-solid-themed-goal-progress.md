# Agent Note: Solid themed progress for planning cards

Status: implemented

## Problem

Small actions crowded the faces of the old planning cards. An amber-only in-progress fill ignored the selected theme; the later low-opacity theme washes looked washed out and made contrast unpredictable.

## Decision

Selection and the action menu have distinct interactions. Goals and milestones share four persisted themes, with Forest as the legacy default. The shared theme mapping keeps progress and completion in the selected theme. A solid clipped layer switches text contrast across the progress boundary and fills the goal card on completion. Root DESIGN owns the current palette and typography. The [Hub visual redesign](../architecture/2026-11-12-composable-hub-and-single-window.md) retained these card contracts. [Goals](../../../../docs/specs/goals.md#cards-and-editor) · [Milestones](../../../../docs/specs/milestones.md#cards-and-editor) · [Design](../../../../DESIGN.md)

## Alternatives considered

Permanent face controls made dense cards harder to scan. Amber for every goal contradicted the editor's palette. Translucent fills weakened saturation, while one text color across the filled and unfilled regions made one side harder to read.

## Consequences

Color identity stays consistent from the editor through progress and completion. Use rendered evidence for contrast across the fill boundary. The [earlier card redesign](../../archived/feature/2026-10-31-analog-planning-cards-context-menus-and-palettes.md) and [translucent progress](../../archived/feature/2026-10-31-translucent-progress-with-goal-themes.md) document the earlier presentations.
