# Agent Note: Create version tags during manual releases

Status: implemented

## Problem

Preparing a draft release required pushing a version tag before the checks and installer build. The manual release build also failed on the hosted Windows runner because an extra separator reached Cargo before `--locked`. [Original delivery procedure](../../proposed/process/2026-12-05-github-actions-ci-and-windows-delivery.md#windows-delivery) · [Failed installer build](https://github.com/marcosguimaraest/marrow/actions/runs/49362110881/job/151911768262#step:7)

## Decision

- The owner approved a manual release workflow. With **Create release draft** unchecked, a dispatch builds a Windows x64 installer artifact from the selected ref. With it checked, an owner dispatch from `main` validates and builds the exact event commit after running full CI. The tag comes from the matching version in the JS, Tauri, and Cargo manifests. Both modes call the installed Tauri CLI directly so a single separator forwards `--locked` to Cargo. [Release workflow](../../../../.github/workflows/release.yml) · [Release procedure](../../../../README.md#prepare-a-release)
- The draft job alone can write. It verifies the installer by artifact ID, serializes writes by version, and creates the lightweight tag at the packaged commit using the built-in workflow token. It then creates a draft with the installer. The owner verifies that Marrow installs, launches, and uninstalls before publishing the draft. This decision supersedes the earlier tag-push trigger, tag validation and release writes, and packaging command. The original CI job layout, read-only verification and packaging, installer artifact requirements, and owner smoke still apply. [Original delivery procedure](../../proposed/process/2026-12-05-github-actions-ci-and-windows-delivery.md#windows-delivery) · [Create a Git ref](https://docs.github.com/en/rest/git/refs#create-a-reference)

## Alternatives considered

- A second tag-push trigger would also start drafts when maintainers pushed tags outside the manual procedure.
- A follow-up tag-push workflow would need a personal access token or GitHub App. Keeping the jobs in one run lets the draft consume the verified artifact using the built-in token. [Workflow token behavior](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow#triggering-a-workflow-from-a-workflow)
- A dispatch version input would repeat the version already committed to the manifests.

## Consequences

- Tag and release creation are separate GitHub requests. A rerun can reuse a matching tag after an interrupted draft creation. A tag on a different commit, a release with a missing tag, or an incomplete or conflicting draft requires owner review.
- The Windows package command produced exactly one nonempty NSIS installer and left both lockfiles clean. The workflow steps validated the real manifests and event commit and rejected unauthorized requests, invalid versions, and missing artifact IDs. Mocked GitHub responses covered tag creation, draft reuse, conflicting tags, interrupted uploads, API failures, and tag movement during drafting. Hosted proof still requires an installer-only dispatch of the updated workflow and a separately authorized release dispatch. [GitHub Actions evidence](../../../../docs/testing.md#github-actions)
