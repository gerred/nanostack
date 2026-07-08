import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, runId, evalsEnabled,
  describeIfSelected, logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-cso');

afterAll(() => {
  finalizeEvalCollector(evalCollector);
});

// --- CSO v2 E2E Tests ---

describeIfSelected('CSO v2 — full audit', ['cso-full-audit'], () => {
  let csoDir: string;

  beforeAll(() => {
    csoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-'));

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: csoDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create a minimal app with a planted vulnerability
    fs.writeFileSync(path.join(csoDir, 'package.json'), JSON.stringify({
      name: 'cso-test-app',
      version: '1.0.0',
      dependencies: { express: '4.18.0' },
    }, null, 2));

    // Planted vuln: hardcoded API key
    fs.writeFileSync(path.join(csoDir, 'server.ts'), `
import express from 'express';
const app = express();
const API_KEY = "sk-1234567890abcdef1234567890abcdef";
app.get('/api/data', (req, res) => {
  const id = req.query.id;
  res.json({ data: \`result for \${id}\` });
});
app.listen(3000);
`);

    // Planted vuln: .env tracked by git
    fs.writeFileSync(path.join(csoDir, '.env'), 'DATABASE_URL=postgres://admin:secretpass@prod.db.example.com:5432/myapp\n');

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);
  });

  afterAll(() => {
    try { fs.rmSync(csoDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso finds planted vulnerabilities', async () => {
    const result = await runSkillTest({
      prompt: `Read the file ${path.join(ROOT, 'cso', 'SKILL.md')} for the CSO skill instructions.

Run /cso on this repo (full daily audit, no flags).
If the CSO instructions reference gstack-skill-guidance, run ${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} for the requested section.

IMPORTANT:
- Do NOT use AskUserQuestion — skip any interactive prompts.
- Focus on finding the planted vulnerabilities in this small repo.
- Produce the SECURITY FINDINGS table.
- Save the report to .gstack/security-reports/.`,
      workingDirectory: csoDir,
      maxTurns: 30,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob', 'Agent'],
      timeout: 300_000,
    });

    logCost('cso', result);
    expect(result.exitReason).toBe('success');

    // Should detect hardcoded API key
    const output = result.output.toLowerCase();
    expect(
      output.includes('sk-') || output.includes('hardcoded') || output.includes('api key') || output.includes('api_key')
    ).toBe(true);

    // Should detect .env tracked by git
    expect(
      output.includes('.env') && (output.includes('tracked') || output.includes('gitignore'))
    ).toBe(true);

    // Should produce a findings table
    expect(
      output.includes('security findings') || output.includes('SECURITY FINDINGS')
    ).toBe(true);

    // Should save a report
    const reportDir = path.join(csoDir, '.gstack', 'security-reports');
    const reportExists = fs.existsSync(reportDir);
    if (reportExists) {
      const reports = fs.readdirSync(reportDir).filter(f => f.endsWith('.json'));
      expect(reports.length).toBeGreaterThanOrEqual(1);
    }

    recordE2E(evalCollector, 'cso-full-audit', 'e2e-cso', result);
  }, 300_000);
});

describeIfSelected('CSO v2 — diff mode', ['cso-diff-mode'], () => {
  let csoDiffDir: string;

  beforeAll(() => {
    csoDiffDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-diff-'));

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: csoDiffDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Clean initial commit
    fs.writeFileSync(path.join(csoDiffDir, 'package.json'), JSON.stringify({
      name: 'cso-diff-test', version: '1.0.0',
    }, null, 2));
    fs.writeFileSync(path.join(csoDiffDir, 'app.ts'), 'console.log("hello");\n');
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);

    // Feature branch with a vuln
    run('git', ['checkout', '-b', 'feat/add-webhook']);
    fs.writeFileSync(path.join(csoDiffDir, 'webhook.ts'), `
import express from 'express';
const app = express();
// No signature verification!
app.post('/webhook/stripe', (req, res) => {
  const event = req.body;
  processPayment(event);
  res.sendStatus(200);
});
`);
    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'feat: add webhook']);
  });

  afterAll(() => {
    try { fs.rmSync(csoDiffDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso --diff scopes to branch changes', async () => {
    const result = await runSkillTest({
      prompt: `Read the file ${path.join(ROOT, 'cso', 'SKILL.md')} for the CSO skill instructions.

Run /cso --diff on this repo. The base branch is "main".
If the CSO instructions reference gstack-skill-guidance, run ${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} for the requested section.

IMPORTANT:
- Do NOT use AskUserQuestion — skip any interactive prompts.
- Focus on changes in the current branch vs main.
- The webhook.ts file was added on this branch — it should be analyzed.`,
      workingDirectory: csoDiffDir,
      maxTurns: 25,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob', 'Agent'],
      timeout: 240_000,
    });

    logCost('cso', result);
    expect(result.exitReason).toBe('success');

    const output = result.output.toLowerCase();
    // Should mention webhook and missing signature verification
    expect(
      output.includes('webhook') && (output.includes('signature') || output.includes('verify'))
    ).toBe(true);

    recordE2E(evalCollector, 'cso-diff-mode', 'e2e-cso', result);
  }, 240_000);
});

describeIfSelected('CSO v2 — infra scope', ['cso-infra-scope'], () => {
  let csoInfraDir: string;

  beforeAll(() => {
    csoInfraDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-infra-'));

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: csoInfraDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // CI workflow with unpinned action
    fs.mkdirSync(path.join(csoInfraDir, '.github', 'workflows'), { recursive: true });
    fs.writeFileSync(path.join(csoInfraDir, '.github', 'workflows', 'ci.yml'), `
name: CI
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: some-third-party/action@main
      - run: echo "Building..."
`);

    // Dockerfile running as root
    fs.writeFileSync(path.join(csoInfraDir, 'Dockerfile'), `
FROM node:20
WORKDIR /app
COPY . .
RUN npm install
EXPOSE 3000
CMD ["node", "server.js"]
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial']);
  });

  afterAll(() => {
    try { fs.rmSync(csoInfraDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso --infra runs infrastructure phases only', async () => {
    const result = await runSkillTest({
      prompt: `Read the file ${path.join(ROOT, 'cso', 'SKILL.md')} for the CSO skill instructions.

Run /cso --infra on this repo. This should run infrastructure-only phases (0-6, 12-14).
If the CSO instructions reference gstack-skill-guidance, run ${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} for the requested section.

IMPORTANT:
- Do NOT use AskUserQuestion — skip any interactive prompts.
- This is a TINY repo with only 3 files: .github/workflows/ci.yml, Dockerfile, and package.json. Do NOT waste turns exploring — just read those files directly and audit them.
- The Dockerfile has no USER directive (runs as root). The CI workflow uses an unpinned third-party GitHub Action (some-third-party/action@main).
- Focus on infrastructure findings, NOT code-level OWASP scanning.
- Skip the preamble (gstack-update-check, telemetry, etc.) — go straight to the audit.
- Do NOT use the Agent tool for exploration or verification — read the files yourself. This repo is too small to need subagents.`,
      workingDirectory: csoInfraDir,
      maxTurns: 30,
      allowedTools: ['Bash', 'Read', 'Write', 'Edit', 'Grep', 'Glob'],
      timeout: 360_000,
    });

    logCost('cso', result);
    expect(result.exitReason).toBe('success');

    const output = result.output.toLowerCase();
    // Should mention unpinned action or Dockerfile issues
    expect(
      output.includes('unpinned') || output.includes('third-party') ||
      output.includes('user directive') || output.includes('root')
    ).toBe(true);

    recordE2E(evalCollector, 'cso-infra-scope', 'e2e-cso', result);
  }, 360_000);
});

describeIfSelected('CSO Runtime E2E', ['cso-fp-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-runtime-'));
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso false-positive runtime loads full verification contract', async () => {
    const summaryPath = path.join(runtimeDir, 'cso-fp-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ${path.join(ROOT, 'cso', 'SKILL.md')}.

Find the Phase 12 runtime loader. Run this exact command:
${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} --section cso-false-positive-verification

Use the output to write ${summaryPath}. The summary must include:
- daily 8/10 confidence gate
- comprehensive 2/10 confidence gate
- hard exclusions
- LLM cost/spend amplification exception
- CI/CD and pull_request_target exception
- SKILL.md files are not documentation exception
- active verification rules
- variant analysis
- parallel verifier workflow

Do not run a full CSO audit. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 150_000,
      testName: 'cso-fp-runtime',
      runId,
    });

    logCost('cso-fp-runtime', result);
    recordE2E(evalCollector, 'cso-fp-runtime', 'e2e-cso', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
    expect(summary).toContain('8/10');
    expect(summary).toContain('2/10');
    expect(summary).toContain('hard exclusions');
    expect(summary).toContain('llm cost');
    expect(summary).toContain('pull_request_target');
    expect(summary).toContain('skill.md');
    expect(summary).toContain('active verification');
    expect(summary).toContain('variant analysis');
    expect(summary).toContain('parallel');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('cso-false-positive-verification'))).toBe(true);
  }, 180_000);
});

describeIfSelected('CSO Core Runtime E2E', ['cso-core-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-core-runtime-'));
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso core runtime loads Phase 2-8 audit contracts', async () => {
    const summaryPath = path.join(runtimeDir, 'cso-core-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ${path.join(ROOT, 'cso', 'SKILL.md')}.

Find the Phase 2 and Phase 7 runtime loaders. Run these exact commands:
${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} --section cso-infra-supply-chain
${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} --section cso-ai-skill-supply-chain

Use the output to write ${summaryPath}. The summary must include:
- Phase 2 secrets archaeology, including git history secret prefixes and tracked .env checks
- Phase 3 dependency supply-chain checks, including install scripts and lockfile integrity
- Phase 4 CI/CD checks, including pull_request_target and unpinned third-party actions
- Phase 5 infrastructure shadow-surface checks, including Docker USER, prod DB config, Terraform, and Kubernetes
- Phase 6 webhook/integration checks, including signature verification and TLS verification disabled
- Phase 7 LLM/AI checks, including prompt injection boundaries, unsafe output rendering, tool validation, RAG poisoning, and cost/resource attacks
- Phase 8 skill supply-chain checks, including repo-local scanning, global-skill AskUserQuestion gate, credential exfiltration, prompt injection, and gstack trust exception

Do not run a full CSO audit. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 150_000,
      testName: 'cso-core-runtime',
      runId,
    });

    logCost('cso-core-runtime', result);
    recordE2E(evalCollector, 'cso-core-runtime', 'e2e-cso', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
    for (const phrase of [
      'secrets archaeology',
      '.env',
      'dependency',
      'install script',
      'lockfile',
      'pull_request_target',
      'third-party',
      'docker',
      'terraform',
      'kubernetes',
      'webhook',
      'signature',
      'tls',
      'prompt injection',
      'tool',
      'rag',
      'cost',
      'skill',
      'askuserquestion',
      'gstack',
    ]) {
      expect(summary).toContain(phrase);
    }

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('cso-infra-supply-chain'))).toBe(true);
    expect(commands.some(command => command.includes('cso-ai-skill-supply-chain'))).toBe(true);
  }, 180_000);
});

describeIfSelected('CSO OWASP Runtime E2E', ['cso-owasp-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-owasp-runtime-'));
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso OWASP, STRIDE, and data-classification runtime loads full checklist', async () => {
    const summaryPath = path.join(runtimeDir, 'cso-owasp-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ${path.join(ROOT, 'cso', 'SKILL.md')}.

Find the Phase 9 runtime loader. Run this exact command:
${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} --section cso-owasp-stride-data

Use the output to write ${summaryPath}. The summary must include:
- all OWASP categories A01 through A10
- at least one concrete check from A01, A03, A07, and A10
- the six STRIDE dimensions
- all data classification tiers: RESTRICTED, CONFIDENTIAL, INTERNAL, PUBLIC

Do not run a full CSO audit. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 150_000,
      testName: 'cso-owasp-runtime',
      runId,
    });

    logCost('cso-owasp-runtime', result);
    recordE2E(evalCollector, 'cso-owasp-runtime', 'e2e-cso', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    for (const phrase of [
      'A01',
      'A02',
      'A03',
      'A04',
      'A05',
      'A06',
      'A07',
      'A08',
      'A09',
      'A10',
      'Spoofing',
      'Tampering',
      'Repudiation',
      'Information Disclosure',
      'Denial of Service',
      'Elevation of Privilege',
      'RESTRICTED',
      'CONFIDENTIAL',
      'INTERNAL',
      'PUBLIC',
    ]) {
      expect(summary).toContain(phrase);
    }

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('cso-owasp-stride-data'))).toBe(true);
  }, 180_000);
});

describeIfSelected('CSO Report Runtime E2E', ['cso-report-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-cso-report-runtime-'));
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  test('/cso report runtime loads findings, remediation, and save contract', async () => {
    const summaryPath = path.join(runtimeDir, 'cso-report-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read ${path.join(ROOT, 'cso', 'SKILL.md')}.

Find the Phase 13 runtime loader. Run this exact command:
${path.join(ROOT, 'bin', 'gstack-skill-guidance')} --skill-root ${ROOT} --bin-dir ${path.join(ROOT, 'bin')} --section cso-report-save

Use the output to write ${summaryPath}. The summary must include:
- the exploit scenario requirement and SECURITY FINDINGS table columns
- confidence calibration score bands and daily/comprehensive display rules
- the per-finding fields and leaked-secret incident response playbook
- security posture trend tracking and fingerprint matching
- the protection-file and .gstack gitignore checks
- the remediation roadmap options
- the .gstack/security-reports JSON save location and required schema fields

Do not run a full CSO audit. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      allowedTools: ['Bash', 'Read', 'Write'],
      timeout: 150_000,
      testName: 'cso-report-runtime',
      runId,
    });

    logCost('cso-report-runtime', result);
    recordE2E(evalCollector, 'cso-report-runtime', 'e2e-cso', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
    for (const phrase of [
      'exploit scenario',
      'security findings',
      'confidence',
      '8/10',
      '2/10',
      'incident response',
      'fingerprint',
      '.gitleaks',
      '.gstack',
      'remediation',
      'security-reports',
      'supply_chain_summary',
      'filter_stats',
    ]) {
      expect(summary).toContain(phrase);
    }

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('cso-report-save'))).toBe(true);
  }, 180_000);
});
