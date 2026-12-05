# Agent Notes

Agent Notes record consequential proposals and shipped decisions. They explain the problem, alternatives, and trade-offs that the code and current references cannot show on their own. The [runtime map and specs](../../docs/architecture.md#domain-contracts), [design system](../../DESIGN.md), and [testing guide](../../docs/testing.md) own current guarantees and procedures.

## Paths and lifecycle

Use one Markdown file at `{lifecycle}/{class}/YYYY-MM-DD-topic.md`. Use the first known proposal date, with the first Git appearance as a fallback for older records, and a lowercase, hyphenated topic. Find related decisions by browsing the lifecycle and class directories or searching their contents. Link directly to individual notes with relative paths.

- **`proposed/`** holds consequential work awaiting approval or still being implemented. Include the owner approval checkpoint and a testable working checklist. The repository's [workflow](../../AGENTS.md) governs the planning location during transition.
- **`implemented/`** records the shipped decision and its rationale. Keep facts and links current as code moves. A substantive change in decision requires a new or explicitly superseding note.
- **`rejected/`** keeps a declined proposal while its rationale can prevent a plausible mistake. Retain the proposal and record the reason for rejection in its status line.
- **`archived/`** holds frozen records of implemented decisions with historical value. Use them to understand earlier choices. Current authority lives in the active notes and their owning references.

## Classes

| Class | Use |
| --- | --- |
| `feature` | A user-facing capability or durable behavior choice. |
| `bug-fix` | A lasting correction for a defect or gap. |
| `simplification` | Removal of behavior, code, or surface area. |
| `architecture` | A boundary or structural decision in shipped code. |
| `process` | Contributor tooling, policy, and workflow. |
| `testing` | Test infrastructure and verification strategy. |

## Note format

Begin the first line with `# Agent Note: <title>`, leave one blank line, then write `Status: proposed`, `Status: implemented`, or `Status: rejected — <reason>`. Start the body with `## Problem`.

- For proposals, add `## Proposal`, `## Alternatives considered`, `## Acceptance criteria`, and `## Risks`. Put the approval checkpoint and checklist with the acceptance criteria. Include affected files, contract changes, and the evidence needed to close the work.
- For implemented notes, add `## Decision`, `## Alternatives considered`, and `## Consequences`. Describe what shipped in the present tense. Link to the current contract, tests, and any remaining coverage gaps.
- For rejected notes, retain the proposal sections and record the reason on the status line.
- When archiving, keep `Status: implemented` and add `Archived: YYYY-MM-DD` immediately below. Resolve its links before freezing it and preserve the historical language.

Use English for new active material. Use [the note instructions](AGENTS.md) when changing a decision or moving a record.
