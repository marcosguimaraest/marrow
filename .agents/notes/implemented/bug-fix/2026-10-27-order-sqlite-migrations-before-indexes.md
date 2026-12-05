# Agent Note: SQLite migration order and initialization retry

Status: implemented

## Problem

Creating indexes over new columns before upgrading an existing database caused SQLite to reject initialization. The cached promise kept rejecting on subsequent requests, while repeated clicks in the editor produced confusing or duplicate saves.

## Decision

Add missing columns before creating their dependent indexes. Reset the cached initialization promise on failure so a subsequent operation can retry. The related editor guard protects the user at its own boundary. [Repository boundaries](../../../../docs/architecture.md#code-boundaries) · [Modal lifecycle](2026-10-28-guard-modal-initialization-and-preserve-explicit-edits.md) · [SQLite definitions](../../../../src/infra/sqlite-schema.ts)

## Alternatives considered

Bundling every index with table creation works for a fresh database. An existing table skips that creation and can still lack the columns. Retaining a rejected initialization promise makes transient failures permanent for the running instance.

## Consequences

Upgrades need evidence from a pre-existing database as well as a clean one. Milestone triggers also depend on the migrated tables and columns. [SQLite tests](../../../../docs/testing.md#real-sqlite) · [Atomic cascades](../architecture/2026-11-30-atomic-milestone-status-cascades.md)
