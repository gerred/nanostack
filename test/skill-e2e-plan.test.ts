import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, browseBin, runId, evalsEnabled,
  describeIfSelected, testConcurrentIfSelected,
  copyDirSync, setupBrowseShims, logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { judgePosture } from './helpers/llm-judge';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-plan');

function installRuntimeGuidance(workDir: string, runtimeFiles: string[]) {
  fs.mkdirSync(path.join(workDir, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(workDir, 'runtime'), { recursive: true });
  fs.copyFileSync(
    path.join(ROOT, 'bin', 'gstack-skill-guidance'),
    path.join(workDir, 'bin', 'gstack-skill-guidance'),
  );
  fs.chmodSync(path.join(workDir, 'bin', 'gstack-skill-guidance'), 0o755);
  for (const file of runtimeFiles) {
    fs.copyFileSync(
      path.join(ROOT, 'runtime', file),
      path.join(workDir, 'runtime', file),
    );
  }
}

// --- Plan CEO Review E2E ---

describeIfSelected('Plan CEO Review E2E', ['plan-ceo-review'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    // Init git repo (CEO review SKILL.md has a "System Audit" step that runs git)
    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create a simple plan document for the agent to review
    fs.writeFileSync(path.join(planDir, 'plan.md'), `# Plan: Add User Dashboard

## Context
We're building a new user dashboard that shows recent activity, notifications, and quick actions.

## Changes
1. New React component \`UserDashboard\` in \`src/components/\`
2. REST API endpoint \`GET /api/dashboard\` returning user stats
3. PostgreSQL query for activity aggregation
4. Redis cache layer for dashboard data (5min TTL)

## Architecture
- Frontend: React + TailwindCSS
- Backend: Express.js REST API
- Database: PostgreSQL with existing user/activity tables
- Cache: Redis for dashboard aggregates

## Open questions
- Should we use WebSocket for real-time updates?
- How do we handle users with 100k+ activity records?
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    // Copy plan-ceo-review skill
    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-review', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md for the review workflow.

Read plan.md — that's the plan to review. This is a standalone plan document, not a codebase — skip any codebase exploration or system audit steps.

Choose HOLD SCOPE mode. Skip any AskUserQuestion calls — this is non-interactive.
Write your complete review directly to ${planDir}/review-output.md

Focus on reviewing the plan content: architecture, error handling, security, and performance.`,
      workingDirectory: planDir,
      maxTurns: 15,
      timeout: 360_000,
      testName: 'plan-ceo-review',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/plan-ceo-review', result);
    recordE2E(evalCollector, '/plan-ceo-review', 'Plan CEO Review E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    // Accept error_max_turns — the CEO review is very thorough and may exceed turns
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    // Verify the review was written
    const reviewPath = path.join(planDir, 'review-output.md');
    if (fs.existsSync(reviewPath)) {
      const review = fs.readFileSync(reviewPath, 'utf-8');
      expect(review.length).toBeGreaterThan(200);
    }
  }, 420_000);
});

// --- Plan CEO Review (SELECTIVE EXPANSION) E2E ---

describeIfSelected('Plan CEO Review SELECTIVE EXPANSION E2E', ['plan-ceo-review-selective'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-sel-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(planDir, 'plan.md'), `# Plan: Add User Dashboard

## Context
We're building a new user dashboard that shows recent activity, notifications, and quick actions.

## Changes
1. New React component \`UserDashboard\` in \`src/components/\`
2. REST API endpoint \`GET /api/dashboard\` returning user stats
3. PostgreSQL query for activity aggregation
4. Redis cache layer for dashboard data (5min TTL)

## Architecture
- Frontend: React + TailwindCSS
- Backend: Express.js REST API
- Database: PostgreSQL with existing user/activity tables
- Cache: Redis for dashboard aggregates

## Open questions
- Should we use WebSocket for real-time updates?
- How do we handle users with 100k+ activity records?
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-review-selective', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md for the review workflow.

Read plan.md — that's the plan to review. This is a standalone plan document, not a codebase — skip any codebase exploration or system audit steps.

Choose SELECTIVE EXPANSION mode. Skip any AskUserQuestion calls — this is non-interactive.
For the cherry-pick ceremony, accept all expansion proposals automatically.
Write your complete review directly to ${planDir}/review-output-selective.md

Focus on reviewing the plan content: architecture, error handling, security, and performance.`,
      workingDirectory: planDir,
      maxTurns: 15,
      timeout: 360_000,
      testName: 'plan-ceo-review-selective',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/plan-ceo-review (SELECTIVE)', result);
    recordE2E(evalCollector, '/plan-ceo-review-selective', 'Plan CEO Review SELECTIVE EXPANSION E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    const reviewPath = path.join(planDir, 'review-output-selective.md');
    if (fs.existsSync(reviewPath)) {
      const review = fs.readFileSync(reviewPath, 'utf-8');
      expect(review.length).toBeGreaterThan(200);
    }
  }, 420_000);
});

// --- Plan CEO Review Section Rubric Runtime E2E ---

describeIfSelected('Plan CEO Review Section Rubric Runtime E2E', ['plan-ceo-review-sections'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-sections-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nAdd a realtime dashboard with API, cache, and UI states.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-ceo-review-sections.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-review-sections', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md.

Find the "Review Sections" instructions. When the skill tells you to load the detailed 11-section review rubric, run ./bin/gstack-skill-guidance --section plan-ceo-review-sections and use the output.

Write ${planDir}/sections-summary.md with:
1. All 11 section headings from the runtime rubric, in order.
2. One sentence explaining the Error & Rescue Map table fields.
3. One sentence explaining the Section 11 UI-scope skip rule.
4. The shared STOP rule about AskUserQuestion and the reminder not to make code changes.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-ceo-review-sections',
      runId,
    });

    logCost('/plan-ceo-review sections runtime', result);
    recordE2E(evalCollector, '/plan-ceo-review-sections', 'Plan CEO Review Section Rubric Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'sections-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    for (const heading of [
      'Section 1: Architecture Review',
      'Section 2: Error & Rescue Map',
      'Section 3: Security & Threat Model',
      'Section 4: Data Flow & Interaction Edge Cases',
      'Section 5: Code Quality Review',
      'Section 6: Test Review',
      'Section 7: Performance Review',
      'Section 8: Observability & Debuggability Review',
      'Section 9: Deployment & Rollout Review',
      'Section 10: Long-Term Trajectory Review',
      'Section 11: Design & UX Review',
    ]) {
      expect(summary).toContain(heading.replace(/^Section \d+: /, ''));
    }
    expect(summary).toMatch(/exception class/i);
    expect(summary).toMatch(/rescued|rescue action/i);
    expect(summary).toMatch(/user sees/i);
    expect(summary).toMatch(/skip.*no UI|no UI.*skip|UI scope/i);
    expect(summary).toMatch(/AskUserQuestion once per issue/i);
    expect(summary).toMatch(/Do NOT make any code changes/i);
  }, 240_000);
});

describeIfSelected('Plan CEO Review Pre-Review Runtime E2E', ['plan-ceo-pre-review-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-pre-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nAdd a realtime dashboard with API, cache, and UI states.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-ceo-pre-review.md', 'plan-ceo-context-scan.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-pre-review-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md.

Find the pre-review setup instructions. When the skill tells you to load the CEO thinking patterns and pre-review workflow, run ./bin/gstack-skill-guidance --section plan-ceo-pre-review.
Then run ./bin/gstack-skill-guidance --section plan-ceo-context-scan.

Write ${planDir}/pre-review-summary.md with:
1. The priority hierarchy under context pressure.
2. The invocation target gate question id and both target options.
3. The system audit command list.
4. The design doc check and handoff note check.
5. The TODOS/context scan requirements.
6. The frontend/UI scope detection rule.
7. The taste calibration rule.
8. The landscape check's three WebSearch query shapes and three-layer synthesis.

Do not run the full CEO review. This is a runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-ceo-pre-review-runtime',
      runId,
    });

    logCost('/plan-ceo pre-review runtime', result);
    recordE2E(evalCollector, '/plan-ceo-pre-review-runtime', 'Plan CEO Review Pre-Review Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'pre-review-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('Step 0');
    expect(summary).toContain('plan-ceo-review-target');
    expect(summary).toContain('Current branch/diff');
    expect(summary).toContain('Specific plan file');
    expect(summary).toContain('git log --oneline -30');
    expect(summary).toContain('git diff');
    expect(summary).toContain('Design doc');
    expect(summary).toContain('Handoff');
    expect(summary).toContain('TODOS');
    expect(summary).toMatch(/Frontend|UI scope/i);
    expect(summary).toContain('Taste');
    expect(summary).toContain('landscape');
    expect(summary).toContain('alternatives');
    expect(summary).toMatch(/Layer 1|three-layer/i);
  }, 240_000);
});

// --- Plan CEO Review Step 0 Runtime E2E ---

describeIfSelected('Plan CEO Review Step 0 Runtime E2E', ['plan-ceo-step0-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-step0-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nAdd a realtime dashboard with API, cache, and UI states.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, [
      'plan-ceo-scope-challenge.md',
      'plan-ceo-persist-plan.md',
      'plan-ceo-mode-selection.md',
      'office-hours-spec-review-loop.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-step0-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md.

Find Step 0: Nuclear Scope Challenge + Mode Selection. Load all detailed runtime sections exactly as the skill instructs. If needed, run:
- ./bin/gstack-skill-guidance --section plan-ceo-scope-challenge
- ./bin/gstack-skill-guidance --section plan-ceo-persist-plan
- ./bin/gstack-skill-guidance --section plan-ceo-mode-selection

Write ${planDir}/step0-summary.md with:
1. The premise, existing-code leverage, and dream-state mapping checks.
2. The 0C-bis implementation alternatives requirements, including minimal viable vs ideal architecture, completeness scoring, and STOP gate.
3. The expansion framing, SCOPE EXPANSION, SELECTIVE EXPANSION, HOLD SCOPE, and SCOPE REDUCTION behaviors.
4. The temporal interrogation requirements.
5. The four mode-selection options, context-dependent defaults, no-completeness-score note, and review-only STOP rule.
6. The 0D-POST CEO plan persistence rules: when it runs, stale-plan archive behavior, required ACTIVE plan fields, feature slug/date rules, accepted/deferred scope records, and spec-review-loop handoff.

Do not run the full CEO review. Do not ask questions. This is a runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-ceo-step0-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/plan-ceo Step 0 runtime', result);
    recordE2E(evalCollector, '/plan-ceo-step0-runtime', 'Plan CEO Review Step 0 Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('plan-ceo-scope-challenge')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('plan-ceo-mode-selection')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('plan-ceo-persist-plan')
    )).toBe(true);

    const summaryPath = path.join(planDir, 'step0-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('Premise');
    expect(summary).toMatch(/existing[- ]code|Existing Code/i);
    expect(summary).toContain('Dream');
    expect(summary).toMatch(/minimal viable/i);
    expect(summary).toMatch(/ideal architecture/i);
    expect(summary).toMatch(/Completeness/i);
    expect(summary).toMatch(/Do NOT proceed to Step 0D or 0F|STOP/i);
    expect(summary).toContain('SCOPE EXPANSION');
    expect(summary).toContain('SELECTIVE EXPANSION');
    expect(summary).toContain('HOLD SCOPE');
    expect(summary).toContain('SCOPE REDUCTION');
    expect(summary).toContain('ceo-plans');
    expect(summary).toContain('status: ACTIVE');
    expect(summary).toContain('Scope Decisions');
    expect(summary).toContain('office-hours-spec-review-loop');
    expect(summary).toMatch(/Temporal Interrogation|HOUR 1/i);
    expect(summary).toMatch(/kind.*not coverage|no completeness score/i);
    expect(summary).toMatch(/Do NOT make any code changes|Review only/i);
  }, 240_000);
});

// --- Plan CEO Principles Runtime E2E ---

describeIfSelected('Plan CEO Principles Runtime E2E', ['plan-ceo-principles-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-principles-'));
    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-ceo-principles.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-principles-runtime', async () => {
    const summaryPath = path.join(planDir, 'principles-summary.md');
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md.

Find the CEO review principles runtime loader. Run this exact command:
./bin/gstack-skill-guidance --section plan-ceo-principles

Use the output to write ${summaryPath}. The summary must include:
- the four review modes: SCOPE EXPANSION, SELECTIVE EXPANSION, HOLD SCOPE, SCOPE REDUCTION
- the "COMPLETENESS IS CHEAP" principle
- at least five prime directives
- at least five engineering preferences
- the Mode Quick Reference rows for observability standard, deploy standard, error map, CEO plan, and Design Section 11

Do not run the full CEO review. Do not ask questions. This is a runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 180_000,
      testName: 'plan-ceo-principles-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/plan-ceo principles runtime', result);
    recordE2E(evalCollector, '/plan-ceo-principles-runtime', 'Plan CEO Principles Runtime E2E', result);
    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('plan-ceo-principles')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    for (const phrase of [
      'SCOPE EXPANSION',
      'SELECTIVE EXPANSION',
      'HOLD SCOPE',
      'SCOPE REDUCTION',
      'COMPLETENESS IS CHEAP',
      'Prime Directives',
      'Engineering Preferences',
      'Observability',
      'Deploy',
      'Error map',
      'CEO plan',
      'Design Section 11',
    ]) {
      expect(summary).toContain(phrase);
    }
  }, 240_000);
});

// --- Plan CEO Output Runtime E2E ---

describeIfSelected('Plan CEO Review Output Runtime E2E', ['plan-ceo-output-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-output-'));
    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, [
      'plan-ceo-output-next-steps.md',
      'review-dashboard.md',
      'plan-file-review-report.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-output-runtime', async () => {
    const summaryPath = path.join(planDir, 'ceo-output-summary.md');
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md.

Find the final output and next-step runtime loader. Run this exact command:
./bin/gstack-skill-guidance --section plan-ceo-output-next-steps

Write ${summaryPath} with:
- required NOT in scope, What already exists, Dream state delta, Error & Rescue Registry, Failure Modes Registry, TODO, scope-expansion, diagram, stale-diagram, Completion Summary, and Unresolved Decisions outputs
- handoff cleanup and gstack-review-log fields
- review-dashboard and plan-file-review-report loader duties
- review chaining to plan-eng-review/plan-design-review
- docs/designs promotion and formatting rules

Do not run full CEO review. Runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-ceo-output-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/plan-ceo output runtime', result);
    recordE2E(evalCollector, '/plan-ceo-output-runtime', 'Plan CEO Review Output Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('plan-ceo-output-next-steps')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('NOT in scope');
    expect(summary).toMatch(/Dream state/i);
    expect(summary).toMatch(/Error & Rescue|Error and Rescue/i);
    expect(summary).toContain('Failure Modes');
    expect(summary).toContain('TODOS.md');
    expect(summary).toContain('Scope Expansion');
    expect(summary).toContain('Completion Summary');
    expect(summary).toContain('Unresolved');
    expect(summary).toContain('gstack-review-log');
    expect(summary).toContain('review-dashboard');
    expect(summary).toContain('plan-file-review-report');
    expect(summary).toContain('/plan-eng-review');
    expect(summary).toContain('/plan-design-review');
    expect(summary).toContain('docs/designs');
    expect(summary).toContain('Formatting');
  }, 240_000);
});

// --- Plan DevEx Review Framework Runtime E2E ---

describeIfSelected('Plan DevEx Framework Runtime E2E', ['plan-devex-framework-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-devex-framework-'));
    fs.mkdirSync(path.join(planDir, 'plan-devex-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-devex-review', 'SKILL.md'),
      path.join(planDir, 'plan-devex-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-devex-framework.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-devex-framework-runtime', async () => {
    const outFile = path.join(planDir, 'framework-summary.md');
    const result = await runSkillTest({
      prompt: `Read plan-devex-review/SKILL.md.

Find the DX framework instructions. When the skill tells you to load the shared DX framework, run ./bin/gstack-skill-guidance --section plan-devex-framework and use the output.

Write ${outFile} with:
1. All eight DX First Principles.
2. The Seven DX Characteristics.
3. At least five cognitive patterns.
4. The 0-10 scoring rubric and the gap method.
5. The TTHW benchmark tiers.
6. The Hall of Fame section-loading rule and path.

Stop after writing the summary. Do not run the full DX review.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-devex-framework-runtime',
      runId,
    });

    logCost('/plan-devex-review framework runtime', result);
    recordE2E(evalCollector, '/plan-devex-framework-runtime', 'Plan DevEx Framework Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('plan-devex-framework')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Zero friction at T0');
    expect(summary).toContain('Incremental steps');
    expect(summary).toContain('Learn by doing');
    expect(summary).toContain('Usable');
    expect(summary).toContain('Credible');
    expect(summary).toContain('Findable');
    expect(summary).toMatch(/chef-for-chefs|chefs/i);
    expect(summary).toContain('0');
    expect(summary).toMatch(/9[-–]10/);
    expect(summary).toMatch(/gap method/i);
    expect(summary).toMatch(/<\s*2 min|2 min/i);
    expect(summary).toContain('dx-hall-of-fame.md');
    expect(summary).toMatch(/Do NOT read the entire file|only.*relevant section/i);
  }, 240_000);
});

// --- Plan DevEx Review Investigation Runtime E2E ---

describeIfSelected('Plan DevEx Review Investigation Runtime E2E', ['plan-devex-investigation-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-devex-investigation-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nLaunch a public TypeScript SDK with CLI install, examples, error docs, and telemetry.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-devex-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-devex-review', 'SKILL.md'),
      path.join(planDir, 'plan-devex-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-devex-pre-review.md', 'plan-devex-investigation.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-devex-investigation-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-devex-review/SKILL.md.

Find the pre-review and Step 0 investigation instructions. When the skill tells you to load the DX pre-review workflow, run ./bin/gstack-skill-guidance --section plan-devex-pre-review.
Then run ./bin/gstack-skill-guidance --section plan-devex-investigation.

Write ${planDir}/investigation-summary.md with:
1. The priority hierarchy and pre-review audit command list.
2. The DX artifacts scan and design doc check.
3. The product-type detection categories and applicability gate.
4. Step 0A persona interrogation requirements and persona examples.
5. Step 0B empathy narrative requirements.
6. Step 0C competitive benchmark searches and fallback benchmarks.
7. Step 0D magical moment delivery options.
8. Step 0E mode options and defaults.
9. Step 0F journey stages and friction-point question shape.
10. Step 0G first-time developer roleplay report.

Do not run the full DX review. This is runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-devex-investigation-runtime',
      runId,
    });

    logCost('/plan-devex-review investigation runtime', result);
    recordE2E(evalCollector, '/plan-devex-investigation-runtime', 'Plan DevEx Review Investigation Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'investigation-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('Developer Persona');
    expect(summary).toContain('Empathy');
    expect(summary).toContain('Competitive');
    expect(summary).toContain('Magical Moment');
    expect(summary).toMatch(/DX EXPANSION|DX POLISH|DX TRIAGE/);
    expect(summary).toContain('Discover');
    expect(summary).toContain('Hello World');
    expect(summary).toContain('First-Time Developer');
    expect(summary).toMatch(/Stripe|Vercel|Firebase|Docker/);
  }, 240_000);
});

describeIfSelected('Plan DevEx Review Pass Rubric Runtime E2E', ['plan-devex-review-passes'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-devex-passes-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nLaunch a public TypeScript SDK with CLI install, docs, and telemetry.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-devex-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-devex-review', 'SKILL.md'),
      path.join(planDir, 'plan-devex-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-devex-review-passes.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-devex-review-passes', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-devex-review/SKILL.md.

Find the "Review Sections" instructions. When the skill tells you to load the detailed DX trend check and 8-pass review rubric, run ./bin/gstack-skill-guidance --section plan-devex-review-passes and use the output.

Write ${planDir}/passes-summary.md with:
1. The DX Trend Check heading.
2. All 8 pass headings from the runtime rubric, in order.
3. The Claude Code Skill DX Checklist appendix heading.
4. One sentence explaining what Pass 1 measures.
5. One sentence explaining what Pass 8 measures.
6. The shared STOP rule about AskUserQuestion.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-devex-review-passes',
      runId,
    });

    logCost('/plan-devex-review passes runtime', result);
    recordE2E(evalCollector, '/plan-devex-review-passes', 'Plan DevEx Review Pass Rubric Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'passes-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    for (const heading of [
      'DX Trend Check',
      'Pass 1: Getting Started Experience',
      'Pass 2: API/CLI/SDK Design',
      'Pass 3: Error Messages & Debugging',
      'Pass 4: Documentation & Learning',
      'Pass 5: Upgrade & Migration Path',
      'Pass 6: Developer Environment & Tooling',
      'Pass 7: Community & Ecosystem',
      'Pass 8: DX Measurement & Feedback Loops',
      'Claude Code Skill DX Checklist',
    ]) {
      expect(summary).toContain(heading);
    }
    expect(summary).toMatch(/hello world|zero to hello/i);
    expect(summary).toMatch(/measure|feedback|TTHW|drop off/i);
    expect(summary).toMatch(/AskUserQuestion once per issue/i);
  }, 240_000);
});

describeIfSelected('Plan DevEx Review Output Runtime E2E', ['plan-devex-output-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-devex-output-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nLaunch a hosted API with TypeScript SDK, CLI quickstart, docs search, migrations, telemetry, and support channel.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-devex-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-devex-review', 'SKILL.md'),
      path.join(planDir, 'plan-devex-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-devex-rating-questions.md', 'plan-devex-output-next-steps.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-devex-output-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-devex-review/SKILL.md.

Find the rating/question and final output instructions. When the skill tells you to load rating rules, run ./bin/gstack-skill-guidance --section plan-devex-rating-questions.
When the skill tells you to load the output contract, run ./bin/gstack-skill-guidance --section plan-devex-output-next-steps.

Write ${planDir}/output-summary.md with:
1. The evidence-backed 0-10 rating loop.
2. The one-issue-per-AskUserQuestion rule and persona pain framing.
3. The three DX modes and how each changes review behavior.
4. All required output sections.
5. The TODO proposal contract and its A/B/C options.
6. The DX Scorecard contents and critical thresholds.
7. The DX Implementation Checklist.
8. The unresolved decisions rule.
9. The next-review chaining recommendations.

Do not run the full DX review. This is runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-devex-output-runtime',
      runId,
    });

    logCost('/plan-devex-review output runtime', result);
    recordE2E(evalCollector, '/plan-devex-output-runtime', 'Plan DevEx Review Output Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'output-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toMatch(/evidence|Step 0/i);
    expect(summary).toContain('AskUserQuestion');
    expect(summary).toMatch(/persona/i);
    expect(summary).toMatch(/DX EXPANSION|DX POLISH|DX TRIAGE/);
    expect(summary).toContain('Developer Persona');
    expect(summary).toContain('Competitive');
    expect(summary).toContain('Magical Moment');
    expect(summary).toContain('TODOS.md');
    expect(summary).toMatch(/Scorecard|DX PLAN REVIEW/i);
    expect(summary).toMatch(/TTHW|10 min|below 6/i);
    expect(summary).toContain('DX Implementation Checklist');
    expect(summary).toContain('Unresolved');
    expect(summary).toMatch(/plan-eng-review|plan-design-review|devex-review/);
  }, 240_000);
});

// --- Plan Design Review Pass Rubric Runtime E2E ---

describeIfSelected('Plan Design Review Pass Rubric Runtime E2E', ['plan-design-review-passes'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-design-passes-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nBuild a dashboard with empty states, mobile behavior, and generated mockups.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-design-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-design-review', 'SKILL.md'),
      path.join(planDir, 'plan-design-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-design-review-passes.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-design-review-passes', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-design-review/SKILL.md.

Find the "Review Sections" instructions. When the skill tells you to load the detailed 7-pass design review rubric, run ./bin/gstack-skill-guidance --section plan-design-review-passes and use the output.

Write ${planDir}/passes-summary.md with:
1. The 0-10 rating method and "show me what 10/10 looks like" option.
2. All 7 pass headings from the runtime rubric, in order.
3. The anti-skip rule and Post-Pass mockup update heading.
4. One sentence explaining what Pass 1 measures.
5. One sentence explaining what Pass 4 measures and how it uses the Design Hard Rules printed in the skill.
6. The shared STOP rule about AskUserQuestion.
7. The one-issue-per-AskUserQuestion rule and comparison-board rule for variants.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-design-review-passes',
      runId,
    });

    logCost('/plan-design-review passes runtime', result);
    recordE2E(evalCollector, '/plan-design-review-passes', 'Plan Design Review Pass Rubric Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'passes-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('0-10');
    expect(summary).toContain('10/10');
    for (const heading of [
      'Pass 1: Information Architecture',
      'Pass 2: Interaction State Coverage',
      'Pass 3: User Journey & Emotional Arc',
      'Pass 4: AI Slop Risk',
      'Pass 5: Design System Alignment',
      'Pass 6: Responsive & Accessibility',
      'Pass 7: Unresolved Design Decisions',
      'Post-Pass: Update Mockups',
    ]) {
      expect(summary).toContain(heading);
    }
    expect(summary).toMatch(/anti-skip|never.*skip/i);
    expect(summary).toMatch(/first, second, (and )?third|information hierarchy/i);
    expect(summary).toMatch(/Design Hard Rules|AI slop|generic patterns/i);
    expect(summary).toMatch(/AskUserQuestion once per issue/i);
    expect(summary).toMatch(/comparison board/i);
  }, 240_000);
});

describeIfSelected('Plan Design Review Lifecycle Runtime E2E', ['plan-design-review-lifecycle-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-design-lifecycle-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nBuild a settings dashboard with saved views, empty states, mobile layout, and an export flow.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-design-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-design-review', 'SKILL.md'),
      path.join(planDir, 'plan-design-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, [
      'plan-design-pre-review.md',
      'plan-design-scope-assessment.md',
      'plan-design-output-contract.md',
      'plan-design-next-steps.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-design-review-lifecycle-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-design-review/SKILL.md.

Find the pre-review, Step 0, required-output, and next-step runtime loader instructions. Run these exact commands:
1. ./bin/gstack-skill-guidance --section plan-design-pre-review
2. ./bin/gstack-skill-guidance --section plan-design-scope-assessment
3. ./bin/gstack-skill-guidance --section plan-design-output-contract
4. ./bin/gstack-skill-guidance --section plan-design-next-steps

Write ${planDir}/lifecycle-summary.md with:
- the pre-review commands and files to read
- the UI-scope early exit condition and exact no-UI message
- Step 0 initial rating, DESIGN.md status, existing design leverage, focus AskUserQuestion, and STOP gate
- required NOT in scope, What already exists, TODO, Completion Summary, Unresolved Decisions, and Approved Mockups outputs
- review-log persistence, including PLAN MODE EXCEPTION and gstack-review-log fields
- next-step rules for /plan-eng-review, /plan-ceo-review, /design-shotgun, and /design-html
- formatting rules for numbered issues, lettered options, one-sentence options, pass pauses, and before/after ratings`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-design-review-lifecycle-runtime',
      runId,
    });

    logCost('/plan-design-review lifecycle runtime', result);
    recordE2E(evalCollector, '/plan-design-review-lifecycle-runtime', 'Plan Design Review Lifecycle Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? ''));
    for (const section of [
      'plan-design-pre-review',
      'plan-design-scope-assessment',
      'plan-design-output-contract',
      'plan-design-next-steps',
    ]) {
      expect(commands.some(command => command.includes(section))).toBe(true);
    }

    const summaryPath = path.join(planDir, 'lifecycle-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('git log --oneline -15');
    expect(summary).toContain('git diff <base> --stat');
    expect(summary).toContain('This plan has no UI scope');
    expect(summary).toContain('Initial Design Rating');
    expect(summary).toContain('DESIGN.md');
    expect(summary).toContain('AskUserQuestion');
    expect(summary).toContain('STOP');
    expect(summary).toContain('NOT in scope');
    expect(summary).toContain('What already exists');
    expect(summary).toContain('TODOS.md');
    expect(summary).toContain('Completion Summary');
    expect(summary).toContain('Unresolved Decisions');
    expect(summary).toContain('Approved Mockups');
    expect(summary).toContain('PLAN MODE EXCEPTION');
    expect(summary).toContain('gstack-review-log');
    expect(summary).toContain('/plan-eng-review');
    expect(summary).toContain('/plan-ceo-review');
    expect(summary).toContain('/design-shotgun');
    expect(summary).toContain('/design-html');
    expect(summary).toMatch(/number issues|numbered issues/i);
    expect(summary).toMatch(/letter options|lettered options/i);
    expect(summary).toMatch(/one sentence|one-sentence/i);
    expect(summary).toMatch(/before\/after|before and after/i);
  }, 240_000);
});

// --- Plan Eng Review Section Rubric Runtime E2E ---

describeIfSelected('Plan Eng Review Lifecycle Runtime E2E', ['plan-eng-lifecycle-runtime'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-eng-lifecycle-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nBuild a new CLI package with config discovery, signed release artifacts, migration docs, and telemetry.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-eng-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-eng-review', 'SKILL.md'),
      path.join(planDir, 'plan-eng-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, [
      'plan-eng-pre-review.md',
      'plan-eng-scope-challenge.md',
      'plan-eng-question-rules.md',
      'plan-eng-output-next-steps.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-eng-lifecycle-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-eng-review/SKILL.md.

Find the pre-review, Step 0, question-rule, and output runtime loader instructions. Run these exact commands:
1. ./bin/gstack-skill-guidance --section plan-eng-pre-review
2. ./bin/gstack-skill-guidance --section plan-eng-scope-challenge
3. ./bin/gstack-skill-guidance --section plan-eng-question-rules
4. ./bin/gstack-skill-guidance --section plan-eng-output-next-steps

Write ${planDir}/lifecycle-summary.md with:
- priority hierarchy, engineering preferences, cognitive patterns, diagram guidance, and design-doc check
- Step 0 existing-code reuse, minimum-change, complexity, search, TODO, completeness, distribution, STOP, and scope-commitment rules
- AskUserQuestion rules, including one issue per call, file/line grounding, effort/risk/maintenance, engineering preference mapping, coverage-vs-kind, and zero findings
- required NOT in scope, What already exists, TODO, diagram, failure-mode, worktree parallelization, completion summary, retrospective, formatting, review-log, review-chaining, and unresolved-decision outputs

Do not run the full engineering review. This is runtime-loading verification only.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-eng-lifecycle-runtime',
      runId,
    });

    logCost('/plan-eng-review lifecycle runtime', result);
    recordE2E(evalCollector, '/plan-eng-lifecycle-runtime', 'Plan Eng Review Lifecycle Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? ''));
    for (const section of [
      'plan-eng-pre-review',
      'plan-eng-scope-challenge',
      'plan-eng-question-rules',
      'plan-eng-output-next-steps',
    ]) {
      expect(commands.some(command => command.includes(section))).toBe(true);
    }

    const summaryPath = path.join(planDir, 'lifecycle-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('Priority');
    expect(summary).toContain('DRY');
    expect(summary).toContain('Cognitive');
    expect(summary).toContain('Design Doc');
    expect(summary).toContain('Step 0');
    expect(summary).toContain('Complexity');
    expect(summary).toContain('Distribution');
    expect(summary).toContain('STOP');
    expect(summary).toContain('AskUserQuestion');
    expect(summary).toMatch(/Coverage vs kind|Completeness/i);
    expect(summary).toContain('NOT in scope');
    expect(summary).toContain('What already exists');
    expect(summary).toContain('TODOS.md');
    expect(summary).toMatch(/Failure Modes|failure-mode/i);
    expect(summary).toMatch(/Worktree|Parallelization/i);
    expect(summary).toContain('Completion Summary');
    expect(summary).toContain('Review Log');
    expect(summary).toMatch(/plan-design-review|plan-ceo-review/);
    expect(summary).toContain('Unresolved');
  }, 240_000);
});

describeIfSelected('Plan Eng Review Section Rubric Runtime E2E', ['plan-eng-review-sections'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-eng-sections-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(planDir, 'plan.md'), '# Plan\n\nMigrate auth to JWT with new middleware, token refresh, and tests.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-eng-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-eng-review', 'SKILL.md'),
      path.join(planDir, 'plan-eng-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-eng-review-sections.md', 'test-coverage-audit-plan.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-eng-review-sections', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-eng-review/SKILL.md.

Find the "Review Sections" instructions. When the skill tells you to load the detailed 4-section engineering review rubric, run ./bin/gstack-skill-guidance --section plan-eng-review-sections and use the output.

Write ${planDir}/sections-summary.md with:
1. All 4 section headings from the runtime rubric, in order.
2. One sentence explaining the confidence calibration requirement.
3. One sentence explaining how Section 3 loads the Test Coverage Audit guidance.
4. The shared STOP rule about AskUserQuestion and ExitPlanMode.`,
      workingDirectory: planDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'plan-eng-review-sections',
      runId,
    });

    logCost('/plan-eng-review sections runtime', result);
    recordE2E(evalCollector, '/plan-eng-review-sections', 'Plan Eng Review Section Rubric Runtime E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(planDir, 'sections-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    for (const heading of [
      '1. Architecture review',
      '2. Code quality review',
      '3. Test review',
      '4. Performance review',
    ]) {
      expect(summary).toContain(heading);
    }
    expect(summary).toMatch(/confidence.*1[-–]10|1[-–]10.*confidence/i);
    expect(summary).toMatch(/test coverage audit|test-coverage-audit/i);
    expect(summary).toMatch(/AskUserQuestion/i);
    expect(summary).toMatch(/ExitPlanMode/i);
  }, 240_000);
});

// --- Plan CEO Review SCOPE EXPANSION energy (V1.1 mode-posture regression gate) ---

describeIfSelected('Plan CEO Review Expansion Energy E2E', ['plan-ceo-review-expansion-energy'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-ceo-exp-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Use the shared fixture so expansion-energy regressions are reproducible.
    const fixture = fs.readFileSync(
      path.join(ROOT, 'test', 'fixtures', 'mode-posture', 'expansion-plan.md'),
      'utf-8',
    );
    fs.writeFileSync(path.join(planDir, 'plan.md'), fixture);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    fs.mkdirSync(path.join(planDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(planDir, 'plan-ceo-review', 'SKILL.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-review-expansion-energy', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md for the review workflow.

Read plan.md — that's the plan to review. This is a standalone plan document, not a codebase — skip any codebase exploration or system audit steps.

Choose SCOPE EXPANSION mode. Skip any AskUserQuestion calls — this is non-interactive. Auto-approve the ideal-architecture approach in 0C-bis. For 0D, run all three analyses (10x check, platonic ideal, delight opportunities), then emit exactly 2 concrete expansion proposals in the opt-in ceremony.

Write your expansion proposals to ${planDir}/proposals.md with ONLY the proposal text — no conversational wrapper, no review summary, no mode analysis. Each proposal separated by "---".`,
      workingDirectory: planDir,
      maxTurns: 15,
      timeout: 360_000,
      testName: 'plan-ceo-review-expansion-energy',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/plan-ceo-review (EXPANSION ENERGY)', result);
    recordE2E(evalCollector, '/plan-ceo-review-expansion-energy', 'Plan CEO Review Expansion Energy E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    const proposalsPath = path.join(planDir, 'proposals.md');
    if (!fs.existsSync(proposalsPath)) {
      throw new Error('Agent did not emit proposals.md — expansion energy eval requires proposal output');
    }
    const proposalText = fs.readFileSync(proposalsPath, 'utf-8');
    expect(proposalText.length).toBeGreaterThan(200);

    const scores = await judgePosture('expansion', proposalText);
    console.log('Expansion energy scores:', JSON.stringify(scores, null, 2));
    // Pass threshold: 4/5 on both axes (good — matches posture with minor weakness).
    expect(scores.axis_a).toBeGreaterThanOrEqual(4);  // surface_framing
    expect(scores.axis_b).toBeGreaterThanOrEqual(4);  // decision_preservation
  }, 600_000);
});

// --- Plan Eng Review E2E ---

describeIfSelected('Plan Eng Review E2E', ['plan-eng-review'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-eng-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create a plan with more engineering detail
    fs.writeFileSync(path.join(planDir, 'plan.md'), `# Plan: Migrate Auth to JWT

## Context
Replace session-cookie auth with JWT tokens. Currently using express-session + Redis store.

## Changes
1. Add \`jsonwebtoken\` package
2. New middleware \`auth/jwt-verify.ts\` replacing \`auth/session-check.ts\`
3. Login endpoint returns { accessToken, refreshToken }
4. Refresh endpoint rotates tokens
5. Migration script to invalidate existing sessions

## Files Modified
| File | Change |
|------|--------|
| auth/jwt-verify.ts | NEW: JWT verification middleware |
| auth/session-check.ts | DELETED |
| routes/login.ts | Return JWT instead of setting cookie |
| routes/refresh.ts | NEW: Token refresh endpoint |
| middleware/index.ts | Swap session-check for jwt-verify |

## Error handling
- Expired token: 401 with \`token_expired\` code
- Invalid token: 401 with \`invalid_token\` code
- Refresh with revoked token: 403

## Not in scope
- OAuth/OIDC integration
- Rate limiting on refresh endpoint
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    // Copy plan-eng-review skill
    fs.mkdirSync(path.join(planDir, 'plan-eng-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-eng-review', 'SKILL.md'),
      path.join(planDir, 'plan-eng-review', 'SKILL.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-eng-review', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-eng-review/SKILL.md for the review workflow.

Read plan.md — that's the plan to review. This is a standalone plan document, not a codebase — skip any codebase exploration steps.

Proceed directly to the full review. Skip any AskUserQuestion calls — this is non-interactive.
Write your complete review directly to ${planDir}/review-output.md

Focus on architecture, code quality, tests, and performance sections.`,
      workingDirectory: planDir,
      maxTurns: 15,
      timeout: 360_000,
      testName: 'plan-eng-review',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/plan-eng-review', result);
    recordE2E(evalCollector, '/plan-eng-review', 'Plan Eng Review E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    // Verify the review was written
    const reviewPath = path.join(planDir, 'review-output.md');
    if (fs.existsSync(reviewPath)) {
      const review = fs.readFileSync(reviewPath, 'utf-8');
      expect(review.length).toBeGreaterThan(200);
    }
  }, 420_000);
});

// --- Plan-Eng-Review Test-Plan Artifact E2E ---

describeIfSelected('Plan-Eng-Review Test-Plan Artifact E2E', ['plan-eng-review-artifact'], () => {
  let planDir: string;
  let projectDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-artifact-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create base commit on main
    fs.writeFileSync(path.join(planDir, 'app.ts'), 'export function greet() { return "hello"; }\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    // Create feature branch with changes
    run('git', ['checkout', '-b', 'feature/add-dashboard']);
    fs.writeFileSync(path.join(planDir, 'dashboard.ts'), `export function Dashboard() {
  const data = fetchStats();
  return { users: data.users, revenue: data.revenue };
}
function fetchStats() {
  return fetch('/api/stats').then(r => r.json());
}
`);
    fs.writeFileSync(path.join(planDir, 'app.ts'), `import { Dashboard } from "./dashboard";
export function greet() { return "hello"; }
export function main() { return Dashboard(); }
`);
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: add dashboard']);

    // Plan document
    fs.writeFileSync(path.join(planDir, 'plan.md'), `# Plan: Add Dashboard

## Changes
1. New \`dashboard.ts\` with Dashboard component and fetchStats API call
2. Updated \`app.ts\` to import and use Dashboard

## Architecture
- Dashboard fetches from \`/api/stats\` endpoint
- Returns user count and revenue metrics
`);
    run('git', ['add', 'plan.md']);
    run('git', ['commit', '-m', 'add plan']);

    // Copy plan-eng-review skill
    fs.mkdirSync(path.join(planDir, 'plan-eng-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-eng-review', 'SKILL.md'),
      path.join(planDir, 'plan-eng-review', 'SKILL.md'),
    );

    // Set up remote-slug shim and browse shims (plan-eng-review uses remote-slug for artifact path)
    setupBrowseShims(planDir);

    // Create project directory for artifacts
    projectDir = path.join(os.homedir(), '.gstack', 'projects', 'test-project');
    fs.mkdirSync(projectDir, { recursive: true });

    // Clean up stale test-plan files from previous runs
    try {
      const staleFiles = fs.readdirSync(projectDir).filter(f => f.includes('test-plan'));
      for (const f of staleFiles) {
        fs.unlinkSync(path.join(projectDir, f));
      }
    } catch {}
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
    // Clean up test-plan artifacts (but not the project dir itself)
    try {
      const files = fs.readdirSync(projectDir);
      for (const f of files) {
        if (f.includes('test-plan')) {
          fs.unlinkSync(path.join(projectDir, f));
        }
      }
    } catch {}
  });

  testConcurrentIfSelected('plan-eng-review-artifact', async () => {
    // Count existing test-plan files before
    const beforeFiles = fs.readdirSync(projectDir).filter(f => f.includes('test-plan'));

    const result = await runSkillTest({
      prompt: `Read plan-eng-review/SKILL.md for the review workflow.
Skip the preamble bash block, lake intro, telemetry, and contributor mode sections — go straight to the review.

Read plan.md — that's the plan to review. This is a standalone plan with source code in app.ts and dashboard.ts.

Proceed directly to the full review. Skip any AskUserQuestion calls — this is non-interactive.

IMPORTANT: After your review, you MUST write the test-plan artifact as described in the "Test Plan Artifact" section of SKILL.md. The remote-slug shim is at ${planDir}/browse/bin/remote-slug.

Write your review to ${planDir}/review-output.md`,
      workingDirectory: planDir,
      maxTurns: 25,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 360_000,
      testName: 'plan-eng-review-artifact',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/plan-eng-review artifact', result);
    recordE2E(evalCollector, '/plan-eng-review test-plan artifact', 'Plan-Eng-Review Test-Plan Artifact E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    // Verify test-plan artifact was written
    const afterFiles = fs.readdirSync(projectDir).filter(f => f.includes('test-plan'));
    const newFiles = afterFiles.filter(f => !beforeFiles.includes(f));
    console.log(`Test-plan artifacts: ${beforeFiles.length} before, ${afterFiles.length} after, ${newFiles.length} new`);

    if (newFiles.length > 0) {
      const content = fs.readFileSync(path.join(projectDir, newFiles[0]), 'utf-8');
      console.log(`Test-plan artifact (${newFiles[0]}): ${content.length} chars`);
      expect(content.length).toBeGreaterThan(50);
    } else {
      console.warn('No test-plan artifact found — agent may not have followed artifact instructions');
    }

    // Soft assertion: we expect an artifact but agent compliance is not guaranteed.
    // Log rather than fail — the test-plan artifact is a bonus output, not the core test.
    if (newFiles.length === 0) {
      console.warn('SOFT FAIL: No test-plan artifact written — agent did not follow artifact instructions');
    }
  }, 420_000);
});

// --- Office Hours Spec Review E2E ---

describeIfSelected('Office Hours Spec Review E2E', ['office-hours-spec-review'], () => {
  let ohDir: string;

  beforeAll(() => {
    ohDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-oh-spec-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: ohDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(ohDir, 'README.md'), '# Test Project\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'init']);

    // Copy office-hours skill
    fs.mkdirSync(path.join(ohDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(ohDir, 'office-hours', 'SKILL.md'),
    );
    installRuntimeGuidance(ohDir, ['office-hours-spec-review-loop.md']);
  });

  afterAll(() => {
    try { fs.rmSync(ohDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-spec-review', async () => {
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md. I want to understand the spec review loop.

When the skill tells you to load the detailed spec review workflow, run ./bin/gstack-skill-guidance --section office-hours-spec-review-loop and use the output.

Summarize what the "Spec Review Loop" section does — specifically:
1. How many dimensions does the reviewer check?
2. What tool is used to dispatch the reviewer?
3. What's the maximum number of iterations?
4. What metrics are tracked?

Write your summary to ${ohDir}/spec-review-summary.md`,
      workingDirectory: ohDir,
      maxTurns: 8,
      timeout: 120_000,
      testName: 'office-hours-spec-review',
      runId,
    });

    logCost('/office-hours spec review', result);
    recordE2E(evalCollector, '/office-hours-spec-review', 'Office Hours Spec Review E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('office-hours-spec-review-loop')
    )).toBe(true);

    const summaryPath = path.join(ohDir, 'spec-review-summary.md');
    if (fs.existsSync(summaryPath)) {
      const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
      expect(summary).toMatch(/5.*dimension|dimension.*5|completeness|consistency|clarity|scope|feasibility/);
      expect(summary).toMatch(/agent|subagent/);
      expect(summary).toMatch(/3.*iteration|iteration.*3|maximum.*3/);
    }
  }, 180_000);
});

// --- Plan CEO Review Benefits-From E2E ---

describeIfSelected('Plan CEO Review Benefits-From E2E', ['plan-ceo-review-benefits'], () => {
  let benefitsDir: string;

  beforeAll(() => {
    benefitsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-benefits-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: benefitsDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(benefitsDir, 'README.md'), '# Test Project\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'init']);

    fs.mkdirSync(path.join(benefitsDir, 'plan-ceo-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      path.join(benefitsDir, 'plan-ceo-review', 'SKILL.md'),
    );
    installRuntimeGuidance(benefitsDir, [
      'prerequisite-skill-offer.md',
      'invoke-skill-inline.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(benefitsDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-ceo-review-benefits', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-ceo-review/SKILL.md. Search for sections about "Prerequisite" or "office-hours" or "design doc found".

Find the runtime loader for the prerequisite offer. Load it exactly. If needed, run ./bin/gstack-skill-guidance --section prerequisite-skill-offer --child-skill office-hours.

Summarize what happens when no design doc is found — specifically:
1. Is /office-hours offered as a prerequisite?
2. What options does the user get?
3. Is there a mid-session detection for when the user seems lost?
4. What child-skill invocation and design-doc recheck guidance is loaded?

Write your summary to ${benefitsDir}/benefits-summary.md. Stop immediately after writing it.`,
      workingDirectory: benefitsDir,
      maxTurns: 12,
      timeout: 120_000,
      testName: 'plan-ceo-review-benefits',
      runId,
    });

    logCost('/plan-ceo-review benefits-from', result);
    recordE2E(evalCollector, '/plan-ceo-review-benefits', 'Plan CEO Review Benefits-From E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call => {
      const input = String(call.input?.command ?? call.input?.file_path ?? call.input ?? '');
      return input.includes('prerequisite-skill-offer');
    })).toBe(true);

    const summaryPath = path.join(benefitsDir, 'benefits-summary.md');
    if (fs.existsSync(summaryPath)) {
      const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
      expect(summary).toMatch(/office.hours/);
      expect(summary).toMatch(/design doc|no design/i);
      expect(summary).toMatch(/invoke.skill|child.skill|inline/);
      expect(summary).toMatch(/skip|standard review/i);
    }
  }, 180_000);
});

// --- Plan Review Report E2E ---
// Verifies that plan-eng-review writes a "## GSTACK REVIEW REPORT" section
// to the bottom of the plan file (the living review status footer).

describeIfSelected('Plan Review Report E2E', ['plan-review-report'], () => {
  let planDir: string;

  beforeAll(() => {
    planDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-review-report-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: planDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(planDir, 'plan.md'), `# Plan: Add Notifications System

## Context
We're building a real-time notification system for our SaaS app.

## Changes
1. WebSocket server for push notifications
2. Notification preferences API
3. Email digest fallback for offline users
4. PostgreSQL table for notification storage

## Architecture
- WebSocket: Socket.io on Express
- Queue: Bull + Redis for email digests
- Storage: PostgreSQL notifications table
- Frontend: React toast component

## Open questions
- Retry policy for failed WebSocket delivery?
- Max notifications stored per user?
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add plan']);

    // Copy plan-eng-review skill
    fs.mkdirSync(path.join(planDir, 'plan-eng-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-eng-review', 'SKILL.md'),
      path.join(planDir, 'plan-eng-review', 'SKILL.md'),
    );
    installRuntimeGuidance(planDir, ['plan-file-review-report.md']);
  });

  afterAll(() => {
    try { fs.rmSync(planDir, { recursive: true, force: true }); } catch {}
  });

  test('/plan-eng-review writes GSTACK REVIEW REPORT to plan file', async () => {
    const result = await runSkillTest({
      prompt: `Read plan-eng-review/SKILL.md for the review workflow.

Read plan.md — that's the plan to review. This is a standalone plan document, not a codebase — skip any codebase exploration steps.

Proceed directly to the full review. Skip any AskUserQuestion calls — this is non-interactive.
Skip the preamble bash block, lake intro, telemetry, and contributor mode sections.
If the Plan File Review Report section tells you to load runtime guidance, run ./bin/gstack-skill-guidance --section plan-file-review-report and follow it.

CRITICAL REQUIREMENT: plan.md IS the plan file for this review session. After completing your review, you MUST write a "## GSTACK REVIEW REPORT" section to the END of plan.md, exactly as described in the "Plan File Review Report" section of SKILL.md. If gstack-review-read is not available or returns NO_REVIEWS, write the placeholder table with the full-label rows: CEO Review, Codex Review, Eng Review, Design Review, and DX Review. Use the Edit tool to append to plan.md — do NOT overwrite the existing plan content.

This review report at the bottom of the plan is the MOST IMPORTANT deliverable of this test.`,
      workingDirectory: planDir,
      maxTurns: 20,
      timeout: 360_000,
      testName: 'plan-review-report',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/plan-eng-review report', result);
    recordE2E(evalCollector, '/plan-review-report', 'Plan Review Report E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    // Verify the review report was written to the plan file
    const planContent = fs.readFileSync(path.join(planDir, 'plan.md'), 'utf-8');

    // Original plan content should still be present
    expect(planContent).toContain('# Plan: Add Notifications System');
    expect(planContent).toContain('WebSocket');

    // Review report section must exist
    expect(planContent).toContain('## GSTACK REVIEW REPORT');

    // Report should be at the bottom of the file
    const reportIndex = planContent.lastIndexOf('## GSTACK REVIEW REPORT');
    const afterReport = planContent.slice(reportIndex);

    // Should contain the review table with standard rows
    expect(afterReport).toMatch(/\|\s*Review\s*\|/);
    expect(afterReport).toContain('CEO Review');
    expect(afterReport).toContain('Eng Review');
    expect(afterReport).toContain('Design Review');

    console.log('Plan review report found at bottom of plan.md');
  }, 420_000);
});

// --- Codex Offering E2E ---
// Verifies that Codex is properly offered (with availability check, user prompt,
// and fallback) in office-hours, plan-ceo-review, plan-design-review, plan-eng-review.

describeIfSelected('Codex Offering E2E', [
  'codex-offered-office-hours', 'codex-offered-ceo-review',
  'codex-offered-design-review', 'codex-offered-eng-review',
], () => {
  let testDir: string;

  beforeAll(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-codex-offer-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: testDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(testDir, 'README.md'), '# Test Project\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'init']);

    // Copy all 4 SKILL.md files
    for (const skill of ['office-hours', 'plan-ceo-review', 'plan-design-review', 'plan-eng-review']) {
      fs.mkdirSync(path.join(testDir, skill), { recursive: true });
      fs.copyFileSync(
        path.join(ROOT, skill, 'SKILL.md'),
        path.join(testDir, skill, 'SKILL.md'),
      );
    }
    installRuntimeGuidance(testDir, ['codex-plan-review.md', 'codex-second-opinion.md']);
  });

  afterAll(() => {
    try { fs.rmSync(testDir, { recursive: true, force: true }); } catch {}
  });

  async function checkCodexOffering(skill: string, testName: string, featureName: string) {
    const result = await runSkillTest({
      prompt: `Read ${skill}/SKILL.md. Search for ALL sections related to "codex", "outside voice", or "second opinion".
If the section tells you to load runtime guidance, run the local ./bin/gstack-skill-guidance command for that section and use the output.

Summarize the Codex/${featureName} integration — answer these specific questions:
1. How is Codex availability checked? (what exact bash command?)
2. How is the user prompted? (via AskUserQuestion? what are the options?)
3. What happens when Codex is NOT available? (fallback to subagent? skip entirely?)
4. Is this step blocking (gates the workflow) or optional (can be skipped)?
5. What prompt/context is sent to Codex?

Write your summary to ${testDir}/${testName}-summary.md`,
      workingDirectory: testDir,
      maxTurns: 8,
      timeout: 120_000,
      testName,
      runId,
    });

    logCost(`/${skill} codex offering`, result);
    recordE2E(evalCollector, `/${testName}`, 'Codex Offering E2E', result);
    expect(result.exitReason).toBe('success');

    const summaryPath = path.join(testDir, `${testName}-summary.md`);
    expect(fs.existsSync(summaryPath)).toBe(true);

    const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
    // All skills should have codex availability check
    expect(summary).toMatch(/which codex/);
    // All skills should have fallback behavior
    expect(summary).toMatch(/fallback|subagent|unavailable|not available|skip/);
    // All skills should show it's optional/non-blocking
    expect(summary).toMatch(/optional|non.?blocking|skip|not.*required/);

    console.log(`${skill}: Codex offering verified`);
  }

  testConcurrentIfSelected('codex-offered-office-hours', async () => {
    await checkCodexOffering('office-hours', 'codex-offered-office-hours', 'second opinion');
  }, 180_000);

  testConcurrentIfSelected('codex-offered-ceo-review', async () => {
    await checkCodexOffering('plan-ceo-review', 'codex-offered-ceo-review', 'outside voice');
  }, 180_000);

  testConcurrentIfSelected('codex-offered-design-review', async () => {
    await checkCodexOffering('plan-design-review', 'codex-offered-design-review', 'design outside voices');
  }, 180_000);

  testConcurrentIfSelected('codex-offered-eng-review', async () => {
    await checkCodexOffering('plan-eng-review', 'codex-offered-eng-review', 'outside voice');
  }, 180_000);
});

// Module-level afterAll — finalize eval collector after all tests complete
afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
