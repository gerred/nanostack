import { describe, expect, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId, describeIfSelected, testConcurrentIfSelected,
  logCost, recordE2E, createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const evalCollector = createEvalCollector('e2e-autoplan-runtime');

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

describeIfSelected('Autoplan Intake Runtime E2E', ['autoplan-intake-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('autoplan-intake-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-autoplan-intake-'));
    fs.mkdirSync(path.join(workDir, 'autoplan'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'autoplan', 'SKILL.md'),
      path.join(workDir, 'autoplan', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['autoplan-intake-preflight.md']);

    const outFile = path.join(workDir, 'autoplan-intake-summary.md');
    const result = await runSkillTest({
      prompt: `Read autoplan/SKILL.md for the /autoplan workflow.

Find the Phase 0 intake / restore point and Codex auth preflight area. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section autoplan-intake-preflight.

Write ${outFile} with:
1. How the restore point is created and linked into the plan.
2. The context reads and latest-design-doc lookup.
3. The UI scope and DX scope detection rules.
4. Which review skill files are loaded, including conditional design and DX loading.
5. The section skip list used when following loaded skills.
6. The Codex auth/version preflight, CODEX_AVAILABLE handling, and degradation-matrix behavior.

Stop after writing the summary. Do not run /autoplan, do not modify any plan file, and do not invoke Codex.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'autoplan-intake-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/autoplan intake runtime', result);
    recordE2E(evalCollector, '/autoplan-intake-runtime', 'Autoplan Intake Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call => {
      const input = String(call.input?.command ?? call.input?.file_path ?? call.input ?? '');
      return input.includes('autoplan-intake-preflight');
    })).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('/autoplan Restore Point');
    expect(summary).toContain('Original Plan State');
    expect(summary).toContain('/autoplan restore point');
    expect(summary).toContain('CLAUDE.md');
    expect(summary).toContain('TODOS.md');
    expect(summary).toMatch(/design doc/i);
    expect(summary).toContain('UI scope');
    expect(summary).toContain('DX scope');
    expect(summary).toContain('plan-ceo-review/SKILL.md');
    expect(summary).toContain('plan-eng-review/SKILL.md');
    expect(summary).toContain('plan-design-review/SKILL.md');
    expect(summary).toContain('plan-devex-review/SKILL.md');
    expect(summary).toMatch(/section skip list/i);
    expect(summary).toContain('gstack-codex-probe');
    expect(summary).toContain('_CODEX_AVAILABLE');
    expect(summary).toContain('codex-unavailable');
    expect(summary).toMatch(/degradation/i);
  }, 240_000);
});

describeIfSelected('Autoplan Runtime E2E', ['autoplan-final-gate-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('autoplan-final-gate-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-autoplan-final-gate-'));
    fs.mkdirSync(path.join(workDir, 'autoplan'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'autoplan', 'SKILL.md'),
      path.join(workDir, 'autoplan', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['autoplan-review-phases.md', 'autoplan-final-gate.md']);

    const outFile = path.join(workDir, 'autoplan-final-gate-summary.md');
    const result = await runSkillTest({
      prompt: `Read autoplan/SKILL.md for the /autoplan workflow.

Find the Pre-Gate Verification / Phase 4 final approval gate area. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section autoplan-final-gate.

Write ${outFile} with:
1. The pre-gate verification requirements for CEO, design, eng, DX, cross-phase themes, and the audit trail.
2. The required final-gate sections, including user challenges, taste choices, review scores, cross-phase themes, and deferred TODOs.
3. The cognitive-load rules for hiding or grouping challenge/taste sections.
4. Every AskUserQuestion option and the option handling behavior.
5. Which review-log entries are written on approval, including conditional design/DX logs and autoplan-voices logs.
6. The allowed SOURCE values for dual-voice logs and the final suggested next step.

Stop after writing the summary. Do not run /autoplan, do not modify any plan file, and do not write review logs.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'autoplan-final-gate-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/autoplan final gate runtime', result);
    recordE2E(evalCollector, '/autoplan-final-gate-runtime', 'Autoplan Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('autoplan-final-gate')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Pre-Gate');
    expect(summary).toContain('CEO');
    expect(summary).toContain('Architecture ASCII diagram');
    expect(summary).toContain('Decision Audit Trail');
    expect(summary).toContain('Final Approval Gate');
    expect(summary).toMatch(/Required Final-Gate(?: Message)? Sections/);
    expect(summary).toContain('User Challenges');
    expect(summary).toContain('Your Choices');
    expect(summary).toContain('Approve as-is');
    expect(summary).toContain('Approve with user challenge responses');
    expect(summary).toContain('plan-ceo-review');
    expect(summary).toContain('plan-eng-review');
    expect(summary).toContain('plan-design-review');
    expect(summary).toContain('plan-devex-review');
    expect(summary).toContain('autoplan-voices');
    expect(summary).toMatch(/codex\+subagent/);
    expect(summary).toContain('/ship');
  }, 240_000);
});

describeIfSelected('Autoplan Review Phases Runtime E2E', ['autoplan-review-phases-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('autoplan-review-phases-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-autoplan-review-phases-'));
    fs.mkdirSync(path.join(workDir, 'autoplan'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'autoplan', 'SKILL.md'),
      path.join(workDir, 'autoplan', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['autoplan-review-phases.md', 'autoplan-final-gate.md']);

    const outFile = path.join(workDir, 'autoplan-review-phases-summary.md');
    const result = await runSkillTest({
      prompt: `Read autoplan/SKILL.md for the /autoplan workflow.

Find the Phase 1-3.5 runtime loader. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section autoplan-review-phases.

Write ${outFile} with:
1. The required phase sequence and skip conditions.
2. The CEO, design, eng, and DX dual-voice requirements, including Claude subagent and Codex order/context rules.
3. The degradation behavior when Codex or the subagent is unavailable.
4. The consensus table requirements for CEO, eng, and DX.
5. The mandatory outputs for CEO, eng, and DX, including architecture ASCII diagram, test plan artifact, developer journey map, DX Scorecard, and TODO updates.
6. The classification rules for TASTE DECISION and USER CHALLENGE.

Stop after writing the summary. Do not run /autoplan, do not modify any plan file, and do not write review logs.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'autoplan-review-phases-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/autoplan review phases runtime', result);
    recordE2E(evalCollector, '/autoplan-review-phases-runtime', 'Autoplan Review Phases Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('autoplan-review-phases')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('CEO');
    expect(summary).toContain('Design');
    expect(summary).toContain('Eng');
    expect(summary).toContain('DX');
    expect(lower).toContain('claude subagent');
    expect(summary).toContain('Codex');
    expect(lower).toContain('degradation');
    expect(lower).toContain('consensus');
    expect(lower).toContain('architecture ascii');
    expect(lower).toContain('test plan artifact');
    expect(lower).toContain('developer journey map');
    expect(lower).toContain('dx scorecard');
    expect(summary).toContain('TASTE DECISION');
    expect(summary).toContain('USER CHALLENGE');
  }, 240_000);
});

afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
