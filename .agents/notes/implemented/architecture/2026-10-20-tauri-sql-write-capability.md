# Agent Note: Tauri SQL write capability for the main window

Status: implemented

## Problem

The Windows app could load the database but could not create tables or persist sessions. Tauri rejected `sql.execute` at the IPC boundary. Browser fallback never exercises that boundary.

## Decision

The capability for `main` explicitly grants `sql:allow-execute` in addition to `sql:default`. The latter covers load, close, and select. SQL writes and DDL use the plugin's execute command. Compare any new plugin call with the installed capability manifest and the app's declared grants. [Window capabilities](../../../../src-tauri/capabilities/default.json) · [Storage contract](../../../../docs/specs/sessions.md#storage-and-compatibility)

## Alternatives considered

Relying on the plugin defaults looked sufficient while exercising loads and reads. It leaves execute denied independently of SQL syntax.

## Consequences

The native webview can migrate and write SQLite. Verify capability changes through Tauri using the normal path because the browser and Node SQLite regressions use other adapters. [Windows smoke](../../../../docs/testing.md#windows-smoke)
