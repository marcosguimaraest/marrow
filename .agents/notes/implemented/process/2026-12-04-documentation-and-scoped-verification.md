# Agent Note: Documentation ownership and scoped local verification

Status: implemented

## Problem

The contributor instructions still described an earlier widget architecture, while current behavior, historical decisions, and future plans appeared together across several documents. Contributors needed a reliable way to find the relevant contract and run the checks that cover their change. [Documentation redesign issue](https://github.com/marcosguimaraest/marrow/issues/1)

## Decision

README describes the app and setup, PRODUCT owns direction and future work, architecture maps the running system, and domain specs own behavioral guarantees. Root AGENTS holds repository rules and sends documentation authors to the docs guide. DESIGN applies from the first concept to new and revised visual choices. Review both the code and the rendered result for visible work. [README](../../../../README.md) · [Product](../../../../PRODUCT.md) · [Runtime map and contracts](../../../../docs/architecture.md) · [Documentation guide](../../../../docs/AGENTS.md) · [Design system](../../../../DESIGN.md)

Use a small Node command to select focused local checks. It inspects tracked and nonignored untracked changes using literal Git paths, includes both sides of a rename, and optionally adds commits since the merge base with a named ref. It runs checks on working-tree contents and rejects staged paths whose working copies differ. Ordinary Markdown gets whitespace checks and a prompt for link and claim review. A root DESIGN edit selects the existing token test once, even in a mixed diff. For code, execute affected behavior directly and write focused tests first where a silent failure would be costly. [Local gate contract](../../../../docs/testing.md#local-changed-file-checks) · [Gate source](../../../../tests/tools/check-changed.mjs) · [Routing regressions](../../../../tests/tools/check-changed.test.js) · [Token regressions](../../../../tests/design-tokens.test.js)

Keep proposals, approval checkpoints, and working checklists in Agent Notes. Move lasting rationale to implemented notes and update the owning references after shipping. Use explicit note paths when handing work to Compound Engineering, whose automatic discovery uses fixed artifact subdirectories. The owner approved the instruction cutover and using this note in place of a numbered ADR. The separate Daily Focus Budget proposal stays at its original address. [Note lifecycle](../../README.md#paths-and-lifecycle) · [Planning and handoff](../../../../docs/AGENTS.md#planning-and-handoff) · [DeepSeek Agent Notes](https://github.com/deepseek-ai/deepseek-harness/blob/master/.agents/notes/README.md)

## Alternatives considered

- A single rulebook or README-centered product and runtime documentation would make it harder to find the owner of a claim and keep future plans apart from shipped behavior.
- Universal test-first work, a design lint, or a cleanup requirement on every legacy UI edit would add work outside the affected scope. A targeted test covers high-risk regressions, and code review plus rendered evidence shows whether the changed design works.
- Written-only check selection leaves routing to each contributor. A dependency graph or immediate CI enforcement would introduce more infrastructure before the local routes are proven. The explicit route table makes the selected evidence visible and reviewable. [Orca changed-check precedent](https://github.com/stablyai/orca/blob/main/AGENTS.md#checks)
- Keeping numbered ADRs, a separate solutions index, and a completed-checklist tree would spread rationale across systems. Lifecycle and topic identify each note, and legacy pointers preserve established addresses where needed. [Legacy decision pointers](../../../../docs/adr/README.md)

## Consequences

Contributors can trace a change from the current contract to the owning verification layer. A passing gate covers the commands it selected. Links, factual claims, rendered behavior, and native Windows integration still require the relevant reviewer evidence. The gate started as a local check and still supports that use. The CI workflow also runs it for pull requests to `main` using the event's base SHA. [Testing guide](../../../../docs/testing.md) · [GitHub Actions](../../../../docs/testing.md#github-actions)
