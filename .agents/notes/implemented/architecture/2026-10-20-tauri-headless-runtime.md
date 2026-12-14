# Agent Note: Tauri desktop shell and headless session runtime

Status: implemented

## Problem

Marrow needs a small Windows desktop shell with native notifications. The owner supplies the visual design, and the timer and session rules need to be testable independently of the shell and presentation.

## Decision

Tauri 2 supplies the Windows webview and native integrations. Vite, Svelte with TypeScript, and thin stores present state from domain and application services. The timer, session lifecycle, and notification decisions stay in headless modules. Native expiry notifications use the Tauri notification plugin, and Web Audio synthesizes cues in the webview. The [single-window redesign](2026-11-12-composable-hub-and-single-window.md) supersedes only the original window-mode clause. The [background session decision](2026-10-30-background-session-navigation.md) keeps the session lifetime independent of navigation. [Architecture](../../../../docs/architecture.md) · [Notification adapter](../../../../src/infra/tauri-notification-adapter.ts)

## Alternatives considered

The original decision favored Tauri's lighter shell over Electron. Tying timer and notification logic to the component tree would couple session lifetime to view mounting and require loading the shell to test domain behavior. The original compact and expanded window modes were replaced after the PiP experiments.

## Consequences

The owner can change the visual shell without reimplementing the timer. Domain and service tests can use interfaces and in-memory adapters. Building the desktop binary still needs Rust and the Windows C++ toolchain. [Desktop setup](../../../../README.md#prerequisites) · [Original window modes](../../archived/architecture/2026-10-20-original-stack-and-widget-modes.md)
