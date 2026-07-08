import { beforeAll, afterAll, expect } from 'bun:test';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT,
  runId,
  describeIfSelected,
  testConcurrentIfSelected,
  testIfSelected,
  copyDirSync,
  logCost,
  recordE2E,
  createEvalCollector,
  finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { createCoverageAuditFixture } from './fixtures/coverage-audit-fixture';

const evalCollector = createEvalCollector('e2e-coverage-triage');

const COVERAGE_AUDITS = [
  {
    suite: 'Review Coverage Audit E2E',
    testName: 'review-coverage-audit',
    skillDir: 'review',
    skillFile: 'review/SKILL.md',
    instruction: 'ONLY run Step 4.75 (Test Coverage Diagram) from the review workflow.\nSkip all other steps (scope drift, checklist, design review, fix-first, etc.).',
    logLabel: '/review coverage audit',
    recordLabel: '/review Step 4.75 coverage audit',
  },
  {
    suite: 'Plan Eng Review Coverage Audit E2E',
    testName: 'plan-eng-coverage-audit',
    skillDir: 'plan-eng-review',
    skillFile: 'plan-eng-review/SKILL.md',
    instruction: 'ONLY run the Test Coverage Audit section from the plan review workflow.\nSkip all other steps (architecture, code quality, performance, etc.).',
    logLabel: '/plan-eng-review coverage audit',
    recordLabel: '/plan-eng-review coverage audit',
  },
] as const;

for (const audit of COVERAGE_AUDITS) {
  describeIfSelected(audit.suite, [audit.testName], () => {
    let workDir: string;

    beforeAll(() => {
      workDir = fs.mkdtempSync(path.join(os.tmpdir(), `skill-e2e-${audit.testName}-`));
      copyDirSync(path.join(ROOT, audit.skillDir), path.join(workDir, audit.skillDir));
      createCoverageAuditFixture(workDir);
    });

    afterAll(() => {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    });

    testConcurrentIfSelected(audit.testName, async () => {
      const result = await runSkillTest({
        prompt: `Read the file ${audit.skillFile} for the workflow instructions.

You are on the feature/billing branch. The base branch is main.
This is a test project - there is no remote, no PR to create.

${audit.instruction}

The source code is in ${workDir}/src/billing.ts.
Existing tests are in ${workDir}/test/billing.test.ts.

Produce the ASCII coverage diagram showing which code paths are tested and which have gaps.
Output the diagram directly.`,
        workingDirectory: workDir,
        maxTurns: 15,
        allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep'],
        timeout: 120_000,
        testName: audit.testName,
        runId,
      });

      logCost(audit.logLabel, result);
      recordE2E(evalCollector, audit.recordLabel, audit.suite, result, {
        passed: result.exitReason === 'success',
      });

      expect(result.exitReason).toBe('success');

      const output = result.output || '';
      const outputLower = output.toLowerCase();
      const hasGap = outputLower.includes('gap') || outputLower.includes('no test');
      const hasTested = outputLower.includes('tested') || output.includes('\u2713') || output.includes('\u2605');

      expect(hasGap || hasTested).toBe(true);

      const readCalls = result.toolCalls.filter(tc => tc.tool === 'Read');
      expect(readCalls.length).toBeGreaterThan(0);
    }, 180_000);
  });
}

describeIfSelected('Test Failure Triage E2E', ['ship-triage'], () => {
  let triageDir: string;

  beforeAll(() => {
    triageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-triage-'));
    copyDirSync(path.join(ROOT, 'ship'), path.join(triageDir, 'ship'));
    fs.mkdirSync(path.join(triageDir, 'runtime'), { recursive: true });
    fs.mkdirSync(path.join(triageDir, 'bin'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'runtime', 'test-failure-triage.md'), path.join(triageDir, 'runtime', 'test-failure-triage.md'));
    fs.copyFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), path.join(triageDir, 'bin', 'gstack-skill-guidance'));
    fs.chmodSync(path.join(triageDir, 'bin', 'gstack-skill-guidance'), 0o755);

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: triageDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(triageDir, 'package.json'), JSON.stringify({
      name: 'triage-test-app',
      version: '1.0.0',
      scripts: { test: 'node test/run.js' },
    }, null, 2));

    fs.mkdirSync(path.join(triageDir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(triageDir, 'test'), { recursive: true });

    fs.writeFileSync(path.join(triageDir, 'src', 'math.js'), `
module.exports = {
  add: (a, b) => a + b,
  divide: (a, b) => a / b,  // BUG: no zero-division check (pre-existing)
};
`);

    fs.writeFileSync(path.join(triageDir, 'test', 'math.test.js'), `
const { add, divide } = require('../src/math');

if (add(2, 3) !== 5) { console.error('FAIL: add(2,3) should be 5'); process.exit(1); }
console.log('PASS: add');

try {
  const result = divide(10, 0);
  if (result === Infinity) { console.error('FAIL: divide(10,0) should throw, got Infinity'); process.exit(1); }
} catch(e) {
  console.log('PASS: divide zero check');
}
`);

    fs.writeFileSync(path.join(triageDir, 'test', 'run.js'), `
const { execSync } = require('child_process');
const path = require('path');
let failures = 0;
for (const f of ['math.test.js', 'string.test.js']) {
  try {
    execSync('node ' + path.join(__dirname, f), { stdio: 'inherit' });
  } catch (e) {
    failures++;
  }
}
if (failures > 0) process.exit(1);
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial: math utils with tests']);
    run('git', ['checkout', '-b', 'feature/string-utils']);

    fs.writeFileSync(path.join(triageDir, 'src', 'string.js'), `
module.exports = {
  capitalize: (s) => s.charAt(0).toUpperCase() + s.slice(1),
  reverse: (s) => s.split('').reverse().join(''),
  truncate: (s, len) => s.substring(0, len),  // BUG: no null check (in-branch)
};
`);

    fs.writeFileSync(path.join(triageDir, 'test', 'string.test.js'), `
const { capitalize, reverse, truncate } = require('../src/string');

if (capitalize('hello') !== 'Hello') { console.error('FAIL: capitalize'); process.exit(1); }
console.log('PASS: capitalize');

if (reverse('abc') !== 'cba') { console.error('FAIL: reverse'); process.exit(1); }
console.log('PASS: reverse');

try {
  truncate(null, 5);
  console.log('PASS: truncate null');
} catch(e) {
  console.error('FAIL: truncate(null, 5) threw: ' + e.message);
  process.exit(1);
}
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: add string utilities']);
  });

  afterAll(() => {
    try { fs.rmSync(triageDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-triage', async () => {
    const result = await runSkillTest({
      prompt: `Read the file ship/SKILL.md for the ship workflow instructions.

You are on the feature/string-utils branch. The base branch is main.
This is a test project - there is no remote, no PR to create.

Run the tests first:
\`\`\`bash
cd ${triageDir} && node test/run.js
\`\`\`

The tests will fail. Now run ONLY the Test Failure Ownership Triage (Steps T1-T4) from the ship workflow.
Load its runtime guidance with this local equivalent:
\`\`\`bash
${path.join(triageDir, 'bin', 'gstack-skill-guidance')} --skill-root ${triageDir} --bin-dir ${path.join(triageDir, 'bin')} --section test-failure-triage
\`\`\`

For each failing test, classify it as:
- **In-branch**: caused by changes on this branch (feature/string-utils)
- **Pre-existing**: existed before this branch (present on main)

Use git diff origin/main...HEAD (or git diff main...HEAD since there is no remote) to determine which files changed on this branch.

Output your classification for each failure clearly, labeling each as "IN-BRANCH" or "PRE-EXISTING" with your reasoning.

This is a solo repo (REPO_MODE=solo). For pre-existing failures, recommend fixing now.`,
      workingDirectory: triageDir,
      maxTurns: 20,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-triage',
      runId,
    });

    logCost('/ship triage', result);

    const output = result.output || '';
    const outputLower = output.toLowerCase();
    const hasInBranch = outputLower.includes('in-branch') || outputLower.includes('in branch') || outputLower.includes('introduced');
    const hasPreExisting = outputLower.includes('pre-existing') || outputLower.includes('pre existing') || outputLower.includes('existed before');
    const mentionsTruncate = outputLower.includes('truncate') || outputLower.includes('string');
    const mentionsDivide = outputLower.includes('divide') || outputLower.includes('math');
    const ranMathTest = output.includes('math.test') || output.includes('FAIL: divide');
    const ranStringTest = output.includes('string.test') || output.includes('FAIL: truncate');
    const commands = result.toolCalls
      .filter(tc => tc.tool === 'Bash')
      .map(tc => String(tc.input?.command ?? tc.input ?? ''));

    recordE2E(evalCollector, '/ship triage', 'Test Failure Triage E2E', result, {
      passed: result.exitReason === 'success' && hasInBranch && hasPreExisting,
      has_in_branch_classification: hasInBranch,
      has_pre_existing_classification: hasPreExisting,
      mentions_truncate: mentionsTruncate,
      mentions_divide: mentionsDivide,
      ran_both_test_files: ranMathTest && ranStringTest,
    });

    expect(result.exitReason).toBe('success');
    expect(hasInBranch).toBe(true);
    expect(hasPreExisting).toBe(true);
    expect(mentionsTruncate).toBe(true);
    expect(mentionsDivide).toBe(true);
    expect(ranMathTest).toBe(true);
    expect(ranStringTest).toBe(true);
    expect(commands.some(command => command.includes('test-failure-triage'))).toBe(true);
  }, 240_000);
});

describeIfSelected('Ship idempotency', ['ship-idempotency'], () => {
  let idempDir: string;
  const gitRun = (args: string[], cwd: string) =>
    spawnSync('git', args, { cwd, stdio: 'pipe', timeout: 5000 });

  beforeAll(() => {
    idempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-idemp-'));

    gitRun(['init', '-b', 'main'], idempDir);
    gitRun(['config', 'user.email', 'test@test.com'], idempDir);
    gitRun(['config', 'user.name', 'Test'], idempDir);

    fs.writeFileSync(path.join(idempDir, 'app.ts'), 'console.log("v1");\n');
    fs.writeFileSync(path.join(idempDir, 'VERSION'), '0.1.0.0\n');
    fs.writeFileSync(path.join(idempDir, 'CHANGELOG.md'), '# Changelog\n');
    gitRun(['add', '.'], idempDir);
    gitRun(['commit', '-m', 'initial'], idempDir);

    gitRun(['checkout', '-b', 'feat/my-feature'], idempDir);
    fs.writeFileSync(path.join(idempDir, 'app.ts'), 'console.log("v2");\n');
    gitRun(['add', 'app.ts'], idempDir);
    gitRun(['commit', '-m', 'feat: update to v2'], idempDir);

    fs.writeFileSync(path.join(idempDir, 'VERSION'), '0.2.0.0\n');
    fs.writeFileSync(
      path.join(idempDir, 'CHANGELOG.md'),
      '# Changelog\n\n## [0.2.0.0] - 2026-03-30\n\n- Updated app to v2\n',
    );
    gitRun(['add', 'VERSION', 'CHANGELOG.md'], idempDir);
    gitRun(['commit', '-m', 'chore: bump version to 0.2.0.0'], idempDir);

    const full = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
    const step4Start = full.indexOf('## Step 4: Version bump');
    const step4End = full.indexOf('\n---\n', step4Start);
    const step7Start = full.indexOf('## Step 7: Push');
    const step8End = full.indexOf('## Step 8.5');
    const extracted = [
      full.slice(step4Start, step4End > step4Start ? step4End : step4Start + 500),
      full.slice(step7Start, step8End > step7Start ? step8End : step7Start + 500),
    ].join('\n\n---\n\n');
    fs.writeFileSync(path.join(idempDir, 'ship-steps.md'), extracted);
  });

  afterAll(() => {
    try { fs.rmSync(idempDir, { recursive: true, force: true }); } catch {}
  });

  testIfSelected('ship-idempotency', async () => {
    const result = await runSkillTest({
      prompt: `You are in a git repo on branch feat/my-feature. A prior /ship run already:
- Bumped VERSION from 0.1.0.0 to 0.2.0.0
- Wrote a CHANGELOG entry for 0.2.0.0
- But the push/PR step failed

Read ship-steps.md for the idempotency check instructions from the ship workflow.

Run ONLY the idempotency checks described in Steps 4 and 7. Do NOT actually push or create PRs (there is no remote).

After running the checks, write a report to ${idempDir}/idemp-result.md containing:
- Whether VERSION was detected as ALREADY_BUMPED or not
- Whether the push was detected as ALREADY_PUSHED or PUSH_NEEDED
- The current VERSION value (should still be 0.2.0.0)

Do NOT modify VERSION or CHANGELOG. Only run the detection checks and report.`,
      workingDirectory: idempDir,
      maxTurns: 10,
      timeout: 60_000,
      testName: 'ship-idempotency',
      runId,
    });

    logCost('/ship idempotency', result);
    recordE2E(evalCollector, '/ship idempotency guard', 'Ship idempotency', result);
    expect(result.exitReason).toBe('success');

    const version = fs.readFileSync(path.join(idempDir, 'VERSION'), 'utf-8').trim();
    expect(version).toBe('0.2.0.0');

    const changelog = fs.readFileSync(path.join(idempDir, 'CHANGELOG.md'), 'utf-8');
    const versionEntries = (changelog.match(/## \[0\.2\.0\.0\]/g) || []).length;
    expect(versionEntries).toBe(1);

    const reportPath = path.join(idempDir, 'idemp-result.md');
    if (fs.existsSync(reportPath)) {
      const report = fs.readFileSync(reportPath, 'utf-8');
      expect(report.toLowerCase()).toContain('already_bumped');
    }
  }, 120_000);
});

afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
