# Agent Note: Local SQLite and session boundaries

Status: implemented

## Problem

The focus ledger needs durable history for the day and later aggregation. The session lifecycle also needs deterministic coverage without bringing the native webview or a database driver into every domain test.

## Decision

Domain models and countdown logic are pure. The application service uses repository and platform interfaces, with SQLite as the Windows record store, in-memory implementations for service tests, and browser adapters for development. Users can seal a session early with the focus earned so far or recover an interrupted record on the same local day. The original blur-to-widget clause was superseded by the [single-window redesign](2026-11-12-composable-hub-and-single-window.md). [Architecture](../../../../docs/architecture.md#code-boundaries) · [Session lifecycle](../../../../docs/specs/sessions.md#lifecycle)

## Alternatives considered

An in-memory ledger alone cannot preserve native records after exit. A native-adapter dependency in the service would make the same domain behavior harder to exercise in tests. A blur-driven widget switch was shipped in earlier work; the current shell keeps navigation and session state separate.

## Consequences

Repositories carry the persistence burden, and synthesized sound uses an adapter that can evolve without changing session state. Use real SQL for migration and transaction evidence because the in-memory repository cannot exercise SQLite locking or rollback. [Testing guide](../../../../docs/testing.md) · [Atomic cascades](2026-11-30-atomic-milestone-status-cascades.md)
