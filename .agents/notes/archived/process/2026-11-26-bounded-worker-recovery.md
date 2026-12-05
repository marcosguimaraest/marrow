# Agent Note: Recover incomplete workers with bounded implementation stages

Status: implemented
Archived: 2026-12-04

Historical record of worker recovery during the card-snap change.

## Context

In the card-snap work, the initial broad implementation assignment ended after document reads. Its replacement produced only geometry helpers. Neither report established readiness for review.

The coordinator then assigned bounded stages to the requested implementation model, GPT-6.1 Sol Low. Geometry and gestures, drawer integration, missing lifecycle coverage, browser checks, and final validation were completed through successive assignments.

## Guidance

For this recovery pattern, each assignment should name the existing artifact, the remaining behavior, the permitted files, and the evidence required for completion. Preserve completed work and carry its API and validation results into the next assignment. Keep incomplete stages open in the implementation record.

Use the worker's outcome and evidence to decide the next step. A finished turn or a passing subset of tests does not establish feature completion. When a usage limit interrupts work, inspect the current assignment before starting a replacement; this session's interrupted closure worker later completed its report.

## Why This Matters

The stages made remaining work explicit and allowed the coordinator to distinguish progress from completion. Independent GPT-6.1 Sol High review subsequently found two reproducible defects despite passing suites; regression fixes and re-review closed both findings.

## When to Apply

Use this as a recovery option for incomplete assignments. This session does not establish a general capability ranking between models or prove why the earlier attempts stopped.

The durable record for another chat or worktree is the committed code, tests, specifications and ADRs. Carry unresolved limits explicitly, including the physical-trackpad check in [ADR 0019](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0019-desktop-planning-card-snap.md).
