# Agent Note: Preserve recorded focus when planning items are deactivated

Status: implemented

## Problem

Removing an obsolete category or goal from active planning must leave past focus and the daily ledger intact.

## Decision

Categories and goals are deactivated through an active flag while historical sessions stay linked. Default categories remain editable and protected from deactivation. In the Hub, a custom category with dependents in the loaded active goal list is blocked from deactivation until they are reassigned or deactivated. The [milestone decision](../feature/2026-10-22-milestone-lifecycle-and-sub-activity-removal.md) removed the earlier sub-activity lifecycle and preserves its historical session field. [Category lifecycle](../../../../docs/specs/categories.md#lifecycle) · [Goal deactivation](../../../../docs/specs/goals.md#completion-and-deactivation)

## Alternatives considered

Physical deletion could break attribution or remove historical data from aggregates. Making defaults entirely immutable would also prevent legitimate name and icon edits.

## Consequences

Active choices stay manageable while the ledger can still show past effort under deactivated categories. The older hover controls and inline sub-activity actions belonged to earlier presentations.
