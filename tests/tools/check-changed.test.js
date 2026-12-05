// @vitest-environment node
// The local changed-file gate runs in Node and must be verified with real Git
// repositories. Expensive package-manager checks are redirected through a
// controlled runner so routing, not the application suite, is what runs here.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const CLI = fileURLToPath(new URL('./check-changed.mjs', import.meta.url));
const temporaryDirectories = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function git(cwd, args, options = {}) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', ...options });
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(`git ${args.join(' ')} failed (${result.status}): ${result.stderr || result.stdout}`);
  }
  return result;
}

function write(root, relativePath, contents) {
  const target = path.join(root, relativePath);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, contents);
  return target;
}

function remove(root, relativePath) {
  rmSync(path.join(root, relativePath), { force: true });
}

function makeRepo() {
  const directory = mkdtempSync(path.join(tmpdir(), 'marrow-check-changed-'));
  temporaryDirectories.push(directory);
  git(directory, ['init', '-q', '-b', 'main']);
  git(directory, ['config', 'user.email', 'fixture@example.com']);
  git(directory, ['config', 'user.name', 'Fixture']);
  git(directory, ['config', 'core.autocrlf', 'false']);
  git(directory, ['config', 'commit.gpgsign', 'false']);
  write(directory, 'README.md', '# Marrow\n');
  git(directory, ['add', '.']);
  git(directory, ['commit', '-qm', 'init']);
  return directory;
}

function makeTemporaryFile(contents) {
  const directory = mkdtempSync(path.join(tmpdir(), 'marrow-check-file-'));
  temporaryDirectories.push(directory);
  const file = path.join(directory, 'value');
  writeFileSync(file, contents);
  return file;
}

// A controlled runner records every package-manager invocation and can be told
// to fail selectively or to delete a path mid-run. No Vitest/Bombadil/Playwright
// process is spawned.
function makeRunner() {
  const directory = mkdtempSync(path.join(tmpdir(), 'marrow-check-runner-'));
  temporaryDirectories.push(directory);
  const runner = path.join(directory, 'runner.mjs');
  const log = path.join(directory, 'runner.log');
  writeFileSync(
    runner,
    [
      "import { appendFileSync, rmSync } from 'node:fs';",
      'const args = process.argv.slice(2);',
      "appendFileSync(process.env.MARROW_CHECK_CHANGED_LOG, `${JSON.stringify(args)}\\n`);",
      'if (process.env.MARROW_CHECK_CHANGED_META) {',
      "  appendFileSync(process.env.MARROW_CHECK_CHANGED_META, `${JSON.stringify({ args, e2ePort: process.env.MARROW_E2E_PORT ?? null })}\\n`);",
      '}',
      'if (process.env.MARROW_CHECK_CHANGED_DELETE) {',
      '  rmSync(process.env.MARROW_CHECK_CHANGED_DELETE, { force: true });',
      '}',
      'const fail = process.env.MARROW_CHECK_CHANGED_FAIL;',
      'if (fail && args.some((value) => value.includes(fail))) process.exit(3);',
      "process.exit(Number(process.env.MARROW_CHECK_CHANGED_STUB_EXIT ?? '0'));",
      '',
    ].join('\n')
  );
  return { runner, log };
}

function runCli(cwd, { args = [], runner, log, env = {} } = {}) {
  // Windows environment variables are case-insensitive, so a leftover casing
  // variant (for example NPM_EXECPATH from the test runner) would otherwise
  // shadow an override. Remove every case variant before setting the value.
  const childEnv = { ...process.env };
  const setEnv = (key, value) => {
    for (const existing of Object.keys(childEnv)) {
      if (existing.toLowerCase() === key.toLowerCase()) delete childEnv[existing];
    }
    childEnv[key] = value;
  };
  for (const [key, value] of Object.entries(env)) setEnv(key, value);
  if (runner) setEnv('MARROW_CHECK_CHANGED_RUNNER', runner);
  if (log) {
    setEnv('MARROW_CHECK_CHANGED_LOG', log);
    setEnv('MARROW_CHECK_CHANGED_META', `${log}.meta`);
  }
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: childEnv,
  });
  return { ...result, output: `${result.stdout || ''}${result.stderr || ''}` };
}

function readLog(log) {
  try {
    return readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function readMeta(log) {
  try {
    return readFileSync(`${log}.meta`, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function commitAll(root, message) {
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', message]);
}

// Mirror the escaped, end-anchored Playwright file filter the gate must build.
function expectedE2eFilter(relativePath) {
  const escaped = relativePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return `(?:^|[/\\\\])${escaped}$`;
}

function makeProbe(contents) {
  const directory = mkdtempSync(path.join(tmpdir(), 'marrow-check-probe-'));
  temporaryDirectories.push(directory);
  const file = path.join(directory, 'probe.cjs');
  writeFileSync(file, contents);
  return file;
}

describe('check:changed path discovery and comparison base', () => {
  it('exits nonzero outside a Git repository', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'marrow-check-nogit-'));
    temporaryDirectories.push(directory);

    const result = runCli(directory, {});

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/not a git repository|git/i);
  });

  it('reports the comparison base and no checks for a clean tree', () => {
    const repo = makeRepo();
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/comparison base/i);
    expect(result.output).toMatch(/no checks selected/i);
    expect(readLog(log)).toEqual([]);
  });

  it('resolves committed changes and both rename sides since the merge base', () => {
    const repo = makeRepo();
    const initial = git(repo, ['rev-parse', 'HEAD']).stdout.trim();
    git(repo, ['branch', 'baseline']);
    write(repo, 'docs/with space.md', '# spaced\n');
    commitAll(repo, 'add spaced doc');
    git(repo, ['mv', 'README.md', 'README-old.md']);
    commitAll(repo, 'rename readme');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { args: ['--base', 'baseline'], runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain(initial);
    expect(result.output).toContain('docs/with space.md');
    expect(result.output).toContain('README.md');
    expect(result.output).toContain('README-old.md');
    expect(result.output).toMatch(/link/i);
    expect(readLog(log)).toEqual([]);
  });

  it('exits nonzero for an invalid base ref', () => {
    const repo = makeRepo();
    const { runner, log } = makeRunner();

    const result = runCli(repo, { args: ['--base', 'no-such-ref'], runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/invalid base ref|no-such-ref/i);
  });

  it('rejects an explicit empty --base instead of treating it as the default', () => {
    const repo = makeRepo();
    const { runner, log } = makeRunner();

    const result = runCli(repo, { args: ['--base', ''], runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/--base/i);
  });

  it('treats a dash-prefixed base as an invalid ref rather than an option', () => {
    const repo = makeRepo();
    const { runner, log } = makeRunner();

    const result = runCli(repo, { args: ['--base', '-x'], runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/invalid base ref/i);
  });

  it('exits nonzero when the base and HEAD share no merge base', () => {
    const repo = makeRepo();
    git(repo, ['checkout', '-q', '--orphan', 'unrelated']);
    git(repo, ['rm', '-rf', '-q', '.']);
    write(repo, 'only.txt', 'orphan\n');
    commitAll(repo, 'orphan root');
    git(repo, ['checkout', '-q', 'main']);
    const { runner, log } = makeRunner();

    const result = runCli(repo, { args: ['--base', 'unrelated'], runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/merge base|unrelated/i);
  });

  it('reports a failed HEAD lookup instead of assuming an unborn branch', () => {
    const repo = makeRepo();
    write(repo, '.git/refs/heads/main', 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/HEAD/i);
  });

  it('reports an unmerged-index discovery failure instead of proceeding', () => {
    const repo = makeRepo();
    const corruptIndex = makeTemporaryFile('not a real index');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log, env: { GIT_INDEX_FILE: corruptIndex } });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/unmerged/i);
  });

  it('reports an untracked-file discovery failure instead of proceeding', () => {
    const repo = makeRepo();
    write(repo, 'tests/tools/check-changed.test.js', '// fixture test\n');
    git(repo, ['add', 'tests/tools/check-changed.test.js']);
    const { runner, log } = makeRunner();
    const injectedError = 'injected git ls-files failure';
    const probe = makeProbe([
      "const childProcess = require('node:child_process');",
      "const { syncBuiltinESMExports } = require('node:module');",
      "const { isDeepStrictEqual } = require('node:util');",
      'const { spawnSync } = childProcess;',
      "const untrackedArgs = ['ls-files', '--others', '--exclude-standard', '-z'];",
      'childProcess.spawnSync = (file, args, options) => {',
      "  if (file === 'git' && isDeepStrictEqual(args, untrackedArgs)) {",
      `    return { status: 128, stdout: Buffer.alloc(0), stderr: Buffer.from(${JSON.stringify(injectedError)}) };`,
      '  }',
      '  return spawnSync(file, args, options);',
      '};',
      'syncBuiltinESMExports();',
      '',
    ].join('\n'));

    const result = runCli(repo, {
      runner,
      log,
      env: { NODE_OPTIONS: `--require ${JSON.stringify(probe)}` },
    });

    expect(result.status, result.output).toBe(1);
    expect(result.output).toContain(`cannot list untracked files: ${injectedError}`);
    expect(readLog(log)).toEqual([]);
  });

  it('exits nonzero and names unmerged index entries', () => {
    const repo = makeRepo();
    write(repo, 'conflict.txt', 'base\n');
    commitAll(repo, 'add conflict base');
    git(repo, ['checkout', '-q', '-b', 'side']);
    write(repo, 'conflict.txt', 'side\n');
    commitAll(repo, 'side change');
    git(repo, ['checkout', '-q', 'main']);
    write(repo, 'conflict.txt', 'main\n');
    commitAll(repo, 'main change');
    git(repo, ['merge', 'side'], { allowFailure: true });
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/unmerged|conflict/i);
  });
});

describe('check:changed document routing', () => {
  it('routes ordinary Markdown to whitespace and link review with no app checks', () => {
    const repo = makeRepo();
    write(repo, 'README.md', '# Marrow\n\nA wording change.\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/whitespace/i);
    expect(result.output).toMatch(/link/i);
    expect(result.output).not.toMatch(/pnpm test/);
    expect(result.output).not.toMatch(/pnpm check/);
    expect(readLog(log)).toEqual([]);
  });

  it('fails whitespace on a tracked Markdown diff with trailing spaces', () => {
    const repo = makeRepo();
    write(repo, 'README.md', '# Marrow\n\nbad line   \n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/trailing whitespace/i);
    expect(result.output).toMatch(/README\.md/);
  });

  it('fails whitespace on a new untracked Markdown file', () => {
    const repo = makeRepo();
    write(repo, 'docs/new note.md', '# New\n\ntrailing   \n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/trailing whitespace/i);
  });

  it('accepts a clean new untracked Markdown file', () => {
    const repo = makeRepo();
    write(repo, 'docs/new-note.md', '# New\n\nclean\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/whitespace/i);
    expect(readLog(log)).toEqual([]);
  });

  it('fails when a new Markdown input disappears before its whitespace check', () => {
    const repo = makeRepo();
    write(repo, 'src/domain/timer-engine.ts', 'export const value = 1;\n');
    write(repo, 'tests/domain/timer-engine.test.ts', '// fixture test\n');
    commitAll(repo, 'add timer sources');
    write(repo, 'src/domain/timer-engine.ts', 'export const value = 2;\n');
    const notePath = write(repo, 'docs/new-note.md', '# New\n\nclean\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, {
      runner,
      log,
      env: { MARROW_CHECK_CHANGED_DELETE: notePath },
    });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/could not access|missing|not available/i);
  });

  it('selects the token test once for a root DESIGN.md edit in a mixed diff', () => {
    const repo = makeRepo();
    write(repo, 'DESIGN.md', '---\ncolors: {}\n---\n');
    write(repo, 'tests/design-tokens.test.js', '// fixture\n');
    commitAll(repo, 'add design sources');
    write(repo, 'DESIGN.md', '---\ncolors: { surface: "#ffffff" }\n---\n');
    write(repo, 'README.md', '# Marrow\n\nChanged prose.\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    const selected = result.output
      .split('\n')
      .filter((line) => line === 'check:changed:   - pnpm test tests/design-tokens.test.js');
    expect(selected).toHaveLength(1);
    expect(readLog(log)).toEqual([['test', 'tests/design-tokens.test.js']]);
  });

  it('runs the token test once when the test file changes alongside DESIGN', () => {
    const repo = makeRepo();
    write(repo, 'DESIGN.md', '---\ncolors: {}\n---\n');
    write(repo, 'tests/design-tokens.test.js', '// fixture\n');
    commitAll(repo, 'add design sources');
    write(repo, 'DESIGN.md', '---\ncolors: { surface: "#abcdef" }\n---\n');
    write(repo, 'tests/design-tokens.test.js', '// fixture updated\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(readLog(log)).toEqual([['test', 'tests/design-tokens.test.js']]);
  });

  it('fails visibly when the canonical root DESIGN.md is removed', () => {
    const repo = makeRepo();
    write(repo, 'DESIGN.md', '---\ncolors: {}\n---\n');
    write(repo, 'tests/design-tokens.test.js', '// fixture\n');
    commitAll(repo, 'add design sources');
    remove(repo, 'DESIGN.md');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/DESIGN\.md/);
    expect(result.output).toMatch(/missing/i);
  });

  it('fails when the canonical DESIGN.md is renamed to a different case and committed', () => {
    const repo = makeRepo();
    write(repo, 'DESIGN.md', '---\ncolors: {}\n---\n');
    write(repo, 'tests/design-tokens.test.js', '// fixture\n');
    commitAll(repo, 'add design sources');
    git(repo, ['branch', 'baseline']);
    git(repo, ['mv', 'DESIGN.md', 'design.md.tmp']);
    git(repo, ['mv', 'design.md.tmp', 'design.md']);
    git(repo, ['commit', '-qm', 'rename design file case']);
    const { runner, log } = makeRunner();

    const result = runCli(repo, { args: ['--base', 'baseline'], runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/DESIGN\.md/);
    expect(result.output).toMatch(/missing|spelled|canonical/i);
  });

  it('fails visibly when a selected shared token input is missing', () => {
    const repo = makeRepo();
    write(repo, 'tailwind.config.js', 'export default {};\n');
    commitAll(repo, 'add token input');
    write(repo, 'tailwind.config.js', 'export default { theme: {} };\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/tests\/design-tokens\.test\.js/);
    expect(result.output).toMatch(/missing/i);
  });
});

describe('check:changed code routing', () => {
  it('selects the colocated owning test and typecheck for recognized code', () => {
    const repo = makeRepo();
    write(repo, 'src/domain/timer-engine.ts', 'export const value = 1;\n');
    write(repo, 'tests/domain/timer-engine.test.ts', '// fixture test\n');
    write(repo, 'tsconfig.json', '{}\n');
    commitAll(repo, 'add timer sources');
    write(repo, 'src/domain/timer-engine.ts', 'export const value = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain('pnpm test tests/domain/timer-engine.test.ts');
    expect(result.output).toContain('pnpm check');
    expect(readLog(log)).toEqual([
      ['test', 'tests/domain/timer-engine.test.ts'],
      ['check'],
    ]);
  });

  it('selects the edited test file itself exactly once', () => {
    const repo = makeRepo();
    write(repo, 'tests/domain/timer-engine.test.ts', '// fixture test\n');
    commitAll(repo, 'add test');
    write(repo, 'tests/domain/timer-engine.test.ts', '// fixture test updated\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(readLog(log)).toEqual([
      ['test', 'tests/domain/timer-engine.test.ts'],
      ['check'],
    ]);
  });

  it('routes the SQLite schema boundary to the atomicity test and typecheck', () => {
    const repo = makeRepo();
    write(repo, 'src/infra/sqlite-schema.ts', 'export const schema = 1;\n');
    write(repo, 'tests/infra/goal-completion-atomicity.test.ts', '// fixture test\n');
    commitAll(repo, 'add sqlite sources');
    write(repo, 'src/infra/sqlite-schema.ts', 'export const schema = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(readLog(log)).toEqual([
      ['test', 'tests/infra/goal-completion-atomicity.test.ts'],
      ['check'],
    ]);
  });

  // Regression guard for the layout migration: ownership is derived from the
  // src/ path and must resolve to the relocated suite under tests/, so a
  // missing mapping cannot silently skip the focused evidence.
  it('maps a nested source edit to its relocated tests/ suite', () => {
    const repo = makeRepo();
    write(repo, 'src/components/hub/GoalCard.svelte', 'initial\n');
    write(repo, 'tests/components/hub/GoalCard.test.ts', '// fixture test\n');
    commitAll(repo, 'add nested source and relocated suite');
    write(repo, 'src/components/hub/GoalCard.svelte', 'changed\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(readLog(log)).toEqual([
      ['test', 'tests/components/hub/GoalCard.test.ts'],
      ['check'],
    ]);
  });

  it('reports a focused follow-up instead of silently skipping when the relocated suite is absent', () => {
    const repo = makeRepo();
    write(repo, 'src/components/hub/GoalCard.svelte', 'initial\n');
    commitAll(repo, 'add nested source without a suite');
    write(repo, 'src/components/hub/GoalCard.svelte', 'changed\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/no owning suite|direct/i);
    expect(readLog(log).filter(([name]) => name === 'test')).toEqual([]);
    expect(readLog(log)).toEqual([['check']]);
  });

  it('reports a focused follow-up when recognized code has no owning test', () => {
    const repo = makeRepo();
    write(repo, 'src/domain/orphan.ts', 'export const value = 1;\n');
    commitAll(repo, 'add orphan');
    write(repo, 'src/domain/orphan.ts', 'export const value = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/no owning suite|direct/i);
    expect(readLog(log).filter(([name]) => name === 'test')).toEqual([]);
  });

  it('reports native Windows evidence for a Tauri adapter without a colocated test', () => {
    const repo = makeRepo();
    write(repo, 'src/infra/tauri-notification-adapter.ts', 'export const notify = 1;\n');
    commitAll(repo, 'add adapter');
    write(repo, 'src/infra/tauri-notification-adapter.ts', 'export const notify = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/windows|tauri dev/i);
    expect(readLog(log)).toEqual([['check']]);
  });

  it('selects the same-stem suite and typecheck when a relocated Bombadil app implementation changes', () => {
    const repo = makeRepo();
    write(repo, 'tests/bombadil/app/bombadil-observation.ts', 'export const value = 1;\n');
    write(repo, 'tests/bombadil/app/bombadil-observation.test.ts', '// fixture test\n');
    commitAll(repo, 'add relocated app source and owning suite');
    write(repo, 'tests/bombadil/app/bombadil-observation.ts', 'export const value = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/owning suite|direct/i);
    expect(result.output).not.toMatch(/Unrecognized path/i);
    expect(readLog(log)).toEqual([
      ['test', 'tests/bombadil/app/bombadil-observation.test.ts'],
      ['check'],
    ]);
  });

  it('recognizes relocated e2e helpers and Bombadil package code as published code', () => {
    const repo = makeRepo();
    const files = [
      'tests/e2e/helpers/hub-fixtures.ts',
      'tests/bombadil/app/bombadil-observation.ts',
      'tests/bombadil/specs/smoke.ts',
      'packages/bombadil/lib/runtime.mjs',
      'packages/bombadil/config.json',
    ];
    for (const file of files) write(repo, file, 'initial\n');
    commitAll(repo, 'add relocated code');
    for (const file of files) write(repo, file, 'changed\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).not.toMatch(/Unrecognized path/i);
    expect(result.output).toMatch(/direct behavior evidence/i);
    expect(readLog(log).filter(([name]) => name === 'test')).toEqual([]);
  });

  it('routes Tauri window files to the single-window test once and reports native evidence', () => {
    const repo = makeRepo();
    write(repo, 'tests/single-window-config.test.js', '// fixture\n');
    const tauriFiles = [
      'src-tauri/src/lib.rs',
      'src-tauri/tauri.conf.json',
      'src-tauri/capabilities/default.json',
    ];
    for (const file of tauriFiles) write(repo, file, 'initial\n');
    commitAll(repo, 'add tauri window files');
    for (const file of tauriFiles) write(repo, file, 'changed\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/windows|tauri dev|native/i);
    expect(readLog(log)).toEqual([['test', 'tests/single-window-config.test.js']]);
  });

  it('exits nonzero when a selected check fails', () => {
    const repo = makeRepo();
    write(repo, 'src/domain/timer-engine.ts', 'export const value = 1;\n');
    write(repo, 'tests/domain/timer-engine.test.ts', '// fixture test\n');
    commitAll(repo, 'add timer sources');
    write(repo, 'src/domain/timer-engine.ts', 'export const value = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log, env: { MARROW_CHECK_CHANGED_FAIL: 'timer-engine.test' } });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/fail/i);
  });

  it('never falls back to the broad suite', () => {
    const repo = makeRepo();
    write(repo, 'src/domain/orphan.ts', 'export const value = 1;\n');
    commitAll(repo, 'add orphan');
    write(repo, 'src/domain/orphan.ts', 'export const value = 2;\n');
    const { runner, log } = makeRunner();

    runCli(repo, { runner, log });

    for (const args of readLog(log)) {
      expect(args).not.toEqual([]);
      expect(args).not.toEqual(['test']);
      expect(args).not.toEqual(['test', 'run']);
    }
  });
});

describe('check:changed package invocation', () => {
  it('runs package checks through the pnpm Node entry with true argv including spaces', () => {
    const repo = makeRepo();
    write(repo, 'src/domain/my thing.ts', 'export const value = 1;\n');
    write(repo, 'tests/domain/my thing.test.ts', '// fixture test\n');
    commitAll(repo, 'add spaced sources');
    write(repo, 'src/domain/my thing.ts', 'export const value = 2;\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, {
      log,
      env: { npm_execpath: runner, npm_node_execpath: process.execPath },
    });

    expect(result.status, result.output).toBe(0);
    expect(readLog(log)).toEqual([
      ['test', 'tests/domain/my thing.test.ts'],
      ['check'],
    ]);
  });

  it('scopes Playwright to an escaped, end-anchored filter with port and artifact isolation', () => {
    const repo = makeRepo();
    write(repo, 'tests/e2e/hub-layout.spec.ts', '// spec\n');
    commitAll(repo, 'add spec');
    write(repo, 'tests/e2e/hub-layout.spec.ts', '// spec updated\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, {
      log,
      env: { npm_execpath: runner, npm_node_execpath: process.execPath },
    });

    expect(result.status, result.output).toBe(0);
    const meta = readMeta(log);
    expect(meta).toHaveLength(1);
    expect(meta[0].args.slice(0, 6)).toEqual([
      'exec', 'playwright', 'test', '--config', 'tests/e2e/playwright.config.ts',
      expectedE2eFilter('tests/e2e/hub-layout.spec.ts'),
    ]);
    expect(meta[0].args).toContain('--output');
    expect(meta[0].e2ePort).toMatch(/^\d+$/);
  });

  it('escapes benign regex punctuation and spaces so only the selected spec matches', () => {
    const selected = 'tests/e2e/a+b(c) spec.spec.ts';
    const repo = makeRepo();
    write(repo, selected, '// spec\n');
    commitAll(repo, 'add spec');
    write(repo, selected, '// spec updated\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, {
      log,
      env: { npm_execpath: runner, npm_node_execpath: process.execPath },
    });

    expect(result.status, result.output).toBe(0);
    const meta = readMeta(log);
    expect(meta).toHaveLength(1);
    const filter = meta[0].args[5];
    expect(filter).toBe(expectedE2eFilter(selected));

    // The sent filter is a regex, so an unescaped sibling would be selected too.
    const escaped = new RegExp(filter, 'i');
    const sibling = 'C:/repo/tests/e2e/aabc spec.spec.ts';
    // Playwright tests the file path and, on Windows, its forward-slash form.
    expect(escaped.test(`C:/repo/${selected}`)).toBe(true);
    expect(new RegExp(selected, 'i').test(sibling)).toBe(true);
    expect(escaped.test(sibling)).toBe(false);
  });

  it('fails clearly when the isolated browser port cannot be allocated', () => {
    const repo = makeRepo();
    write(repo, 'tests/e2e/hub-layout.spec.ts', '// spec\n');
    commitAll(repo, 'add spec');
    write(repo, 'tests/e2e/hub-layout.spec.ts', '// spec updated\n');
    const { runner, log } = makeRunner();
    const probe = makeProbe('process.exit(5);\n');

    const result = runCli(repo, {
      runner,
      log,
      env: { MARROW_CHECK_CHANGED_PORT_PROBE: probe },
    });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/cannot allocate an isolated browser port/i);
    expect(readLog(log)).toEqual([]);
  });

  it.runIf(process.platform === 'win32')(
    'fails with an actionable error when no shell-free pnpm entry can be found',
    () => {
      const repo = makeRepo();
      write(repo, 'src/domain/timer-engine.ts', 'export const value = 1;\n');
      write(repo, 'tests/domain/timer-engine.test.ts', '// fixture test\n');
      commitAll(repo, 'add timer sources');
      write(repo, 'src/domain/timer-engine.ts', 'export const value = 2;\n');
      const filteredPath = (process.env.PATH || '')
        .split(path.delimiter)
        .filter((segment) => !/AppData[\\/]+Roaming[\\/]+npm/i.test(segment))
        .join(path.delimiter);

      const result = runCli(repo, { env: { npm_execpath: '', PATH: filteredPath } });

      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(/npm_execpath|pnpm check:changed/i);
    }
  );
});

describe('check:changed staged and worktree integrity', () => {
  it('exits nonzero and names a path with divergent staged and unstaged bytes', () => {
    const repo = makeRepo();
    write(repo, 'README.md', '# Marrow\n\nstaged line\n');
    git(repo, ['add', 'README.md']);
    write(repo, 'README.md', '# Marrow\n\nworktree line\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/diverg/i);
    expect(result.output).toMatch(/README\.md/);
  });

  it('detects a staged deletion whose path is replaced in the worktree', () => {
    const repo = makeRepo();
    git(repo, ['rm', '--cached', 'README.md']);
    write(repo, 'README.md', '# Marrow\n\nreplacement\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/diverg/i);
    expect(result.output).toMatch(/README\.md/);
  });

  it('detects a staged deletion replaced by an ignored worktree file', () => {
    const repo = makeRepo();
    write(repo, '.gitignore', 'replaced.md\n');
    commitAll(repo, 'add ignore rule');
    write(repo, 'replaced.md', '# tracked\n');
    git(repo, ['add', '-f', 'replaced.md']);
    git(repo, ['commit', '-qm', 'add tracked file']);
    git(repo, ['rm', '--cached', 'replaced.md']);
    write(repo, 'replaced.md', '# ignored replacement\n');
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/diverg/i);
    expect(result.output).toMatch(/replaced\.md/);
  });

  it('accepts a staged-only Markdown change', () => {
    const repo = makeRepo();
    write(repo, 'README.md', '# Marrow\n\nstaged only\n');
    git(repo, ['add', 'README.md']);
    const { runner, log } = makeRunner();

    const result = runCli(repo, { runner, log });

    expect(result.status, result.output).toBe(0);
    expect(result.output).toMatch(/whitespace/i);
  });
});
