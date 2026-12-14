# Agent Note: One session across Hub and concentration views

Status: implemented

## Problem

Returning from concentration obscured the still-running block, and starting another timer could leave the previous clock ticking. The then-current PiP policy also prevented users from checking the Hub while keeping an overlay visible.

## Decision

Keep one live session and let the Hub show the clock and its controls while a block is active. Start and same-day recovery use that same Hub. The service destroys any old focus timer and clears pending pause intervals before building a replacement. The single-window redesign superseded the PiP clauses. The focus-screen removal supersedes the two-view navigation clauses and keeps the shared session lifetime and cleanup rules. [Single-window redesign](2026-11-12-composable-hub-and-single-window.md) · [Focus-screen removal](../simplification/2026-12-14-remove-standalone-focus-screen.md) · [Hub focus and navigation](../../../../docs/specs/hub.md#focus-and-navigation) · [Timer](../../../../docs/specs/timer.md)

## Alternatives considered

The previous overlay design initially made main and widget mutually exclusive, then allowed both windows to coexist. Viewing planning should require neither an overlay nor ending the block. Allowing two independent timers created conflicting updates.

## Consequences

The countdown and pause stay alive while the user navigates the Hub or minimizes the window. The Hub guards competing start and recovery actions and the service owns timer cleanup. [Session service](../../../../src/services/session-service.ts) · [PiP coexistence history](../../archived/architecture/2026-10-30-hub-and-pip-coexistence.md)
