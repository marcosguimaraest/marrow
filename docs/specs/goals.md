# Goals

Goals track a target amount of focus in one category. A goal may stand alone or belong to a [milestone](milestones.md). Focus counts toward a goal when the session carries that goal's ID.

## Progress and local dates

| Goal type | Evaluation |
| --- | --- |
| `FIXED_DAILY` · **FIXA DIÁRIA** | Uses sessions assigned to the local date being viewed. The next day starts a new recurrence and prior effort remains in history. |
| `DAILY` · **SÓ HOJE** | Uses sessions on the goal's assigned local date. The day's goal list includes the goal only on that date. |
| `CYCLE` · **CICLO** | Uses all sessions linked to the goal across days, including for standalone goals. |

The Hub displays the day's accumulated time for daily goals and all-time accumulated time for cycle goals. The linked-goal list within a milestone includes all attributed time in its accumulated total, while completion and percentage for daily goals still use the applicable date. Percentages round to the nearest whole number and cap at 100. Completion means the evaluated focus reached the target or a valid manual completion applies. Cards retain the status labels **NÃO INICIADA**, **EM ANDAMENTO**, and **CONCLUÍDA**. [Goal calculation](../../src/domain/goal.ts) · [Goal repository](../../src/infra/sqlite-goal-repository.ts) · [Milestone aggregation decision](../../.agents/notes/implemented/architecture/2026-10-31-separate-milestone-effort-from-daily-evaluation.md)

## Completion and deactivation

- **CONCLUIR META** can complete a goal early. Direct completion and milestone cascades record a UTC instant and the corresponding civil date from the same clock reading. A metadata edit preserves both values. Reopening, archiving, or abandoning clears both. [Completion stamp](../../src/domain/goal-completion.ts) · [Local completion decision](../../.agents/notes/implemented/architecture/2026-11-30-goal-completion-instant-and-local-day.md) · [Milestone cascades](milestones.md#lifecycle)
- Manual completion of a fixed daily goal applies only to the saved local day, including after a time zone change. For an older mark, a valid date prefix of the stored completion timestamp supplies the legacy day. If neither is usable, sessions determine the recurrence's progress. Manual completion for a daily or cycle goal persists until its status is changed.
- **REABRIR META** clears manual completion and the card's status is recalculated from logged focus. A completed card shows actual focus without the target duration. A completed or deactivated goal is cleared as the selected focus target. Deactivation hides the goal from active lists and preserves linked session history. [Goal store](../../src/stores/goal-store.ts) · [Early completion decision](../../.agents/notes/implemented/feature/2026-10-31-manual-goal-completion.md)

## Editing and compatibility

- Creating a daily goal or converting a goal to daily uses a valid explicit civil date or the current local date. Editing an existing daily goal preserves its date when omitted. An explicit invalid daily date, including `null`, fails before persistence.
- In partial updates, omission keeps applicable values and `null` clears optional links such as a milestone or cycle. Changing type clears fields that no longer apply. A cycle ID is optional and a nonblank ID is preserved as supplied. The default cycle goal explicitly supplies its cycle ID.
- A legacy daily goal with an unusable date gets a date from a valid creation timestamp in the migration's local time zone. Without a usable timestamp, the record and its history remain available for explicit repair and the goal stays outside the dated list. Valid dates survive repeated migration runs.
- Legacy completion migration preserves the stored instant and materializes its valid date prefix as the completion day. It preserves previously repaired days. SQLite adds missing columns before creating indexes that depend on them. [Goal migration](../../src/infra/sqlite-goal-repository.ts) · [Optional relationship decision](../../.agents/notes/implemented/bug-fix/2026-10-28-guard-modal-initialization-and-preserve-explicit-edits.md)

## Focus target

Selecting a goal displays its summary and, when available, its parent milestone with its completion percentage and completed-goal count. The goal locks the category and duration presets. The duration is the remaining focus rounded up to a whole minute. **INICIAR FOCO (X MIN)** reflects that duration. **Desvincular Meta** restores category choice and the default 45 minutes. Linking or unlinking a cycle goal's milestone preserves its accumulated focus and remaining time. [Hub](hub.md) · [Target binding decision](../../.agents/notes/implemented/feature/2026-10-31-bind-focus-block-to-selected-goal.md)

## Cards and editor

Click, Enter, or Space toggles a goal target. Right-click or the menu button exposes the goal's actions. The themed progress fill uses a solid clipped layer with matching text contrast and covers the whole card on completion. The goal and milestone palettes share the four themes defined through the [design system](../../DESIGN.md). Forest is the default for older records without a theme. [Goal card](../../src/components/hub/GoalCard.svelte) · [Theme mapping](../../src/domain/goal-theme.ts) · [Solid progress decision](../../.agents/notes/implemented/feature/2026-10-31-solid-themed-goal-progress.md)

The editor opens with existing values. The left column holds the title, description, milestone, and category. The right holds the type, target duration, and theme. Choosing a milestone with a category applies that category. Both columns share the dialog layout, with save and cancel together in the footer and no separate form scroll region. [Goal editor](../../src/components/modals/NewGoalModal.svelte) · [Bombadil planning fixtures](../../packages/bombadil/README.md#fixtures)
