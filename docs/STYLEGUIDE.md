# Marrow UI styleguide

Read this guide before designing, sketching, or changing Marrow's UI. Open the topic guides that apply to the work. Marrow uses Neo-Brutalism Pure: digital white and clean neutrals, solid ink outlines, hard offset shadows, and color tied to a role. [Canonical design tokens](../DESIGN.md) · [Contributor instructions](../AGENTS.md#design-and-code-review)

## Rules for UI changes

- **Reflow before clipping.** At supported window sizes, keep the primary task, its state, and its controls fully visible and operable together. Give secondary overflow a designated scroll region. [Layout and viewport checks](styleguide/layout.md)
- **Choose tokens by role.** Pair surfaces with legible foregrounds and use the established type, spacing, border, shadow, radius, and motion tokens. [Foundations and visual restrictions](styleguide/foundations.md)
- **Start with the closest working component.** Match its role and interaction states. The development catalog shows Hub components with sample data. [Component patterns](styleguide/components.md) · [Development catalog](specs/hub.md#design-and-development-catalog)
- **Verify the rendered flow.** Check the actual viewport and component state. Use the pointer and keyboard to exercise affected controls and check reduced motion where relevant. [Interaction and review](styleguide/interaction-and-review.md) · [Testing procedure](testing.md#playwright)

When a guide is silent, check the closest shipped component and the relevant domain spec. Bring unresolved design departures to the owner before implementing them. [Domain contracts](architecture.md#domain-contracts)
