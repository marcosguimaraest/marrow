# Agent Note: Milestone lifecycle and sub-activity removal

Status: implemented

## Problem

Multiple related goals need a parent for a larger commitment. Inline sub-activities duplicated planning choices without aggregating effort across goals.

## Decision

Milestones group goals and can carry an optional category and date. Sessions continue to attribute effort directly to a goal; progress reaches the milestone through that link. An explicit milestone status transition updates enabled linked goals, while individual goals can complete independently under an active milestone. The runtime removed sub-activity creation and editing and retained the legacy session field for compatibility. [Milestone lifecycle](../../../../docs/specs/milestones.md#lifecycle) · [Session compatibility](../../../../docs/specs/sessions.md#storage-and-compatibility)

## Alternatives considered

Keeping inline sub-activities alongside goals added choices for the same intention. Attaching sessions directly to milestones would bypass the goal as the unit of attribution. Dropping the old session field would discard historical data.

## Consequences

Goals can be linked and unlinked without moving recorded sessions. Status changes need the [atomic persistence decision](../architecture/2026-11-30-atomic-milestone-status-cascades.md), and elapsed effort across days needs the [historical aggregation decision](../architecture/2026-10-31-separate-milestone-effort-from-daily-evaluation.md).
