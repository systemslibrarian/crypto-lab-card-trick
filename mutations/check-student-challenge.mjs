/**
 * Tier A Challenge mutations. Each patch changes a real game condition or the
 * checker, must build to a different production bundle, and must fail its
 * named owning assertion. Mutants stay in an isolated temporary copy.
 */
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'card-trick-challenge-mutations-'));
const C = 'src/challenge/card-trick.ts';
const TESTS = ['src/challenge/card-trick.test.ts'];
const digest = (text) => createHash('sha256').update(text).digest('hex');
const originals = Object.fromEntries([C].map((file) => [file, readFileSync(join(root, file), 'utf8')]));
const lockedRunner = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages[
  'node_modules/crypto-lab-hidden-bit'
];

const owners = {
  'inverted scorer': 'matches the independently enumerated optimal success for every dealer',
  'hidden bit fixed to zero': 'samples Alice and the cut independently for every fresh game',
  'selected cut ignored': 'samples Alice and the cut independently for every fresh game',
  'uniform dealer made biased': 'uses the existing normalized dealer distributions while exposing only public integer weights',
  'four-depth dealer made uniform': 'uses the existing normalized dealer distributions while exposing only public integer weights',
  'lazy dealer uses the wrong depths': 'uses the existing normalized dealer distributions while exposing only public integer weights',
  'revealed row uses the opposite bit': 'reproduces every shared browser/Python fixture',
  'public weights always claim uniform': 'reproduces every shared browser/Python fixture',
  'malformed reveal argument accepted': 'fails closed on malformed, repeated and post-game calls and wrong results',
  'second reveal accepted': 'fails closed on malformed, repeated and post-game calls and wrong results',
  'forgotten sticky failure': 'fails closed on malformed, repeated and post-game calls and wrong results',
  'game stays open after finish': 'fails closed on malformed, repeated and post-game calls and wrong results',
  'out-of-range result accepted': 'fails closed on malformed, repeated and post-game calls and wrong results',
  'Bob holds 1 in the layout': 'reproduces every shared browser/Python fixture',
  'world counts swap bit and guess': 'reports each game with its public row, its outcome and the world it counts in',
  'record names the wrong dealer': 'reports each game with its public row, its outcome and the world it counts in',
  'transcript hides the row': 'reports each game with its public row, its outcome and the world it counts in',
  'result titles swapped': 'reports each game with its public row, its outcome and the world it counts in',
  'Alice bit from Math.random': 'draws Alice’s bit and the cut from crypto.getRandomValues by default',
  'cut drawn from constant bytes': 'draws Alice’s bit and the cut from crypto.getRandomValues by default',
  'refusal text changed': 'refuses with the same texts as the Python kit',
};

const mutations = [
  ['inverted scorer', [[C, 'won: guess === bit,', 'won: guess !== bit,']]],
  ['hidden bit fixed to zero', [[C, 'const bit = (platform.randomByte() & 1) as Bit;', 'const bit = (platform.randomByte() & 0) as Bit;']]],
  [
    'selected cut ignored',
    [[C, 'const shift = platform.draw(NORMALIZED_WEIGHTS[mode]);', 'platform.draw(NORMALIZED_WEIGHTS[mode]);\n  const shift = 0 as Shift;']],
  ],
  [
    'uniform dealer made biased',
    [[C, 'uniform: [0.2, 0.2, 0.2, 0.2, 0.2],', 'uniform: [0.4, 0.15, 0.15, 0.15, 0.15],']],
  ],
  [
    'four-depth dealer made uniform',
    [[C, 'almost: [0.25, 0.25, 0.25, 0.25, 0],', 'almost: [0.2, 0.2, 0.2, 0.2, 0.2],']],
  ],
  [
    'lazy dealer uses the wrong depths',
    [[C, 'lazy: [0.5, 0.5, 0, 0, 0],', 'lazy: [0.5, 0, 0.5, 0, 0],']],
  ],
  [
    'revealed row uses the opposite bit',
    [[C, 'cut(layout({ a: bit, b: 0 }), shift)', 'cut(layout({ a: (1 - bit) as Bit, b: 0 }), shift)']],
  ],
  [
    'public weights always claim uniform',
    [[C, 'cut_weights: [...CARD_TRICK_WEIGHTS[mode]],', 'cut_weights: [...CARD_TRICK_WEIGHTS.uniform],']],
  ],
  [
    'malformed reveal argument accepted',
    [[C, 'if (argument !== null) return fail', 'if (argument !== argument) return fail']],
  ],
  ['second reveal accepted', [[C, 'if (revealed) return fail', 'if (revealed && false) return fail']]],
  ['forgotten sticky failure', [[C, 'if (failure) throw failure;', 'if (false) throw failure;']]],
  [
    'game stays open after finish',
    [[C, "if (closed) throw new Error('This game is already closed.');", "if (closed && failure) throw new Error('This game is already closed.');"]],
  ],
  [
    'out-of-range result accepted',
    [[C, 'if (raw === 0 || raw === 1) return raw;', 'if (raw === 0 || raw === 1 || raw === 2) return raw as 0 | 1;']],
  ],
  ['Bob holds 1 in the layout', [[C, 'cut(layout({ a: bit, b: 0 }), shift)', 'cut(layout({ a: bit, b: 1 }), shift)']]],
  ['world counts swap bit and guess', [[C, 'distinguishing: { bit, guess },', 'distinguishing: { bit: guess, guess: bit },']]],
  ['record names the wrong dealer', [[C, 'record: { dealer: mode, row: view.row },', "record: { dealer: 'uniform', row: view.row },"]]],
  [
    'transcript hides the row',
    [[C, 'output: `row ${view.row} ; cut_weights', "output: `row (hidden) ; cut_weights"]],
  ],
  [
    'result titles swapped',
    [[C, "title: guess === bit ? 'Correct hidden bit' : 'Incorrect hidden bit',", "title: guess !== bit ? 'Correct hidden bit' : 'Incorrect hidden bit',"]],
  ],
  [
    'Alice bit from Math.random',
    [[C, 'randomByte: () => crypto.getRandomValues(new Uint8Array(1))[0]!,', 'randomByte: () => Math.floor(Math.random() * 256),']],
  ],
  ['cut drawn from constant bytes', [[C, 'draw: (weights) => drawShift(weights),', 'draw: (weights) => drawShift(weights, (n) => new Uint8Array(n)),']]],
  ['refusal text changed', [[C, "return fail(new Error('This game allows one reveal(None) call.'));", "return fail(new Error('This game allows only one reveal call.'));"]]],
];

const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: 0,
  baselineBuildPassed: false,
  baselineBundle: undefined,
  validationCommand: 'npm run build',
  sources: Object.fromEntries(Object.entries(originals).map(([file, source]) => [file, digest(source)])),
  testsSha256: Object.fromEntries(TESTS.map((file) => [file, digest(readFileSync(join(root, file), 'utf8'))])),
  runnerSha256: digest(readFileSync(fileURLToPath(import.meta.url), 'utf8')),
  sharedRunner: { resolved: lockedRunner.resolved, integrity: lockedRunner.integrity },
  mutations: [],
  restoredPassed: 0,
  restored: false,
  allKilled: false,
};

function productionBundle() {
  const dist = join(temporary, 'dist');
  const files = [];
  const walk = (directory) => {
    for (const name of readdirSync(directory).sort()) {
      const absolute = join(directory, name);
      if (statSync(absolute).isDirectory()) walk(absolute);
      else if (!name.endsWith('.map')) files.push(absolute);
    }
  };
  walk(dist);
  const bundleHash = createHash('sha256');
  for (const file of files) {
    bundleHash.update(file.slice(dist.length + 1));
    bundleHash.update('\0');
    bundleHash.update(readFileSync(file));
    bundleHash.update('\0');
  }
  const entry = files.map((file) => file.slice(dist.length + 1)).find((file) => /^assets\/index-[A-Za-z0-9_-]+\.js$/.test(file));
  if (!entry) throw new Error('Production build has no index-<hash>.js entry.');
  return { sha256: bundleHash.digest('hex'), entry, files: files.map((file) => file.slice(dist.length + 1)) };
}

function requireBuild(label) {
  const result = spawnSync('npm', ['run', 'build'], {
    cwd: temporary,
    encoding: 'utf8',
    timeout: 300_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${label} did not typecheck and build: ${result.error ?? result.stdout + result.stderr}`);
  }
  return productionBundle();
}

function runTests() {
  const reportPath = join(temporary, 'mutation-test-report.json');
  rmSync(reportPath, { force: true });
  const result = spawnSync(
    process.execPath,
    [
      join(root, 'node_modules/vitest/vitest.mjs'),
      'run',
      ...TESTS,
      '--reporter=json',
      `--outputFile=${reportPath}`,
      '--maxWorkers=2',
    ],
    { cwd: temporary, encoding: 'utf8', timeout: 600_000, maxBuffer: 16 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  let report;
  try {
    report = JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch {
    throw new Error(`Vitest did not return a test report: ${result.stderr}\n${result.stdout.slice(-1500)}`);
  }
  const failedAssertions = report.testResults.flatMap((file) =>
    file.assertionResults
      .filter((test) => test.status === 'failed')
      .map((test) => ({ name: test.fullName, messages: test.failureMessages })),
  );
  return { code: result.status, report, failedAssertions };
}

const restoreAll = () => {
  for (const [file, source] of Object.entries(originals)) writeFileSync(join(temporary, file), source);
};
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report']);

try {
  cpSync(root, temporary, {
    recursive: true,
    filter: (source) => !SKIP.has(source.slice(root.length + 1).split(/[\\/]/)[0]),
  });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  evidence.baselineBundle = requireBuild('Baseline');
  evidence.baselineBuildPassed = true;
  const baseline = runTests();
  if (baseline.code !== 0 || baseline.report.numPassedTests < 1) throw new Error('Baseline tests must pass before checking mutations.');
  evidence.baselinePassed = baseline.report.numPassedTests;
  console.info(`Baseline: ${baseline.report.numPassedTests} tests passed.`);
  for (const [name, edits] of mutations) {
    restoreAll();
    for (const [file, before, after] of edits) {
      const current = readFileSync(join(temporary, file), 'utf8');
      if (current.split(before).length !== 2) throw new Error(`Mutation anchor must occur exactly once: ${name}`);
      writeFileSync(join(temporary, file), current.replace(before, after));
    }
    const mutatedBundle = requireBuild(`Mutation ${name}`);
    if (mutatedBundle.sha256 === evidence.baselineBundle.sha256) throw new Error(`Mutation did not change the production bundle: ${name}`);
    const result = runTests();
    if (result.code === 0) throw new Error(`SURVIVED: ${name}`);
    const owner = result.failedAssertions.find((test) => test.name.endsWith(owners[name]));
    if (!owner || !owner.messages.some((message) => /AssertionError|promise resolved .*instead of rejecting|expected .* to (throw|be|equal)/s.test(message))) {
      throw new Error(`Mutation ${name} did not fail its named owning assertion (${owners[name]}); failures were: ${result.failedAssertions.map((test) => test.name).join(' | ')}`);
    }
    evidence.mutations.push({
      name,
      owner: owner.name,
      failureMessages: owner.messages.map((message) => message.slice(0, 600)),
      otherFailures: result.failedAssertions.filter((test) => test !== owner).map((test) => test.name),
      typecheckPassed: true,
      buildPassed: true,
      bundle: mutatedBundle,
      bundleChanged: true,
      mutatedSha256: Object.fromEntries(edits.map(([file]) => [file, digest(readFileSync(join(temporary, file), 'utf8'))])),
      killed: true,
    });
    console.info(`KILLED: ${name} (${owner.name}).`);
  }
  restoreAll();
  const restoredBundle = requireBuild('Restoration');
  const restored = runTests();
  evidence.restoredPassed = restored.report.numPassedTests;
  evidence.restored =
    restored.code === 0 &&
    evidence.restoredPassed === evidence.baselinePassed &&
    restoredBundle.sha256 === evidence.baselineBundle.sha256 &&
    Object.entries(originals).every(
      ([file, source]) =>
        digest(readFileSync(join(temporary, file), 'utf8')) === digest(source) &&
        digest(readFileSync(join(root, file), 'utf8')) === digest(source),
    );
  evidence.restoredBundle = restoredBundle;
  if (!evidence.restored) throw new Error('The restored tests or original source integrity check failed.');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.info(`All ${mutations.length} mutations were detected; restored source passes ${evidence.restoredPassed} tests.`);
} finally {
  mkdirSync(join(root, 'docs/evidence'), { recursive: true });
  mkdirSync(join(root, 'test-results'), { recursive: true });
  const serializedEvidence = JSON.stringify(evidence, null, 2) + '\n';
  writeFileSync(join(root, 'docs/evidence/student-challenge-mutations.json'), serializedEvidence);
  writeFileSync(join(root, 'test-results/student-challenge-mutations.json'), serializedEvidence);
  rmSync(temporary, { recursive: true, force: true });
}
