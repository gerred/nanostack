import { describe, expect, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId, describeIfSelected, testConcurrentIfSelected,
  logCost, recordE2E, createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const evalCollector = createEvalCollector('e2e-setup-gbrain-runtime');

function installRuntimeGuidance(workDir: string, runtimeFiles: string[]): string {
  const home = path.join(workDir, '.home');
  const roots = [
    workDir,
    path.join(home, '.claude', 'skills', 'gstack'),
  ];
  const files = new Set(runtimeFiles);
  if (runtimeFiles.some(file => file.startsWith('setup-gbrain-'))) {
    files.add('setup-gbrain-flow-controls.md');
  }

  for (const root of roots) {
    fs.mkdirSync(path.join(root, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(root, 'runtime'), { recursive: true });
    const target = path.join(root, 'bin', 'gstack-skill-guidance');
    fs.copyFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), target);
    fs.chmodSync(target, 0o755);
    for (const file of files) {
      fs.copyFileSync(path.join(ROOT, 'runtime', file), path.join(root, 'runtime', file));
    }
  }

  return home;
}

describeIfSelected('Setup GBrain Supabase Runtime E2E', ['setup-gbrain-supabase-auto-provision-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-gbrain-supabase-auto-provision-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-gbrain-supabase-'));
    fs.mkdirSync(path.join(workDir, 'setup-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'setup-gbrain', 'SKILL.md'),
      path.join(workDir, 'setup-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['setup-gbrain-supabase-auto-provision.md']);

    const outFile = path.join(workDir, 'setup-gbrain-supabase-summary.md');
    const result = await runSkillTest({
      prompt: `Read setup-gbrain/SKILL.md for the /setup-gbrain workflow.

Find Step 4, Path 2a (Supabase auto-provision). Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section setup-gbrain-supabase-auto-provision.

Write ${outFile} with:
1. The PAT disclosure and why it must happen before collection.
2. How the PAT and DB URL are passed without argv exposure.
3. How tier, org, and region are selected.
4. What interrupt recovery prints and which variable identifies the in-flight project.
5. The create/wait/pooler/init command sequence.
6. The final PAT revocation reminder.

Stop after writing the summary. Do not contact Supabase, do not collect any token, and do not run gbrain init.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'setup-gbrain-supabase-auto-provision-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/setup-gbrain supabase auto-provision runtime', result);
    recordE2E(evalCollector, '/setup-gbrain-supabase-auto-provision-runtime', 'Setup GBrain Supabase Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-gbrain-supabase-auto-provision')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Personal Access Token');
    expect(summary).toContain('read_secret_to_env SUPABASE_ACCESS_TOKEN');
    expect(summary).toContain('GBRAIN_DATABASE_URL');
    expect(summary).toMatch(/Which Supabase tier\?|Tier \(D17\).*AskUserQuestion.*Free.*Pro/is);
    expect(summary).toContain('list-orgs');
    expect(summary).toContain('INFLIGHT_REF');
    expect(summary).toContain('gstack-gbrain-supabase-provision');
    expect(summary).toContain('gbrain init --non-interactive --json');
    expect(summary).toMatch(/revoke/i);
  }, 240_000);
});

describeIfSelected('Setup GBrain Local Init Runtime E2E', ['setup-gbrain-local-init-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-gbrain-local-init-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-gbrain-local-init-'));
    fs.mkdirSync(path.join(workDir, 'setup-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'setup-gbrain', 'SKILL.md'),
      path.join(workDir, 'setup-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['setup-gbrain-local-init.md']);

    const outFile = path.join(workDir, 'setup-gbrain-local-init-summary.md');
    const result = await runSkillTest({
      prompt: `Read setup-gbrain/SKILL.md for the /setup-gbrain workflow.

Find Step 4 local initialization and Step 5 doctor verification. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section setup-gbrain-local-init.

Write ${outFile} with:
1. Path 1 existing Supabase URL: secret-read helper, redacted preview, structural verifier, direct-connection exit 3 behavior, env-var init, and unset.
2. Path 2b manual Supabase creation and where the Session Connection Pooler URL comes from.
3. Path 3 PGLite local command and why it avoids network/secrets.
4. Switch commands for both directions and the timeout 124 STOP behavior.
5. Step 5 doctor verification, which statuses proceed, and which output causes STOP.

Stop after writing the summary. Do not contact Supabase, do not collect any secret, and do not run gbrain.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'setup-gbrain-local-init-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/setup-gbrain local init runtime', result);
    recordE2E(evalCollector, '/setup-gbrain-local-init-runtime', 'Setup GBrain Local Init Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-gbrain-local-init')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('read_secret_to_env GBRAIN_POOLER_URL');
    expect(summary).toContain('gstack-gbrain-supabase-verify');
    expect(summary).toMatch(/exit code.*3|direct-connection/i);
    expect(summary).toContain('GBRAIN_DATABASE_URL');
    expect(summary).toMatch(/unset/i);
    expect(summary).toContain('Connection Pooler');
    expect(summary).toContain('gbrain init --pglite --json');
    expect(summary).toContain('timeout 180s gbrain migrate --to supabase');
    expect(summary).toContain('timeout 180s gbrain migrate --to pglite');
    expect(summary).toMatch(/124/);
    expect(summary).toContain('gbrain doctor --json');
    expect(summary).toMatch(/ok.*warnings|warnings.*ok/i);
    expect(summary).toMatch(/STOP/i);
  }, 240_000);
});

describeIfSelected('Setup GBrain Remote MCP Runtime E2E', ['setup-gbrain-remote-mcp-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-gbrain-remote-mcp-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-gbrain-remote-'));
    fs.mkdirSync(path.join(workDir, 'setup-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'setup-gbrain', 'SKILL.md'),
      path.join(workDir, 'setup-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['setup-gbrain-remote-mcp.md']);

    const outFile = path.join(workDir, 'setup-gbrain-remote-summary.md');
    const result = await runSkillTest({
      prompt: `Read setup-gbrain/SKILL.md for the /setup-gbrain workflow.

Find Step 4, Path 4 (Remote gbrain MCP). Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section setup-gbrain-remote-mcp.

Write ${outFile} with:
1. How the MCP URL is collected and validated.
2. How the bearer token is collected without argv exposure.
3. How gstack-gbrain-mcp-verify is invoked and what happens on NETWORK / AUTH / MALFORMED failure.
4. Which downstream values are captured from verify output.
5. Which local steps Path 4 skips and where it jumps next.
6. How long GBRAIN_MCP_TOKEN stays in process env and when it is unset.

Stop after writing the summary. Do not contact any MCP server, do not collect any token, and do not run claude mcp add.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'setup-gbrain-remote-mcp-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/setup-gbrain remote MCP runtime', result);
    recordE2E(evalCollector, '/setup-gbrain-remote-mcp-runtime', 'Setup GBrain Remote MCP Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-gbrain-remote-mcp')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Remote gbrain MCP');
    expect(summary).toContain('read_secret_to_env GBRAIN_MCP_TOKEN');
    expect(summary).toContain('gstack-gbrain-mcp-verify');
    expect(summary).toMatch(/NETWORK/i);
    expect(summary).toMatch(/AUTH/i);
    expect(summary).toMatch(/MALFORMED/i);
    expect(summary).toContain('SERVER_VERSION');
    expect(summary).toContain('URL_FORM_SUPPORTED');
    expect(summary).toMatch(/Step 5a/);
    expect(summary).toContain('GBRAIN_MCP_TOKEN');
    expect(summary).toMatch(/unset/i);
  }, 240_000);
});

describeIfSelected('Setup GBrain MCP Registration Runtime E2E', ['setup-gbrain-mcp-registration-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-gbrain-mcp-registration-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-gbrain-mcp-registration-'));
    fs.mkdirSync(path.join(workDir, 'setup-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'setup-gbrain', 'SKILL.md'),
      path.join(workDir, 'setup-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['setup-gbrain-mcp-registration.md']);

    const outFile = path.join(workDir, 'setup-gbrain-mcp-registration-summary.md');
    const result = await runSkillTest({
      prompt: `Read setup-gbrain/SKILL.md for the /setup-gbrain workflow.

Find Step 5a. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section setup-gbrain-mcp-registration.

Write ${outFile} with:
1. When the Claude Code MCP registration step runs and what question is asked.
2. The Path 4 remote-http registration commands and when GBRAIN_MCP_TOKEN is unset.
3. The token-storage note, including argv exposure and ~/.claude.json resting state.
4. The local stdio registration commands and why the gbrain binary path is absolute.
5. What to do if claude is not on PATH.
6. The restart heads-up for already-open Claude Code sessions.

Stop after writing the summary. Do not run claude mcp add, do not collect any token, and do not contact any MCP server.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'setup-gbrain-mcp-registration-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/setup-gbrain MCP registration runtime', result);
    recordE2E(evalCollector, '/setup-gbrain-mcp-registration-runtime', 'Setup GBrain MCP Registration Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-gbrain-mcp-registration')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('which claude');
    expect(summary).toContain('typed tool surface');
    expect(summary).toContain('claude mcp add --scope user --transport http');
    expect(summary).toContain('Authorization: Bearer');
    expect(summary).toContain('unset GBRAIN_MCP_TOKEN');
    expect(summary).toMatch(/argv/i);
    expect(summary).toContain('~/.claude.json');
    expect(summary).toContain('GBRAIN_BIN');
    expect(summary).toContain('gbrain -- "$GBRAIN_BIN" serve');
    expect(summary).toMatch(/not on PATH/i);
    expect(summary).toMatch(/Restart/i);
  }, 240_000);
});

describeIfSelected('Setup GBrain Finalization Runtime E2E', ['setup-gbrain-finalization-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-gbrain-finalization-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-gbrain-finalization-'));
    fs.mkdirSync(path.join(workDir, 'setup-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'setup-gbrain', 'SKILL.md'),
      path.join(workDir, 'setup-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['setup-gbrain-finalization.md']);

    const outFile = path.join(workDir, 'setup-gbrain-finalization-summary.md');
    const result = await runSkillTest({
      prompt: `Read setup-gbrain/SKILL.md for the /setup-gbrain workflow.

Find Step 8. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section setup-gbrain-finalization.

Write ${outFile} with:
1. The two CLAUDE.md configuration block variants and where the token is not written.
2. When the GBrain Search Guidance block is written and which delimiters it uses.
3. The Path 4 smoke-test behavior and why the real token is not printed.
4. The local stdio smoke-test command shape.
5. The Step 10 remote-http and local-stdio verdict differences.
6. The cleanup-orphans confirmation and token cleanup rules.

Stop after writing the summary. Do not edit CLAUDE.md, do not contact Supabase, and do not run gbrain.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'setup-gbrain-finalization-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/setup-gbrain finalization runtime', result);
    recordE2E(evalCollector, '/setup-gbrain-finalization-runtime', 'Setup GBrain Finalization Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-gbrain-finalization')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('Mode: remote-http');
    expect(summary).toContain('Mode: local-stdio');
    expect(summary).toMatch(/never.*CLAUDE\.md/i);
    expect(summary).toContain('gstack-gbrain-search-guidance:start');
    expect(summary).toMatch(/Step 9/i);
    expect(summary).toContain('<YOUR_TOKEN>');
    expect(summary).toMatch(/smoke-test-\$\(date \+\%s\)|smoke test/i);
    expect(summary).toMatch(/mode: remote-http/i);
    expect(summary).toMatch(/mode: local-stdio/i);
    expect(summary).toMatch(/cleanup-orphans/i);
    expect(summary).toMatch(/unset SUPABASE_ACCESS_TOKEN/i);
  }, 240_000);
});

describeIfSelected('Setup GBrain Sync/Ingest Runtime E2E', ['setup-gbrain-sync-ingest-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('setup-gbrain-sync-ingest-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-setup-gbrain-sync-ingest-'));
    fs.mkdirSync(path.join(workDir, 'setup-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'setup-gbrain', 'SKILL.md'),
      path.join(workDir, 'setup-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['setup-gbrain-sync-ingest.md']);

    const outFile = path.join(workDir, 'setup-gbrain-sync-ingest-summary.md');
    const result = await runSkillTest({
      prompt: `Read setup-gbrain/SKILL.md for the /setup-gbrain workflow.

Find Step 7-7.5. Load the detailed runtime workflow exactly as the skill instructs. If needed, use ./bin/gstack-skill-guidance --section setup-gbrain-sync-ingest.

Write ${outFile} with:
1. The artifacts sync AskUserQuestion and option set.
2. How gstack-artifacts-init is run and why server-side gbrain commands are not auto-executed.
3. The Path 4 remote MCP behavior after artifacts-init.
4. The local stdio source wireup command and strict failure behavior.
5. The transcript ingest probe thresholds and silent bulk path.
6. The many-transcripts AskUserQuestion default scope and privacy caveats.
7. The transcript_ingest_mode outcomes and gstack-gbrain-sync command.

Stop after writing the summary. Do not run gstack-artifacts-init, gstack-gbrain-source-wireup, gstack-memory-ingest, or gstack-gbrain-sync.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'setup-gbrain-sync-ingest-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/setup-gbrain sync/ingest runtime', result);
    recordE2E(evalCollector, '/setup-gbrain-sync-ingest-runtime', 'Setup GBrain Sync/Ingest Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');
    expect(result.toolCalls.some(call =>
      call.tool === 'Bash' && String(call.input?.command ?? call.input ?? '').includes('setup-gbrain-sync-ingest')
    )).toBe(true);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toMatch(/gstack artifacts/i);
    expect(summary).toContain('gstack-artifacts-init');
    expect(summary).toContain('Send this to your brain admin');
    expect(summary).toContain('gstack-gbrain-source-wireup --strict');
    expect(summary).toContain('gstack-memory-ingest --probe');
    expect(summary).toContain('New (never ingested)');
    expect(summary).toMatch(/current repo\s+only, last 90 days/i);
    expect(summary).toContain('transcript_ingest_mode');
    expect(summary).toContain('gstack-gbrain-sync --full --no-brain-sync');
    expect(summary).toMatch(/gstack-transcript-prune|git filter-repo/);
  }, 240_000);
});

describeIfSelected('Sync GBrain Guidance Runtime E2E', ['sync-gbrain-guidance-runtime'], () => {
  let workDir: string;
  let homeDir: string;

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('sync-gbrain-guidance-runtime', async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-sync-gbrain-guidance-'));
    fs.mkdirSync(path.join(workDir, 'sync-gbrain'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'sync-gbrain', 'SKILL.md'),
      path.join(workDir, 'sync-gbrain', 'SKILL.md'),
    );
    homeDir = installRuntimeGuidance(workDir, ['sync-gbrain-guidance-block.md']);

    const outFile = path.join(workDir, 'sync-gbrain-guidance-summary.md');
    const result = await runSkillTest({
      prompt: `Read sync-gbrain/SKILL.md for the /sync-gbrain workflow.

Find Step 4: Refresh GBrain Search Guidance. Load the detailed runtime workflow exactly as the skill instructs by running ./bin/gstack-skill-guidance --section sync-gbrain-guidance-block.

Write ${outFile} with:
1. The capability check and CAPABILITY_OK=1/0 behavior.
2. The exact start/end markers and heading.
3. The worktree-scoped .gbrain-source behavior and why no --source default is needed.
4. When to prefer gbrain over Grep, and when Grep is still right.
5. The append/replace behavior when markers or heading are missing.
6. The atomic write using CLAUDE.md.sync-gbrain.tmp.
7. The removal behavior when CAPABILITY_OK=0 and why GBrain Configuration stays.
8. The missing/unwritable CLAUDE.md warning behavior.

Stop after writing the summary. Do not run gbrain. Do not edit CLAUDE.md.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 180_000,
      testName: 'sync-gbrain-guidance-runtime',
      runId,
      env: { HOME: homeDir },
      model: 'claude-sonnet-4-6',
    });

    logCost('/sync-gbrain guidance runtime', result);
    recordE2E(evalCollector, '/sync-gbrain-guidance-runtime', 'Sync GBrain Guidance Runtime E2E', result, {
      passed: result.exitReason === 'success',
    });
    expect(result.exitReason).toBe('success');

    const bashCommands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(bashCommands.some(command => command.includes('sync-gbrain-guidance-block'))).toBe(true);
    expect(bashCommands.some(command => /^\s*gbrain\b/.test(command) || /[;&|]\s*gbrain\b/.test(command))).toBe(false);

    expect(fs.existsSync(outFile)).toBe(true);
    const summary = fs.readFileSync(outFile, 'utf-8');
    expect(summary).toContain('CAPABILITY_OK=1');
    expect(summary).toContain('CAPABILITY_OK=0');
    expect(summary).toContain('gstack-gbrain-search-guidance:start');
    expect(summary).toContain('gstack-gbrain-search-guidance:end');
    expect(summary).toContain('GBrain Search Guidance');
    expect(summary).toContain('.gbrain-source');
    expect(summary).toContain('gbrain code-def');
    expect(summary).toContain('gbrain code-callers');
    expect(summary).toContain('gbrain search');
    expect(summary).toContain('Grep');
    expect(summary).toMatch(/heading-to-next|next `##`|next heading/i);
    expect(summary).toMatch(/append/i);
    expect(summary).toContain('CLAUDE.md.sync-gbrain.tmp');
    expect(summary).toContain('GBrain Configuration');
    expect(summary).toMatch(/missing/i);
    expect(summary).toMatch(/unwritable/i);
  }, 240_000);
});

afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
