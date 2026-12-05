# Agent Notes instructions

Use the [Agent Notes format and lifecycle](README.md). Search implemented and proposed notes for the mechanism or contract before creating a record. The owning [current references](../../docs/architecture.md#domain-contracts) carry the guarantees; notes carry rationale, alternatives, consequences, and evidence gaps.

Obtain owner approval before implementing a consequential proposal or reversing an accepted decision. Follow the [repository workflow](../../AGENTS.md) for the approval and planning location. Once the approved work ships and its evidence is recorded, move the lasting decision into `implemented/`, update the current references, and resolve inbound links.

For partial supersession, keep the affected notes active. Link them in both directions and identify the clauses that still apply. For full supersession, preserve unique rationale, alternatives, consequences, evidence and gaps in the successor, or freeze the original under `archived/` when it has historical value. Redirect live inbound links to the new owner. Keep a short pointer at a legacy address when a live or established external reference still needs it.

Files under `archived/` are frozen after migration. Preserve their language, content, and paths. Link to them as historical evidence. Proposed notes that become obsolete belong in `rejected/` when the rejection rationale remains useful.
