# Timer and technical pauses

`TimerEngine` owns countdown state. `SessionService` coordinates records, technical pauses, sound, and expiry. A running countdown ticks once per second. Pausing freezes the remaining focus time. At zero the engine stops ticking and calls the completion handler once for that countdown. [Timer engine](../../src/domain/timer-engine.ts) · [Session service](../../src/services/session-service.ts)

## Pausing and resuming

- The Hub clock starts a ready block, pauses an active block indefinitely, and resumes a paused block. A free pause counts up while focus stays frozen.
- The concentration view also offers a timed pause. It counts down and plays a pause alert at zero. Focus stays paused until the user resumes it. A user can seal the block directly from a technical pause.
- The Hub guards start and recovery while an action is pending or a block is active. When starting or recovering a countdown, the service clears the prior focus timer and pause interval before creating the replacement. Returning to the Hub, switching views, losing window focus, and minimizing preserve the running block or pause. [Background session decision](../../.agents/notes/implemented/architecture/2026-10-30-background-session-navigation.md) [Hub actions](../../src/components/ExpandedHubView.svelte) · [Concentration controls](../../src/components/ActiveSessionView.svelte) · [Single window](widget-pip.md)

## Expiry

The service records the full planned focus duration at timer expiry, plays the completion sound, and requests a notification. The completion flow refreshes the ledger and planning data and returns to the Hub. Early sealing instead records the focus already earned. In-app mute applies to synthesized audio for the current app run. [Sessions](sessions.md) · [Audio service](../../src/infra/web-audio-service.ts) · [Timer unit tests](../../tests/domain/timer-engine.test.ts) · [Bombadil session fixtures](../../packages/bombadil/README.md#fixtures)
