import { describe, expect, it } from 'vitest';
import {
  buildInspectArgs,
  buildReproduceArgs,
  buildTestArgs,
  buildTraceArgs,
  traceHasViolations,
  withBombadilGate,
} from '../bombadil/lib/commands.mjs';
import { loadConfig } from '../bombadil/lib/config.mjs';
import { buildShellCommand, parseGateway, quoteShell, toWslPath } from '../bombadil/lib/runtime.mjs';
import { buildServeAndRunScript } from '../bombadil/lib/wsl-server.mjs';
import { EXIT_CODES, evaluateOutcome, parseTimeLimit } from '../bombadil/lib/outcome.mjs';

describe('Bombadil WSL app server', () => {
  it('serves the Windows build from WSL loopback and cleans up every process', () => {
    const script = buildServeAndRunScript({
      dist: '/mnt/c/repo/dist-bombadil',
      port: 4173,
      bombadil: '/home/user/.local/bin/bombadil',
      chrome: '/home/user/.local/chrome/chrome-headless-shell',
      ldLibraryPath: '/home/user/.local/nss/usr/lib/x86_64-linux-gnu',
      args: ['browser', 'test', 'http://127.0.0.1:4173', '/mnt/c/repo/spec.ts'],
      timeoutSec: 55,
    });

    expect(script).toContain(
      'python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$DIST"'
    );
    expect(script).toContain('trap cleanup EXIT INT TERM');
    expect(script).toContain('curl -sf "http://127.0.0.1:$PORT/"');
    expect(script).toContain('kill "$SERVER_PID"');
    expect(script).toContain("pgrep -f '[c]hrome-headless-shell'");
    expect(script).toContain('timeout --signal=INT --kill-after=10s 55');
    expect(script).toContain("'/home/user/.local/bin/bombadil' 'browser' 'test'");
  });
});

describe('Bombadil result handling', () => {
  it('fails when a normal run finds a violation', () => {
    expect(evaluateOutcome({ expectViolation: false, violations: [] })).toEqual({
      exitCode: EXIT_CODES.pass,
      status: 'passed',
    });
    expect(evaluateOutcome({ expectViolation: false, violations: [{ name: 'x' }] })).toEqual({
      exitCode: EXIT_CODES.unexpectedViolation,
      status: 'unexpected-violation',
    });
  });

  it('passes only when the controlled failing case actually violates', () => {
    expect(evaluateOutcome({ expectViolation: true, violations: [{ name: 'intentional' }] })).toEqual({
      exitCode: EXIT_CODES.pass,
      status: 'expected-violation-detected',
    });
    expect(evaluateOutcome({ expectViolation: true, violations: [] })).toEqual({
      exitCode: EXIT_CODES.expectedViolationMissing,
      status: 'expected-violation-missing',
    });
  });

  it('converts Bombadil time limits into a process timeout budget', () => {
    expect(parseTimeLimit('30s')).toBe(30_000);
    expect(parseTimeLimit('500ms')).toBe(500);
    expect(parseTimeLimit('2m')).toBe(120_000);
    expect(parseTimeLimit('15')).toBe(15_000);
    expect(() => parseTimeLimit('soon')).toThrow(/invalid time limit/i);
  });
});


describe('Bombadil runtime configuration', () => {
  it('pins the verified Bombadil and Chrome for Testing releases', () => {
    const config = loadConfig();

    expect(config.bombadilVersion).toBe('0.8.0');
    expect(config.chromeVersion).toBe('158.0.8127.88');
    expect(config.chromeVariant).toBe('headless-shell');
    expect(config.buildMode).toBe('bombadil');
    expect(config.buildDir).toBe('dist-bombadil');
    expect(config.traceDir).toBe('bombadil/traces');
  });
});

describe('Bombadil command builders', () => {
  const base = {
    origin: 'http://172.18.144.1:4173',
    spec: '/mnt/c/repo/bombadil/specs/smoke.ts',
    trace: '/mnt/c/repo/bombadil/traces/run.bin',
    timeLimit: '30s',
    width: 1336,
    height: 768,
    chromeVariant: 'headless-shell',
  };

  it('builds a bounded headless test command with an explicit trace file', () => {
    const args = buildTestArgs(base);

    expect(args.slice(0, 2)).toEqual(['browser', 'test']);
    expect(args).toContain('--headless');
    expect(args).toContain('--no-sandbox');
    expect(args).toEqual(expect.arrayContaining(['--chrome-variant', 'headless-shell']));
    expect(args).toEqual(expect.arrayContaining(['--width', '1336', '--height', '768']));
    expect(args).toEqual(expect.arrayContaining(['--time-limit', '30s']));
    expect(args).toEqual(expect.arrayContaining(['--exit-on-violation']));
    expect(args).toEqual(expect.arrayContaining(['--output-path', base.trace]));
    expect(args.slice(-2)).toEqual([base.origin, base.spec]);
  });

  it('builds a reproduction command without exploration-only flags', () => {
    const args = buildReproduceArgs(base);

    expect(args).toContain('--reproduce');
    expect(args).toEqual(expect.arrayContaining(['--reproduce', base.trace]));
    expect(args).not.toContain('--time-limit');
    expect(args).not.toContain('--exit-on-violation');
    expect(args.slice(-2)).toEqual([base.origin, base.spec]);
  });

  it('builds trace inspection and inspect-server commands', () => {
    expect(buildTraceArgs('/mnt/c/trace.bin')).toEqual(['trace', '/mnt/c/trace.bin', '--json']);
    expect(buildInspectArgs('/mnt/c/trace.bin')).toEqual(['browser', 'inspect', '--no-open', '/mnt/c/trace.bin']);
  });

  it('adds the explicit harness gate and fixture to the origin', () => {
    expect(withBombadilGate('http://127.0.0.1:4173', 'interrupted-session')).toBe(
      'http://127.0.0.1:4173/?bombadil=1&fixture=interrupted-session'
    );
    expect(withBombadilGate('http://127.0.0.1:4173/', 'empty')).toBe(
      'http://127.0.0.1:4173/?bombadil=1&fixture=empty'
    );
  });

  it('detects violations from the trace JSONL instead of relying on the process code', () => {
    expect(traceHasViolations('{"index":0,"metadata":{"violations":[]}}\n')).toBe(false);
    expect(traceHasViolations('{"index":0,"metadata":{"violations":[{"name":"intentional"}]}}\n')).toBe(true);
    expect(traceHasViolations('')).toBe(false);
  });
});

describe('Bombadil WSL runtime helpers', () => {
  it('converts Windows paths to WSL mount paths', () => {
    expect(toWslPath('C:\\Users\\Administrator\\repo\\trace.bin')).toBe('/mnt/c/Users/Administrator/repo/trace.bin');
    expect(toWslPath('D:/data/repo')).toBe('/mnt/d/data/repo');
    expect(toWslPath('/already/linux')).toBe('/already/linux');
  });

  it('quotes shell values safely', () => {
    expect(quoteShell('simple')).toBe("'simple'");
    expect(quoteShell("it's")).toBe("'it'\\''s'");
  });

  it('parses the WSL default gateway used to reach the Windows app server', () => {
    expect(parseGateway('default via 172.18.144.1 dev eth0 proto kernel onlink\n')).toBe('172.18.144.1');
    expect(parseGateway('')).toBeNull();
  });

  it('composes a shell command with pinned browser environment', () => {
    const command = buildShellCommand({
      bombadil: '/home/user/.local/bin/bombadil',
      chrome: '/home/user/.local/chrome/chrome-headless-shell',
      ldLibraryPath: '/home/user/.local/nss/usr/lib/x86_64-linux-gnu',
      args: ['browser', 'test', 'http://127.0.0.1:4173'],
      timeoutSec: 45,
    });

    expect(command).toContain("export CHROME='/home/user/.local/chrome/chrome-headless-shell'");
    expect(command).toContain("export LD_LIBRARY_PATH='/home/user/.local/nss/usr/lib/x86_64-linux-gnu'");
    expect(command).toContain('timeout --signal=INT --kill-after=10s 45');
    expect(command).toContain("'/home/user/.local/bin/bombadil' 'browser' 'test' 'http://127.0.0.1:4173'");
  });
});
