# Agent Note: Bombadil browser runtime and isolation

Status: implemented

## Problem

Bombadil on WSL could reach the Windows Vite server but could not instrument its scripts there. Headless Shell also stalled during wheel exploration in the Hub.

## Decision

Build the Vite app in Bombadil mode and serve it on the WSL loopback with an isolated port and temporary output per run. The runner cleans up its own descendant processes. Use the pinned matching browser version for Headless Shell in session runs and full Chrome in Hub and planning runs. Seed the local browser repositories before mounting; drive transitions through UI controls and read a snapshot for properties. Require the intended transitions and keep the trace. [Bombadil execution guide](../../../../packages/bombadil/README.md) · [Test selection](../../../../docs/testing.md#bombadil)

## Alternatives considered

The Windows development server across the WSL boundary allowed networking but failed script instrumentation. One Headless Shell runtime was convenient but could not cover nested wheel behavior reliably.

## Consequences

Tests distinguish a start-up smoke from evidence of domain transitions. The browser harness has no native SQLite, tray, or notification coverage. [Windows smoke](../../../../docs/testing.md#windows-smoke)
