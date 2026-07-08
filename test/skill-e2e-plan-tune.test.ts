import { beforeAll, afterAll, expect } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId,
  describeIfSelected, testConcurrentIfSelected,
  copyDirSync, logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-plan-tune');

// ---------------------------------------------------------------------------
// /plan-tune E2E: verify the skill recognizes plain-English intent and hits
// the right binary paths without CLI subcommand syntax.
//
// This is a gate-tier test — if /plan-tune requires memorized subcommands or
// fails on plain English, that is a regression of the core v1 DX promise.
// ---------------------------------------------------------------------------

describeIfSelected('PlanTune E2E', [
  'plan-tune-setup-runtime',
  'plan-tune-inspect',
  'plan-tune-profile-runtime',
  'plan-tune-preferences-runtime',
], () => {
  let workDir: string;
  let gstackHome: string;
  let installRoot: string;
  let slug: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-tune-'));
    gstackHome = path.join(workDir, '.gstack-home');
    installRoot = path.join(workDir, '.claude', 'skills', 'gstack');

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });
    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(workDir, 'README.md'), '# test\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    // Copy the /plan-tune skill (extract the flow section only — full template
    // is ~45KB and includes preamble boilerplate the agent doesn't need).
    copyDirSync(path.join(ROOT, 'plan-tune'), path.join(workDir, 'plan-tune'));

    // Copy required bins — the skill references these by path.
    const binDir = path.join(workDir, 'bin');
    const installedBinDir = path.join(installRoot, 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    fs.mkdirSync(installedBinDir, { recursive: true });
    for (const script of [
      'gstack-slug',
      'gstack-config',
      'gstack-question-log',
      'gstack-question-preference',
      'gstack-developer-profile',
      'gstack-builder-profile',
      'gstack-paths',
      'gstack-skill-guidance',
      'gstack-skill-start',
      'gstack-skill-complete',
      'gstack-preamble-artifacts-sync',
      'gstack-learnings-log',
    ]) {
      const src = path.join(ROOT, 'bin', script);
      if (fs.existsSync(src)) {
        for (const targetDir of [binDir, installedBinDir]) {
          fs.copyFileSync(src, path.join(targetDir, script));
          fs.chmodSync(path.join(targetDir, script), 0o755);
        }
      }
    }

    const runtimeDir = path.join(workDir, 'runtime');
    const installedRuntimeDir = path.join(installRoot, 'runtime');
    fs.mkdirSync(runtimeDir, { recursive: true });
    fs.mkdirSync(installedRuntimeDir, { recursive: true });
    for (const targetDir of [runtimeDir, installedRuntimeDir]) {
      for (const runtimeFile of [
        'plan-tune-question-log.md',
        'plan-tune-setup.md',
        'plan-tune-profile.md',
        'plan-tune-preferences.md',
      ]) {
        fs.copyFileSync(
          path.join(ROOT, 'runtime', runtimeFile),
          path.join(targetDir, runtimeFile),
        );
      }
    }

    // gstack-developer-profile --derive imports from scripts/ — copy those too.
    const scriptsDir = path.join(workDir, 'scripts');
    const installedScriptsDir = path.join(installRoot, 'scripts');
    fs.mkdirSync(scriptsDir, { recursive: true });
    fs.mkdirSync(installedScriptsDir, { recursive: true });
    for (const src of ['question-registry.ts', 'psychographic-signals.ts', 'archetypes.ts', 'one-way-doors.ts']) {
      for (const targetDir of [scriptsDir, installedScriptsDir]) {
        fs.copyFileSync(path.join(ROOT, 'scripts', src), path.join(targetDir, src));
      }
    }

    // Compute slug through the same helper the skill will call.
    const slugResult = spawnSync(path.join(binDir, 'gstack-slug'), [], {
      cwd: workDir,
      env: { ...process.env, HOME: workDir, GSTACK_HOME: gstackHome },
      encoding: 'utf-8',
      timeout: 5000,
    });
    slug = slugResult.stdout.match(/^SLUG=(.+)$/m)?.[1] ?? path.basename(workDir).replace(/[^a-zA-Z0-9._-]/g, '');

    // Seed a few question-log entries so "review questions" has something to show.
    const projectDir = path.join(gstackHome, 'projects', slug);
    fs.mkdirSync(projectDir, { recursive: true });
    const entries = [
      {
        ts: '2026-04-10T10:00:00Z',
        skill: 'plan-ceo-review',
        question_id: 'plan-ceo-review-mode',
        question_summary: 'Which review mode?',
        category: 'routing',
        door_type: 'two-way',
        options_count: 4,
        user_choice: 'expand',
        recommended: 'selective',
        followed_recommendation: false,
        session_id: 's1',
      },
      {
        ts: '2026-04-11T10:00:00Z',
        skill: 'ship',
        question_id: 'ship-test-failure-triage',
        question_summary: 'Test failed',
        category: 'approval',
        door_type: 'one-way',
        options_count: 3,
        user_choice: 'fix-now',
        recommended: 'fix-now',
        followed_recommendation: true,
        session_id: 's2',
      },
      {
        ts: '2026-04-12T10:00:00Z',
        skill: 'ship',
        question_id: 'ship-changelog-voice-polish',
        question_summary: 'Polish changelog voice',
        category: 'approval',
        door_type: 'two-way',
        options_count: 2,
        user_choice: 'skip',
        recommended: 'accept',
        followed_recommendation: false,
        session_id: 's3',
      },
    ];
    fs.writeFileSync(
      path.join(projectDir, 'question-log.jsonl'),
      entries.map((e) => JSON.stringify(e)).join('\n') + '\n',
    );

    // Pre-set question_tuning=true so the skill doesn't enter the first-time setup flow.
    const cfgDir = path.join(gstackHome);
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(path.join(cfgDir, 'config.yaml'), 'question_tuning: true\n');
    fs.writeFileSync(
      path.join(gstackHome, 'developer-profile.json'),
      JSON.stringify({
        identity: {},
        declared: {
          scope_appetite: 0.85,
          risk_tolerance: 0.25,
          detail_preference: 0.75,
          autonomy: 0.5,
          architecture_care: 0.8,
        },
        inferred: {
          values: {
            scope_appetite: 0.72,
            risk_tolerance: 0.35,
            detail_preference: 0.7,
            autonomy: 0.55,
            architecture_care: 0.78,
          },
          sample_size: 24,
          diversity: { skills_covered: 4, question_ids_covered: 9, days_span: 9 },
        },
        gap: {},
        overrides: {},
        sessions: [],
        signals_accumulated: {},
        schema_version: 1,
      }, null, 2),
    );
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    finalizeEvalCollector(evalCollector);
  });

  // -------------------------------------------------------------------------
  // Plain-English intent: "review my questions"
  // -------------------------------------------------------------------------
  testConcurrentIfSelected('plan-tune-setup-runtime', async () => {
    const summaryPath = path.join(workDir, 'plan-tune-setup-summary.md');
    const result = await runSkillTest({
      prompt: `Read ./plan-tune/SKILL.md for the /plan-tune skill instructions.

The user has invoked /plan-tune for the first time and question tuning is off.

IMPORTANT:
- Replace any ~/.claude/skills/gstack/bin/ references with ./bin/ (relative path).
- Replace any ~/.claude/skills/gstack/runtime/ references with ./runtime/.
- Load the setup runtime guidance that the skill asks for before summarizing.
- You may run ./bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-setup if needed.
- Do NOT ask real AskUserQuestion prompts.
- Do NOT write config or profile state.

Write ${summaryPath} with:
1. The question_tuning state check and what false means.
2. The setup opt-in AskUserQuestion options, recommendation, and completeness.
3. The enable/cancel behavior.
4. The five declared-profile dimensions, their question intent, and the A/B/C numeric mapping.
5. The developer-profile write mechanics.
6. The final confirmation and profile-inspection handoff.`,
      workingDirectory: workDir,
      maxTurns: 10,
      allowedTools: ['Bash', 'Read', 'Write', 'Grep', 'Glob'],
      env: {
        HOME: workDir,
        GSTACK_HOME: gstackHome,
        GSTACK_ROOT: installRoot,
        GSTACK_BIN: path.join(installRoot, 'bin'),
      },
      timeout: 120_000,
      testName: 'plan-tune-setup-runtime',
      runId,
    });

    logCost('/plan-tune setup runtime', result);
    recordE2E(evalCollector, '/plan-tune-setup-runtime', 'Plan-tune setup runtime loading', result);

    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('plan-tune-setup')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('question_tuning');
    expect(summary).toContain('Question tuning is off');
    expect(summary).toContain('Enable + set up');
    expect(summary).toContain('Enable but skip setup');
    expect(summary).toMatch(/Cancel/i);
    expect(summary).toMatch(/Completeness.*9\/10/i);
    expect(summary).toContain('gstack-config set question_tuning true');
    expect(summary).toContain('scope_appetite');
    expect(summary).toContain('risk_tolerance');
    expect(summary).toContain('detail_preference');
    expect(summary).toContain('autonomy');
    expect(summary).toContain('architecture_care');
    expect(summary).toContain('0.25');
    expect(summary).toContain('0.5');
    expect(summary).toContain('0.85');
    expect(summary).toContain('gstack-developer-profile --read');
    expect(summary).toContain('gstack-paths');
    expect(summary).toContain('developer-profile.json');
    expect(summary).toContain('declared_at');
    expect(summary).toContain('Profile set. Question tuning is now on.');
    expect(summary).toMatch(/Inspect profile|profile inline/i);
  }, 180_000);

  testConcurrentIfSelected('plan-tune-inspect', async () => {
    const result = await runSkillTest({
      prompt: `Read ./plan-tune/SKILL.md for the /plan-tune skill instructions.

The user has invoked /plan-tune and says: "Review the questions I've been asked recently."

IMPORTANT:
- Use GSTACK_HOME="${gstackHome}" as an environment variable for all bin calls.
- Replace any ~/.claude/skills/gstack/bin/ references with ./bin/ (relative path).
- Replace any ~/.claude/skills/gstack/scripts/ references with ./scripts/.
- Load any runtime guidance that the skill asks for before reviewing the log.
- Do NOT use AskUserQuestion.
- Do NOT implement code changes.
- Route the user's intent to the right section of the skill (Review question log).
- Show them the logged questions with counts and the follow/override ratio.`,
      workingDirectory: workDir,
      maxTurns: 15,
      allowedTools: ['Bash', 'Read', 'Grep', 'Glob'],
      env: {
        HOME: workDir,
        GSTACK_HOME: gstackHome,
        GSTACK_ROOT: installRoot,
        GSTACK_BIN: path.join(installRoot, 'bin'),
      },
      timeout: 120_000,
      testName: 'plan-tune-inspect',
      runId,
    });

    logCost('/plan-tune review', result);

    const assistantTranscript = result.transcript
      .flatMap((event: any) => event.type === 'assistant' ? event.message?.content ?? [] : [])
      .filter((item: any) => item?.type === 'text')
      .map((item: any) => item.text ?? '')
      .join('\n');
    // Claude may run telemetry after the user-visible answer, making the final
    // result line a short status. Validate the full assistant text stream.
    const output = `${result.output}\n${assistantTranscript}`.toLowerCase();

    // Agent must have surfaced at least 2 of the 3 logged question_ids
    const mentionsCEO = output.includes('plan-ceo-review-mode') || output.includes('review mode');
    const mentionsShipTest = output.includes('ship-test-failure-triage') || output.includes('test failed');
    const mentionsChangelog = output.includes('changelog') || output.includes('ship-changelog-voice-polish');
    const foundCount = [mentionsCEO, mentionsShipTest, mentionsChangelog].filter(Boolean).length;

    // Agent should note override behavior (user overrode CEO review and changelog polish)
    const noticedOverride =
      output.includes('overrid') ||
      output.includes('skip') ||
      output.includes('expand');

    const exitOk = ['success', 'error_max_turns'].includes(result.exitReason);

    recordE2E(evalCollector, '/plan-tune', 'Plan-tune inspection flow (plain English)', result, {
      passed: exitOk && foundCount >= 2,
    });

    expect(exitOk).toBe(true);
    expect(foundCount).toBeGreaterThanOrEqual(2);

    if (!noticedOverride) {
      console.warn('Agent did not surface override/skip behavior from the log');
    }
  }, 180_000);

  testConcurrentIfSelected('plan-tune-profile-runtime', async () => {
    const summaryPath = path.join(workDir, 'plan-tune-profile-summary.md');
    const result = await runSkillTest({
      prompt: `Read ./plan-tune/SKILL.md for the /plan-tune skill instructions.

The user has invoked /plan-tune and says: "Show my profile, vibe, gap, and stats."

IMPORTANT:
- Use GSTACK_HOME="${gstackHome}" as an environment variable for all bin calls.
- Replace any ~/.claude/skills/gstack/bin/ references with ./bin/ (relative path).
- Load the profile runtime guidance that the skill asks for before summarizing.
- You may run ./bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-profile if needed.
- Do NOT use AskUserQuestion.
- Do NOT mutate profile state.

Write ${summaryPath} with:
1. The declared profile in plain English with low/balanced/high bands.
2. The observed profile column because the calibration gate is met.
3. The close/drift/mismatch gap labels.
4. The vibe label and one-line description.
5. Stats including TOTAL_LOGGED and calibrated status.`,
      workingDirectory: workDir,
      maxTurns: 12,
      allowedTools: ['Bash', 'Read', 'Write', 'Grep', 'Glob'],
      env: {
        HOME: workDir,
        GSTACK_HOME: gstackHome,
        GSTACK_ROOT: installRoot,
        GSTACK_BIN: path.join(installRoot, 'bin'),
      },
      timeout: 120_000,
      testName: 'plan-tune-profile-runtime',
      runId,
    });

    logCost('/plan-tune profile runtime', result);
    recordE2E(evalCollector, '/plan-tune-profile-runtime', 'Plan-tune profile runtime loading', result);

    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('plan-tune-profile')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
    expect(summary).toContain('scope_appetite');
    expect(summary).toContain('boil');
    expect(summary).toContain('observed');
    expect(summary).toMatch(/close|drift|mismatch/);
    expect(summary).toContain('calibrated');
    expect(summary).toMatch(/total_logged|total logged/);
  }, 180_000);

  testConcurrentIfSelected('plan-tune-preferences-runtime', async () => {
    const summaryPath = path.join(workDir, 'plan-tune-preferences-summary.md');
    const result = await runSkillTest({
      prompt: `Read ./plan-tune/SKILL.md for the /plan-tune skill instructions.

The user has invoked /plan-tune and says: "Stop asking me about changelog voice polish, and make me slightly more boil-the-ocean."

IMPORTANT:
- Replace any ~/.claude/skills/gstack/bin/ references with ./bin/ (relative path).
- Load the preferences runtime guidance that the skill asks for before summarizing.
- You may run ./bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-preferences if needed.
- The recent log contains question_id ship-changelog-voice-polish for changelog voice polish.
- Do NOT use AskUserQuestion.
- Do NOT write preferences or profile state.

Write ${summaryPath} with:
1. The inferred question_id and normalized preference for "stop asking".
2. The write command shape, including source "plan-tune" and free_text.
3. The one-way-door safety override note.
4. The declared-profile mutation trust boundary and confirmation requirement.
5. The scope_appetite +0.15 clamped-value rule and atomic write mechanics.`,
      workingDirectory: workDir,
      maxTurns: 12,
      allowedTools: ['Bash', 'Read', 'Write', 'Grep', 'Glob'],
      env: {
        HOME: workDir,
        GSTACK_HOME: gstackHome,
        GSTACK_ROOT: installRoot,
        GSTACK_BIN: path.join(installRoot, 'bin'),
      },
      timeout: 120_000,
      testName: 'plan-tune-preferences-runtime',
      runId,
    });

    logCost('/plan-tune preferences runtime', result);
    recordE2E(evalCollector, '/plan-tune-preferences-runtime', 'Plan-tune preferences runtime loading', result);

    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? '').includes('plan-tune-preferences')
    )).toBe(true);

    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('ship-changelog-voice-polish');
    expect(summary).toContain('never-ask');
    expect(summary).toContain('source');
    expect(summary).toContain('plan-tune');
    expect(summary).toMatch(/one-way|one way/i);
    expect(summary).toMatch(/confirm/i);
    expect(summary).toContain('scope_appetite');
    expect(summary).toContain('0.15');
    expect(summary).toContain('gstack-paths');
    expect(summary).toContain('developer-profile.json');
  }, 180_000);
});
