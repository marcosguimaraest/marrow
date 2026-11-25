export function withBombadilGate(origin, fixture = 'empty', control = null) {
  const url = new URL(origin);
  url.searchParams.set('bombadil', '1');
  url.searchParams.set('fixture', fixture);
  if (control) url.searchParams.set('control', control);
  return url.toString();
}

function commonArgs({ width, height, chromeVariant }) {
  return [
    '--headless',
    '--no-sandbox',
    '--chrome-variant',
    chromeVariant,
    '--width',
    String(width),
    '--height',
    String(height),
  ];
}

export function buildTestArgs(options) {
  return [
    'browser',
    'test',
    ...commonArgs(options),
    '--time-limit',
    options.timeLimit,
    '--exit-on-violation',
    '--output-path',
    options.trace,
    options.origin,
    options.spec,
  ];
}

export function buildReproduceArgs(options) {
  return [
    'browser',
    'test',
    ...commonArgs(options),
    '--reproduce',
    options.trace,
    '--output-path',
    options.replayTrace,
    options.origin,
    options.spec,
  ];
}

export function buildTraceArgs(trace, { json = true } = {}) {
  return json ? ['trace', trace, '--json'] : ['trace', trace];
}

export function buildInspectArgs(trace) {
  return ['browser', 'inspect', '--no-open', trace];
}

export function traceHasViolations(jsonl) {
  return jsonl
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .some((line) => {
      try {
        const entry = JSON.parse(line);
        return Array.isArray(entry?.metadata?.violations) && entry.metadata.violations.length > 0;
      } catch {
        return false;
      }
    });
}
