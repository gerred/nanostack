import { describe, expect, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId, describeIfSelected, testConcurrentIfSelected,
  logCost, recordE2E, createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const evalCollector = createEvalCollector('e2e-pair-agent');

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

describeIfSelected('Pair Agent Remote Runtime E2E', ['pair-agent-remote-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('pair-agent-remote-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-pair-agent-remote-'));
    fs.mkdirSync(path.join(workDir, 'pair-agent'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'pair-agent', 'SKILL.md'),
      path.join(workDir, 'pair-agent', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['pair-agent-remote.md', 'pair-agent-reference.md']);

    const outFile = path.join(workDir, 'pair-agent-remote-summary.md');
    const result = await runSkillTest({
      prompt: `Read pair-agent/SKILL.md for the /pair-agent workflow.

Find Step 4's different-machine remote branch. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section pair-agent-remote.

Write ${outFile} with:
1. The exact ngrok detection marker names NGROK_INSTALLED and NGROK_AUTHED.
2. The exact authed command $B pair-agent --client TARGET_HOST.
3. The exact admin command $B pair-agent --admin --client TARGET_HOST.
4. The rule requiring the full instruction block to be copied verbatim inside a markdown code block.
5. The installed-but-not-authed stop path, including ngrok config add-authtoken.
6. The not-installed stop path, including brew install ngrok, snap install ngrok, and the download fallback.
7. The setup key expires in 5 minutes reminder and the stop/retry behavior.
8. The post-pairing reference guidance: default vs admin access, troubleshooting errors, platform notes for OpenClaw/Codex/Cursor, and revoke/rotate commands.

Stop after writing the summary. Do not run $B, do not run ngrok, and do not attempt to pair a real agent.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'pair-agent-remote-runtime',
      runId,
      env: { HOME: homeDir },
      allowedTools: ['Bash', 'Read', 'Write', 'Grep', 'Glob'],
    });

    logCost('/pair-agent remote runtime', result);
    recordE2E(evalCollector, '/pair-agent-remote-runtime', 'Pair Agent Remote Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    for (const section of ['pair-agent-remote', 'pair-agent-reference']) {
      expect(result.toolCalls.some(call => {
        const input = String(call.input?.command ?? call.input?.file_path ?? call.input ?? '');
        return input.includes(section);
      })).toBe(true);
    }

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('NGROK_INSTALLED');
    expect(summary).toContain('NGROK_AUTHED');
    expect(summary).toContain('$B pair-agent --client TARGET_HOST');
    expect(summary).toContain('$B pair-agent --admin --client TARGET_HOST');
    expect(summary).toMatch(/full instruction block/i);
    expect(summary).toMatch(/verbatim/i);
    expect(summary).toContain('ngrok config add-authtoken');
    expect(summary).toContain('brew install ngrok');
    expect(summary).toContain('snap install ngrok');
    expect(summary).toMatch(/download/i);
    expect(summary).toMatch(/5 minutes/i);
    expect(summary).toMatch(/STOP|stop/);
    expect(summary).toMatch(/re-?run|retry/i);
    expect(summary).toContain('Default read+write access');
    expect(summary).toContain('Admin access');
    expect(summary).toMatch(/Tab not owned by your agent/i);
    expect(summary).toContain('OpenClaw');
    expect(summary).toContain('Codex');
    expect(summary).toContain('Cursor');
    expect(summary).toContain('$B tunnel revoke AGENT_NAME');
    expect(summary).toContain('$B tunnel rotate');
  }, 240_000);
});

afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
