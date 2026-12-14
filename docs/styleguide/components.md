# Components

Choose the closest shipped component for the task. In development, open `/#preview` or press Ctrl+Shift+P to try Hub buttons, cards, fields, and the overlay panel with sample data. Use the Hub itself to exercise the create and edit dialogs. [Marrow UI styleguide](../STYLEGUIDE.md) · [Catalog and shortcut](../specs/hub.md#design-and-development-catalog) · [Catalog source](../../src/components/preview/ComponentPreview.svelte)

## Buttons

- Give the main action in each group the strongest treatment. The Hub uses a filled forest **INICIAR FOCO** and a neutral outlined **ESTATÍSTICAS** in the same bar. Use a quieter treatment for secondary actions and keep the ink border and compact hard shadow where they help define the control. [Bottom bar](../../src/components/hub/BottomBar.svelte)
- Use action labels that name the result. Give an icon-only button a specific accessible name, as the goal card does for its menu. Use a button for actions and a link for navigation. Expose a toggle's pressed state, as the **45 MIN** preset does. [Goal card](../../src/components/hub/GoalCard.svelte) · [Duration presets](../../src/components/hub/TopBar.svelte)
- Keep submit and cancel together. Use **INTERROMPER BLOCO** as a reference for wording and grouped actions. It explains that focused time is preserved and places **Interromper Sessão** next to **Cancelar**. The shipped dialog also has a rotated **ATENÇÃO** stamp that projects above the frame. For new or revised dialogs, keep warnings inside the frame and apply the semantic colors and visual restrictions in the foundations guide. [Confirmation wording](../../src/components/ExpandedHubView.svelte) · [Confirmation layout](../../src/components/modals/ConfirmModal.svelte) · [Color pairings](foundations.md#surfaces-and-accents) · [Prohibited motifs](foundations.md#prohibited-motifs)

## Cards

- Give cards a clear title, a neutral base, rounded Marrow corners, an ink stamp border, and a hard offset shadow. Keep the text and key state easy to scan. Wrap long titles and supporting text. [Goal card](../../src/components/hub/GoalCard.svelte) · [Milestone card](../../src/components/hub/MilestoneCard.svelte)
- Keep the goal card's **ALVO** selection and the milestone card's linked-goal expansion separate from their menu buttons. Keep the card's status readable in text and show progress with a number as well as a fill. Confirm that text stays legible on both sides of a goal's solid fill and on the fully themed completed card. In `#preview`, cycle **Tema** and **Progresso**, then select the goal and expand the milestone. [Goal card contract](../specs/goals.md#cards-and-editor) · [Milestone card contract](../specs/milestones.md#cards-and-editor) · [Preview coverage](../../tests/components/preview/ComponentPreview.test.ts)

## Forms

- Use visible labels and native controls. Put related choices under a group label. **MISSÃO DO BLOCO** labels the text input and **DURAÇÃO PERSONALIZADA (MIN)** names its unit. When a selected goal locks the duration, **TEMPO RESTANTE FIXO · CATEGORIA VINCULADA À META** explains the restriction. [Focus setup](../../src/components/hub/FocusSetup.svelte)
- Start edit forms with saved values and preserve drafts while the dialog is open. Explain validation and save failures in text, keep the draft available for retry, and guard against duplicate submission while a save is pending. The goal editor groups its choices under **Ciclo & Escopo** and **Cor da Meta**, with **Cancelar** beside **Salvar Meta**. [Goal editor](../../src/components/modals/NewGoalModal.svelte) · [Form lifecycle](../specs/hub.md#planning-and-dialogs) · [Save and retry coverage](../../tests/e2e/hub-overlays.spec.ts)

## Dialogs

- Use a titled `HubPanel` for an overlay such as **AJUSTES**. The panel keeps **FECHAR** in its header and scrolls the body when needed. In `#preview`, open **ABRIR PAINEL DE DEMONSTRAÇÃO** and close it with the close control or Escape. [Overlay panel](../../src/components/hub/HubPanel.svelte) · [Preview coverage](../../tests/components/preview/ComponentPreview.test.ts)
- Use a named modal for a focused edit or confirmation. Give it a clear heading and keep dismiss and commit actions visible. The Hub's `modalFocus` action places initial focus, contains Tab and Shift+Tab, handles Escape, and restores focus to the opener or a fallback. When the category dialog opens from **AJUSTES**, the panel underneath becomes inert. [Hub modal wiring](../../src/components/ExpandedHubView.svelte) · [Focus action](../../src/components/hub/modal-focus.ts) · [Dialog contract](../specs/hub.md#planning-and-dialogs) · [Browser coverage](../../tests/e2e/hub-overlays.spec.ts)
