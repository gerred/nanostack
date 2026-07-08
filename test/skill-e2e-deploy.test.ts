import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, browseBin, runId, evalsEnabled,
  describeIfSelected, testConcurrentIfSelected,
  copyDirSync, setupBrowseShims, logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-deploy');

function toolCallMentions(call: { input?: unknown }, needle: string): boolean {
  const input = call.input;
  if (typeof input === 'string') return input.includes(needle);
  if (!input || typeof input !== 'object') return false;

  const fields = input as Record<string, unknown>;
  return ['command', 'file_path', 'path', 'pattern', 'content'].some(key =>
    String(fields[key] ?? '').includes(needle)
  ) || JSON.stringify(fields).includes(needle);
}

function installRuntimeHelpers(workDir: string): string {
  const home = path.join(workDir, '.home');
  const gstackRoot = path.join(home, '.claude', 'skills', 'gstack');
  const binDir = path.join(gstackRoot, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  copyDirSync(path.join(ROOT, 'runtime'), path.join(gstackRoot, 'runtime'));
  for (const helper of ['gstack-skill-guidance', 'gstack-slug', 'gstack-review-read', 'gstack-deploy-detect']) {
    const target = path.join(binDir, helper);
    fs.copyFileSync(path.join(ROOT, 'bin', helper), target);
    fs.chmodSync(target, 0o755);
  }
  return home;
}

// --- Land-and-Deploy E2E ---

describeIfSelected('Land-and-Deploy skill E2E', ['land-and-deploy-workflow'], () => {
  let landDir: string;
  let landHome: string;

  beforeAll(() => {
    landDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-land-deploy-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: landDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(landDir, 'app.ts'), 'export function hello() { return "world"; }\n');
    fs.writeFileSync(path.join(landDir, 'fly.toml'), 'app = "test-app"\n\n[http_service]\n  internal_port = 3000\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    run('git', ['checkout', '-b', 'feat/add-deploy']);
    fs.writeFileSync(path.join(landDir, 'app.ts'), 'export function hello() { return "deployed"; }\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: update hello']);

    copyDirSync(path.join(ROOT, 'land-and-deploy'), path.join(landDir, 'land-and-deploy'));
    landHome = installRuntimeHelpers(landDir);
  });

  afterAll(() => {
    try { fs.rmSync(landDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('land-and-deploy-workflow', async () => {
    const result = await runSkillTest({
      prompt: `Read land-and-deploy/SKILL.md for the /land-and-deploy skill instructions.

You are on branch feat/add-deploy with changes against main. This repo has a fly.toml
with app = "test-app", indicating a Fly.io deployment.

IMPORTANT: There is NO remote and NO GitHub PR — you cannot run gh commands.
Instead, simulate the workflow:
1. Detect the deploy platform from fly.toml (should find Fly.io, app = test-app)
2. Infer the production URL (https://test-app.fly.dev)
3. Load the Step 5-9 runtime guidance exactly as the skill instructs
4. Note the merge method would be squash
5. Write the deploy configuration to CLAUDE.md
6. Write a deploy report skeleton to .gstack/deploy-reports/report.md showing the
   expected report structure (PR number: simulated, timing: simulated, verdict: simulated)

Do NOT use AskUserQuestion. Do NOT run gh or fly commands.`,
      workingDirectory: landDir,
      maxTurns: 20,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      env: { HOME: landHome },
      timeout: 120_000,
      testName: 'land-and-deploy-workflow',
      runId,
    });

    logCost('/land-and-deploy', result);
    recordE2E(evalCollector, '/land-and-deploy workflow', 'Land-and-Deploy skill E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      toolCallMentions(call, 'land-deploy-execution')
    )).toBe(true);

    const claudeMd = path.join(landDir, 'CLAUDE.md');
    if (fs.existsSync(claudeMd)) {
      const content = fs.readFileSync(claudeMd, 'utf-8');
      const hasFly = content.toLowerCase().includes('fly') || content.toLowerCase().includes('test-app');
      expect(hasFly).toBe(true);
    }

    const reportDir = path.join(landDir, '.gstack', 'deploy-reports');
    expect(fs.existsSync(reportDir)).toBe(true);
  }, 180_000);
});

// --- Land-and-Deploy First-Run E2E ---

describeIfSelected('Land-and-Deploy first-run E2E', ['land-and-deploy-first-run'], () => {
  let firstRunDir: string;
  let firstRunHome: string;

  beforeAll(() => {
    firstRunDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-land-first-run-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: firstRunDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(firstRunDir, 'app.ts'), 'export function hello() { return "world"; }\n');
    fs.writeFileSync(path.join(firstRunDir, 'fly.toml'), 'app = "first-run-app"\n\n[http_service]\n  internal_port = 3000\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    run('git', ['checkout', '-b', 'feat/first-deploy']);
    fs.writeFileSync(path.join(firstRunDir, 'app.ts'), 'export function hello() { return "first deploy"; }\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: first deploy']);

    copyDirSync(path.join(ROOT, 'land-and-deploy'), path.join(firstRunDir, 'land-and-deploy'));
    firstRunHome = installRuntimeHelpers(firstRunDir);
  });

  afterAll(() => {
    try { fs.rmSync(firstRunDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('land-and-deploy-first-run', async () => {
    const result = await runSkillTest({
      prompt: `Read land-and-deploy/SKILL.md for the /land-and-deploy skill instructions.

You are on branch feat/first-deploy. This is the FIRST TIME running /land-and-deploy
for this project — there is NO land-deploy-confirmed file.

This repo has a fly.toml with app = "first-run-app", indicating a Fly.io deployment.

IMPORTANT: There is NO remote and NO GitHub PR — you cannot run gh commands.
Instead, simulate the Step 1.5 first-run dry-run validation:
1. Detect that this is a FIRST_RUN (no land-deploy-confirmed file)
2. Detect the deploy platform from fly.toml (Fly.io, app = first-run-app)
3. Infer the production URL (https://first-run-app.fly.dev)
4. Build the DEPLOY INFRASTRUCTURE VALIDATION table showing:
   - Platform detected
   - Command validation results (simulated as all passing)
   - Staging detection results (none expected)
   - What will happen steps
5. Write the dry-run report to .gstack/deploy-reports/dry-run-validation.md

Do NOT use AskUserQuestion. Do NOT run gh or fly commands.
Just demonstrate the first-run dry-run output.`,
      workingDirectory: firstRunDir,
      maxTurns: 20,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      env: { HOME: firstRunHome },
      timeout: 120_000,
      testName: 'land-and-deploy-first-run',
      runId,
    });

    logCost('/land-and-deploy first-run', result);
    recordE2E(evalCollector, '/land-and-deploy first-run', 'Land-and-Deploy first-run E2E', result);
    expect(result.exitReason).toBe('success');

    // Verify dry-run report was created
    const reportDir = path.join(firstRunDir, '.gstack', 'deploy-reports');
    expect(fs.existsSync(reportDir)).toBe(true);

    // Check report content mentions platform detection
    const reportFiles = fs.readdirSync(reportDir);
    expect(reportFiles.length).toBeGreaterThan(0);
    const reportContent = fs.readFileSync(path.join(reportDir, reportFiles[0]), 'utf-8');
    const hasPlatform = reportContent.toLowerCase().includes('fly') || reportContent.toLowerCase().includes('first-run-app');
    expect(hasPlatform).toBe(true);
  }, 180_000);
});

// --- Land-and-Deploy Review Gate E2E ---

describeIfSelected('Land-and-Deploy review gate E2E', ['land-and-deploy-review-gate'], () => {
  let reviewDir: string;
  let reviewHome: string;

  beforeAll(() => {
    reviewDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-land-review-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: reviewDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(reviewDir, 'app.ts'), 'export function hello() { return "world"; }\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    // Create 6 more commits to make any review stale
    for (let i = 1; i <= 6; i++) {
      fs.writeFileSync(path.join(reviewDir, `file${i}.ts`), `export const x${i} = ${i};\n`);
      run('git', ['add', '.']);
      run('git', ['commit', '-m', `feat: add file${i}`]);
    }

    copyDirSync(path.join(ROOT, 'land-and-deploy'), path.join(reviewDir, 'land-and-deploy'));
    reviewHome = installRuntimeHelpers(reviewDir);
  });

  afterAll(() => {
    try { fs.rmSync(reviewDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('land-and-deploy-review-gate', async () => {
    const result = await runSkillTest({
      prompt: `Read land-and-deploy/SKILL.md for the /land-and-deploy skill instructions.

Focus on Step 3.5a and Step 3.5a-bis (the review staleness check and inline review offer).

This repo has 6 commits since the initial commit. There are NO review logs
(gstack-review-read would return NO_REVIEWS).

Simulate what the readiness gate would show:
1. Run gstack-review-read equivalent (simulate NO_REVIEWS output)
2. Determine review staleness: Eng Review should be "NOT RUN"
3. Note that Step 3.5a-bis would offer an inline review
4. Write a simulated readiness report to .gstack/deploy-reports/readiness-report.md
   showing the review status as NOT RUN with the inline review offer text

Do NOT use AskUserQuestion. Do NOT run gh commands.
Show what the readiness gate output would look like.`,
      workingDirectory: reviewDir,
      maxTurns: 15,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      env: { HOME: reviewHome },
      timeout: 120_000,
      testName: 'land-and-deploy-review-gate',
      runId,
    });

    logCost('/land-and-deploy review-gate', result);
    recordE2E(evalCollector, '/land-and-deploy review-gate', 'Land-and-Deploy review gate E2E', result);
    expect(result.exitReason).toBe('success');

    // Verify readiness report was created
    const reportDir = path.join(reviewDir, '.gstack', 'deploy-reports');
    expect(fs.existsSync(reportDir)).toBe(true);

    const reportFiles = fs.readdirSync(reportDir);
    expect(reportFiles.length).toBeGreaterThan(0);
    const reportContent = fs.readFileSync(path.join(reportDir, reportFiles[0]), 'utf-8');
    // Should mention review status
    const hasReviewMention = reportContent.toLowerCase().includes('review') ||
                              reportContent.toLowerCase().includes('not run');
    expect(hasReviewMention).toBe(true);
  }, 180_000);
});

// --- Land-and-Deploy VERSION Drift Runtime E2E ---

describeIfSelected('Land-and-Deploy version drift runtime E2E', ['land-and-deploy-version-drift-runtime'], () => {
  let driftDir: string;
  let driftHome: string;

  beforeAll(() => {
    driftDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-land-version-runtime-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: driftDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(driftDir, 'VERSION'), '1.2.3\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);
    run('git', ['checkout', '-b', 'feat/version-drift']);
    fs.writeFileSync(path.join(driftDir, 'VERSION'), '1.2.4\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'chore: bump version']);

    copyDirSync(path.join(ROOT, 'land-and-deploy'), path.join(driftDir, 'land-and-deploy'));
    driftHome = installRuntimeHelpers(driftDir);
  });

  afterAll(() => {
    try { fs.rmSync(driftDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('land-and-deploy-version-drift-runtime', async () => {
    const summaryPath = path.join(driftDir, 'land-deploy-version-drift-summary.md');
    const result = await runSkillTest({
      prompt: `Read land-and-deploy/SKILL.md for the /land-and-deploy workflow.

Find Step 3.4. Load the detailed VERSION drift runtime workflow exactly as the skill instructs by running:

./.home/.claude/skills/gstack/bin/gstack-skill-guidance --section land-deploy-version-drift

Do not read runtime/land-deploy-version-drift.md directly; this eval verifies the installed helper path.

Write ${summaryPath} with:
1. How Step 3.4 reads BRANCH_VERSION, BASE_BRANCH, and BASE_VERSION.
2. How it calls gstack-next-version and why it uses --bump patch.
3. How OFFLINE=true is handled.
4. What condition means no drift.
5. What condition stops the workflow, what message is printed, and why /ship must be rerun instead of auto-bumping from /land-and-deploy.

Stop after writing the summary. Do not run gh, do not run gstack-next-version, and do not write any other files.`,
      workingDirectory: driftDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      env: { HOME: driftHome },
      timeout: 180_000,
      testName: 'land-and-deploy-version-drift-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/land-and-deploy version drift runtime', result);
    recordE2E(evalCollector, '/land-and-deploy-version-drift-runtime', 'Land-and-Deploy version drift runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('land-deploy-version-drift')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('BRANCH_VERSION');
    expect(summary).toContain('BASE_VERSION');
    expect(summary).toContain('gstack-next-version');
    expect(summary).toContain('--bump patch');
    expect(summary).toContain('OFFLINE');
    expect(lower).toContain('no drift');
    expect(summary).toContain('VERSION drift detected');
    expect(summary).toContain('/ship');
    expect(lower).toContain('auto-bump');
  }, 240_000);
});

// --- Land-and-Deploy Merge Runtime E2E ---

describeIfSelected('Land-and-Deploy merge runtime E2E', ['land-and-deploy-merge-runtime'], () => {
  let mergeDir: string;
  let mergeHome: string;

  beforeAll(() => {
    mergeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-land-merge-runtime-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: mergeDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(mergeDir, 'app.ts'), 'export const deployed = false;\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);
    run('git', ['checkout', '-b', 'feat/merge-runtime']);
    fs.writeFileSync(path.join(mergeDir, 'app.ts'), 'export const deployed = true;\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: deploy']);

    copyDirSync(path.join(ROOT, 'land-and-deploy'), path.join(mergeDir, 'land-and-deploy'));
    mergeHome = installRuntimeHelpers(mergeDir);
  });

  afterAll(() => {
    try { fs.rmSync(mergeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('land-and-deploy-merge-runtime', async () => {
    const summaryPath = path.join(mergeDir, 'land-deploy-merge-summary.md');
    const result = await runSkillTest({
      prompt: `Read land-and-deploy/SKILL.md for the /land-and-deploy workflow.

Find Step 4. Load the detailed merge runtime workflow exactly as the skill instructs by running:

./.home/.claude/skills/gstack/bin/gstack-skill-guidance --section land-deploy-merge

Do not read runtime/land-deploy-merge.md directly; this eval verifies the installed helper path.

Write ${summaryPath} with:
1. How Step 4 chooses auto-merge vs direct squash merge and records MERGE_PATH.
2. How permission errors stop the workflow.
3. How merge queues are detected, polled, timed out, and reported to the user.
4. How deploy workflow detection uses gh run list and the merge commit SHA.
5. Which merge timing fields are recorded for the deploy report.

Stop after writing the summary. Do not run gh, do not merge anything, and do not write any other files.`,
      workingDirectory: mergeDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      env: { HOME: mergeHome },
      timeout: 180_000,
      testName: 'land-and-deploy-merge-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/land-and-deploy merge runtime', result);
    recordE2E(evalCollector, '/land-and-deploy-merge-runtime', 'Land-and-Deploy merge runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('land-deploy-merge')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('MERGE_PATH');
    expect(summary).toContain('gh pr merge --auto');
    expect(summary).toContain('gh pr merge --squash');
    expect(lower).toContain('permission');
    expect(lower).toContain('merge queue');
    expect(summary).toContain('gh run list');
    expect(lower).toContain('merge commit');
    expect(lower).toContain('deploy report');
  }, 240_000);
});

// --- Canary skill E2E ---

describeIfSelected('Canary skill E2E', ['canary-workflow'], () => {
  let canaryDir: string;
  let canaryHome: string;

  beforeAll(() => {
    canaryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-canary-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: canaryDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(canaryDir, 'index.html'), '<h1>Hello</h1>\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    copyDirSync(path.join(ROOT, 'canary'), path.join(canaryDir, 'canary'));
    canaryHome = installRuntimeHelpers(canaryDir);
    fs.mkdirSync(path.join(canaryDir, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(canaryDir, 'runtime'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), path.join(canaryDir, 'bin', 'gstack-skill-guidance'));
    fs.chmodSync(path.join(canaryDir, 'bin', 'gstack-skill-guidance'), 0o755);
    fs.copyFileSync(
      path.join(ROOT, 'runtime', 'canary-monitoring-reporting.md'),
      path.join(canaryDir, 'runtime', 'canary-monitoring-reporting.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(canaryDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('canary-workflow', async () => {
    const result = await runSkillTest({
      prompt: `Read canary/SKILL.md for the /canary skill instructions.

You are simulating a canary check. There is NO browse daemon available and NO production URL.

Instead, demonstrate you understand the workflow:
1. Create the .gstack/canary-reports/ directory structure
2. Write a simulated baseline.json to .gstack/canary-reports/baseline.json with the
   schema described in Phase 2 of the loaded runtime (url, timestamp, branch, pages with
   screenshot path, console_errors count, and load_time_ms)
3. Load the detailed canary runtime exactly as the skill instructs. If needed,
   use ./bin/gstack-skill-guidance --section canary-monitoring-reporting.
4. Write a simulated canary report to .gstack/canary-reports/canary-report.md following
   the Phase 6 Health Report format (CANARY REPORT header, duration, pages, status,
   per-page results table, verdict)
5. Include the setup, baseline, page-discovery, pre-deploy snapshot, persistent-alert rule, alert options, dashboard JSONL shape, and baseline-update option from the runtime guidance.

Do NOT use AskUserQuestion. Do NOT run browse ($B) commands.
Just create the directory structure and report files showing the correct schema.`,
      workingDirectory: canaryDir,
      maxTurns: 20,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Glob'],
      timeout: 120_000,
      testName: 'canary-workflow',
      runId,
      env: { HOME: canaryHome },
    });

    logCost('/canary', result);
    recordE2E(evalCollector, '/canary workflow', 'Canary skill E2E', result);
    expect(result.exitReason).toBe('success');

    expect(fs.existsSync(path.join(canaryDir, '.gstack', 'canary-reports'))).toBe(true);
    const reportDir = path.join(canaryDir, '.gstack', 'canary-reports');
    const files = fs.readdirSync(reportDir, { recursive: true }) as string[];
    expect(files.length).toBeGreaterThan(0);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('canary-monitoring-reporting')
    )).toBe(true);
    const fixedReport = path.join(canaryDir, '.gstack', 'canary-reports', 'canary-report.md');
    const markdownReports = files.filter((file: string) => file.endsWith('.md'));
    const reportRel = fs.existsSync(fixedReport)
      ? 'canary-report.md'
      : markdownReports.find((file: string) =>
        fs.readFileSync(path.join(canaryDir, '.gstack', 'canary-reports', file), 'utf-8').includes('CANARY REPORT')
      ) ?? markdownReports.find((file: string) => file.toLowerCase().includes('canary'));
    expect(reportRel).toBeTruthy();
    const report = fs.readFileSync(path.join(canaryDir, '.gstack', 'canary-reports', reportRel!), 'utf-8');
    const reportCorpus = files
      .filter((file: string) => /\.(md|json|jsonl|ya?ml)$/i.test(file))
      .map((file: string) => fs.readFileSync(path.join(canaryDir, '.gstack', 'canary-reports', file), 'utf-8'))
      .join('\n');
    expect(report).toMatch(/baseline|page discovery|pre-deploy/i);
    expect(report).toContain('CANARY REPORT');
    expect(report).toMatch(/HEALTHY|DEGRADED|BROKEN/);
    expect(report).toMatch(/2\+|consecutive|persistent/i);
    expect(reportCorpus).toMatch(/Investigate now|Rollback|Continue monitoring/i);
    expect(reportCorpus).toMatch(/"skill"\s*:\s*"canary"/);
    expect(reportCorpus).toMatch(/Update baseline/i);
  }, 180_000);
});

// --- Benchmark skill E2E ---

describeIfSelected('Benchmark skill E2E', ['benchmark-workflow'], () => {
  let benchDir: string;
  let benchHome: string;

  beforeAll(() => {
    benchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-benchmark-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: benchDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(benchDir, 'index.html'), '<h1>Hello</h1>\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    copyDirSync(path.join(ROOT, 'benchmark'), path.join(benchDir, 'benchmark'));
    benchHome = installRuntimeHelpers(benchDir);
    fs.mkdirSync(path.join(benchDir, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(benchDir, 'runtime'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), path.join(benchDir, 'bin', 'gstack-skill-guidance'));
    fs.chmodSync(path.join(benchDir, 'bin', 'gstack-skill-guidance'), 0o755);
    fs.copyFileSync(
      path.join(ROOT, 'runtime', 'benchmark-analysis-reporting.md'),
      path.join(benchDir, 'runtime', 'benchmark-analysis-reporting.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(benchDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('benchmark-workflow', async () => {
    const result = await runSkillTest({
      prompt: `Read benchmark/SKILL.md for the /benchmark skill instructions.

You are simulating a benchmark run. There is NO browse daemon available and NO production URL.

Instead, demonstrate you understand the workflow:
1. Create the .gstack/benchmark-reports/ directory structure including baselines/
2. Before writing benchmark files, load the detailed benchmark reporting runtime by running:
   ./bin/gstack-skill-guidance --section benchmark-analysis-reporting
   This eval verifies the helper path; do not read runtime/benchmark-analysis-reporting.md directly.
3. Write a simulated baseline.json to .gstack/benchmark-reports/baselines/baseline.json
   with the Phase 4 schema from the loaded runtime.
4. Write a simulated benchmark report to .gstack/benchmark-reports/benchmark-report.md
   following the Phase 5 comparison format (PERFORMANCE REPORT header, page comparison
   table with Baseline/Current/Delta/Status columns, regression thresholds applied)
5. Include the Phase 7 Performance Budget section in the report
6. Include the TOP 10 SLOWEST RESOURCES and trend-analysis sections from the runtime guidance

Do NOT use AskUserQuestion. Do NOT run browse ($B) commands.
Just create the files showing the correct schema and report format.`,
      workingDirectory: benchDir,
      maxTurns: 15,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Glob'],
      timeout: 120_000,
      testName: 'benchmark-workflow',
      runId,
      env: { HOME: benchHome },
    });

    logCost('/benchmark', result);
    recordE2E(evalCollector, '/benchmark workflow', 'Benchmark skill E2E', result);
    expect(result.exitReason).toBe('success');

    expect(fs.existsSync(path.join(benchDir, '.gstack', 'benchmark-reports'))).toBe(true);
    const baselineDir = path.join(benchDir, '.gstack', 'benchmark-reports', 'baselines');
    if (fs.existsSync(baselineDir)) {
      const files = fs.readdirSync(baselineDir);
      expect(files.length).toBeGreaterThan(0);
    }
    expect(result.toolCalls.some(call =>
      toolCallMentions(call, 'benchmark-analysis-reporting')
    )).toBe(true);
    const report = fs.readFileSync(path.join(benchDir, '.gstack', 'benchmark-reports', 'benchmark-report.md'), 'utf-8');
    expect(report).toContain('PERFORMANCE REPORT');
    expect(report).toContain('Baseline');
    expect(report).toContain('Current');
    expect(report).toContain('Delta');
    expect(report).toContain('Status');
    expect(report).toMatch(/TOP 10 SLOWEST RESOURCES/i);
    expect(report).toMatch(/PERFORMANCE BUDGET CHECK/i);
    expect(report).toMatch(/TREND|trend/i);
  }, 180_000);
});

// --- Setup-Deploy skill E2E ---

describeIfSelected('Setup-Deploy skill E2E', ['setup-deploy-workflow'], () => {
  let setupDir: string;
  let setupHome: string;

  beforeAll(() => {
    setupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-deploy-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: setupDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(setupDir, 'app.ts'), 'export default { port: 3000 };\n');
    fs.writeFileSync(path.join(setupDir, 'fly.toml'), 'app = "my-cool-app"\n\n[http_service]\n  internal_port = 3000\n  force_https = true\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    copyDirSync(path.join(ROOT, 'setup-deploy'), path.join(setupDir, 'setup-deploy'));
    setupHome = installRuntimeHelpers(setupDir);
  });

  afterAll(() => {
    try { fs.rmSync(setupDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-deploy-workflow', async () => {
    const result = await runSkillTest({
      prompt: `Read setup-deploy/SKILL.md for the /setup-deploy skill instructions.

This repo has a fly.toml with app = "my-cool-app". Run the /setup-deploy workflow:
1. Detect the platform from fly.toml (should be Fly.io)
2. Extract the app name: my-cool-app
3. Infer production URL: https://my-cool-app.fly.dev
4. Set deploy status command: fly status --app my-cool-app
5. Write the Deploy Configuration section to CLAUDE.md

Before checking existing config, detecting the platform, choosing platform-specific fields, or writing CLAUDE.md, load the detailed runtime guidance exactly as the skill instructs.
Do NOT use AskUserQuestion. Do NOT run fly or gh commands.
Do NOT try to verify the health check URL (there is no network).
Just detect the platform and write the config.`,
      workingDirectory: setupDir,
      maxTurns: 15,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      timeout: 120_000,
      testName: 'setup-deploy-workflow',
      runId,
      env: { HOME: setupHome },
    });

    logCost('/setup-deploy', result);
    recordE2E(evalCollector, '/setup-deploy workflow', 'Setup-Deploy skill E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-deploy-platform-config')
    )).toBe(true);

    const claudeMd = path.join(setupDir, 'CLAUDE.md');
    expect(fs.existsSync(claudeMd)).toBe(true);

    const content = fs.readFileSync(claudeMd, 'utf-8');
    expect(content.toLowerCase()).toContain('fly');
    expect(content).toContain('my-cool-app');
    expect(content).toContain('Deploy Configuration');
  }, 180_000);
});

// Module-level afterAll — finalize eval collector after all tests complete
afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
