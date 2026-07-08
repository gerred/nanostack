import { describe, expect, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId, describeIfSelected, testConcurrentIfSelected,
  logCost, recordE2E, createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const evalCollector = createEvalCollector('e2e-devex-review');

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

describeIfSelected('DevEx Review Audit Runtime E2E', ['devex-review-audit-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('devex-review-audit-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-devex-review-'));
    fs.mkdirSync(path.join(workDir, 'devex-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'devex-review', 'SKILL.md'),
      path.join(workDir, 'devex-review', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['devex-review-audit-workflow.md']);

    const outFile = path.join(workDir, 'devex-review-audit-summary.md');
    const result = await runSkillTest({
      prompt: `Read devex-review/SKILL.md.

Find the runtime loader instructions for the live DevEx audit workflow. Run this exact command:
./bin/gstack-skill-guidance --section devex-review-audit-workflow

Use that output to write ${outFile}. The summary must include:
1. Scope limits, target discovery, and boomerang baseline lookup.
2. The Getting Started audit and TTHW measurement.
3. The API/CLI/SDK, error message, documentation, upgrade path, developer environment, community, and DX measurement audit dimensions.
4. The evidence methods TESTED, PARTIAL, and INFERRED.
5. The dx-hall-of-fame pass calibration rule.
6. The DX LIVE AUDIT scorecard.
7. The PLAN vs REALITY boomerang comparison and the more-than-2-points alert rule.
8. The review-log schema, next steps, and formatting rules.

Do not browse the web. Do not run the full DevEx review. This is runtime-loading verification only.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'devex-review-audit-runtime',
      runId,
      env: { HOME: homeDir },
    });

    logCost('/devex-review audit runtime', result);
    recordE2E(evalCollector, '/devex-review-audit-runtime', 'DevEx Review Audit Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });

    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('devex-review-audit-workflow')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('Target Discovery');
    expect(summary).toContain('gstack-review-read');
    expect(summary).toContain('Getting Started');
    expect(summary).toContain('TTHW');
    expect(summary).toContain('API/CLI/SDK');
    expect(summary).toContain('Error Message');
    expect(summary).toContain('Documentation');
    expect(summary).toContain('Upgrade Path');
    expect(summary).toContain('Developer Environment');
    expect(summary).toContain('Community');
    expect(summary).toContain('DX Measurement');
    expect(summary).toContain('TESTED');
    expect(summary).toContain('PARTIAL');
    expect(summary).toContain('INFERRED');
    expect(summary).toContain('dx-hall-of-fame');
    expect(summary).toContain('DX LIVE AUDIT');
    expect(summary).toContain('PLAN vs REALITY');
    expect(lower).toContain('more than 2');
    expect(summary).toContain('gstack-review-log');
    expect(summary).toContain('/devex-review');
  }, 240_000);
});

afterAll(() => {
  finalizeEvalCollector(evalCollector);
});
