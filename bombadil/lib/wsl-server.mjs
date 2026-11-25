import { buildShellCommand } from './runtime.mjs';

// Bombadil cannot instrument scripts fetched across the WSL-to-Windows boundary.
// Run the local server and browser in WSL against the same Windows-built bundle.
export function buildServeAndRunScript({
  server,
  dist,
  port,
  bombadil,
  chrome,
  ldLibraryPath,
  args,
  timeoutSec,
}) {
  return buildShellCommand({
    bombadil: 'python3',
    chrome,
    ldLibraryPath,
    args: [server, dist, port, timeoutSec, bombadil, ...args],
    execProcess: true,
  });
}
