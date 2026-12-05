export function toWslPath(value) {
  if (!/^[a-zA-Z]:[\\/]/.test(value)) {
    return value.replace(/\\/g, '/');
  }

  const drive = value[0].toLowerCase();
  const rest = value.slice(2).replace(/\\/g, '/');
  return `/mnt/${drive}${rest.startsWith('/') ? '' : '/'}${rest}`;
}

export function quoteShell(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

export function parseGateway(output) {
  const match = /default via (\S+)/.exec(output);
  return match ? match[1] : null;
}

export function buildShellCommand({ bombadil, chrome, ldLibraryPath, args, timeoutSec, execProcess }) {
  const lines = [];
  if (chrome) lines.push(`export CHROME=${quoteShell(chrome)}`);
  if (ldLibraryPath) lines.push(`export LD_LIBRARY_PATH=${quoteShell(ldLibraryPath)}`);

  const command = [bombadil, ...args].map(quoteShell).join(' ');
  const timedCommand = timeoutSec
    ? `timeout --signal=INT --kill-after=10s ${timeoutSec} ${command}`
    : command;
  lines.push(execProcess ? `exec ${timedCommand}` : timedCommand);

  return lines.join('\n');
}
