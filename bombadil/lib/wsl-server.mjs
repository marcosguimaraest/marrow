import { buildShellCommand, quoteShell } from './runtime.mjs';

/**
 * Bombadil's script instrumentation fails for pages fetched across the
 * WSL-to-Windows boundary ("failed getting response body"), leaving the app
 * unrendered. Serving the Windows build from WSL over loopback avoids that
 * boundary while still exercising the exact production bundle.
 */
export function buildServeAndRunScript({
  dist,
  port,
  bombadil,
  chrome,
  ldLibraryPath,
  args,
  timeoutSec,
}) {
  const command = buildShellCommand({
    bombadil,
    chrome,
    ldLibraryPath,
    args,
    timeoutSec,
  });

  return [
    'set -u',
    `DIST=${quoteShell(dist)}`,
    `PORT=${quoteShell(String(port))}`,
    'python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$DIST" >/tmp/marrow-bombadil-server.log 2>&1 &',
    'SERVER_PID=$!',
    'before=""',
    'after=""',
    'cleanup() {',
    '  kill "$SERVER_PID" 2>/dev/null || true',
    '  for pid in ${after:-}; do',
    '    case " ${before:-} " in',
    '      *" $pid "*) ;;',
    '      *) kill -TERM "$pid" 2>/dev/null || true ;;',
    '    esac',
    '  done',
    '}',
    'trap cleanup EXIT INT TERM',
    'ready=0',
    'for _ in $(seq 1 100); do',
    '  if curl -sf "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then ready=1; break; fi',
    '  sleep 0.1',
    'done',
    'if [ "$ready" -ne 1 ]; then',
    '  echo "Bombadil runner: static server did not start" >&2',
    '  cat /tmp/marrow-bombadil-server.log >&2 || true',
    '  exit 3',
    'fi',
    "before=\"$(pgrep -f '[c]hrome-headless-shell' || true)\"",
    command,
    'status=$?',
    "after=\"$(pgrep -f '[c]hrome-headless-shell' || true)\"",
    'echo "BOMBADIL_EXIT=$status"',
    'exit $status',
  ].join('\n');
}
