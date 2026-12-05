#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildReproduceArgs,
  buildTestArgs,
  buildTraceArgs,
  withBombadilGate,
} from './lib/commands.mjs';
import { loadConfig } from './lib/config.mjs';
import { EXIT_CODES, evaluateOutcome, parseTimeLimit } from './lib/outcome.mjs';
import { buildShellCommand, quoteShell, toWslPath } from './lib/runtime.mjs';
import { buildServeAndRunScript } from './lib/wsl-server.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const config = loadConfig();
const wslServer = toWslPath(join(repoRoot, 'packages', 'bombadil', 'lib', 'wsl-server.py'));

function fail(message, code = EXIT_CODES.setupFailure) {
  console.error(`\nBombadil runner: ${message}`);
  process.exit(code);
}

function parseArgs(argv) {
  const options = {
    distro: 'Ubuntu',
    port: config.defaultPort,
    spec: 'smoke',
    fixture: 'empty',
    control: null,
    timeLimit: config.timeLimit,
    width: config.viewport.width,
    height: config.viewport.height,
    chromeVariant: config.chromeVariant,
    expectViolation: false,
    skipBuild: false,
    skipVersionCheck: false,
    inspect: null,
    reproduce: null,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (value === undefined) fail(`${arg} requires a value`);
      index += 1;
      return value;
    };

    switch (arg) {
      case '--distro':
        options.distro = next();
        break;
      case '--port':
        options.port = Number(next());
        break;
      case '--spec':
        options.spec = next();
        break;
      case '--fixture':
        options.fixture = next();
        break;
      case '--control':
        options.control = next();
        break;
      case '--time-limit':
        options.timeLimit = next();
        break;
      case '--width':
        options.width = Number(next());
        break;
      case '--height':
        options.height = Number(next());
        break;
      case '--chrome-variant':
        options.chromeVariant = next();
        break;
      case '--expect-violation':
        options.expectViolation = true;
        break;
      case '--skip-build':
        options.skipBuild = true;
        break;
      case '--skip-version-check':
        options.skipVersionCheck = true;
        break;
      case '--inspect':
        options.inspect = next();
        break;
      case '--reproduce':
        options.reproduce = next();
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(EXIT_CODES.pass);
        break;
      default:
        if (arg.startsWith('-')) fail(`unknown option: ${arg}`);
        options.spec = arg;
    }
  }

  if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) {
    fail('--port must be an integer between 1 and 65535');
  }
  if (!['full', 'headless-shell'].includes(options.chromeVariant)) {
    fail('--chrome-variant must be full or headless-shell');
  }

  return options;
}

function printHelp() {
  console.log(`Usage: node packages/bombadil/run.mjs [options]

Runs Bombadil inside WSL against a static build of the application.

Options:
  --spec <name|path>       Specification name under tests/bombadil/specs or a path
  --fixture <name>         Fixture injected through the URL gate (default: empty)
  --control <transition>  Deliberately fail that checkpoint (missing:<transition> omits its action)
  --time-limit <duration>  Bombadil exploration budget, e.g. 30s (default: ${config.timeLimit})
  --width <px>             Viewport width (default: ${config.viewport.width})
  --height <px>            Viewport height (default: ${config.viewport.height})
  --chrome-variant <mode>  Bombadil Chrome driver mode (default: ${config.chromeVariant})
  --expect-violation       Succeed only when the trace contains a violation
  --skip-build             Reuse dist-bombadil from a previous build
  --skip-version-check     Do not enforce the pinned Bombadil/Chrome versions
  --inspect <trace>        Print a trace summary and inspection commands
  --reproduce <trace>      Attempt a best-effort reproduction of a saved trace
  --distro <name>          WSL distribution (default: Ubuntu)
  --port <port>            WSL static server port (default: ${config.defaultPort})
`);
}

function runWsl(options, args, spawnOptions = {}) {
  return spawnSync('wsl', ['-d', options.distro, '--', ...args], {
    encoding: 'utf8',
    ...spawnOptions,
  });
}

function runWslBash(options, script, spawnOptions = {}) {
  return runWsl(options, ['bash', '-lc', script], spawnOptions);
}

// Execute the script by path because wsl.exe rewrites some inline shell arguments.
function runWslScriptAsync(options, windowsScriptPath, spawnOptions = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(
      'wsl',
      ['-d', options.distro, '--', 'bash', toWslPath(windowsScriptPath)],
      spawnOptions
    );
    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr?.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      resolvePromise({ status: -1, stdout, stderr: `${stderr}${error.message}` });
    });
    child.on('close', (status) => {
      resolvePromise({ status, stdout, stderr });
    });
  });
}

function requireWsl(options, script, label) {
  const result = runWslBash(options, script);
  if (result.status !== 0) {
    fail(`${label} failed${result.stderr ? `:\n${result.stderr.trim()}` : ''}`);
  }
  return result.stdout.trim();
}

function resolveSpecPath(spec) {
  if (isAbsolute(spec) || spec.includes('/') || spec.includes('\\') || spec.endsWith('.ts')) {
    return resolve(repoRoot, spec);
  }
  return join(repoRoot, 'tests', 'bombadil', 'specs', `${spec}.ts`);
}

function resolveTracePath(value) {
  return isAbsolute(value) ? value : resolve(repoRoot, value);
}

function createTracePath(label) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tracePath = join(repoRoot, config.traceDir, `${stamp}-${randomUUID().slice(0, 8)}-${label}.bin`);
  mkdirSync(dirname(tracePath), { recursive: true });
  return tracePath;
}

function buildApp() {
  console.log('Building the Bombadil-mode application (vite build --mode bombadil)...');
  const result = spawnSync(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    ['exec', 'vite', 'build', '--mode', 'bombadil'],
    { cwd: repoRoot, stdio: 'inherit', shell: process.platform === 'win32' }
  );
  if (result.status !== 0) fail('vite build --mode bombadil failed');
  if (!existsSync(join(repoRoot, config.buildDir, 'index.html'))) {
    fail(`${config.buildDir}/index.html was not produced by the build`);
  }
}

function resolveRuntime(options) {
  const home = requireWsl(options, 'printf %s "$HOME"', 'WSL home lookup');
  const paths = {
    home,
    bombadil: `${home}/.local/bin/bombadil`,
    chrome: options.chromeVariant === 'full'
      ? `${home}/.local/chrome/chrome-linux64/chrome`
      : `${home}/.local/chrome/chrome-headless-shell-linux64/chrome-headless-shell`,
    ldLibraryPath: `${home}/.local/nss/usr/lib/x86_64-linux-gnu`,
  };

  const ready = runWslBash(
    options,
    [
      `test -x ${quoteShell(paths.bombadil)}`,
      `test -x ${quoteShell(paths.chrome)}`,
      `test -d ${quoteShell(paths.ldLibraryPath)}`,
      'command -v python3 >/dev/null',
    ].join(' && ')
  );

  if (ready.status !== 0) {
    fail(
      [
        'the WSL runtime is incomplete.',
        'Expected user-local installs:',
        `  ${paths.bombadil} (Bombadil ${config.bombadilVersion})`,
        `  ${paths.chrome} (Chrome for Testing ${config.chromeVersion})`,
        `  ${paths.ldLibraryPath} (extracted libnss3/libnspr4)`,
        'Also expected: python3 (used to serve the built application from WSL).',
        'See packages/bombadil/README.md for the setup commands.',
      ].join('\n')
    );
  }

  return { distro: options.distro, ...paths };
}

function verifyPinnedVersions(options, runtime) {
  if (options.skipVersionCheck) return;

  const bombadilVersion = requireWsl(
    options,
    `${quoteShell(runtime.bombadil)} --version`,
    'Bombadil version check'
  );
  const chromeVersion = requireWsl(
    options,
    `export LD_LIBRARY_PATH=${quoteShell(runtime.ldLibraryPath)}; ${quoteShell(runtime.chrome)} --version`,
    'Chrome version check'
  );

  if (!bombadilVersion.includes(config.bombadilVersion)) {
    fail(`expected Bombadil ${config.bombadilVersion}, got: ${bombadilVersion}`);
  }
  if (!chromeVersion.includes(config.chromeVersion)) {
    fail(`expected Chrome for Testing ${config.chromeVersion}, got: ${chromeVersion}`);
  }

  console.log(`Runtime: ${bombadilVersion} | ${chromeVersion}`);
}

async function readTrace(options, runtime, traceWsl) {
  const tempDir = mkdtempSync(join(tmpdir(), 'bombadil-trace-'));
  const scriptPath = join(tempDir, 'trace.sh');
  writeFileSync(
    scriptPath,
    buildShellCommand({
      bombadil: runtime.bombadil,
      chrome: runtime.chrome,
      ldLibraryPath: runtime.ldLibraryPath,
      args: buildTraceArgs(traceWsl),
      timeoutSec: 120,
    }),
    'utf8'
  );

  let result;
  try {
    result = await runWslScriptAsync(options, scriptPath, {});
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  if (result.status !== 0) {
    fail(`trace inspection failed${result.stderr ? `:\n${result.stderr.trim()}` : ''}`);
  }

  const entries = [];
  for (const line of result.stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
      // Bombadil may prepend non-JSON diagnostics; ignore unparseable lines.
    }
  }

  if (entries.length === 0) fail('trace inspection returned no states');

  const violations = entries.flatMap((entry) =>
    Array.isArray(entry?.metadata?.violations) ? entry.metadata.violations : []
  );

  return { entries, violations };
}

function lastSnapshot(entries, name) {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const snapshots = entries[index]?.metadata?.snapshots;
    if (!Array.isArray(snapshots)) continue;
    const snapshot = snapshots.find((item) => item.name === name);
    if (snapshot) return snapshot.value;
  }
  return null;
}

function printTraceSummary(tracePath, traceWsl, runtime, { entries, violations }, options) {
  const observation = lastSnapshot(entries, 'observation');
  const evidence = lastSnapshot(entries, 'transitionEvidence');

  console.log('\n--- Bombadil trace ---');
  console.log(`Trace:  ${tracePath}`);
  console.log(`States: ${entries.length}`);
  if (observation) {
    console.log(
      `Observation: fixture=${observation.fixture} ready=${observation.ready} view=${observation.view} sessions=${observation.sessions?.length ?? '?'}`
    );
  }
  if (violations.length > 0) {
    console.log('Violations:');
    for (const violation of violations) {
      console.log(`  - ${violation.name}`);
    }
  } else {
    console.log('Violations: none');
  }
  if (evidence) {
    const missing = evidence.required.filter((name) => !evidence.reached.includes(name));
    console.log(`Transitions: ${evidence.reached.length}/${evidence.required.length}`);
    console.log(`  Reached: ${evidence.reached.join(', ') || 'none'}`);
    if (missing.length) console.log(`  Missing: ${missing.join(', ')}`);
    if (evidence.failure) console.log(`  Failed checkpoint: ${evidence.failure}`);
  }

  const env = `export LD_LIBRARY_PATH=${quoteShell(runtime.ldLibraryPath)};`;
  console.log('\nInspect trace JSON:');
  console.log(`  wsl -d ${runtime.distro ?? 'Ubuntu'} -- bash -lc "${env} ${runtime.bombadil} trace ${traceWsl} --json"`);
  console.log('Inspect trace report:');
  console.log(`  wsl -d ${runtime.distro ?? 'Ubuntu'} -- bash -lc "${env} ${runtime.bombadil} browser inspect --no-open ${traceWsl}"`);
  console.log('Reproduce (best effort):');
  const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;
  const replayOptions = options
    ? `--spec ${quote(options.spec)} --fixture ${quote(options.fixture)} --port ${options.port} --width ${options.width} --height ${options.height} --distro ${quote(options.distro)} --chrome-variant ${options.chromeVariant}${options.control ? ` --control ${quote(options.control)}` : ''}`
    : '--spec <spec> --fixture <fixture> --port <port> --width <width> --height <height> --distro <distro> --chrome-variant <mode>';
  console.log(`  node packages/bombadil/run.mjs --reproduce ${quote(tracePath)} ${replayOptions}`);
}

async function runExploration(options) {
  const specPath = resolveSpecPath(options.spec);
  if (!existsSync(specPath)) fail(`specification not found: ${specPath}`);
  if (!config.fixtures.includes(options.fixture)) {
    fail(`unknown fixture "${options.fixture}" (expected: ${config.fixtures.join(', ')})`);
  }

  if (!options.skipBuild) buildApp();

  const runtime = resolveRuntime(options);
  verifyPinnedVersions(options, runtime);

  const origin = withBombadilGate(`http://127.0.0.1:${options.port}`, options.fixture, options.control);
  const specName = specPath.split(/[\\/]/).pop().replace(/\.ts$/, '');
  const tracePath = createTracePath(`${specName}-${options.fixture}`);
  const traceWsl = toWslPath(tracePath);

  const args = buildTestArgs({
    origin,
    spec: toWslPath(specPath),
    trace: traceWsl,
    timeLimit: options.timeLimit,
    width: options.width,
    height: options.height,
    chromeVariant: options.chromeVariant,
  });

  console.log(`\nExploring ${origin}`);
  console.log(`Spec: ${specPath}`);
  console.log(`Time limit: ${options.timeLimit} | Viewport: ${options.width}x${options.height}`);
  console.log('');

  const scriptPath = tracePath.replace(/\.bin$/, '.sh');
  writeFileSync(
    scriptPath,
    buildServeAndRunScript({
      server: wslServer,
      dist: toWslPath(join(repoRoot, config.buildDir)),
      port: options.port,
      bombadil: runtime.bombadil,
      chrome: runtime.chrome,
      ldLibraryPath: runtime.ldLibraryPath,
      args,
      timeoutSec: Math.ceil(parseTimeLimit(options.timeLimit) / 1000) + 25,
    }),
    'utf8'
  );

  const result = await runWslScriptAsync(options, scriptPath, { stdio: 'inherit' });
  if (result.stderr) console.error(result.stderr);
  if (result.status === 124) {
    console.error('Bombadil runner: exploration exceeded its outer timeout');
  }

  let violations = [];
  let coverageIncomplete = config.domainSpecs.includes(specName);
  if (existsSync(tracePath)) {
    const summary = await readTrace(options, runtime, traceWsl);
    violations = summary.violations;
    if (coverageIncomplete) {
      const evidence = lastSnapshot(summary.entries, 'transitionEvidence');
      coverageIncomplete = !evidence || evidence.suite !== specName || !evidence.required.length
        || evidence.required.some((name) => !evidence.reached.includes(name));
    }
    printTraceSummary(tracePath, traceWsl, runtime, summary, options);
  } else if (result.status === 0) {
    fail(`exploration did not write a trace at ${tracePath}`);
  }

  let outcome = evaluateOutcome({
    expectViolation: options.expectViolation,
    violations,
    processStatus: result.status,
  });
  if (outcome.status === 'passed' && coverageIncomplete) {
    outcome = { exitCode: EXIT_CODES.unexpectedViolation, status: 'required-transitions-missing' };
  }
  const detail = outcome.exitCode === EXIT_CODES.setupFailure ? ` (WSL exit ${result.status})` : '';
  console.log(`\nResult: ${outcome.status}${detail}`);
  process.exitCode = outcome.exitCode;
}

async function reproduce(options) {
  const specPath = resolveSpecPath(options.spec);
  if (!existsSync(specPath)) fail(`specification not found: ${specPath}`);
  const tracePath = resolveTracePath(options.reproduce);
  if (!existsSync(tracePath)) fail(`trace not found: ${tracePath}`);

  if (!options.skipBuild) buildApp();

  const runtime = resolveRuntime(options);
  verifyPinnedVersions(options, runtime);

  const origin = withBombadilGate(`http://127.0.0.1:${options.port}`, options.fixture, options.control);
  const traceWsl = toWslPath(tracePath);
  const replayTrace = createTracePath('replay');
  const args = buildReproduceArgs({
    origin,
    spec: toWslPath(specPath),
    trace: traceWsl,
    replayTrace: toWslPath(replayTrace),
    width: options.width,
    height: options.height,
    chromeVariant: options.chromeVariant,
  });

  const tempDir = mkdtempSync(join(tmpdir(), 'bombadil-reproduce-'));
  const scriptPath = join(tempDir, 'reproduce.sh');

  try {
    console.log(`Reproducing ${tracePath}`);
    writeFileSync(
      scriptPath,
      buildServeAndRunScript({
        server: wslServer,
        dist: toWslPath(join(repoRoot, config.buildDir)),
        port: options.port,
        bombadil: runtime.bombadil,
        chrome: runtime.chrome,
        ldLibraryPath: runtime.ldLibraryPath,
        args,
        timeoutSec: 90,
      }),
      'utf8'
    );

    const result = await runWslScriptAsync(options, scriptPath, {});

    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    process.stdout.write(output);

    if (/diverged|divergence/i.test(output)) {
      console.log('\nResult: reproduction diverged (Bombadil reproduction is best-effort).');
      process.exitCode = EXIT_CODES.unexpectedViolation;
    } else if (/finding \d+ violation/i.test(output)) {
      console.log('\nResult: reproduction found the original violation.');
      process.exitCode = EXIT_CODES.pass;
    } else if (result.status === 0) {
      console.log('\nResult: reproduction finished without a reported violation.');
      process.exitCode = EXIT_CODES.pass;
    } else {
      console.log(`\nResult: reproduction failed (exit ${result.status}).`);
      process.exitCode = EXIT_CODES.setupFailure;
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

async function inspect(options) {
  const tracePath = resolveTracePath(options.inspect);
  if (!existsSync(tracePath)) fail(`trace not found: ${tracePath}`);

  const runtime = resolveRuntime(options);
  const traceWsl = toWslPath(tracePath);
  const summary = await readTrace(options, runtime, traceWsl);
  printTraceSummary(tracePath, traceWsl, runtime, summary);
}

const options = parseArgs(process.argv.slice(2));

if (options.inspect) {
  await inspect(options);
} else if (options.reproduce) {
  await reproduce(options);
} else {
  await runExploration(options);
}
