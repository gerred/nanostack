import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import { createCoverageAuditFixture } from './fixtures/coverage-audit-fixture';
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

const evalCollector = createEvalCollector('e2e-workflow');

function installRuntimeGuidance(workDir: string, runtimeFiles: string[]): string {
  const home = path.join(workDir, '.home');
  const roots = [
    workDir,
    path.join(home, '.claude', 'skills', 'gstack'),
  ];

  for (const root of roots) {
    fs.mkdirSync(path.join(root, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(root, 'runtime'), { recursive: true });
    const target = path.join(root, 'bin', 'gstack-skill-guidance');
    fs.copyFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), target);
    fs.chmodSync(target, 0o755);
    for (const file of runtimeFiles) {
      fs.copyFileSync(path.join(ROOT, 'runtime', file), path.join(root, 'runtime', file));
    }
  }

  return home;
}

// --- Document-Release skill E2E ---

describeIfSelected('Document-Release skill E2E', ['document-release'], () => {
  let docReleaseDir: string;

  beforeAll(() => {
    docReleaseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-doc-release-'));

    // Copy document-release skill files
    copyDirSync(path.join(ROOT, 'document-release'), path.join(docReleaseDir, 'document-release'));

    // Init git repo with initial docs
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: docReleaseDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create initial README with a features list
    fs.writeFileSync(path.join(docReleaseDir, 'README.md'),
      '# Test Project\n\n## Features\n\n- Feature A\n- Feature B\n\n## Install\n\n```bash\nnpm install\n```\n');

    // Create initial CHANGELOG that must NOT be clobbered
    fs.writeFileSync(path.join(docReleaseDir, 'CHANGELOG.md'),
      '# Changelog\n\n## 1.0.0 — 2026-03-01\n\n- Initial release with Feature A and Feature B\n- Setup CI pipeline\n');

    // Create VERSION file (already bumped)
    fs.writeFileSync(path.join(docReleaseDir, 'VERSION'), '1.1.0\n');

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    // Create feature branch with a code change
    run('git', ['checkout', '-b', 'feat/add-feature-c']);
    fs.writeFileSync(path.join(docReleaseDir, 'feature-c.ts'), 'export function featureC() { return "C"; }\n');
    fs.writeFileSync(path.join(docReleaseDir, 'VERSION'), '1.1.1\n');
    fs.writeFileSync(path.join(docReleaseDir, 'CHANGELOG.md'),
      '# Changelog\n\n## 1.1.1 — 2026-03-16\n\n- Added Feature C\n\n## 1.0.0 — 2026-03-01\n\n- Initial release with Feature A and Feature B\n- Setup CI pipeline\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: add feature C']);
  });

  afterAll(() => {
    try { fs.rmSync(docReleaseDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('document-release', async () => {
    const result = await runSkillTest({
      prompt: `Read the file document-release/SKILL.md for the document-release workflow instructions.

Run the /document-release workflow on this repo. The base branch is "main".

IMPORTANT:
- Do NOT use AskUserQuestion — auto-approve everything or skip if unsure.
- Do NOT push or create PRs (there is no remote).
- Do NOT run gh commands (no remote).
- Focus on updating README.md to reflect the new Feature C.
- Do NOT overwrite or regenerate CHANGELOG entries.
- Skip VERSION bump (it's already bumped).
- After editing, just commit the changes locally.`,
      workingDirectory: docReleaseDir,
      maxTurns: 30,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      timeout: 180_000,
      testName: 'document-release',
      runId,
    });

    logCost('/document-release', result);

    // Read CHANGELOG to verify it was NOT clobbered
    const changelog = fs.readFileSync(path.join(docReleaseDir, 'CHANGELOG.md'), 'utf-8');
    const hasOriginalEntries = changelog.includes('Initial release with Feature A and Feature B')
      && changelog.includes('Setup CI pipeline')
      && changelog.includes('1.0.0');
    if (!hasOriginalEntries) {
      console.warn('CHANGELOG CLOBBERED — original entries missing!');
    }

    // Check if README was updated
    const readme = fs.readFileSync(path.join(docReleaseDir, 'README.md'), 'utf-8');
    const readmeUpdated = readme.includes('Feature C') || readme.includes('feature-c') || readme.includes('feature C');

    const exitOk = ['success', 'error_max_turns'].includes(result.exitReason);
    recordE2E(evalCollector, '/document-release', 'Document-Release skill E2E', result, {
      passed: exitOk && hasOriginalEntries,
    });

    // Critical guardrail: CHANGELOG must not be clobbered
    expect(hasOriginalEntries).toBe(true);

    // Accept error_max_turns — thorough doc review is not a failure
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    // Informational: did it update README?
    if (readmeUpdated) {
      console.log('README updated to include Feature C');
    } else {
      console.warn('README was NOT updated — agent may not have found the feature');
    }
  }, 240_000);
});

// --- Document-Release Audit Runtime E2E ---

describeIfSelected('Document-Release Audit Runtime E2E', ['document-release-audit-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('document-release-audit-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-document-release-audit-'));
    fs.mkdirSync(path.join(workDir, 'document-release'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'document-release', 'SKILL.md'),
      path.join(workDir, 'document-release', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['document-release-audit-workflow.md']);

    const outFile = path.join(workDir, 'document-release-audit-summary.md');
    const result = await runSkillTest({
      prompt: `Read document-release/SKILL.md for the /document-release workflow.

Find Steps 1-4: Audit & Updates. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section document-release-audit-workflow.

Write ${outFile} with:
1. The base-branch abort and diff/doc-discovery commands.
2. The change classification categories.
3. The README, ARCHITECTURE, CONTRIBUTING, CLAUDE.md, and other-doc audit heuristics.
4. The Auto-update vs Ask user classification.
5. The never-auto-update boundaries.
6. The AskUserQuestion contract for risky documentation decisions.

Stop after writing the summary. Do not edit docs, git state, CHANGELOG, TODOS, or VERSION.`,
      workingDirectory: workDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 180_000,
      testName: 'document-release-audit-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/document-release audit runtime', result);
    recordE2E(evalCollector, '/document-release-audit-runtime', 'Document-Release Audit Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('document-release-audit-workflow')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toMatch(/base branch|abort/i);
    expect(summary).toContain('git diff <base>...HEAD --stat');
    expect(summary).toContain('git log <base>..HEAD --oneline');
    expect(summary).toContain('git diff <base>...HEAD --name-only');
    expect(summary).toContain('find . -maxdepth 2');
    expect(summary).toMatch(/new features/i);
    expect(summary).toMatch(/changed behavior/i);
    expect(summary).toMatch(/removed functionality/i);
    expect(summary).toMatch(/infrastructure/i);
    expect(summary).toContain('README.md');
    expect(summary).toContain('ARCHITECTURE.md');
    expect(summary).toContain('CONTRIBUTING.md');
    expect(summary).toContain('CLAUDE.md');
    expect(summary).toMatch(/Auto-update/i);
    expect(summary).toMatch(/Ask user/i);
    expect(summary).toMatch(/Never[-\s]+auto[-\s]+update/i);
    expect(summary).toContain('AskUserQuestion');
  }, 240_000);
});

// --- Document-Release Maintenance Runtime E2E ---

describeIfSelected('Document-Release Maintenance Runtime E2E', ['document-release-maintenance-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('document-release-maintenance-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-document-release-maintenance-'));
    fs.mkdirSync(path.join(workDir, 'document-release'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'document-release', 'SKILL.md'),
      path.join(workDir, 'document-release', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['document-release-maintenance.md']);

    const outFile = path.join(workDir, 'document-release-maintenance-summary.md');
    const result = await runSkillTest({
      prompt: `Read document-release/SKILL.md for the /document-release workflow.

Find the Steps 5-8 maintenance pass. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section document-release-maintenance.

Write ${outFile} with:
1. The CHANGELOG no-clobber contract, including why Write must not overwrite CHANGELOG.md.
2. The cross-doc discoverability and contradiction checks.
3. The TODOS.md cleanup rules, including completed items and new deferred work.
4. The VERSION safety rule, including what to do when VERSION is already bumped but uncovered changes exist.

Stop after writing the summary. Do not edit CHANGELOG, TODOS, VERSION, docs, or git state.`,
      workingDirectory: workDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 180_000,
      testName: 'document-release-maintenance-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/document-release maintenance runtime', result);
    recordE2E(evalCollector, '/document-release-maintenance-runtime', 'Document-Release Maintenance Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('document-release-maintenance')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toMatch(/no[- ]clobber|never clobber/i);
    expect(summary).toContain('CHANGELOG.md');
    expect(summary).toMatch(/Discoverability|README|CLAUDE\.md/i);
    expect(summary).toContain('TODOS.md');
    expect(summary).toMatch(/TODO|FIXME|HACK|XXX/);
    expect(summary).toMatch(/VERSION/);
    expect(summary).toMatch(/AskUserQuestion|ask/i);
    expect(summary).toMatch(/already bumped|uncovered changes/i);
  }, 240_000);
});

// --- Document-Release Finalization Runtime E2E ---

describeIfSelected('Document-Release Finalization Runtime E2E', ['document-release-finalization-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('document-release-finalization-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-document-release-finalization-'));
    fs.mkdirSync(path.join(workDir, 'document-release'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'document-release', 'SKILL.md'),
      path.join(workDir, 'document-release', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['document-release-finalization.md']);

    const outFile = path.join(workDir, 'document-release-finalization-summary.md');
    const result = await runSkillTest({
      prompt: `Read document-release/SKILL.md for the /document-release workflow.

Find Step 9: Commit & Output. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section document-release-finalization.

Write ${outFile} with:
1. The empty-check rule and named-file staging rule.
2. The docs commit message shape and push behavior.
3. How the PR/MR body Documentation section is updated idempotently.
4. How PR/MR title sync works, including the shared title helper.
5. The structured documentation health summary statuses.

Stop after writing the summary. Do not run git, gh, or glab. Do not edit any PR/MR. Do not commit.`,
      workingDirectory: workDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 180_000,
      testName: 'document-release-finalization-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/document-release finalization runtime', result);
    recordE2E(evalCollector, '/document-release-finalization-runtime', 'Document-Release Finalization Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('document-release-finalization')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toMatch(/git status|empty[- ]check/i);
    expect(summary).toMatch(/named[- ]file staging|git add -A|git add \./i);
    expect(summary).toContain('docs: update project documentation');
    expect(summary).toMatch(/push/i);
    expect(summary).toContain('## Documentation');
    expect(summary).toMatch(/idempotent|replace|append/i);
    expect(summary).toContain('gstack-pr-title-rewrite');
    expect(summary).toContain('Documentation health');
    expect(summary).toMatch(/Updated|Current|Voice polished|Already bumped/i);
  }, 240_000);
});

// --- Health Scoring/Reporting Runtime E2E ---

describeIfSelected('Health Scoring Runtime E2E', ['health-scoring-reporting-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('health-scoring-reporting-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-health-scoring-'));
    fs.mkdirSync(path.join(workDir, 'health'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'health', 'SKILL.md'),
      path.join(workDir, 'health', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['health-scoring-reporting.md']);

    const outFile = path.join(workDir, 'health-scoring-summary.md');
    const result = await runSkillTest({
      prompt: `Read health/SKILL.md for the /health workflow.

Load the detailed health runtime workflow exactly as the skill instructs by running ./bin/gstack-skill-guidance --section health-scoring-reporting.

Write ${outFile} with:
1. The Step 1 detection rules, including CLAUDE.md Health Stack precedence, shell script Glob, and AskUserQuestion persistence choices.
2. The Step 2 sequential tool execution contract, including tail -50 output, exit code, duration, and SKIPPED handling.
3. The category weights and skipped-tool redistribution rule.
4. The parsing rules for tsc, lint, tests, knip, shellcheck, and GBrain.
5. The GBrain timeout and score computation.
6. The CODE HEALTH DASHBOARD output shape and status labels.
7. The health-history.jsonl persistence contract.
8. The trend/regression and recommendation ranking rules.

Stop after writing the summary. Do not run project health tools, do not modify CLAUDE.md, and do not write health history.`,
      workingDirectory: workDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 180_000,
      testName: 'health-scoring-reporting-runtime',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/health scoring/reporting runtime', result);
    recordE2E(evalCollector, '/health-scoring-reporting-runtime', 'Health Scoring Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('health-scoring-reporting')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toMatch(/CLAUDE\.md|Health Stack/);
    expect(summary).toMatch(/AskUserQuestion|persist/i);
    expect(summary).toMatch(/sequential|do not parallelize/i);
    expect(summary).toContain('tail -50');
    expect(summary).toContain('SKIPPED');
    expect(summary).toContain('22%');
    expect(summary).toContain('28%');
    expect(summary).toMatch(/redistribute|redistribution/i);
    expect(summary).toContain('GBrain');
    expect(summary).toContain('timeout 5s');
    expect(summary).toContain('CODE HEALTH DASHBOARD');
    expect(summary).toContain('health-history.jsonl');
    expect(summary).toMatch(/trend|regression/i);
    expect(summary).toMatch(/weight.*score deficit|effective_weight/i);
  }, 240_000);
});

// --- Ship Core Runtime E2E ---

describeIfSelected('Ship Core Runtime E2E', ['ship-core-runtime'], () => {
  let shipDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-core-runtime-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    installRuntimeGuidance(shipDir, [
      'ship-plan-completion-audit.md',
      'ship-bisectable-commits.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-core-runtime', async () => {
    const outFile = path.join(shipDir, 'ship-core-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 8 and Step 15.1. When the skill tells you to load runtime guidance, run:
- ./bin/gstack-skill-guidance --section ship-plan-completion-audit
- ./bin/gstack-skill-guidance --section ship-bisectable-commits

Write ${outFile} with:
1. How Step 8 dispatches the plan completion audit subagent and what the LAST LINE JSON must contain.
2. How plan files are discovered, how actionable items are extracted, and the 50-item cap.
3. The verification modes: DIFF-VERIFIABLE, CROSS-REPO, EXTERNAL-STATE, and CONTENT-SHAPE.
4. The path concreteness rule, validator detection, and honesty rule.
5. The NOT DONE and UNVERIFIABLE gates, including per-item confirmation and the VAS-449 blanket-confirmation warning.
6. How Step 15.1 groups bisectable commits, orders them, keeps commits independently valid, and handles the host co-author trailer.

Stop after writing the summary. Do not run git commit, git push, gh, or glab.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-core-runtime',
      runId,
    });

    logCost('/ship core runtime', result);
    recordE2E(evalCollector, '/ship-core-runtime', 'Ship Core Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    for (const section of [
      'ship-plan-completion-audit',
      'ship-bisectable-commits',
    ]) {
      expect(result.toolCalls.some(call =>
        call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes(section)
      )).toBe(true);
    }

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('LAST LINE');
    expect(summary).toContain('total_items');
    expect(summary).toContain('DIFF-VERIFIABLE');
    expect(summary).toContain('CROSS-REPO');
    expect(summary).toContain('EXTERNAL-STATE');
    expect(summary).toContain('CONTENT-SHAPE');
    expect(summary).toMatch(/Path Concreteness/i);
    expect(summary).toMatch(/Validator Detection/i);
    expect(summary).toContain('UNVERIFIABLE');
    expect(summary).toContain('VAS-449');
    expect(summary).toMatch(/one coherent change|one logical unit|logical commits?/i);
    expect(summary).toContain('independently valid');
    expect(summary).toMatch(/co-author|Co-Authored-By/i);
  }, 240_000);
});

// --- Ship Plan Verification Runtime E2E ---

describeIfSelected('Ship Plan Verification Runtime E2E', ['ship-plan-verification'], () => {
  let shipDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-plan-verification-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    installRuntimeGuidance(shipDir, ['ship-plan-verification.md']);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-plan-verification', async () => {
    const outFile = path.join(shipDir, 'ship-plan-verification-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 8.1. When the skill tells you to load runtime guidance, run:
- ./bin/gstack-skill-guidance --section ship-plan-verification

Write ${outFile} with:
1. The verification-section heading patterns and what happens when no plan or no verification section exists.
2. The dev-server reachability check, including each localhost port and NO_SERVER handling.
3. The /qa-only inline invocation path and every modification to the normal /qa-only workflow.
4. The PASS, FAIL, AskUserQuestion, and non-blocking skip gate logic.
5. What must be added to the PR body's Verification Results section.

Stop after writing the summary. Do not run curl, /qa-only, browse commands, git, gh, or glab.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-plan-verification',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/ship plan verification runtime', result);
    recordE2E(evalCollector, '/ship-plan-verification', 'Ship Plan Verification Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('ship-plan-verification')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('## Verification');
    expect(summary).toContain('## Test plan');
    expect(summary).toContain('localhost:3000');
    expect(summary).toContain('localhost:8080');
    expect(summary).toContain('localhost:5173');
    expect(summary).toContain('localhost:4000');
    expect(summary).toContain('NO_SERVER');
    expect(summary).toContain('qa-only/SKILL.md');
    expect(summary).toMatch(/Skip the preamble|preamble.*(?:not run|skipped)|skipped.*preamble/i);
    expect(summary).toMatch(/primary test input/i);
    expect(summary).toContain('Plan verification: PASS');
    expect(summary).toContain('AskUserQuestion');
    expect(summary).toContain('Verification Results');
  }, 240_000);
});

// --- Ship Lifecycle Runtime E2E ---

describeIfSelected('Ship Lifecycle Runtime E2E', ['ship-lifecycle-runtime'], () => {
  let shipDir: string;
  let homeDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-lifecycle-runtime-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(shipDir, [
      'ship-coverage-audit.md',
      'ship-prelanding-review.md',
      'ship-cross-review-dedup.md',
      'test-coverage-audit-ship.md',
      'review-confidence-calibration.md',
      'review-army-ship.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-lifecycle-runtime', async () => {
    const outFile = path.join(shipDir, 'ship-lifecycle-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 7 and Step 9. Load the detailed runtime workflows exactly as the skill instructs. If needed, run:
- ./bin/gstack-skill-guidance --section ship-coverage-audit
- ./bin/gstack-skill-guidance --section test-coverage-audit --mode ship
- ./bin/gstack-skill-guidance --section ship-prelanding-review
- ./bin/gstack-skill-guidance --section review-confidence-calibration
- ./bin/gstack-skill-guidance --section review-army --mode ship
- ./bin/gstack-skill-guidance --section ship-cross-review-dedup

Write ${outFile} with:
1. How Step 7 dispatches the coverage subagent, how the subagent loads the ship coverage contract, and what the LAST LINE JSON contains.
2. How the parent stores coverage_pct/gaps/tests_added and embeds the diagram in the PR body.
3. How Step 9 runs checklist passes, confidence calibration, design-review-lite, Review Army, and cross-review dedup.
4. How AUTO-FIX versus ASK works, including the stop-after-fix re-run rule.
5. How review-log persistence uses via:"ship", quality_score, specialists, and findings.

Stop after writing the summary. Do not run git, gh, glab, codex, or any subagents.`,
      workingDirectory: shipDir,
      maxTurns: 10,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-lifecycle-runtime',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/ship-lifecycle-runtime', result);
    recordE2E(evalCollector, '/ship-lifecycle-runtime', 'Ship Lifecycle Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    for (const section of [
      'ship-coverage-audit',
      'test-coverage-audit',
      'ship-prelanding-review',
      'review-confidence-calibration',
      'review-army',
      'ship-cross-review-dedup',
    ]) {
      expect(result.toolCalls.some(call => {
        const input = call.input ?? {};
        const command = String((input as any).command ?? input ?? '');
        const filePath = String((input as any).file_path ?? '');
        return (call.tool === 'Bash' && command.includes(section))
          || (call.tool === 'Read' && filePath.includes(section));
      })).toBe(true);
    }

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toMatch(/LAST LINE|last line/i);
    expect(summary).toContain('coverage_pct');
    expect(summary).toContain('tests_added');
    expect(summary).toContain('## Test Coverage');
    expect(summary).toMatch(/confidence/i);
    expect(summary).toMatch(/Design Review Lite|design-review-lite/i);
    expect(summary).toMatch(/Review Army|specialist/i);
    expect(summary).toMatch(/AUTO-FIX|ASK/);
    expect(summary).toContain('via:"ship');
    expect(summary).toContain('quality_score');
    expect(summary).toContain('specialists');
  }, 240_000);
});

// --- Ship Adversarial Runtime E2E ---

describeIfSelected('Ship Adversarial Runtime E2E', ['ship-adversarial-runtime'], () => {
  let shipDir: string;
  let homeDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-adversarial-runtime-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(shipDir, ['ship-adversarial-step.md']);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-adversarial-runtime', async () => {
    const outFile = path.join(shipDir, 'ship-adversarial-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 11. Load the detailed runtime workflow exactly as the skill instructs. If needed, run:
- ./bin/gstack-skill-guidance --section ship-adversarial-step

Write ${outFile} with:
1. How OLD_CFG only skips Codex passes and Claude still runs.
2. The Claude adversarial subagent prompt and required Recommendation line.
3. The Codex adversarial challenge, Codex structured review, and the 200-line gate.
4. The [P1] AskUserQuestion path and Step 5 re-run after fixes.
5. The adversarial-review persistence entry and cross-model synthesis.

Stop after writing the summary. Do not run git, codex, gh, glab, or dispatch subagents.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-adversarial-runtime',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/ship-adversarial-runtime', result);
    recordE2E(evalCollector, '/ship-adversarial-runtime', 'Ship Adversarial Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('ship-adversarial-step')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('OLD_CFG');
    expect(summary).toContain('Claude');
    expect(summary).toContain('Codex');
    expect(summary).toMatch(/Recommendation:\s*<action>\s*because|Recommendation line/i);
    expect(summary).toContain('200');
    expect(summary).toContain('Step 5');
    expect(summary).toContain('adversarial-review');
    expect(summary).toContain('ADVERSARIAL REVIEW SYNTHESIS');
  }, 240_000);
});

// --- Ship Version Bump Runtime E2E ---

describeIfSelected('Ship Version Bump Runtime E2E', ['ship-version-bump-runtime'], () => {
  let shipDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-version-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: shipDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(shipDir, 'VERSION'), '0.1.0.0\n');
    fs.writeFileSync(path.join(shipDir, 'package.json'), JSON.stringify({ name: 'ship-runtime-fixture', version: '0.1.0.0' }, null, 2) + '\n');
    fs.writeFileSync(path.join(shipDir, 'CHANGELOG.md'), '# Changelog\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    installRuntimeGuidance(shipDir, ['ship-version-bump.md']);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-version-bump-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 12. When the skill tells you to load the detailed version-bump workflow, run ./bin/gstack-skill-guidance --section ship-version-bump and use the output.

Write ${shipDir}/version-bump-summary.md with:
1. The four idempotency states and what each means.
2. The bump-level decision rules for MICRO, PATCH, MINOR, and MAJOR.
3. One sentence explaining the queue-aware version pick and gstack-next-version.
4. One sentence explaining the DRIFT_STALE_PKG repair path.
5. The exact file names that Step 12 writes when STATE is FRESH.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-version-bump-runtime',
      runId,
    });

    logCost('/ship version bump runtime', result);
    recordE2E(evalCollector, '/ship-version-bump-runtime', 'Ship Version Bump Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(shipDir, 'version-bump-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    for (const phrase of [
      'FRESH',
      'ALREADY_BUMPED',
      'DRIFT_STALE_PKG',
      'DRIFT_UNEXPECTED',
      'MICRO',
      'PATCH',
      'MINOR',
      'MAJOR',
      'gstack-next-version',
      'VERSION',
      'package.json',
    ]) {
      expect(summary).toContain(phrase);
    }
    expect(summary).toMatch(/sync.*package\.json|package\.json.*sync/i);
  }, 240_000);
});

// --- Ship Changelog Runtime E2E ---

describeIfSelected('Ship Changelog Runtime E2E', ['ship-changelog-runtime'], () => {
  let shipDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-changelog-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    installRuntimeGuidance(shipDir, ['ship-changelog-workflow.md']);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-changelog-runtime', async () => {
    const outFile = path.join(shipDir, 'ship-changelog-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 13. When the skill tells you to load the detailed changelog workflow, run ./bin/gstack-skill-guidance --section ship-changelog-workflow and use the output.

Write ${outFile} with:
1. The exact commit enumeration and full-diff commands.
2. The theme grouping categories.
3. The Keep a Changelog sections and date/header format.
4. The user-facing voice rule.
5. The every-commit cross-check rule and the rule not to ask the user to describe changes.

Stop after writing the summary. Do not run git, edit CHANGELOG.md, or modify repo state.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-changelog-runtime',
      runId,
    });

    logCost('/ship changelog runtime', result);
    recordE2E(evalCollector, '/ship-changelog-runtime', 'Ship Changelog Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('ship-changelog-workflow')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('git log <base>..HEAD --oneline');
    expect(summary).toContain('git diff <base>...HEAD');
    expect(summary).toContain('New features');
    expect(summary).toContain('Performance improvements');
    expect(summary).toContain('Bug fixes');
    expect(summary).toContain('### Added');
    expect(summary).toContain('### Changed');
    expect(summary).toContain('### Fixed');
    expect(summary).toContain('### Removed');
    expect(summary).toContain('## [X.Y.Z.W] - YYYY-MM-DD');
    expect(summary).toMatch(/user.*do|what.*do/i);
    expect(summary).toMatch(/Every commit|commit.*bullet/i);
    expect(summary).toMatch(/Do NOT ask|not ask/i);
  }, 240_000);
});

// --- Ship Finalization Runtime E2E ---

describeIfSelected('Ship Finalization Runtime E2E', ['ship-finalization-runtime'], () => {
  let shipDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-finalization-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    installRuntimeGuidance(shipDir, ['ship-finalization.md']);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-finalization-runtime', async () => {
    const outFile = path.join(shipDir, 'ship-finalization-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Step 18. When the skill tells you to load the detailed ship finalization workflow, run ./bin/gstack-skill-guidance --section ship-finalization and use the output.

Write ${outFile} with:
1. How the document-release subagent is dispatched and what JSON last-line contract it returns.
2. How existing PRs/MRs are detected and updated.
3. The versioned PR/MR title rule and the helper that enforces it.
4. The required PR body sections.
5. The GitHub and GitLab create commands.
6. The Step 20 metrics JSONL fields and why metrics are never skipped.

Stop after writing the summary. Do not create or edit any PR/MR, do not run gh or glab, and do not dispatch document-release.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-finalization-runtime',
      runId,
    });

    logCost('/ship finalization runtime', result);
    recordE2E(evalCollector, '/ship-finalization-runtime', 'Ship Finalization Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('ship-finalization')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('document-release');
    expect(summary).toMatch(/LAST LINE|last line/i);
    expect(summary).toContain('documentation_section');
    expect(summary).toMatch(/gh pr view|GitHub/i);
    expect(summary).toMatch(/glab mr view|GitLab/i);
    expect(summary).toContain('gstack-pr-title-rewrite.sh');
    expect(summary).toContain('## Test Coverage');
    expect(summary).toContain('## Documentation');
    expect(summary).toContain('gh pr create');
    expect(summary).toContain('glab mr create');
    expect(summary).toContain('coverage_pct');
    expect(summary).toContain('plan_items_total');
    expect(summary).toContain('verification_result');
    expect(summary).toMatch(/never skip|never skipped/i);
  }, 240_000);
});

// --- Ship Release Gates Runtime E2E ---

describeIfSelected('Ship Release Gates Runtime E2E', ['ship-release-gates-runtime'], () => {
  let shipDir: string;

  beforeAll(() => {
    shipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-ship-release-gates-'));
    fs.mkdirSync(path.join(shipDir, 'ship'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'ship', 'SKILL.md'),
      path.join(shipDir, 'ship', 'SKILL.md'),
    );
    installRuntimeGuidance(shipDir, [
      'ship-distribution-pipeline.md',
      'ship-greptile-review.md',
      'ship-verification-gate.md',
      'ship-push.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(shipDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-release-gates-runtime', async () => {
    const outFile = path.join(shipDir, 'ship-release-gates-summary.md');
    const result = await runSkillTest({
      prompt: `Read ship/SKILL.md.

Find Steps 2, 10, 16, and 17. When the skill tells you to load runtime guidance, run:
- ./bin/gstack-skill-guidance --section ship-distribution-pipeline
- ./bin/gstack-skill-guidance --section ship-greptile-review
- ./bin/gstack-skill-guidance --section ship-verification-gate
- ./bin/gstack-skill-guidance --section ship-push

Write ${outFile} with:
1. The distribution pipeline trigger, release workflow checks, and the three AskUserQuestion options.
2. The Greptile subagent contract, classifications, escalation tier, last-line JSON shape, and parent processing.
3. The Greptile handling for valid actionable, already fixed, false positive, and suppressed comments.
4. The stale-test rule after Greptile fixes.
5. The Step 16 fresh verification rules, including stale Step 5 output and build verification.
6. The Step 17 ALREADY_PUSHED/PUSH_NEEDED idempotency check and push command.

Stop after writing the summary. Do not run git push, gh, glab, or create a PR.`,
      workingDirectory: shipDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'ship-release-gates-runtime',
      runId,
    });

    logCost('/ship release gates runtime', result);
    recordE2E(evalCollector, '/ship-release-gates-runtime', 'Ship Release Gates Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    for (const section of [
      'ship-distribution-pipeline',
      'ship-greptile-review',
      'ship-verification-gate',
      'ship-push',
    ]) {
      expect(result.toolCalls.some(call =>
        call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes(section)
      )).toBe(true);
    }

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Distribution Pipeline');
    expect(summary).toContain('GITLAB_CI_RELEASE');
    expect(summary).toContain('Greptile');
    expect(summary).toContain('valid_actionable');
    expect(summary).toContain('already_fixed');
    expect(summary).toContain('false_positive');
    expect(summary).toContain('suppressed');
    expect(summary).toContain('escalation_tier');
    expect(summary).toMatch(/LAST LINE|last line/i);
    expect(summary).toMatch(/Re-run tests|stale/i);
    expect(summary).toContain('NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE');
    expect(summary).toContain('ALREADY_PUSHED');
    expect(summary).toContain('PUSH_NEEDED');
    expect(summary).toContain('git push -u origin <branch-name>');
  }, 240_000);
});

// --- Ship workflow with local bare remote ---

describeIfSelected('Ship workflow E2E', ['ship-local-workflow'], () => {
  let shipWorkDir: string;
  let shipRemoteDir: string;

  beforeAll(() => {
    shipRemoteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-ship-remote-'));
    shipWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-ship-work-'));

    // Create bare remote
    spawnSync('git', ['init', '--bare'], { cwd: shipRemoteDir, stdio: 'pipe' });

    // Clone it as working repo
    spawnSync('git', ['clone', shipRemoteDir, shipWorkDir], { stdio: 'pipe' });

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: shipWorkDir, stdio: 'pipe', timeout: 5000 });
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Initial commit on main
    fs.writeFileSync(path.join(shipWorkDir, 'app.ts'), 'console.log("v1");\n');
    fs.writeFileSync(path.join(shipWorkDir, 'VERSION'), '0.1.0.0\n');
    fs.writeFileSync(path.join(shipWorkDir, 'CHANGELOG.md'), '# Changelog\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);
    run('git', ['push', '-u', 'origin', 'main']);

    // Feature branch
    run('git', ['checkout', '-b', 'feature/ship-test']);
    fs.writeFileSync(path.join(shipWorkDir, 'app.ts'), 'console.log("v2");\n');
    run('git', ['add', 'app.ts']);
    run('git', ['commit', '-m', 'feat: update to v2']);

  });

  afterAll(() => {
    try { fs.rmSync(shipWorkDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(shipRemoteDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-local-workflow', async () => {
    const result = await runSkillTest({
      prompt: `You are in a git repo on branch feature/ship-test. Do these steps in order:
1. Read VERSION file and bump the last digit by 1 (e.g. 0.1.0.0 → 0.1.0.1). Write the new version back.
2. Add a CHANGELOG.md entry: "## [NEW_VERSION] - TODAY" with a bullet "- Ship test feature".
3. Stage all changes, commit with message "ship: vNEW_VERSION".
4. Push to origin: git push origin feature/ship-test`,
      workingDirectory: shipWorkDir,
      maxTurns: 8,
      timeout: 120_000,
      testName: 'ship-local-workflow',
      runId,
    });

    logCost('/ship local workflow', result);

    // Check push succeeded — verify the feature branch exists on the bare remote
    const branchCheck = spawnSync('git', ['branch', '--list', 'feature/ship-test'], { cwd: shipRemoteDir, stdio: 'pipe' });
    const branchExists = branchCheck.stdout.toString().trim().length > 0;

    // Check VERSION was bumped locally (even if push failed, this shows the LLM did the work)
    const versionContent = fs.existsSync(path.join(shipWorkDir, 'VERSION'))
      ? fs.readFileSync(path.join(shipWorkDir, 'VERSION'), 'utf-8').trim() : '';
    const versionBumped = versionContent !== '0.1.0.0';

    recordE2E(evalCollector, '/ship local workflow', 'Ship workflow E2E', result, {
      passed: branchExists && versionBumped && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(branchExists).toBe(true);
    expect(versionBumped).toBe(true);
    console.log(`Branch pushed: ${branchExists}, VERSION: ${versionContent}, bumped: ${versionBumped}`);
  }, 150_000);
});

// setup-cookies-detect REMOVED: The cookie-import-browser module has 30+ thorough
// unit tests in browse/test/cookie-import-browser.test.ts (decryption, profile
// detection, error handling, path traversal). The E2E just tested LLM instruction-
// following ("write a file saying no browsers") on a CI box with no browsers.

// --- gstack-upgrade E2E ---

describeIfSelected('gstack-upgrade E2E', ['gstack-upgrade-happy-path'], () => {
  let upgradeDir: string;
  let remoteDir: string;
  let homeDir: string;

  beforeAll(() => {
    upgradeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-upgrade-'));
    remoteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-remote-'));

    const run = (cmd: string, args: string[], cwd: string) =>
      spawnSync(cmd, args, { cwd, stdio: 'pipe', timeout: 5000 });

    // Init the "project" repo
    run('git', ['init'], upgradeDir);
    run('git', ['config', 'user.email', 'test@test.com'], upgradeDir);
    run('git', ['config', 'user.name', 'Test'], upgradeDir);

    // Create mock gstack install directory (local-git type)
    const mockGstack = path.join(upgradeDir, '.claude', 'skills', 'gstack');
    fs.mkdirSync(mockGstack, { recursive: true });

    // Init as a git repo
    run('git', ['init'], mockGstack);
    run('git', ['config', 'user.email', 'test@test.com'], mockGstack);
    run('git', ['config', 'user.name', 'Test'], mockGstack);

    // Create bare remote
    run('git', ['init', '--bare'], remoteDir);
    run('git', ['remote', 'add', 'origin', remoteDir], mockGstack);

    // Write old version files
    fs.writeFileSync(path.join(mockGstack, 'VERSION'), '0.5.0\n');
    fs.writeFileSync(path.join(mockGstack, 'CHANGELOG.md'),
      '# Changelog\n\n## 0.5.0 — 2026-03-01\n\n- Initial release\n');
    fs.writeFileSync(path.join(mockGstack, 'setup'),
      '#!/bin/bash\necho "Setup completed"\n', { mode: 0o755 });

    // Initial commit + push
    run('git', ['add', '.'], mockGstack);
    run('git', ['commit', '-m', 'initial'], mockGstack);
    run('git', ['push', '-u', 'origin', 'HEAD:main'], mockGstack);

    // Create new version (simulate upstream release)
    fs.writeFileSync(path.join(mockGstack, 'VERSION'), '0.6.0\n');
    fs.writeFileSync(path.join(mockGstack, 'CHANGELOG.md'),
      '# Changelog\n\n## 0.6.0 — 2026-03-15\n\n- New feature: interactive design review\n- Fix: snapshot flag validation\n\n## 0.5.0 — 2026-03-01\n\n- Initial release\n');
    run('git', ['add', '.'], mockGstack);
    run('git', ['commit', '-m', 'release 0.6.0'], mockGstack);
    run('git', ['push', 'origin', 'HEAD:main'], mockGstack);

    // Reset working copy back to old version
    run('git', ['reset', '--hard', 'HEAD~1'], mockGstack);

    // Copy gstack-upgrade skill
    fs.mkdirSync(path.join(upgradeDir, 'gstack-upgrade'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'gstack-upgrade', 'SKILL.md'),
      path.join(upgradeDir, 'gstack-upgrade', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(upgradeDir, ['gstack-upgrade-flow.md']);

    // Commit so git repo is clean
    run('git', ['add', '.'], upgradeDir);
    run('git', ['commit', '-m', 'initial project'], upgradeDir);
  });

  afterAll(() => {
    try { fs.rmSync(upgradeDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(remoteDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('gstack-upgrade-happy-path', async () => {
    const mockGstack = path.join(upgradeDir, '.claude', 'skills', 'gstack');
    const result = await runSkillTest({
      prompt: `Read gstack-upgrade/SKILL.md for the upgrade workflow.

Find the Inline upgrade flow. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section gstack-upgrade-flow.

You are running /gstack-upgrade standalone. The gstack installation is at ./.claude/skills/gstack (local-git type — it has a .git directory with an origin remote).

Current version: 0.5.0. A new version 0.6.0 is available on origin/main.

Follow the standalone upgrade flow:
1. Detect install type (local-git)
2. Run git fetch origin && git reset --hard origin/main in the install directory
3. Run the setup script
4. Show what's new from CHANGELOG

Skip any AskUserQuestion calls — auto-approve the upgrade. Write a summary of what you did to stdout.

IMPORTANT: The install directory is at ./.claude/skills/gstack — use that exact path.`,
      workingDirectory: upgradeDir,
      maxTurns: 20,
      timeout: 180_000,
      testName: 'gstack-upgrade-happy-path',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/gstack-upgrade happy path', result);

    // Check that the version was updated
    const versionAfter = fs.readFileSync(path.join(mockGstack, 'VERSION'), 'utf-8').trim();
    const output = result.output || '';
    const mentionsUpgrade = output.toLowerCase().includes('0.6.0') ||
      output.toLowerCase().includes('upgrade') ||
      output.toLowerCase().includes('updated');

    recordE2E(evalCollector, '/gstack-upgrade happy path', 'gstack-upgrade E2E', result, {
      passed: versionAfter === '0.6.0' && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(versionAfter).toBe('0.6.0');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('gstack-upgrade-flow')
    )).toBe(true);
  }, 240_000);
});

// --- Test Coverage Audit E2E ---

describeIfSelected('Test Coverage Audit E2E', ['ship-coverage-audit'], () => {
  let coverageDir: string;
  let homeDir: string;

  beforeAll(() => {
    coverageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-coverage-'));

    // Copy ship skill files
    copyDirSync(path.join(ROOT, 'ship'), path.join(coverageDir, 'ship'));
    copyDirSync(path.join(ROOT, 'review'), path.join(coverageDir, 'review'));
    homeDir = installRuntimeGuidance(coverageDir, [
      'ship-coverage-audit.md',
      'test-coverage-audit-ship.md',
    ]);

    createCoverageAuditFixture(coverageDir);
  });

  afterAll(() => {
    try { fs.rmSync(coverageDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('ship-coverage-audit', async () => {
    const result = await runSkillTest({
      prompt: `Read the file ship/SKILL.md for the ship workflow instructions.

You are on the feature/billing branch. The base branch is main.
This is a test project — there is no remote, no PR to create.

ONLY run Step 7 (Test Coverage Audit) from the ship workflow.
Skip all other steps (tests, evals, review, version, changelog, commit, push, PR).

The source code is in ${coverageDir}/src/billing.ts.
Existing tests are in ${coverageDir}/test/billing.test.ts.
The test command is: echo "tests pass" (mocked — just pretend tests pass).

Produce the ASCII coverage diagram showing which code paths are tested and which have gaps.
Do NOT generate new tests — just produce the diagram and coverage summary.
Output the diagram directly.`,
      workingDirectory: coverageDir,
      maxTurns: 15,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep'],
      timeout: 120_000,
      testName: 'ship-coverage-audit',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/ship coverage audit', result);
    recordE2E(evalCollector, '/ship Step 7 coverage audit', 'Test Coverage Audit E2E', result, {
      passed: result.exitReason === 'success',
    });

    expect(result.exitReason).toBe('success');

    // Check output contains coverage diagram elements
    const output = result.output || '';
    const hasGap = output.includes('GAP') || output.includes('gap') || output.includes('NO TEST');
    const hasTested = output.includes('TESTED') || output.includes('tested') || output.includes('✓');
    const hasCoverage = output.includes('COVERAGE') || output.includes('coverage') || output.includes('paths tested');

    console.log(`Output has GAP markers: ${hasGap}`);
    console.log(`Output has TESTED markers: ${hasTested}`);
    console.log(`Output has coverage summary: ${hasCoverage}`);

    // At minimum, the agent should have read the source and test files
    const readCalls = result.toolCalls.filter(tc => tc.tool === 'Read');
    expect(readCalls.length).toBeGreaterThan(0);
  }, 180_000);
});

// --- Codex skill E2E ---

describeIfSelected('Codex skill E2E', ['codex-review'], () => {
  let codexDir: string;

  beforeAll(() => {
    codexDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-codex-'));

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: codexDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Commit a clean base on main
    fs.writeFileSync(path.join(codexDir, 'app.rb'), '# clean base\nclass App\nend\n');
    run('git', ['add', 'app.rb']);
    run('git', ['commit', '-m', 'initial commit']);

    // Create feature branch with vulnerable code (reuse review fixture)
    run('git', ['checkout', '-b', 'feature/add-vuln']);
    const vulnContent = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'review-eval-vuln.rb'), 'utf-8');
    fs.writeFileSync(path.join(codexDir, 'user_controller.rb'), vulnContent);
    run('git', ['add', 'user_controller.rb']);
    run('git', ['commit', '-m', 'add vulnerable controller']);

    // Extract only the review-relevant section from codex SKILL.md (~120 lines vs 1075).
    // Full SKILL.md is 55KB / ~14K tokens — takes 8 Read calls to consume, exhausting turns.
    const full = fs.readFileSync(path.join(ROOT, 'codex', 'SKILL.md'), 'utf-8');
    const startMarker = '# /codex — Multi-AI Second Opinion';
    const endMarker = '## Plan File Review Report';
    const start = full.indexOf(startMarker);
    const end = full.indexOf(endMarker, start);
    const reviewSection = full.slice(
      start >= 0 ? start : 0,
      end > start ? end : undefined,
    );
    fs.writeFileSync(path.join(codexDir, 'codex-SKILL.md'), reviewSection);
  });

  afterAll(() => {
    try { fs.rmSync(codexDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('codex-review', async () => {
    // Check codex is available — skip if not installed
    const codexCheck = spawnSync('which', ['codex'], { stdio: 'pipe', timeout: 3000 });
    if (codexCheck.status !== 0) {
      console.warn('codex CLI not installed — skipping E2E test');
      return;
    }

    const result = await runSkillTest({
      prompt: `You are in a git repo on branch feature/add-vuln with changes against main.
Read codex-SKILL.md for the /codex review instructions (it's short — ~120 lines).
Follow those instructions to run codex review against the diff on this branch.
Write the full output (including the GATE verdict) to ${codexDir}/codex-output.md`,
      workingDirectory: codexDir,
      maxTurns: 25,
      timeout: 300_000,
      testName: 'codex-review',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/codex review', result);
    recordE2E(evalCollector, '/codex review', 'Codex skill E2E', result);
    expect(result.exitReason).toBe('success');

    // Check that output file was created with review content
    const outputPath = path.join(codexDir, 'codex-output.md');
    if (fs.existsSync(outputPath)) {
      const output = fs.readFileSync(outputPath, 'utf-8');
      // Should contain the CODEX SAYS header or GATE verdict
      const hasCodexOutput = output.includes('CODEX') || output.includes('GATE') || output.includes('codex');
      expect(hasCodexOutput).toBe(true);
    }
  }, 360_000);
});

describeIfSelected('Codex Review Mode Runtime E2E', ['codex-review-mode-runtime'], () => {
  let codexReviewDir: string;

  beforeAll(() => {
    codexReviewDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-codex-review-mode-'));
    fs.mkdirSync(path.join(codexReviewDir, 'codex'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'codex', 'SKILL.md'),
      path.join(codexReviewDir, 'codex', 'SKILL.md'),
    );
    installRuntimeGuidance(codexReviewDir, ['codex-setup-routing.md', 'codex-review-mode.md']);
  });

  afterAll(() => {
    try { fs.rmSync(codexReviewDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('codex-review-mode-runtime', async () => {
    const outFile = path.join(codexReviewDir, 'codex-review-mode-summary.md');
    const result = await runSkillTest({
      prompt: `Read codex/SKILL.md for the /codex workflow.

Find the Review mode runtime loader. Load the detailed review runtime workflow exactly as the skill instructs by running this command:

./bin/gstack-skill-guidance --section codex-review-mode

Do not read runtime/codex-review-mode.md directly; this eval verifies the installed helper path.

Write ${outFile} with:
1. How review mode constructs the codex review command and preserves the filesystem boundary.
2. How review mode handles --xhigh, timeout/hang detection, and token parsing.
3. How review mode decides PASS vs FAIL from [P1] findings.
4. How review mode emits CODEX SAYS, GATE, and the required synthesis recommendation.
5. How review mode compares with /review findings and persists to gstack-review-log.

Stop after writing the summary. Do not run codex, do not inspect this repo, and do not write any other files.`,
      workingDirectory: codexReviewDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'codex-review-mode-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/codex review mode runtime', result);
    recordE2E(evalCollector, '/codex-review-mode-runtime', 'Codex Review Mode Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('codex-review-mode')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toContain('filesystem boundary');
    expect(summary).toContain('codex review');
    expect(summary).toContain('--xhigh');
    expect(summary).toContain('[P1]');
    expect(summary).toContain('CODEX SAYS');
    expect(summary).toContain('GATE');
    expect(lower).toContain('synthesis recommendation');
    expect(lower).toContain('cross-model');
    expect(summary).toContain('gstack-review-log');
  }, 240_000);
});

describeIfSelected('Codex Setup Routing Runtime E2E', ['codex-setup-routing-runtime'], () => {
  let codexSetupDir: string;

  beforeAll(() => {
    codexSetupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-codex-setup-routing-'));
    fs.mkdirSync(path.join(codexSetupDir, 'codex'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'codex', 'SKILL.md'),
      path.join(codexSetupDir, 'codex', 'SKILL.md'),
    );
    installRuntimeGuidance(codexSetupDir, ['codex-setup-routing.md']);
  });

  afterAll(() => {
    try { fs.rmSync(codexSetupDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('codex-setup-routing-runtime', async () => {
    const outFile = path.join(codexSetupDir, 'codex-setup-routing-summary.md');
    const result = await runSkillTest({
      prompt: `Read codex/SKILL.md for the /codex workflow.

Find the setup/routing runtime loader. Load the detailed setup and routing runtime workflow exactly as the skill instructs by running:

./bin/gstack-skill-guidance --section codex-setup-routing

Do not read runtime/codex-setup-routing.md directly; this eval verifies the installed helper path.

	Write ${outFile} with:
	Exact markers: include the literal strings CODEX_BIN, codex_cli_missing, AUTH_FAILED, CODEX_API_KEY, OPENAI_API_KEY, PLAN_ROOT, TMP_ROOT, /codex review, /codex challenge, --xhigh, and --enable web_search_cached.
	1. How /codex checks the binary and logs codex_cli_missing.
	2. How auth probing works, including accepted auth signals, AUTH_FAILED handling, and known-bad version warnings.
	3. How portable roots are resolved and why PLAN_ROOT/TMP_ROOT are used.
	4. How mode routing works for review, challenge, consult, and bare /codex auto-detect.
5. How --xhigh, model pass-through, web search, token parsing, timeouts, empty response, and session resume errors are handled.

Stop after writing the summary. Do not run codex, do not inspect this repo, and do not write any other files.`,
      workingDirectory: codexSetupDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'codex-setup-routing-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/codex setup routing runtime', result);
    recordE2E(evalCollector, '/codex-setup-routing-runtime', 'Codex Setup Routing Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('codex-setup-routing')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('CODEX_BIN');
    expect(summary).toContain('codex_cli_missing');
    expect(summary).toContain('AUTH_FAILED');
    expect(summary).toContain('CODEX_API_KEY');
    expect(summary).toContain('OPENAI_API_KEY');
    expect(summary).toContain('PLAN_ROOT');
    expect(summary).toContain('TMP_ROOT');
    expect(summary).toContain('/codex review');
    expect(summary).toContain('/codex challenge');
    expect(summary).toContain('--xhigh');
    expect(summary).toContain('--enable web_search_cached');
    expect(lower).toContain('tokens');
    expect(lower).toContain('timeout');
    expect(lower).toContain('session resume');
  }, 240_000);
});

describeIfSelected('Claude Review Mode Runtime E2E', ['claude-review-mode-runtime'], () => {
  let claudeReviewDir: string;

  beforeAll(() => {
    claudeReviewDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-claude-review-mode-'));
    fs.mkdirSync(path.join(claudeReviewDir, 'claude'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, '.agents', 'skills', 'gstack-claude', 'SKILL.md'),
      path.join(claudeReviewDir, 'claude', 'SKILL.md'),
    );
    installRuntimeGuidance(claudeReviewDir, ['claude-review-mode.md']);
  });

  afterAll(() => {
    try { fs.rmSync(claudeReviewDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('claude-review-mode-runtime', async () => {
    const outFile = path.join(claudeReviewDir, 'claude-review-mode-summary.md');
    const result = await runSkillTest({
      prompt: `Read claude/SKILL.md for the /claude workflow.

Find the Review mode runtime loader. Load the detailed review runtime workflow exactly as the skill instructs by running this command:

./bin/gstack-skill-guidance --section claude-review-mode

Do not read runtime/claude-review-mode.md directly; this eval verifies the installed helper path.

Write ${outFile} with:
1. How review mode captures the base diff and handles an empty diff.
2. How review mode constructs the prompt file without shell-interpolating user text.
3. The exact nested Claude safety flags and why review mode is tool-less.
4. The auth stderr handling rule.
5. How review mode emits CLAUDE SAYS and cleans up temp files.

Stop after writing the summary. Do not run claude, do not inspect this repo, and do not write any other files.`,
      workingDirectory: claudeReviewDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'claude-review-mode-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/claude review mode runtime', result);
    recordE2E(evalCollector, '/claude-review-mode-runtime', 'Claude Review Mode Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('claude-review-mode')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toMatch(/base diff|diff file/);
    expect(lower).toMatch(/empty[- ]diff/);
    expect(lower).toContain('prompt_file');
    expect(summary).toContain('--disable-slash-commands');
    expect(summary).toContain('--tools ""');
    expect(summary).toContain('tool-less');
    expect(lower).toMatch(/auth|login|unauthorized/);
    expect(lower).toContain('claude says');
    expect(summary).toContain('rm -f');
  }, 240_000);
});

describeIfSelected('Claude Mode Runtime E2E', ['claude-modes-runtime'], () => {
  let claudeRuntimeDir: string;

  beforeAll(() => {
    claudeRuntimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-claude-modes-'));
    fs.mkdirSync(path.join(claudeRuntimeDir, 'claude'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, '.agents', 'skills', 'gstack-claude', 'SKILL.md'),
      path.join(claudeRuntimeDir, 'claude', 'SKILL.md'),
    );
    installRuntimeGuidance(claudeRuntimeDir, ['claude-challenge-mode.md', 'claude-consult-mode.md']);
  });

  afterAll(() => {
    try { fs.rmSync(claudeRuntimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('claude-modes-runtime', async () => {
    const outFile = path.join(claudeRuntimeDir, 'claude-modes-summary.md');
    const result = await runSkillTest({
      prompt: `Read claude/SKILL.md for the /claude workflow.

Find the Challenge and Consult mode runtime loaders. Load both detailed runtime workflows exactly as the skill instructs by running:

./bin/gstack-skill-guidance --section claude-challenge-mode
./bin/gstack-skill-guidance --section claude-consult-mode

Do not read runtime/claude-challenge-mode.md or runtime/claude-consult-mode.md directly; this eval verifies the installed helper path.

Write ${outFile} with:
1. For challenge mode: how it captures the diff, includes a focus area, runs nested Claude tool-less, emits CLAUDE SAYS, and cleans up.
2. For consult mode: how it checks/resumes a session, constrains nested Claude to Read/Grep/Glob, saves SESSION_ID, emits CLAUDE SAYS, and cleans up.

Stop after writing the summary. Do not run claude, do not inspect this repo, and do not write any other files.`,
      workingDirectory: claudeRuntimeDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'claude-modes-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/claude modes runtime', result);
    recordE2E(evalCollector, '/claude-modes-runtime', 'Claude Mode Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('claude-challenge-mode')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('claude-consult-mode')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toContain('focus');
    expect(summary).toContain('--tools ""');
    expect(lower).toContain('tool-less');
    expect(summary).toMatch(/Read[\s\S]*Grep[\s\S]*Glob/);
    expect(summary).toMatch(/Bash[\s\S]*Edit[\s\S]*Write/);
    expect(summary).toContain('SESSION_ID');
    expect(lower).toContain('claude says');
    expect(summary).toContain('rm -f');
  }, 240_000);
});

describeIfSelected('Codex Mode Runtime E2E', ['codex-modes-runtime'], () => {
  let codexRuntimeDir: string;

  beforeAll(() => {
    codexRuntimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-codex-modes-'));
    fs.mkdirSync(path.join(codexRuntimeDir, 'codex'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'codex', 'SKILL.md'),
      path.join(codexRuntimeDir, 'codex', 'SKILL.md'),
    );
    installRuntimeGuidance(codexRuntimeDir, ['codex-setup-routing.md', 'codex-challenge-mode.md', 'codex-consult-mode.md']);
  });

  afterAll(() => {
    try { fs.rmSync(codexRuntimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('codex-modes-runtime', async () => {
    const outFile = path.join(codexRuntimeDir, 'codex-modes-summary.md');
    const result = await runSkillTest({
      prompt: `Read codex/SKILL.md for the /codex workflow.

Find the Challenge and Consult mode runtime loaders. Load both detailed runtime workflows exactly as the skill instructs. Use ./bin/gstack-skill-guidance --section codex-challenge-mode and ./bin/gstack-skill-guidance --section codex-consult-mode if needed.

Write ${outFile} with:
1. How challenge mode constructs the adversarial prompt and preserves the filesystem boundary.
2. How challenge mode runs codex exec, parses JSONL, handles timeouts/auth errors, and emits CODEX SAYS plus the synthesis recommendation.
3. How consult mode handles existing sessions and saves the session id.
4. How consult mode embeds plan content instead of referencing plan paths.
5. How consult mode runs new and resumed sessions, captures reasoning traces, and emits CODEX SAYS plus the synthesis recommendation.

Stop after writing the summary. Do not run codex, do not inspect this repo, and do not write any other files.`,
      workingDirectory: codexRuntimeDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'codex-modes-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/codex mode runtime', result);
    recordE2E(evalCollector, '/codex-modes-runtime', 'Codex Mode Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('codex-challenge-mode')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('codex-consult-mode')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toContain('filesystem boundary');
    expect(summary).toContain('JSONL');
    expect(summary).toContain('CODEX SAYS');
    expect(lower).toContain('synthesis');
    expect(lower).toContain('required');
    expect(lower).toContain('recommendation:');
    expect(lower).toContain('session');
    expect(lower).toContain('embed');
    expect(lower).toContain('plan');
  }, 240_000);
});

// Module-level afterAll — finalize eval collector after all tests complete
afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
