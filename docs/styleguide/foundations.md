# Visual foundations

Marrow's Neo-Brutalism Pure uses digital white, cool neutrals, solid ink outlines, and hard offset shadows. Choose tokens by their role. Root `DESIGN.md` owns their values, and Tailwind and PostCSS expose them as utilities and CSS variables. [Marrow UI styleguide](../STYLEGUIDE.md) · [Design tokens](../../DESIGN.md) · [Token pipeline](../architecture.md#code-boundaries) · [Shared styles](../../src/app.css)

## Surfaces and accents

Use the following pairings for new or revised work. Keep the main canvas white and use container tones to group content or show hover. Check the text and controls over the actual surface in every state, including across planning progress fills.

| Role | Background and foreground |
| --- | --- |
| Canvas, cards, and inputs | Use `surface`, `surface-bright`, or a clean `surface-container-*` tone with `on-surface`. Use `on-surface-variant` for supporting copy where it remains legible. |
| Inverse surfaces | Pair `inverse-surface` with `inverse-on-surface`. |
| Main focus action | Pair forest `primary` with `on-primary`, or `primary-container` with `on-primary-container`. |
| Planning emphasis and caution | Pair terracotta `secondary` or `secondary-container` with the corresponding `on-secondary` or `on-secondary-container` foreground. |
| Small highlights | Pair amber `tertiary` with ink `on-tertiary`. If using `tertiary-container`, pair it with `on-tertiary-container`. |
| Errors and destructive confirmation | Use `error-container` with `on-error-container` for error messages and `error` with `on-error` for a filled destructive confirmation. State the problem or consequence in words. |

- **Selection** follows the control. The Hub uses forest for selected duration presets and tabs, ink for filters, and a terracotta outline and **ALVO** label for the selected focus target. Terracotta also appears on **+ NOVA META** and on existing destructive actions like **INTERROMPER**. Keep selection, caution, and destructive intent clear through labels, visual treatment, and the control's selected or pressed state where applicable. [Duration presets](../../src/components/hub/TopBar.svelte) · [Planning drawer](../../src/components/hub/PlanningDrawer.svelte) · [Goal card](../../src/components/hub/GoalCard.svelte) · [Focus summary](../../src/components/hub/FocusSummary.svelte)
- **Planning themes** are user choices. Reuse the shared Floresta, Âmbar, Terracota, and Nanquim mapping for goal progress and completion and for milestone headers and progress. The main themed fills use light text on forest, terracotta, and ink, and dark text on amber. [Theme names in the editor](../../src/components/modals/NewGoalModal.svelte) · [Theme mapping](../../src/domain/goal-theme.ts) · [Goal card contract](../specs/goals.md#cards-and-editor) · [Milestone card contract](../specs/milestones.md#cards-and-editor)
- **Terracota small text** has a contrast gap. The 12px milestone **PRAZO** label and the goal's 12px elapsed/target text on the themed face use amber on terracotta at 2.46:1. In `#preview`, choose **TERRACOTTA** and **Progresso: 100%** to see the deadline and the completed goal's elapsed time on solid fills. For comparable new or revised text, use `text-surface-bright`, the existing Terracota title foreground, which has 4.93:1 contrast on that fill. [Theme mapping](../../src/domain/goal-theme.ts) · [Milestone deadline](../../src/components/hub/MilestoneCard.svelte) · [Goal time readout](../../src/components/hub/GoalCard.svelte)
- **Error feedback** in the Hub uses the `error-container` pairing. Existing editor alerts and confirmation buttons also use terracotta. Follow the error pairings above when adding or revising those treatments. [Hub alert and confirmation wiring](../../src/components/ExpandedHubView.svelte) · [Goal editor](../../src/components/modals/NewGoalModal.svelte) · [Confirmation](../../src/components/modals/ConfirmModal.svelte)

## Type, spacing, and depth

- Use Clash Display for headings, large metrics, button labels, and short status stamps. Use Plus Jakarta Sans for body copy, descriptions, and supporting readouts. Choose a matching font and text utility from the `headline-*`, `metric-display`, `label-*`, or `body-*` scale. Use the mobile headline variants where the title needs to reflow. [Typography tokens](../../DESIGN.md) · [Hub clock](../../src/components/hub/KineticClockCluster.svelte)
- Use `space-*` for padding and gaps, and `gutter` and `margin` with their desktop variants for layout. Keep labels close to their fields and leave more space between separate groups. [Spacing tokens](../../DESIGN.md)
- Use `rounded-marrow` for cards and panels, a smaller radius for compact controls, and `rounded-full` for pills. Use solid ink stamp borders. Choose `stamp-border-sm` for compact details, `stamp-border` for standard cards and controls, and `stamp-border-thick` for prominent edges. [Shared styles](../../src/app.css)
- Use hard, unblurred offset shadows to show elevation. Keep smaller levels on controls and reserve larger levels for raised surfaces such as overlay panels. [Primary and secondary buttons](../../src/components/hub/BottomBar.svelte) · [Overlay panel](../../src/components/hub/HubPanel.svelte)
- Use `.btn-press` for physical press feedback and `ease-marrow` for transitions like the planning drawer. Today `.btn-press` translates the control 2px on both axes even with reduced motion enabled. For new or revised controls, override that translation under `prefers-reduced-motion: reduce` and keep a pressed cue such as the collapsed shadow. The Hub drawer disables its transition and the clock keeps its state labels with rotation disabled. [Press styles](../../src/app.css) · [Drawer transition](../../src/components/hub/SplitPlaneLayout.svelte) · [Clock motion](../../src/components/hub/KineticClockCluster.svelte)

## Prohibited motifs

- Keep kraft paper, yellowed or warm backgrounds, and drafting or graph-paper grids out of the UI.
- Keep translucent rotated washi tape, imitation masking tape, and binder tabs that project outside panels out of the UI.
- Keep retro hardware and ROM telemetry out of the UI. This includes twelve-segment ROM meters, chip or ROM labels that imitate hardware readouts, and `[HONK!]` stamp badges. [Visual restrictions](../../DESIGN.md)
