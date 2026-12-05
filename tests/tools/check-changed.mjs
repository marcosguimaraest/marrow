#!/usr/bin/env node
// Local changed-file gate (issue #1, U2; KTD4-KTD5).
//
// Selects focused checks for the current change set. The default compares the
// index and worktree against HEAD; `--base <ref>` also includes commits from the
// merge base of <ref> and HEAD through HEAD. Discovery uses Git's NUL-delimited
// output so paths with spaces and other literal characters survive and both
// sides of a rename are retained.
//
// Package-manager commands are run from the repository root with an argument
// list. When invoked through pnpm, the pnpm Node entry (npm_execpath) is run
// with the same Node binary, so no command interpreter is needed on Windows.
// Tests can redirect package commands through MARROW_CHECK_CHANGED_RUNNER.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const PREFIX = 'check:changed';
const ROOT_DESIGN = 'DESIGN.md';
const TOKEN_TEST = 'tests/design-tokens.test.js';
const TOKEN_INPUTS = new Set(['tailwind.config.js', 'postcss.config.js']);
const PLAYWRIGHT_CONFIG = 'tests/e2e/playwright.config.ts';

// Shared inputs list their owning suites explicitly. Source-owned suites use
// matching stems, and native routes also ask for direct runtime evidence.
const SHARED_INPUT_TESTS = new Map([
  ['src/infra/sqlite-schema.ts', ['tests/infra/goal-completion-atomicity.test.ts']],
  ['tests/tools/check-changed.mjs', ['tests/tools/check-changed.test.js']],
  ['src-tauri/src/lib.rs', ['tests/single-window-config.test.js']],
  ['src-tauri/tauri.conf.json', ['tests/single-window-config.test.js']],
  ['src-tauri/capabilities/default.json', ['tests/single-window-config.test.js']],
]);

const MANUAL = {
  docs: 'Review the diff, follow changed links and anchors, and verify changed factual claims against source.',
  runtime: 'Report direct behavior evidence for the changed runtime path.',
  rendered: 'Inspect the affected viewport and state and attach rendered evidence.',
  native: 'Reproduce the affected flow on Windows with `pnpm tauri dev` and report native evidence.',
};

function fail(message) {
  console.error(`${PREFIX}: error: ${message}`);
  process.exit(1);
}

function parseOptions(argv) {
  const options = { base: null, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--base') {
      const value = argv[index + 1];
      if (value === undefined) fail('--base requires a value');
      if (value === '') fail('--base requires a non-empty ref');
      options.base = value;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      fail(`unknown option: ${arg}`);
    }
  }
  return options;
}

function printHelp() {
  console.log(`Usage: pnpm check:changed [--base <ref>]

Selects focused checks for changed files.
  --base <ref>  Include commits from the merge base of <ref> and HEAD through HEAD.`);
}

function isMarkdown(filePath) {
  return /\.md$/i.test(filePath);
}

function isE2eSpec(filePath) {
  return /(^|\/)tests\/e2e\/.*\.spec\.ts$/.test(filePath);
}

function isTestFile(filePath) {
  return /(^|\/)tests\/.*\.(test|spec)\.(js|ts|mjs)$/.test(filePath)
    || /\.test\.(js|ts|mjs)$/.test(filePath)
    || isE2eSpec(filePath);
}

function isSrcTypeScriptOrSvelte(filePath) {
  return /^src\/.*\.(ts|svelte)$/.test(filePath);
}

// Vitest suites covered by the tsconfig: source-owned TypeScript/Svelte tests
// and the relocated TypeScript suites under tests/. The Node .js suites and the
// Playwright specs stay outside type checking, as before the layout migration.
function isTypeCheckedTest(filePath) {
  return isSrcTypeScriptOrSvelte(filePath) || /^tests\/.*\.test\.ts$/.test(filePath);
}

function isNativePath(filePath) {
  return /^src-tauri\//.test(filePath) || /^src\/infra\/tauri-/.test(filePath);
}

function isRecognizedCode(filePath) {
  return /^src\/.*\.(ts|js|svelte|css)$/.test(filePath)
    || /^tests\/e2e\/.*\.ts$/.test(filePath)
    || /^tests\/bombadil\/.*\.(mjs|js|ts|py|json)$/.test(filePath)
    || /^tests\/tools\/.*\.mjs$/.test(filePath)
    || /^packages\/bombadil\/.*\.(mjs|js|ts|py|json)$/.test(filePath)
    || ['vite.config.ts', 'tsconfig.json', 'package.json', 'index.html'].includes(filePath);
}

function isSourceOwnedCode(filePath) {
  return isSrcTypeScriptOrSvelte(filePath) || /^tests\/bombadil\/app\/.*\.ts$/.test(filePath);
}

// App suites mirror src/ under tests/. The Bombadil app support code already
// lives under tests/ and its suites sit beside it.
function owningSuites(filePath) {
  const stem = filePath.replace(/^src\//, 'tests/').replace(/\.(ts|svelte)$/, '');
  return [`${stem}.test.ts`, `${stem}.test.js`];
}

// ---- Git helpers -----------------------------------------------------------

function git(args, root) {
  return spawnSync('git', args, { cwd: root, encoding: 'buffer' });
}

function gitErrorDetail(result) {
  const detail = (result.stderr || result.stdout || '').toString('utf8').trim();
  if (detail) return detail;
  if (result.error) return result.error.message;
  return `exit code ${result.status}`;
}

function gitChecked(args, root, action) {
  const result = git(args, root);
  if (result.error || result.status !== 0) {
    fail(`${action}: ${gitErrorDetail(result)}`);
  }
  return result.stdout;
}

function gitText(args, root) {
  return gitChecked(args, root, `git ${args.join(' ')} failed`).toString('utf8');
}

function resolveRoot() {
  const top = gitText(['rev-parse', '--show-toplevel'], process.cwd()).trim();
  return resolve(top);
}

function resolveBase(root, ref) {
  const head = git(['rev-parse', '--verify', '--quiet', '--end-of-options', 'HEAD^{commit}'], root);
  if (head.error) fail(`cannot run git to resolve HEAD: ${head.error.message}`);

  let headSha = null;
  if (head.status === 0) {
    headSha = head.stdout.toString('utf8').trim();
  } else {
    // A valid unborn branch still has a symbolic HEAD pointing at a ref that
    // does not exist yet. Anything else is a real lookup failure.
    const symbolic = git(['symbolic-ref', '--quiet', 'HEAD'], root);
    const refName = symbolic.status === 0 ? symbolic.stdout.toString('utf8').trim() : '';
    const target = refName ? git(['show-ref', '--verify', '--quiet', refName], root) : null;
    if (!refName || (target && target.status === 0)) {
      fail(`cannot resolve HEAD to a commit: ${gitErrorDetail(head)}`);
    }
  }

  if (ref === null) {
    return headSha
      ? { mode: 'default', ref: null, mergeBase: null, headSha, description: `HEAD (${headSha.slice(0, 7)})` }
      : { mode: 'default', ref: null, mergeBase: null, headSha: null, description: 'empty tree (no commits yet)' };
  }

  const verify = git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`], root);
  if (verify.error) fail(`cannot run git to resolve --base ${ref}: ${verify.error.message}`);
  if (verify.status !== 0) fail(`invalid base ref: ${ref}`);
  const refSha = verify.stdout.toString('utf8').trim();
  if (!headSha) fail(`cannot compare against ${ref}: HEAD does not have any commits yet`);

  const merge = git(['merge-base', refSha, headSha], root);
  if (merge.error) fail(`cannot run git merge-base: ${merge.error.message}`);
  const mergeBase = merge.stdout.toString('utf8').trim().split(/\r?\n/)[0];
  if (merge.status !== 0 || !mergeBase) {
    const detail = merge.stderr.toString('utf8').trim();
    fail(`no merge base between ${ref} and HEAD${detail ? `: ${detail}` : ''}`);
  }
  return { mode: 'base', ref, mergeBase, headSha, description: `${ref} -> ${mergeBase} (merge base)` };
}

// Parse `git diff --name-status -z`. A rename record is STATUS\0old\0new\0, so
// both sides are kept and spaces never split a path.
function parseNameStatus(raw) {
  const tokens = raw.split('\0');
  const records = [];
  let index = 0;
  while (index < tokens.length) {
    const status = tokens[index];
    index += 1;
    if (!status) continue;
    if (status.startsWith('R') || status.startsWith('C')) {
      const from = tokens[index];
      const to = tokens[index + 1];
      index += 2;
      if (from) records.push({ status, path: from, renameFrom: from, renameTo: to });
      if (to) records.push({ status, path: to, renameFrom: from, renameTo: to });
    } else {
      const filePath = tokens[index];
      index += 1;
      if (filePath) records.push({ status, path: filePath });
    }
  }
  return records;
}

function checkUnmerged(root) {
  const raw = gitChecked(['ls-files', '-u', '-z'], root, 'cannot inspect the index for unmerged entries').toString('utf8');
  const entries = raw.split('\0').filter(Boolean);
  if (entries.length === 0) return;
  const paths = [...new Set(entries.map((entry) => {
    const tab = entry.indexOf('\t');
    return tab === -1 ? entry : entry.slice(tab + 1);
  }))];
  fail(`unmerged index entries must be resolved before the gate can run: ${paths.join(', ')}`);
}

function collectRecords(root, base) {
  const records = [];
  const push = (source, items) => {
    for (const item of items) records.push({ ...item, source });
  };

  // Untracked discovery runs first so its own failure is reported directly.
  const others = gitChecked(['ls-files', '--others', '--exclude-standard', '-z'], root, 'cannot list untracked files');
  push('untracked', others.toString('utf8').split('\0').filter(Boolean).map((filePath) => ({ status: '?', path: filePath })));

  if (base.mode === 'base') {
    push('committed', parseNameStatus(gitText(['diff', '--name-status', '-z', '--find-renames', base.mergeBase, 'HEAD'], root)));
  }
  push('staged', parseNameStatus(gitText(['diff', '--name-status', '-z', '--cached', '--find-renames'], root)));
  push('unstaged', parseNameStatus(gitText(['diff', '--name-status', '-z', '--find-renames'], root)));

  return records;
}

function detectDivergence(records, root) {
  const staged = records.filter((record) => record.source === 'staged');
  const unstaged = new Set(records.filter((record) => record.source === 'unstaged').map((record) => record.path));
  const divergent = new Set();
  for (const record of staged) {
    if (unstaged.has(record.path)) divergent.add(record.path);
    const deletionSide = record.status.startsWith('D')
      || (record.renameFrom !== undefined && record.path === record.renameFrom);
    if (deletionSide && existsSync(resolve(root, record.path))) divergent.add(record.path);
  }
  if (divergent.size > 0) {
    fail(`staged and unstaged bytes diverge; resolve before the gate can certify the staged change: ${[...divergent].join(', ')}`);
  }
}

// ---- Check selection -------------------------------------------------------

function dedupe(values) {
  return [...new Set(values)];
}

function formatPathForLabel(value) {
  return /[\s"]/.test(value) ? `"${value}"` : value;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Playwright turns each positional argument into `new RegExp(argument, "gi")`
// and tests it against the test file path (and its forward-slash form on
// Windows). Escape the path and anchor the end so only the selected spec can
// match, including spaces and benign regex punctuation.
function e2eSpecFilter(filePath) {
  return `(?:^|[/\\\\])${escapeRegExp(filePath)}$`;
}

// The canonical design file must keep its exact on-disk spelling. A
// case-insensitive filesystem would otherwise let `design.md` satisfy a
// `DESIGN.md` existence check.
function hasCanonicalDesign(root) {
  try {
    return readdirSync(root).includes(ROOT_DESIGN);
  } catch {
    return false;
  }
}

// Allocate a fresh loopback port so Playwright starts its own Vite server
// instead of reusing a developer server on 1420. Fail if it cannot.
function findFreePort() {
  const probe = process.env.MARROW_CHECK_CHANGED_PORT_PROBE;
  const args = probe
    ? [resolve(probe)]
    : ['-e', 'const s=require("node:net").createServer();s.listen(0,"127.0.0.1",()=>{process.stdout.write(String(s.address().port));s.close();});'];
  const result = spawnSync(process.execPath, args, { encoding: 'utf8' });
  const output = (result.stdout || '').trim();
  const value = Number(output);
  if (result.error || result.status !== 0 || !Number.isInteger(value) || value < 1 || value > 65535) {
    const detail = result.error ? result.error.message : output || `exit code ${result.status}`;
    fail(`cannot allocate an isolated browser port for the Playwright route: ${detail}`);
  }
  return value;
}

function typecheckCheck() {
  return { key: 'typecheck', label: 'pnpm check', argv: ['check'], kind: 'package' };
}

function testCheck(filePath) {
  if (isE2eSpec(filePath)) {
    const port = findFreePort();
    const output = join(tmpdir(), `marrow-e2e-${randomUUID()}`);
    return {
      key: `test:${filePath}`,
      label: `pnpm exec playwright test --config ${PLAYWRIGHT_CONFIG} ${filePath} --output ${output} (MARROW_E2E_PORT=${port})`,
      // pnpm's package script shell changes regex escaping on Windows. exec
      // passes the exact filter to Playwright.
      argv: ['exec', 'playwright', 'test', '--config', PLAYWRIGHT_CONFIG, e2eSpecFilter(filePath), '--output', output],
      env: { MARROW_E2E_PORT: String(port) },
      kind: 'package',
      input: filePath,
    };
  }
  return { key: `test:${filePath}`, label: `pnpm test ${filePath}`, argv: ['test', filePath], kind: 'package', input: filePath };
}

function tokenCheck() {
  // Share the key with the test file route so DESIGN, token config and the test
  // itself never run the token suite twice.
  return { key: `test:${TOKEN_TEST}`, label: `pnpm test ${TOKEN_TEST}`, argv: ['test', TOKEN_TEST], kind: 'package', input: TOKEN_TEST };
}

function buildPlan({ records, base, root }) {
  const exists = (filePath) => existsSync(resolve(root, filePath));
  const checks = new Map();
  const manual = new Map();
  const errors = [];
  const whitespace = { committed: [], staged: [], unstaged: [] };
  const whitespaceNew = [];
  const addCheck = (check) => {
    if (!checks.has(check.key)) checks.set(check.key, check);
  };
  const addManual = (key, message) => {
    if (!manual.has(key)) manual.set(key, message);
  };
  const collectWhitespace = (record) => {
    if (record.source === 'untracked') whitespaceNew.push(record.path);
    else if (whitespace[record.source]) whitespace[record.source].push(record.path);
  };

  let designTouched = false;
  const seen = new Set();
  for (const record of records) {
    const filePath = record.path;
    const seenKey = `${record.source}:${filePath}`;
    if (seen.has(seenKey)) continue;
    seen.add(seenKey);
    const present = exists(filePath);

    if (filePath === ROOT_DESIGN) {
      designTouched = true;
      addManual('docs', MANUAL.docs);
      collectWhitespace(record);
      continue;
    }

    if (isMarkdown(filePath)) {
      addManual('docs', MANUAL.docs);
      collectWhitespace(record);
      continue;
    }

    if (TOKEN_INPUTS.has(filePath)) {
      addCheck(tokenCheck());
      continue;
    }

    if (isTestFile(filePath)) {
      if (present) addCheck(testCheck(filePath));
      else addManual(`deleted-test:${filePath}`, `Deleted test ${filePath}: confirm the covered behavior is still verified.`);
      if (isTypeCheckedTest(filePath)) addCheck(typecheckCheck());
      continue;
    }

    if (SHARED_INPUT_TESTS.has(filePath)) {
      for (const owned of SHARED_INPUT_TESTS.get(filePath)) addCheck(testCheck(owned));
      if (isSrcTypeScriptOrSvelte(filePath)) addCheck(typecheckCheck());
      if (isNativePath(filePath)) addManual(`native:${filePath}`, MANUAL.native);
      continue;
    }

    if (isSourceOwnedCode(filePath)) {
      const owned = owningSuites(filePath).filter(exists);
      for (const ownedPath of owned) addCheck(testCheck(ownedPath));
      if (present && owned.length === 0 && !isNativePath(filePath)) {
        addManual(`owner:${filePath}`, `No owning suite for ${filePath}; exercise the owning behavior directly and add focused coverage if needed.`);
      }
      addCheck(typecheckCheck());
      if (isNativePath(filePath)) addManual(`native:${filePath}`, MANUAL.native);
      else if (filePath.endsWith('.svelte') && present) addManual(`render:${filePath}`, MANUAL.rendered);
      else if (present) addManual('runtime', MANUAL.runtime);
      continue;
    }

    if (isNativePath(filePath)) {
      addManual(`native:${filePath}`, MANUAL.native);
      continue;
    }

    if (isRecognizedCode(filePath)) {
      addManual('runtime', MANUAL.runtime);
      continue;
    }

    addManual(`other:${filePath}`, `Unrecognized path ${filePath}: review the diff and run the directly affected behavior.`);
  }

  if (designTouched) {
    addCheck(tokenCheck());
    if (!hasCanonicalDesign(root)) {
      errors.push(`Canonical ${ROOT_DESIGN} is missing or spelled differently on disk; restore the exact name before running the token test.`);
    }
  }

  if (whitespace.committed.length > 0) {
    const paths = dedupe(whitespace.committed);
    addCheck({
      key: 'whitespace:committed',
      kind: 'whitespace-git',
      label: `whitespace: git diff --check ${base.mergeBase}..HEAD -- ${paths.map(formatPathForLabel).join(' ')}`,
      argv: ['--literal-pathspecs', 'diff', '--check', base.mergeBase, 'HEAD', '--', ...paths],
    });
  }
  if (whitespace.staged.length > 0) {
    const paths = dedupe(whitespace.staged);
    addCheck({
      key: 'whitespace:staged',
      kind: 'whitespace-git',
      label: `whitespace: git diff --cached --check -- ${paths.map(formatPathForLabel).join(' ')}`,
      argv: ['--literal-pathspecs', 'diff', '--cached', '--check', '--', ...paths],
    });
  }
  if (whitespace.unstaged.length > 0) {
    const paths = dedupe(whitespace.unstaged);
    addCheck({
      key: 'whitespace:unstaged',
      kind: 'whitespace-git',
      label: `whitespace: git diff --check -- ${paths.map(formatPathForLabel).join(' ')}`,
      argv: ['--literal-pathspecs', 'diff', '--check', '--', ...paths],
    });
  }
  for (const filePath of dedupe(whitespaceNew)) {
    addCheck({
      key: `whitespace:new:${filePath}`,
      kind: 'whitespace-new',
      label: `whitespace: git diff --no-index --check -- /dev/null "${filePath}"`,
      path: filePath,
      argv: ['--literal-pathspecs', 'diff', '--no-index', '--check', '--', '/dev/null', filePath],
    });
  }

  for (const check of checks.values()) {
    if (check.input && !exists(check.input)) errors.push(`Selected input is missing: ${check.input}`);
    if (check.path && !exists(check.path)) errors.push(`Selected input is missing: ${check.path}`);
  }

  return { checks, manual, errors };
}

// ---- Execution -------------------------------------------------------------

// Resolve a shell-free package-manager invocation with a true argument list.
// Off Windows, `pnpm` runs directly. On Windows, pnpm is only reachable as a
// .cmd shim, which cannot run without a command interpreter, so the pnpm Node
// entry (npm_execpath when pnpm invoked this script) runs under the same Node.
function resolvePackageLaunch(argv) {
  const runner = process.env.MARROW_CHECK_CHANGED_RUNNER;
  if (runner) return { file: process.execPath, args: [resolve(runner), ...argv] };

  const npmExecPath = process.env.npm_execpath;
  if (npmExecPath && /\.(c|m)?js$/i.test(npmExecPath) && existsSync(npmExecPath)) {
    return { file: process.env.npm_node_execpath || process.execPath, args: [npmExecPath, ...argv] };
  }
  if (process.platform !== 'win32') return { file: 'pnpm', args: argv };

  fail('cannot run package checks without a shell: invoke this through `pnpm check:changed` so npm_execpath points at the pnpm entry, or set MARROW_CHECK_CHANGED_RUNNER');
}

function runPackage(check, root) {
  const launch = resolvePackageLaunch(check.argv);
  const result = spawnSync(launch.file, launch.args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...(check.env || {}) },
  });
  return { ok: result.status === 0, output: `${result.stdout || ''}${result.stderr || ''}` };
}

function runGitWhitespace(check, root) {
  const result = spawnSync('git', check.argv, { cwd: root, encoding: 'utf8' });
  if (result.error) return { ok: false, output: `git could not run: ${result.error.message}` };
  if (result.status === 0) return { ok: true, output: '' };
  return { ok: false, output: `${result.stdout || ''}${result.stderr || ''}`.trim() };
}

function runGitWhitespaceNew(check, root) {
  if (!existsSync(resolve(root, check.path))) {
    return { ok: false, output: `selected input is missing: ${check.path}` };
  }
  const result = spawnSync('git', check.argv, { cwd: root, encoding: 'utf8' });
  if (result.error) return { ok: false, output: `git could not run: ${result.error.message}` };
  const output = `${result.stdout || ''}${result.stderr || ''}`.trim();
  if (result.status !== 0 && result.status !== 1) {
    return { ok: false, output: output || `git diff --no-index exited ${result.status}` };
  }
  const whitespaceError = /whitespace error|trailing whitespace|space before tab|blank line at EOF/i.test(output);
  if (whitespaceError) return { ok: false, output };
  const fatal = /^(fatal|error):/im.test(output);
  if (fatal) return { ok: false, output };
  return { ok: true, output: '' };
}

function runCheck(check, root) {
  if (check.kind === 'package') return runPackage(check, root);
  if (check.kind === 'whitespace-git') return runGitWhitespace(check, root);
  if (check.kind === 'whitespace-new') return runGitWhitespaceNew(check, root);
  return { ok: false, output: `unknown check kind: ${check.kind}` };
}

function main() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  const root = resolveRoot();
  checkUnmerged(root);
  const base = resolveBase(root, options.base);
  const records = collectRecords(root, base);
  detectDivergence(records, root);
  const plan = buildPlan({ records, base, root });

  console.log(`${PREFIX}: Comparison base: ${base.description}`);
  if (plan.checks.size === 0) {
    console.log(`${PREFIX}: No checks selected.`);
  } else {
    console.log(`${PREFIX}: Selected checks (${plan.checks.size}):`);
    for (const check of plan.checks.values()) console.log(`${PREFIX}:   - ${check.label}`);
  }
  if (plan.manual.size > 0) {
    console.log(`${PREFIX}: Manual evidence required:`);
    for (const message of plan.manual.values()) console.log(`${PREFIX}:   - ${message}`);
  }

  if (plan.errors.length > 0) {
    for (const message of plan.errors) console.error(`${PREFIX}: error: ${message}`);
    console.error(`${PREFIX}: Result: FAILED (${plan.errors.length} error${plan.errors.length === 1 ? '' : 's'})`);
    process.exitCode = 1;
    return;
  }

  const failures = [];
  for (const check of plan.checks.values()) {
    const outcome = runCheck(check, root);
    console.log(`${PREFIX}:   ${outcome.ok ? 'ok' : 'FAILED'} - ${check.label}`);
    if (outcome.output) {
      process.stdout.write(`${outcome.output}${outcome.output.endsWith('\n') ? '' : '\n'}`);
    }
    if (!outcome.ok) failures.push(check.label);
  }

  if (failures.length > 0) {
    console.error(`${PREFIX}: Result: FAILED (${failures.length} check${failures.length === 1 ? '' : 's'})`);
    process.exitCode = 1;
    return;
  }
  console.log(`${PREFIX}: Result: passed`);
}

main();
