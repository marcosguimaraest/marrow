# Milestones

A milestone groups goals for a larger commitment. Its category and target date are optional. Users can link and unlink recurring, daily, or cycle goals without moving or losing their focus records. [Milestone introduction decision](../../.agents/notes/implemented/feature/2026-10-22-milestone-lifecycle-and-sub-activity-removal.md) · [Goals](goals.md)

## Progress

- Sessions contribute to a milestone through their goal IDs. The milestone totals focus across all recorded days for its enabled linked goals. Its completed-goal count follows the goals' evaluation for the date being viewed. A daily recurrence completed yesterday can become pending today while its earlier focus remains in the total.
- A milestone's percentage follows the share of linked goals completed, with 100% for an explicitly completed milestone. An individual goal can be completed without changing the status of its active parent. [Milestone calculation](../../src/domain/milestone.ts) · [Multi-day aggregation decision](../../.agents/notes/implemented/architecture/2026-10-31-separate-milestone-effort-from-daily-evaluation.md)

## Lifecycle

- A real change to a milestone's status applies to every enabled linked goal, including goals completed independently. Saving metadata or reapplying the current status preserves the existing statuses and completion marks. Completing the milestone gives it and those goals the same UTC instant and local day in SQLite. An explicit move out of completion clears the marks.
- The SQLite cascade runs in the same statement as the milestone update. A failed linked-goal write rolls back the entire milestone edit, including metadata saved with that transition. The repository installs the trigger after the relevant tables and columns are ready. Indexes over migrated columns are created after the columns. [SQLite schema](../../src/infra/sqlite-schema.ts) · [Milestone repository](../../src/infra/sqlite-milestone-repository.ts) · [Atomic cascade rationale](../../.agents/notes/implemented/architecture/2026-11-30-atomic-milestone-status-cascades.md)
- Archiving or abandoning a milestone moves linked enabled goals to that status and removes them from the daily goal list. Deactivation hides the milestone and keeps its linked goals, associations, and session history. An explicit `null` can clear the description, category, or target date in an edit. [Goal repository](../../src/infra/sqlite-goal-repository.ts) · [Modal and relationship decision](../../.agents/notes/implemented/bug-fix/2026-10-28-guard-modal-initialization-and-preserve-explicit-edits.md)

## Cards and editor

The card shows its chosen theme, optional due date, historical focus, and completed-goal count. Activating it expands or collapses the linked list. Right-click and the menu button expose actions such as **VINCULAR META**, **EDITAR MARCO**, and **DESATIVAR MARCO**. [Milestone card](../../src/components/hub/MilestoneCard.svelte) · [Design system](../../DESIGN.md)

The editor puts title, description, category, and due date in the main column and the theme in the side column. Editing also offers lifecycle states and explains the effect on linked goals. The columns share the dialog layout, with save and cancel in the footer and no separate form scroll region. The milestone store refreshes milestone progress after a save. Goal mutations refresh milestone progress, and milestone lifecycle changes refresh the goal list. [Milestone editor](../../src/components/modals/NewMilestoneModal.svelte) · [Milestone store](../../src/stores/milestone-store.ts) · [Bombadil planning fixtures](../../packages/bombadil/README.md#fixtures)
