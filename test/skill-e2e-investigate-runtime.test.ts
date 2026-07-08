import { expect, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId, describeIfSelected, testConcurrentIfSelected,
  logCost, recordE2E, createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const evalCollector = createEvalCollector('e2e-investigate-runtime');

function installRuntimeGuidance(workDir: string): string {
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
    fs.copyFileSync(
      path.join(ROOT, 'runtime', 'investigate-workflow.md'),
      path.join(root, 'runtime', 'investigate-workflow.md'),
    );
  }

  return home;
}

describeIfSelected('Investigate Runtime E2E', ['investigate-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('investigate-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-investigate-runtime-'));
    fs.mkdirSync(path.join(workDir, 'investigate'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'investigate', 'SKILL.md'),
      path.join(workDir, 'investigate', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir);

    const outFile = path.join(workDir, 'investigate-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read investigate/SKILL.md for the /investigate workflow.

Find the runtime loader for the detailed debugging workflow. Load it exactly as the skill instructs. If needed, run ./bin/gstack-skill-guidance --section investigate-workflow.

Write ${outFile} with:
1. The Iron Law and Phase 1 evidence-gathering steps.
2. How the Root cause hypothesis and hypothesis-specific learnings refresh work.
3. The Scope Lock behavior and freeze state write.
4. The Pattern Analysis table categories and sanitized WebSearch rule.
5. The Hypothesis Testing flow, including the 3-strike AskUserQuestion.
6. The Implementation requirements: root-cause fix, minimal diff, regression test, >5 file blast-radius question.
7. The Verification & DEBUG REPORT format, DONE/DONE_WITH_CONCERNS/BLOCKED statuses, and learning-log command.

Stop after writing the summary. Do not debug a real issue and do not edit any source files.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'investigate-runtime',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/investigate runtime', result);
    recordE2E(evalCollector, '/investigate-runtime', 'Investigate Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call => {
      const input = String(call.input?.command ?? call.input?.file_path ?? call.input ?? '');
      return input.includes('investigate-workflow');
    })).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Iron Law');
    expect(summary).toContain('Root cause hypothesis');
    expect(summary).toContain('gstack-learnings-search');
    expect(summary).toContain('freeze-dir.txt');
    expect(summary).toContain('Pattern Analysis');
    expect(summary).toMatch(/sanitize|sanitized/i);
    expect(summary).toMatch(/3[- ]strike/i);
    expect(summary).toContain('AskUserQuestion');
    expect(summary).toMatch(/regression test/i);
    expect(summary).toContain('DEBUG REPORT');
    expect(summary).toContain('DONE_WITH_CONCERNS');
    expect(summary).toContain('BLOCKED');
    expect(summary).toContain('gstack-learnings-log');
  }, 240_000);
});

afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
