# Agent Note: Dynamic categories and explicit goal attribution

Status: implemented

## Problem

Four fixed territories could not capture the user's changing work. Planning also needed to support several time horizons without treating every session in a category as effort toward every goal in that category.

## Decision

The four starting categories seed an editable set of named categories. The planner supports recurring daily, one-day, and cycle goals. A session contributes to a goal through the selected goal ID. The [Hub redesign](../architecture/2026-11-12-composable-hub-and-single-window.md) superseded only the Analog Brutalism visual identity. The [milestone decision](2026-10-22-milestone-lifecycle-and-sub-activity-removal.md) separately removed sub-activities from planning and kept their legacy session data readable. [Categories](../../../../docs/specs/categories.md) · [Goal progress](../../../../docs/specs/goals.md#progress-and-local-dates)

## Alternatives considered

Fixed territories were simple but could not adapt to the user's work. Inferring progress from category membership would attribute one block to goals the user did not select.

## Consequences

Legacy territory remains readable, and users can add categories without changing the domain enum for historical records. Repositories and in-memory test adapters preserve explicit attribution. The former Analog Brutalism visual foundation is historical. [Original design reference](https://github.com/marcosguimaraest/marrow/blob/5b57f84d2374dbe9762f877664b0e6c399190893/marrow_design/stitch_design_system_foundation/analog_brutalism/DESIGN.md) · [Current design](../../../../DESIGN.md)
