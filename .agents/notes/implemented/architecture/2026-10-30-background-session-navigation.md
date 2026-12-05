# Agent Note: One session across Hub and concentration views

Status: implemented

## Problem

Returning from concentration obscured the still-running block, and starting another timer could leave the previous clock ticking. The then-current PiP policy also prevented users from checking the Hub while keeping an overlay visible.

## Decision

The Hub and concentration share one live session. Returning to the Hub changes views without tearing down the timer or the pause. During a session the Hub shows the clock and its controls in place of setup; `VOLTAR AO FOCO` reopens concentration. Start and same-day recovery from the Hub stay in the Hub. The service destroys any old focus timer and clears pending pause intervals before building a replacement. The [single-window redesign](2026-11-12-composable-hub-and-single-window.md) superseded PiP coexistence, commands, overlay controls and bridge state only. [Hub focus and navigation](../../../../docs/specs/hub.md#focus-and-navigation) · [Timer](../../../../docs/specs/timer.md)

## Alternatives considered

The previous overlay design initially made main and widget mutually exclusive, then allowed both windows to coexist. Viewing planning should require neither an overlay nor ending the block. Allowing two independent timers created conflicting updates.

## Consequences

The countdown and pause stay alive through navigation and minimization. The Hub guards competing start and recovery actions and the service owns timer cleanup. [Session service](../../../../src/services/session-service.ts) · [PiP coexistence history](../../archived/architecture/2026-10-30-hub-and-pip-coexistence.md)
