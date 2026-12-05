# Work categories

Categories organize focus time into named areas. The Hub lets users choose a category for an untargeted block. A block targeted at a goal uses the goal's category. [Goals](goals.md#focus-target)

## Lifecycle

- The default categories are **JOURNAL**, **CÓDIGO & DEV**, **ESCRITA & ZINE**, and **ESTUDO & LEITURA**. Initialization fills in missing defaults while preserving existing customizations. Users can also create their own categories. All categories, including defaults, can be renamed and given a different icon.
- Deactivation hides a custom category from active lists and preserves its session history. The daily ledger still includes time recorded against deactivated categories. The repository protects default categories from deactivation.
- In the Hub, a category with linked goals in the loaded active goal list is blocked from deactivation. Reassign or deactivate those goals before deactivating the category. [Category actions](../../src/components/ExpandedHubView.svelte) · [Category lifecycle decision](../../.agents/notes/implemented/architecture/2026-10-22-preserve-history-on-deactivation.md)
- Goals and milestones replaced sub-activities in the planning flow. Historical session fields remain readable for compatibility. [Sessions](sessions.md#storage-and-compatibility) · [Sub-activity removal decision](../../.agents/notes/implemented/feature/2026-10-22-milestone-lifecycle-and-sub-activity-removal.md)

## Editor

The editor starts with the current name and icon when editing. The name step leads to a choice of fifteen icons. Moving between steps and selecting an icon preserve the draft. **Salvar Categoria** or **Salvar Alterações** commits from the icon step. [Category editor](../../src/components/modals/NewCategoryModal.svelte)

The category domain owns defaults and normalization. The SQLite repository owns persistence and the browser's in-memory fallback. Bombadil's planning fixtures cover editing and deactivation. [Category domain](../../src/domain/category.ts) · [Category repository](../../src/infra/sqlite-category-repository.ts) · [Bombadil planning fixtures](../../packages/bombadil/README.md#fixtures)
