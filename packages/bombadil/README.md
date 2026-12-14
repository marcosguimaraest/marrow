# Bombadil harness

Exploratory testing for Marrow builds the application in Bombadil mode and runs it in
Bombadil's headless Chromium inside WSL, seeds a deterministic browser-local
fixture, publishes a frozen read-only observation snapshot to the specification,
and stores an inspectable trace for every run.

This package contains the runner and its WSL server. Marrow's named specs live in
`tests/bombadil/specs/` and the app-side fixtures and observation code live in
`tests/bombadil/app/`. [Specifications](../../tests/bombadil/specs/) · [App harness](../../tests/bombadil/app/)

## Pinned runtime

| Component | Version | Location in WSL |
| --- | --- | --- |
| Bombadil | `0.8.0` (Linux x86_64) | `~/.local/bin/bombadil` |
| Chrome for Testing (`chrome-headless-shell`) | `158.0.8127.88` | `~/.local/chrome/chrome-headless-shell-linux64/` |
| NSS/NSpr libraries | Ubuntu 24.04 packages | `~/.local/nss/usr/lib/x86_64-linux-gnu/` |

The runner verifies these versions before every exploration and fails if they do
not match. `--skip-version-check` bypasses the check for a deliberate upgrade.

### User-local setup (no sudo)

```bash
# Bombadil
mkdir -p ~/.local/bin
curl -fsSL https://github.com/antithesishq/bombadil/releases/download/v0.8.0/bombadil-x86_64-linux \
  -o ~/.local/bin/bombadil
chmod +x ~/.local/bin/bombadil

# Chrome for Testing
mkdir -p ~/.local/chrome
curl -fsSL https://storage.googleapis.com/chrome-for-testing-public/158.0.8127.88/linux64/chrome-headless-shell-linux64.zip \
  -o /tmp/chrome-headless-shell.zip
python3 -m zipfile -e /tmp/chrome-headless-shell.zip ~/.local/chrome/
chmod +x ~/.local/chrome/chrome-headless-shell-linux64/chrome-headless-shell

# NSS/NSpr (extracted from Ubuntu packages, user-local)
mkdir -p /tmp/nss-debs ~/.local/nss
cd /tmp/nss-debs
apt-get download libnss3 libnspr4
for deb in *.deb; do dpkg-deb -x "$deb" ~/.local/nss; done
```

The Chrome binary needs `LD_LIBRARY_PATH=$HOME/.local/nss/usr/lib/x86_64-linux-gnu`
when it is launched. The runner exports it automatically.

## Runtime findings

- WSL reaches the Windows Vite server at `http://172.18.144.1:1420/` (HTTP 200),
  so cross-boundary connectivity itself works.
- Bombadil's script instrumentation does **not** work for scripts fetched across
  the WSL-to-Windows boundary. It logs
  `failed to instrument requested script: failed getting response body` and the
  application never executes (`dom_nodes: 45`, no clickable actions).
- A Python HTTP server serves the Windows-built `dist-bombadil` from WSL at
  `http://127.0.0.1:<port>`, where Bombadil can instrument the application.
  The runner binds the port before launching Bombadil. Use distinct `--port`
  values for concurrent runs.
- Each run gets its own temporary directory for browser data. The WSL
  supervisor reaps its own descendants, including detached Chromium children,
  then releases the listener and removes its temporary directory.

## Commands

Run these commands from the repository root.

```bash
# Passing smoke exploration (30s, interrupted-session fixture)
pnpm test:bombadil

# Controlled failing case: must detect the intentional violation
pnpm test:bombadil:violation

# See the intentional violation return runner exit code 1
node packages/bombadil/run.mjs --spec intentional-violation --fixture interrupted-session

# Custom run
node packages/bombadil/run.mjs --spec smoke --fixture interrupted-session --time-limit 10s
node packages/bombadil/run.mjs --spec harness --fixture empty --time-limit 10s
node packages/bombadil/run.mjs --spec smoke --fixture interrupted-session --width 1920 --height 1080

# Inspect a saved trace and print the exact JSON/report commands
node packages/bombadil/run.mjs --inspect packages/bombadil/traces/<run>.bin

# Attempt a best-effort reproduction of a saved trace
node packages/bombadil/run.mjs --reproduce packages/bombadil/traces/<run>.bin \
  --spec intentional-violation --fixture interrupted-session
```

Every exploration builds `dist-bombadil` with `vite build --mode bombadil`
unless `--skip-build` is passed. The runner writes the WSL shell script next to
the trace (`.sh`) and prints a replay command with the original specification,
fixture, port, and viewport. When inspecting a saved trace separately, use the
settings in its sibling `.sh` file to fill in the printed replay command.
New explorations and reproductions write traces under `packages/bombadil/traces/`.
To inspect or replay an existing trace, pass its path to `--inspect` or `--reproduce`,
including traces saved under `bombadil/traces/`.

## Domain suites

The verified runs used Ubuntu WSL, Bombadil 0.8.0, and Chrome for Testing 158.0.8127.88. Session runs use Headless Shell. Install full Chrome for Hub and planning runs so the browser can deliver wheel events to nested scroll areas.

```bash
# Inside Ubuntu WSL, after the user-local setup above
mkdir -p ~/.local/chrome
curl -fLsS https://storage.googleapis.com/chrome-for-testing-public/158.0.8127.88/linux64/chrome-linux64.zip -o /tmp/marrow-bombadil-chrome-linux64.zip
python3 -m zipfile -e /tmp/marrow-bombadil-chrome-linux64.zip ~/.local/chrome
chmod +x ~/.local/chrome/chrome-linux64/chrome ~/.local/chrome/chrome-linux64/chrome_crashpad_handler
```

```powershell
pnpm exec vite build --mode bombadil
node packages/bombadil/run.mjs --spec session --fixture interrupted-session --time-limit 20s --port 4350 --width 1336 --height 768 --chrome-variant headless-shell --distro Ubuntu --skip-build
node packages/bombadil/run.mjs --spec session --fixture session-expiry --time-limit 18s --port 4351 --width 1336 --height 768 --chrome-variant headless-shell --distro Ubuntu --skip-build
node packages/bombadil/run.mjs --spec hub --fixture hub-dense --time-limit 75s --port 4352 --width 1336 --height 768 --chrome-variant full --distro Ubuntu --skip-build
node packages/bombadil/run.mjs --spec hub --fixture hub-dense --time-limit 75s --port 4353 --width 1920 --height 1080 --chrome-variant full --distro Ubuntu --skip-build
node packages/bombadil/run.mjs --spec planning --fixture planning-categories --time-limit 12s --port 4354 --width 1336 --height 768 --chrome-variant full --distro Ubuntu --skip-build
node packages/bombadil/run.mjs --spec planning --fixture planning-goals --time-limit 15s --port 4384 --width 1920 --height 1080 --chrome-variant full --distro Ubuntu --skip-build
node packages/bombadil/run.mjs --spec planning --fixture planning-milestones --time-limit 12s --port 4356 --width 1336 --height 768 --chrome-variant full --distro Ubuntu --skip-build
```

The runner counts reached checkpoints per fixture. The expected counts in command order are 29, 6, 68, 68, 29, 49 and 68. The session suite drives the clock, timed-pause panel, interruption confirmation, summary, and history through the Hub. Inspect a failure using the saved trace and replay with the original fixture, control, browser variant, port and viewport. A controlled double-start violation reproduced. A replay of early completion diverged when a timer tick changed the next available action.

## Fixtures

Fixtures are selected through the URL gate and seeded before the Svelte app
mounts:

- `empty`: default categories, no sessions.
- `interrupted-session`: one deterministic same-day `INTERRUPTED` session with
  `600s` accumulated focus, `1800s` planned, and `120s` paused. Seeding is
  idempotent, so reloads cannot duplicate the record.
- `session-expiry` starts with 1,790 of 1,800 focus seconds saved so the test can resume and observe natural expiry in real time.
- `hub-dense` supplies enough content to exercise drawer, card and panel scrolling at both supported viewports.
- `planning-categories`, `planning-goals` and `planning-milestones` seed the relationships needed to check editor behavior and persisted changes.

The browser fallback repositories store the fixture in `localStorage`; the
native SQLite database is never touched.

## Observation contract

The `bombadil` Vite mode dynamically imports `tests/bombadil/app/bombadil-harness.ts` before
mounting the app. When the URL contains `?bombadil=1`, the harness:

1. seeds the requested fixture;
2. refreshes the existing stores;
3. installs `window.__MARROW_BOMBADIL__` with exactly `{ version, read }`;
4. marks `<html data-bombadil-ready="1" data-bombadil-fixture="...">`.

`read()` returns a deeply frozen, detached snapshot of sessions, categories,
goals, milestones, selected ids, filters, daily stats, and session state.
Specs observe rendered Hub controls through the DOM. The API exposes only the
read function and version.
Production builds do not contain this module or the `__MARROW_BOMBADIL__` API.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Run passed, or the expected violation was detected |
| `1` | Unexpected violation or missing required transition |
| `2` | `--expect-violation` was requested but no violation was found |
| `3` | Setup/runtime failure (missing WSL binaries, trace, build, etc.) |

Bombadil v0.8.0 exits `2` when a property is violated. The runner reads
`bombadil trace <trace> --json` to confirm and name the violation. A process
failure or an outer timeout is reported as a runtime failure.

## Scope and limitations

- Results cover the browser fallback adapters. Native SQLite, Windows
  notifications, and native window behavior require separate verification.
- Bombadil reproduction is best-effort and may report divergence.
- Bombadil's `DoubleClick` action does not emit the browser's real two-click
  sequence (detail 1 then detail 2), so Marrow's multi-click guard rejects it.
  Session specs use normal clicks; Playwright owns canonical double-click
  coverage.
- Git ignores local traces in `packages/bombadil/traces/` and `bombadil/traces/`.
  Attach the relevant trace and the printed inspect/reproduce commands when reporting a failure.
- The suites run locally.
