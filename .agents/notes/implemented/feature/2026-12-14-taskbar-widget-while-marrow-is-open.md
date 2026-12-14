# Agent Note: Taskbar widget while Marrow is open

Status: implemented

## Problem

The original widget appeared only after minimizing Marrow. An isolated build on Windows 11 build 26300.10248 showed no Marrow surfaces on either taskbar at launch or with the Hub open during focus and pause. Minimizing created both cards and tints, and activating the secondary card restored Marrow and removed both pairs. [Original minimized widget decision](2026-12-05-minimized-focus-widget.md)

## Decision

The native worker renders each eligible taskbar as soon as it has focus state and the main window is open or minimized. Mouse and UI Automation activation post to the same Tauri restore and focus handler. The visibility checks for the main window and Explorer continue to clear surfaces when their windows are hidden. Fullscreen suppression applies per monitor. [Taskbar contract](../../../../docs/specs/widget-pip.md#taskbar-widget) · [Native worker](../../../../src-tauri/src/taskbar/platform/mod.rs) · [Card activation](../../../../src-tauri/src/taskbar/platform/surface.rs)

This owner-approved decision supersedes minimized-only visibility and clearing on restore in the [original widget decision](2026-12-05-minimized-focus-widget.md). It uses the same layered windows, shared animation clock, and verified placement.

## Alternatives considered

- Retain minimized-only visibility and explain how to open the widget. This requires an extra action after opening Marrow or starting a block.
- Minimize the Hub automatically after launch or focus start. This interrupts planning and access to the Hub controls.

## Consequences

The native animation can run while the Hub is open. The worker applies the existing frame timing, reduced-motion settings, and taskbar eligibility rules.

An isolated Windows 11 build 26300.10248 showed the card and tint on both displays at launch and through focus, pause, resume, and completion. The 1920 × 1080 and 1366 × 768 displays both used 100% scaling. Process-owned card labels exposed the correct running and pause clocks through UI Automation. Hit-tested pointer activation restored the minimized Hub and brought the open background Hub forward. UI Automation restored the minimized Hub. The scripted UI Automation invocation from the open background state did not take foreground in this run. Windows applies foreground permissions to focus requests. [Windows foreground rules](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setforegroundwindow)

Explorer still received hit tests at both taskbar centers. A foreground fullscreen frame removed only the primary surfaces and restoring the frame brought them back. Hiding and showing the main window removed and recreated both pairs, and graceful exit removed them. The focused Rust suite passed 36 tests with the opt-in live slot probe skipped. The paused tint constants were covered by the Rust tests. The live capture did not isolate paused tint stability from the desktop layers underneath. [Windows smoke procedure](../../../../docs/testing.md#windows-smoke)
