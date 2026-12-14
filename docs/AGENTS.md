# Writing Marrow documentation

Follow the [repository workflow](../AGENTS.md) for approval, review, and verification. This guide covers Markdown across the repository, including root documents. Write standing documentation in English. Preserve the original language of historical records and the shipped labels when quoting the interface.

## Document owners

| Reference | What belongs there |
| --- | --- |
| [README.md](../README.md) | What ships, prerequisites, setup commands, and navigation. |
| [PRODUCT.md](../PRODUCT.md) | Product direction, commitments, and clearly labeled future work. |
| [Architecture](architecture.md) | The current runtime, boundaries, and implementation entry points. |
| [Domain specs](architecture.md#domain-contracts) | The guarantees, invariants, lifecycle rules, and compatibility behavior for each domain. |
| [UI styleguide](STYLEGUIDE.md) | Required visual and interaction rules, with topic guides and rendered examples. |
| [DESIGN.md](../DESIGN.md) | Canonical design token values consumed by the frontend build. |
| [Testing guide](testing.md) | Suite ownership, focused commands, and the evidence each environment can provide. |
| [Package index](../packages/README.md) | Repository-owned packages and links to their operating guides. |
| [Agent Notes](../.agents/notes/README.md) | Consequential proposals and the durable rationale, alternatives, and consequences of decisions. |

Keep types, SQL definitions, test implementation, and fixtures in code. Link to the owning source and describe the guarantee in the spec. Verify current claims against the implementation and active decisions. Keep unshipped behavior in a proposal or the product roadmap. Record evidence gaps where they affect an existing guarantee or procedure.

## Planning and handoff

Search implemented and proposed notes before drafting a consequential change. Use one dated Markdown file under `.agents/notes/proposed/<class>/` with an owner approval checkpoint and a testable checklist. After shipping, update the affected current references and move the lasting rationale into `implemented/`. Keep useful rejection rationale in `rejected/` and freeze superseded records with historical value in `archived/`. Repair inbound links when moving a note. [Note format and lifecycle](../.agents/notes/README.md) · [Note maintenance](../.agents/notes/AGENTS.md)

When handing work to Compound Engineering, pass the exact repo-relative path to the proposed note and link any implemented notes the task depends on. Its automatic discovery looks in the fixed `plans/` and `solutions/` subdirectories of a single docs root. An explicit handoff keeps Marrow's lifecycle directories discoverable without parallel copies.

The [Daily Focus Budget proposal](plans/2026-10-28-daily-focus-budget.md) predates this convention and remains open at its original path pending its owner's disposition. Put new consequential proposals in Agent Notes.

## Review documentation changes

Review the diff for scope and whitespace, open changed relative links and anchors, and confirm changed factual claims against their sources. Run the [local changed-file gate](testing.md#local-changed-file-checks). Ordinary prose uses document checks. A root `DESIGN.md` edit also runs the focused token test, and mixed changes combine the relevant routes. [Repository verification rules](../AGENTS.md#verification)

The [documentation and verification decision](../.agents/notes/implemented/process/2026-12-04-documentation-and-scoped-verification.md) records why these rules use document owners and a scoped local gate.
