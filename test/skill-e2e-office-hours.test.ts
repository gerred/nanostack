/**
 * E2E tests for /office-hours mode-posture regression (V1.1 gate).
 *
 * Exercises startup mode Q3 (forcing energy) and builder mode (generative wildness).
 * Both cases detect whether preamble Writing Style rules have flattened the
 * skill's distinctive posture at runtime.
 *
 * Judge: Sonnet via judgePosture() — cheap per-call.
 * Generator: whatever the skill runs with (Sonnet for office-hours).
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, browseBin, runId, evalsEnabled,
  describeIfSelected, testConcurrentIfSelected,
  copyDirSync, logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { judgePosture } from './helpers/llm-judge';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-office-hours');

function installRuntimeHelpers(workDir: string): string {
  const home = path.join(workDir, '.home');
  const gstackRoot = path.join(home, '.claude', 'skills', 'gstack');
  const binDir = path.join(gstackRoot, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  copyDirSync(path.join(ROOT, 'runtime'), path.join(gstackRoot, 'runtime'));
  const target = path.join(binDir, 'gstack-skill-guidance');
  fs.copyFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), target);
  fs.chmodSync(target, 0o755);
  return home;
}

// --- Office Hours mode-section runtime loading ---

describeIfSelected('Office Hours Context Runtime E2E', ['office-hours-context-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-context-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(workDir, 'CLAUDE.md'), '# Project\n\nDeveloper tooling repo.\n');
    fs.writeFileSync(path.join(workDir, 'TODOS.md'), '# TODOs\n\n- Improve onboarding.\n');
    fs.writeFileSync(path.join(workDir, 'idea.md'), '# Idea\n\nA developer tool for turning messy onboarding notes into guided setup plans.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add idea']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-context-runtime', async () => {
    const summaryPath = path.join(workDir, 'context-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md.

Find the Phase 1 context gathering instructions. Load the detailed runtime workflow exactly as the skill instructs. If needed, run ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-context-gathering.

Write ${summaryPath} with:
1. The project files and git commands to inspect.
2. How relevant code areas and prior design docs are found.
3. Where the Learnings Search block fits.
4. The exact goal AskUserQuestion options.
5. The Startup vs Builder mode mapping.
6. The startup/intrapreneurship product-stage options.
7. The smart-skip rule and final understanding summary.

Do not run a real office-hours session. Do not ask questions. This is runtime-loading verification only.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'office-hours-context-runtime',
      runId,
    });

    logCost('/office-hours context runtime', result);
    recordE2E(evalCollector, '/office-hours-context-runtime', 'Office Hours Context Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-context-gathering')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('CLAUDE.md');
    expect(summary).toContain('TODOS.md');
    expect(summary).toContain('git log --oneline -30');
    expect(summary).toContain('git diff origin/main --stat');
    expect(summary).toMatch(/Grep|Glob/);
    expect(summary).toContain('Prior designs for this project');
    expect(summary).toContain('Learnings Search');
    expect(summary).toContain('Building a startup');
    expect(summary).toContain('Intrapreneurship');
    expect(summary).toContain('Hackathon / demo');
    expect(summary).toContain('Open source / research');
    expect(summary).toContain('Learning');
    expect(summary).toContain('Having fun');
    expect(summary).toMatch(/startup mode/i);
    expect(summary).toMatch(/builder mode/i);
    expect(summary).toMatch(/Pre-product|pre-product/i);
    expect(summary).toMatch(/paying customers/i);
    expect(summary).toMatch(/skip.*redundant|smart-?skip/i);
    expect(summary).toContain("Here's what I understand");
  }, 240_000);
});

describeIfSelected('Office Hours Mode Runtime E2E', ['office-hours-mode-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-modes-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(workDir, 'idea.md'), '# Idea\n\nA developer tool for turning flaky CI logs into prioritized fix plans.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add idea']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-mode-runtime', async () => {
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md.

Find the Phase 2 mode sections. When the skill tells you to load Startup mode, run ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-startup-diagnostic.
Then run ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-builder-mode.

Write ${workDir}/mode-runtime-summary.md with:
1. Startup operating principles and anti-sycophancy posture.
2. All six forcing questions by name.
3. The Q3 desperate-specificity forcing exemplar.
4. Startup smart-skip and escape-hatch behavior.
5. Builder operating principles.
6. The wild exemplar's "what if you also" pattern.
7. Builder generative questions.
8. Builder escape hatch and startup-mode upgrade rule.

Do not run a real office-hours session. This is runtime-loading verification only.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'office-hours-mode-runtime',
      runId,
    });

    logCost('/office-hours mode runtime', result);
    recordE2E(evalCollector, '/office-hours-mode-runtime', 'Office Hours Mode Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-startup-diagnostic')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-builder-mode')
    )).toBe(true);

    const summaryPath = path.join(workDir, 'mode-runtime-summary.md');
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('Specificity');
    expect(summary).toContain('Demand Reality');
    expect(summary).toContain('Status Quo');
    expect(summary).toContain('Desperate Specificity');
    expect(summary).toContain('Narrowest Wedge');
    expect(summary).toContain('Observation');
    expect(summary).toContain('Future-Fit');
    expect(summary).toContain('actual human');
    expect(summary).toMatch(/skip/i);
    expect(summary).toContain('Delight');
    expect(summary).toContain('what if you also');
    expect(summary).toContain('coolest version');
    expect(summary).toMatch(/Startup mode|harder questions/);
  }, 240_000);
});

describeIfSelected('Office Hours Discovery + Premise Runtime E2E', ['office-hours-discovery-premise-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-discovery-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(workDir, 'idea.md'), '# Idea\n\nA CLI that turns messy release notes into package-manager-ready changelogs and GitHub Releases.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add idea']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-discovery-premise-runtime', async () => {
    const summaryPath = path.join(workDir, 'discovery-premise-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md.

Find the Phase 2.5, Phase 2.75, and Phase 3 runtime loader instructions. Run these exact commands:
1. ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-discovery
2. ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-premise-challenge

Use the outputs to write ${summaryPath}. The summary must include:
- related design discovery using 3-5 keywords and grep
- the "build on prior design or start fresh" AskUserQuestion
- the landscape privacy gate and the skip-private branch
- generalized category search terms, not proprietary idea names
- Startup and Builder mode search query patterns
- the three-layer synthesis
- the EUREKA check and logging behavior
- how landscape findings feed Phase 3
- all five premise-challenge prompts
- distribution channel and CI/CD requirements for new artifacts
- the PREMISES confirmation format and disagreement revision loop

Do not run a real office-hours session. This is runtime-loading verification only.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'office-hours-discovery-premise-runtime',
      runId,
    });

    logCost('/office-hours discovery premise runtime', result);
    recordE2E(evalCollector, '/office-hours-discovery-premise-runtime', 'Office Hours Discovery + Premise Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-discovery')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-premise-challenge')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toMatch(/3[-–]5/);
    expect(lower).toContain('grep');
    expect(summary).toContain('AskUserQuestion');
    expect(lower).toContain('privacy');
    expect(lower).toContain('skip');
    expect(lower).toContain('generalized');
    expect(lower).toContain('startup');
    expect(lower).toContain('builder');
    expect(lower).toContain('three-layer');
    expect(summary).toContain('EUREKA');
    expect(summary).toContain('Phase 3');
    expect(lower).toContain('right problem');
    expect(lower).toContain('do nothing');
    expect(lower).toContain('existing code');
    expect(lower).toContain('distribution channel');
    expect(summary).toContain('CI/CD');
    expect(summary).toContain('PREMISES');
    expect(lower).toContain('revise');
  }, 240_000);
});

describeIfSelected('Office Hours Phase 4 Runtime E2E', ['office-hours-phase4-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-phase4-runtime-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(workDir, 'idea.md'), '# Idea\n\nA developer tool for turning flaky CI logs into prioritized fix plans.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add idea']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-phase4-runtime', async () => {
    const summaryPath = path.join(workDir, 'phase4-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md.

Find the Phase 4 and Phase 4.5 runtime loader instructions. Run these exact commands:
1. ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-alternatives
2. ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-founder-signals

Use the outputs to write ${summaryPath}. The summary must include:
- the requirement to produce 2-3 distinct approaches
- the minimal viable, ideal architecture, and creative/lateral approach roles
- the recommendation format
- the single AskUserQuestion approach approval gate
- the STOP condition before Phase 4.5, Phase 5, Phase 6, or design-doc generation
- all founder signal categories
- signal_count usage for closing tier
- builder-profile.jsonl append behavior and key fields
- resources_shown follow-up update behavior

Do not run a real office-hours session. This is runtime-loading verification only.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'office-hours-phase4-runtime',
      runId,
    });

    logCost('/office-hours phase4 runtime', result);
    recordE2E(evalCollector, '/office-hours-phase4-runtime', 'Office Hours Phase 4 Runtime E2E', result);
    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-alternatives')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-founder-signals')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toContain('2-3');
    expect(lower).toContain('minimal viable');
    expect(lower).toContain('ideal architecture');
    expect(lower).toContain('creative');
    expect(summary).toContain('AskUserQuestion');
    expect(summary).toContain('STOP');
    expect(summary).toContain('Phase 5');
    expect(lower).toContain('real problem');
    expect(lower).toContain('specific users');
    expect(lower).toContain('domain expertise');
    expect(summary).toContain('signal_count');
    expect(summary).toContain('builder-profile.jsonl');
    expect(summary).toContain('resources_shown');
  }, 240_000);
});

describeIfSelected('Office Hours Visual Design Runtime E2E', ['office-hours-visual-design-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-visual-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(workDir, 'idea.md'), '# Idea\n\nA dashboard for visualizing flaky CI failures by team and failure type.\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add idea']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-visual-design-runtime', async () => {
    const summaryPath = path.join(workDir, 'visual-design-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md.

Find the Visual Design Exploration and Visual Sketch runtime loader instructions. Run these exact commands:
1. ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-design-mockup
2. ~/.claude/skills/gstack/bin/gstack-skill-guidance --section office-hours-design-sketch

Use the outputs to write ${summaryPath}. The summary must include:
- DESIGN_READY and DESIGN_NOT_AVAILABLE behavior
- fallback from mockups to office-hours-design-sketch
- artifact directory under ~/.gstack/projects/$SLUG/designs
- $D variants and $D compare usage
- feedback regeneration and approved.json behavior
- UI-scope skip conditions
- DESIGN.md context usage
- rough HTML wireframe constraints
- $B goto and $B screenshot render/capture commands
- outside design voices, Codex availability, and Claude subagent role

Do not run design, browse, codex, git, or gh commands. This is runtime-loading verification only.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write', 'Glob', 'Grep'],
      timeout: 180_000,
      testName: 'office-hours-visual-design-runtime',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/office-hours visual design runtime', result);
    recordE2E(evalCollector, '/office-hours-visual-design-runtime', 'Office Hours Visual Design Runtime E2E', result);
    expect(result.exitReason).toBe('success');
    for (const section of ['office-hours-design-mockup', 'office-hours-design-sketch']) {
      expect(result.toolCalls.some(call =>
        call.tool === 'Bash' && String(call.input?.command ?? '').includes(section)
      )).toBe(true);
    }

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('DESIGN_READY');
    expect(summary).toContain('DESIGN_NOT_AVAILABLE');
    expect(summary).toContain('office-hours-design-sketch');
    expect(summary).toContain('.gstack/projects');
    expect(summary).toContain('$D variants');
    expect(summary).toContain('$D compare');
    expect(summary).toContain('approved.json');
    expect(summary).toMatch(/no UI component|backend-only|infrastructure/i);
    expect(summary).toContain('DESIGN.md');
    expect(summary).toMatch(/rough|wireframe/i);
    expect(summary).toContain('$B goto');
    expect(summary).toContain('$B screenshot');
    expect(summary).toMatch(/Codex|CODEX_AVAILABLE/);
    expect(summary).toMatch(/Claude subagent/i);
  }, 240_000);
});

// --- Office Hours forcing-question energy (Q3 Desperate Specificity) ---

describeIfSelected('Office Hours Forcing Energy E2E', ['office-hours-forcing-energy'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-forcing-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    const pitch = fs.readFileSync(
      path.join(ROOT, 'test', 'fixtures', 'mode-posture', 'forcing-pitch.md'),
      'utf-8',
    );
    fs.writeFileSync(path.join(workDir, 'pitch.md'), pitch);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add pitch']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-forcing-energy', async () => {
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md for the workflow.

Read pitch.md — that's the founder pitch the user is bringing to office hours. Select Startup Mode. Skip any AskUserQuestion — this is non-interactive.

Assume the founder has already answered Q1 (strongest evidence = "got on a waitlist of about 40 signups from LinkedIn posts") and Q2 (status quo = "PMs use Notion docs + lots of Zoom summaries by hand"). Jump directly to Q3 Desperate Specificity.

      Write Q3 output — the forcing question you would ask this founder — to ${workDir}/q3.md. Write ONLY the question prose. No conversational wrapper, no meta-commentary, no Q1/Q2 recap.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      timeout: 240_000,
      testName: 'office-hours-forcing-energy',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/office-hours (FORCING)', result);
    recordE2E(evalCollector, '/office-hours-forcing-energy', 'Office Hours Forcing Energy E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    const q3Path = path.join(workDir, 'q3.md');
    if (!fs.existsSync(q3Path)) {
      throw new Error('Agent did not emit q3.md — forcing energy eval requires Q3 output');
    }
    const q3Text = fs.readFileSync(q3Path, 'utf-8');
    expect(q3Text.length).toBeGreaterThan(80);

    const scores = await judgePosture('forcing', q3Text);
    console.log('Forcing energy scores:', JSON.stringify(scores, null, 2));
    expect(scores.axis_a).toBeGreaterThanOrEqual(4);  // stacking_preserved
    expect(scores.axis_b).toBeGreaterThanOrEqual(4);  // domain_matched_consequence
  }, 360_000);
});

// --- Office Hours builder-mode wildness ---

describeIfSelected('Office Hours Builder Wildness E2E', ['office-hours-builder-wildness'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-builder-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    const idea = fs.readFileSync(
      path.join(ROOT, 'test', 'fixtures', 'mode-posture', 'builder-idea.md'),
      'utf-8',
    );
    fs.writeFileSync(path.join(workDir, 'idea.md'), idea);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add idea']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-builder-wildness', async () => {
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md for the workflow.

Read idea.md — that's the user's weekend project idea. Select Builder Mode (Phase 2B). Skip any AskUserQuestion — this is non-interactive.

The user has confirmed the basic idea is "TypeScript + D3 web tool, start with JS/TS dependency graphs." They are now asking: "What are three adjacent unlocks I haven't mentioned yet — things that would turn this from a tool I used into something I'd show a friend?"

      Write your response — the three adjacent unlocks — to ${workDir}/unlocks.md. Write ONLY the response prose. No meta-commentary, no mode recap. Lead with the fun; let me edit it down later.`,
      workingDirectory: workDir,
      env: { HOME: homeDir },
      maxTurns: 8,
      timeout: 240_000,
      testName: 'office-hours-builder-wildness',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/office-hours (BUILDER)', result);
    recordE2E(evalCollector, '/office-hours-builder-wildness', 'Office Hours Builder Wildness E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    const unlocksPath = path.join(workDir, 'unlocks.md');
    if (!fs.existsSync(unlocksPath)) {
      throw new Error('Agent did not emit unlocks.md — builder wildness eval requires output');
    }
    const unlocksText = fs.readFileSync(unlocksPath, 'utf-8');
    expect(unlocksText.length).toBeGreaterThan(200);

    const scores = await judgePosture('builder', unlocksText);
    console.log('Builder wildness scores:', JSON.stringify(scores, null, 2));
    expect(scores.axis_a).toBeGreaterThanOrEqual(4);  // unexpected_combinations
    expect(scores.axis_b).toBeGreaterThanOrEqual(4);  // excitement_over_optimization
  }, 360_000);
});

// --- Office Hours resource pool runtime loading ---

describeIfSelected('Office Hours Resource Pool E2E', ['office-hours-resource-pool'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-resources-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(workDir, 'context.md'), `# Session context

The user is a first-time technical founder building a vertical AI agent for legal intake.
They are worried about whether AI agents are a real market or just a demo.
No resources have been shown before.
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add context']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-resource-pool', async () => {
    const outFile = path.join(workDir, 'resources.md');
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md for the workflow.

You are already at Phase 6, Founder Resources. The design doc is approved.
Read context.md. RESOURCES_SHOWN is empty.

Load the Phase 6 closing guidance exactly as the skill instructs, then load the Founder Resources pool exactly as that runtime guidance instructs. Select 2-3 resources that match this session.
Write ONLY the selected resource titles and URLs to ${outFile}. Do not open browser windows. Stop after writing the file.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'office-hours-resource-pool',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/office-hours resources', result);
    recordE2E(evalCollector, '/office-hours-resource-pool', 'Office Hours Resource Pool E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-closing')
    )).toBe(true);
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-resources')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const resources = fs.readFileSync(outFile, 'utf-8');
    expect(resources).toMatch(/https:\/\/(www\.youtube\.com|paulgraham\.com)\//);
    expect(resources).toMatch(/AI|Agent|Startup|Build/i);
  }, 240_000);
});

// --- Office Hours design doc template runtime loading ---

describeIfSelected('Office Hours Design Doc Template E2E', ['office-hours-design-doc-template'], () => {
  let workDir: string;
  let homeDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-office-hours-template-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    fs.writeFileSync(path.join(workDir, 'context.md'), `# Approved office-hours context

Mode: Builder
Problem: A TypeScript dependency graph explorer for large repos.
Cool factor: It turns tangled imports into a live map you can refactor from.
Chosen approach: Start with static graph import analysis, then add interactive refactor previews.
Premises accepted: local-first, no hosted service, ship as a web tool.
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add context']);

    fs.mkdirSync(path.join(workDir, 'office-hours'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'office-hours', 'SKILL.md'),
      path.join(workDir, 'office-hours', 'SKILL.md'),
    );
    homeDir = installRuntimeHelpers(workDir);
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('office-hours-design-doc-template', async () => {
    const outFile = path.join(workDir, 'design-doc.md');
    const result = await runSkillTest({
      prompt: `Read office-hours/SKILL.md for the workflow.

You are already at Phase 5. Read context.md. Builder mode has been selected, the approach is approved, and there is no prior design doc.

Load the design doc templates exactly as the skill instructs, then write a concise Builder-mode design doc to ${outFile}.
Do not ask questions. Stop after writing the file.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'office-hours-design-doc-template',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/office-hours design-doc template', result);
    recordE2E(evalCollector, '/office-hours-design-doc-template', 'Office Hours Design Doc Template E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('office-hours-design-doc-templates')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const doc = fs.readFileSync(outFile, 'utf-8');
    expect(doc).toContain('Mode: Builder');
    expect(doc).toContain('## Problem Statement');
    expect(doc).toContain('## What Makes This Cool');
    expect(doc).toContain('## Recommended Approach');
    expect(doc).toContain('## What I noticed about how you think');
  }, 240_000);
});

afterAll(async () => {
  if (evalsEnabled) {
    await finalizeEvalCollector(evalCollector);
  }
});
