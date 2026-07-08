import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const ROOT = path.resolve(import.meta.dir, '..');

function runBash(script: string, home: string) {
  return spawnSync('bash', ['-lc', script], {
    cwd: ROOT,
    env: {
      ...process.env,
      HOME: home,
      GSTACK_HOME: home,
      GSTACK_STATE_DIR: home,
      GSTACK_REMOTE_URL: 'file:///nonexistent-gstack-version',
    },
    encoding: 'utf-8',
    timeout: 10_000,
  });
}

describe('skill runtime helpers', () => {
  test('gstack-skill-start is sourceable and preserves preamble status output', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-start-'));
    try {
      const result = runBash(
        'source <(bin/gstack-skill-start --skill qa); printf "ENV:%s:%s:%s:%s\\n" "${_SESSION_ID:-}" "${_TEL_START:-}" "${SLUG:-}" "${_MODEL_OVERLAY:-}"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('BRANCH:');
      expect(result.stdout).toContain('PROACTIVE: true');
      expect(result.stdout).toContain('REPO_MODE:');
      expect(result.stdout).toContain('WRITING_STYLE_PENDING:');
      expect(result.stdout).toContain('TELEMETRY: off');
      expect(result.stdout).toContain('LEARNINGS:');
      expect(result.stdout).toContain('MODEL_OVERLAY: claude');
      expect(result.stdout).toContain('PLAN_MODE: Safe ops:');
      expect(result.stdout).toContain('Invoked skill starts Step 0 and owns flow');
      expect(result.stdout).toContain('ARTIFACTS_SYNC: off');
      expect(result.stdout).toContain('ARTIFACTS_SYNC_RULE: follow ARTIFACTS_SYNC_ACTION lines exactly');
      expect(result.stdout).toMatch(/ENV:[^:]+:[0-9]+:[^:]+:claude/);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('runtime helpers accept compact aliases used by generated skills', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-aliases-'));
    try {
      const start = runBash(
        'source <(bin/gstack-skill-start -s qa -m claude -t 2); printf "MODEL:%s CTX:%s\\n" "${_MODEL_OVERLAY:-}" "${_CONTEXT_RECOVERY:-}"',
        home,
      );
      const guidance = runBash(
        'bin/gstack-skill-guidance -R "$PWD" -B "$PWD/bin" -x test-bootstrap',
        home,
      );
      const child = runBash(
        'bin/gstack-skill-guidance -R "$PWD" -B "$PWD/bin" -x invoke-skill-inline -c office-hours',
        home,
      );
      const learnings = runBash(
        'bin/gstack-skill-learnings search -s review -H claude -B "$PWD/bin" -q "foo bar"',
        home,
      );

      expect(start.status).toBe(0);
      expect(start.stdout).toContain('MODEL:claude');
      expect(start.stdout).toContain('CTX:');
      expect(guidance.status).toBe(0);
      expect(guidance.stdout).toContain('Test Framework Bootstrap');
      expect(child.status).toBe(0);
      expect(child.stdout).toContain('/office-hours');
      expect(learnings.status).toBe(0);
      expect(learnings.stdout).toContain('Prior Learnings');
      expect(learnings.stdout).toContain('gstack-learnings-search --limit 10 --query "foo bar"');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-complete finalizes the pending marker created at start', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-complete-'));
    try {
      fs.writeFileSync(path.join(home, 'config.yaml'), 'telemetry: anonymous\n');
      const result = runBash(
        'source <(bin/gstack-skill-start --skill qa --model claude); bin/gstack-skill-complete -s qa -o success -b false',
        home,
      );

      expect(result.status).toBe(0);
      const analyticsDir = path.join(home, 'analytics');
      const pending = fs.readdirSync(analyticsDir).filter(file => file.startsWith('.pending-'));
      expect(pending).toEqual([]);

      const jsonl = fs.readFileSync(path.join(analyticsDir, 'skill-usage.jsonl'), 'utf-8');
      expect(jsonl).toContain('"skill":"qa"');
      expect(jsonl).toContain('"outcome":"success"');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-start emits context recovery artifacts only for tier 2+', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-context-'));
    try {
      const setup = [
        'eval "$(bin/gstack-slug 2>/dev/null)"',
        'PROJECT="$HOME/projects/${SLUG:-unknown}"',
        'mkdir -p "$PROJECT/ceo-plans" "$PROJECT/checkpoints"',
        'printf "%s\\n" "# CEO Plan: Runtime context" > "$PROJECT/ceo-plans/runtime-context.md"',
        'BRANCH=$(git branch --show-current 2>/dev/null || echo unknown)',
        'printf \'{"skill":"ship","event":"completed","branch":"%s","outcome":"success"}\\n\' "$BRANCH" > "$PROJECT/timeline.jsonl"',
      ].join('; ');

      const tierTwo = runBash(
        `${setup}; source <(bin/gstack-skill-start --skill learn --model claude --preamble-tier 2); printf "CTX:%s\\n" "\${_CONTEXT_RECOVERY:-}"`,
        home,
      );
      const tierOne = runBash(
        `${setup}; source <(bin/gstack-skill-start --skill learn --model claude --preamble-tier 1); printf "CTX:%s\\n" "\${_CONTEXT_RECOVERY:-}"`,
        home,
      );

      expect(tierTwo.status).toBe(0);
      expect(tierTwo.stdout).toContain('--- RECENT ARTIFACTS ---');
      expect(tierTwo.stdout).toContain('runtime-context.md');
      expect(tierTwo.stdout).toContain('LAST_SESSION:');
      expect(tierTwo.stdout).toContain('RECENT_PATTERN: ship,');
      expect(tierTwo.stdout).toContain('CTX:shown');

      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).not.toContain('--- RECENT ARTIFACTS ---');
      expect(tierOne.stdout).toContain('CTX:none');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits the full shared routing section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-routing-'));
    try {
      const result = runBash(
        [
          'mkdir -p "$HOME/skills"',
          'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
          'touch "$HOME/skills/.feature-prompted-model-overlay"',
          '_HAS_ROUTING=no _ROUTING_DECLINED=false _PROACTIVE_PROMPTED=yes _TEL_PROMPTED=yes _LAKE_SEEN=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin"',
        ].join('; '),
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('ROUTING guidance');
      expect(result.stdout).toContain('## Skill routing');
      expect(result.stdout).toContain('Product ideas/brainstorming -> invoke /office-hours');
      expect(result.stdout).toContain('Ship/deploy/PR -> invoke /ship or /land-and-deploy');
      expect(result.stdout).toContain(
        'git add CLAUDE.md && git commit -m "chore: add gstack skill routing rules to CLAUDE.md"',
      );
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance keeps one-time onboarding branches concrete', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-onboarding-'));
    try {
      const result = runBash(
        [
          'mkdir -p "$HOME/skills"',
          'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
          'touch "$HOME/skills/.feature-prompted-model-overlay"',
          'WRITING_STYLE_PENDING=yes _LAKE_SEEN=yes _TEL_PROMPTED=no _VENDORED=yes SLUG=test-slug bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin"',
        ].join('; '),
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('WRITING_STYLE guidance');
      expect(result.stdout).toContain('gstack-config set explain_level terse');
      expect(result.stdout).toContain('TELEMETRY guidance');
      expect(result.stdout).toContain('gstack-config set telemetry community');
      expect(result.stdout).toContain('VENDORED_GSTACK guidance');
      expect(result.stdout).toContain(
        'git add .claude/ .gitignore CLAUDE.md && git commit -m "chore: migrate gstack from vendored to team mode"',
      );
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits the full AskUserQuestion format contract for tier 2+', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-auq-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const tierTwo = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill plan-ceo-review --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const tierOne = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill plan-ceo-review --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 1`,
        home,
      );

      expect(tierTwo.status).toBe(0);
      expect(tierTwo.stdout).toContain('AskUserQuestion Format guidance');
      expect(tierTwo.stdout).toContain('Tool resolution');
      expect(tierTwo.stdout).toContain('D<N>');
      expect(tierTwo.stdout).toContain('ELI10');
      expect(tierTwo.stdout).toContain('Stakes if we pick wrong');
      expect(tierTwo.stdout).toContain('Recommendation is ALWAYS present');
      expect(tierTwo.stdout).toContain('Pros / cons:');
      expect(tierTwo.stdout).toContain('Self-check before emitting');
      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).not.toContain('AskUserQuestion Format guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits tiered voice guidance', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-voice-'));
    try {
      const tierOne = runBash(
        '_EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill browse --skill-root "$PWD" --bin-dir "$PWD/bin" --preamble-tier 1',
        home,
      );
      const tierTwo = runBash(
        '_EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill review --skill-root "$PWD" --bin-dir "$PWD/bin" --preamble-tier 2',
        home,
      );

      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).toContain('Voice guidance');
      expect(tierOne.stdout).toContain('Direct and concrete');
      expect(tierOne.stdout).not.toContain('throat-clearing');

      expect(tierTwo.status).toBe(0);
      expect(tierTwo.stdout).toContain('Voice guidance');
      expect(tierTwo.stdout).toContain('Lead with the point');
      expect(tierTwo.stdout).toContain('throat-clearing');
      expect(tierTwo.stdout).not.toContain('{{BIN_DIR}}');
      expect(tierTwo.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits shared completion and telemetry contract', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-complete-'));
    try {
      const result = runBash(
        '_EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill review --skill-root "$PWD" --bin-dir "$PWD/bin" --preamble-tier 2',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Completion / Learning / Telemetry guidance');
      expect(result.stdout).toContain('gstack-learnings-log');
      expect(result.stdout).toContain('"skill":"review"');
      expect(result.stdout).toContain('gstack-skill-complete -s "review"');
      expect(result.stdout).toContain('GSTACK REVIEW REPORT');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits named runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-section-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section test-bootstrap',
        home,
      );
      const triage = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section test-failure-triage',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Test Framework Bootstrap');
      expect(result.stdout).toContain('RUNTIME:node');
      expect(result.stdout).toContain('TESTING.md');
      expect(result.stdout).toContain('First real tests');
      expect(result.stdout).toContain('100% test coverage');

      expect(triage.status).toBe(0);
      expect(triage.stdout).toContain('Test Failure Ownership Triage');
      expect(triage.stdout).toContain('Step T1: Classify each failure');
      expect(triage.stdout).toContain('Ambiguous: default to in-branch');
      expect(triage.stdout).toContain('Blame + assign GitHub issue');
      expect(triage.stdout).not.toContain('{{BIN_DIR}}');
      expect(triage.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits browse command reference runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-browse-ref-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section browse-command-reference',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Browse Command Reference');
      expect(result.stdout).toContain('download <url|@ref>');
      expect(result.stdout).toContain('pdf [path]');
      expect(result.stdout).toContain('domain-skill');
      expect(result.stdout).toContain('skill list|show|run|test|rm');
      expect(result.stdout).toContain('cdp <Domain.method>');
      expect(result.stdout).toContain('tab-each');
      expect(result.stdout).toContain('cleanup');
      expect(result.stdout).toContain('prettyscreenshot');
      expect(result.stdout).toContain('Untrusted content');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits browse headed/proxy runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-browse-headed-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section browse-headed-proxy',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Browse Headed/Proxy/Anti-Bot Guidance');
      expect(result.stdout).toContain('browse --headed goto https://example.com');
      expect(result.stdout).toContain('socks5://user:pass@residential.proxy.host:1080');
      expect(result.stdout).toContain('browse download "https://protected.example.com/file" /tmp/file.bin --navigate');
      expect(result.stdout).toContain('BROWSE_PROXY_USER');
      expect(result.stdout).toContain('browse disconnect');
      expect(result.stdout).toContain('navigator.webdriver');
      expect(result.stdout).toContain('Xvfb');
      expect(result.stdout).toContain('SOCKS5 upstream rejected');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits QA fix-loop runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-qa-fix-loop-'));
    try {
      const methodology = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section qa-methodology',
        home,
      );
      const setup = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section qa-setup',
        home,
      );
      const qaOnlyReporting = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section qa-only-reporting',
        home,
      );
      const triage = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section qa-triage',
        home,
      );
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section qa-fix-loop',
        home,
      );
      const finalReporting = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section qa-final-reporting',
        home,
      );

      expect(setup.status).toBe(0);
      expect(setup.stdout).toContain('QA Setup Reference');
      expect(setup.stdout).toContain('Request Parameters');
      expect(setup.stdout).toContain('Target URL');
      expect(setup.stdout).toContain('Tier Semantics');
      expect(setup.stdout).toContain('Mode: cdp');
      expect(setup.stdout).toContain('REPORT_DIR');
      expect(setup.stdout).not.toContain('{{BIN_DIR}}');
      expect(setup.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(methodology.status).toBe(0);
      expect(methodology.stdout).toContain('Diff-aware');
      expect(methodology.stdout).toContain('Test Plan Context');
      expect(methodology.stdout).toContain('*-test-plan-*.md');
      expect(methodology.stdout).toContain('/plan-eng-review');
      expect(methodology.stdout).toContain('Phase 1: Initialize');
      expect(methodology.stdout).toContain('Phase 6: Wrap Up');
      expect(methodology.stdout).toContain('Health Score Rubric');
      expect(methodology.stdout).toContain('Framework-Specific Guidance');
      expect(methodology.stdout).toContain('Never refuse to use the browser');
      expect(methodology.stdout).not.toContain('{{BIN_DIR}}');
      expect(methodology.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(qaOnlyReporting.status).toBe(0);
      expect(qaOnlyReporting.stdout).toContain('QA-Only Reporting');
      expect(qaOnlyReporting.stdout).toContain('qa-report-{domain}-{YYYY-MM-DD}.md');
      expect(qaOnlyReporting.stdout).toContain('test-outcome-{datetime}.md');
      expect(qaOnlyReporting.stdout).toContain('baseline.json');
      expect(qaOnlyReporting.stdout).not.toContain('{{BIN_DIR}}');
      expect(qaOnlyReporting.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(triage.status).toBe(0);
      expect(triage.stdout).toContain('QA Triage And Output Structure');
      expect(triage.stdout).toContain('Phase 7: Triage');
      expect(triage.stdout).toContain('checkout-button');
      expect(triage.stdout).not.toContain('{{BIN_DIR}}');
      expect(triage.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Phase 8: Fix Loop');
      expect(result.stdout).toContain('minimal fix');
      expect(result.stdout).toContain('One commit per fix');
      expect(result.stdout).toContain('before/after screenshot pair');
      expect(result.stdout).toContain('snapshot -D');
      expect(result.stdout).toContain('Regression Test');
      expect(result.stdout).toContain('WTF-LIKELIHOOD');
      expect(result.stdout).toContain('Hard cap: 50 fixes');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(finalReporting.status).toBe(0);
      expect(finalReporting.stdout).toContain('QA Final Reporting');
      expect(finalReporting.stdout).toContain('Phase 9: Final QA');
      expect(finalReporting.stdout).toContain('Phase 10: Report');
      expect(finalReporting.stdout).toContain('Phase 11: TODOS.md Update');
      expect(finalReporting.stdout).not.toContain('{{BIN_DIR}}');
      expect(finalReporting.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits make-pdf reference runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-make-pdf-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section make-pdf-reference',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('make-pdf Reference');
      expect(result.stdout).toContain('Common Flags');
      expect(result.stdout).toContain('--cover');
      expect(result.stdout).toContain('--allow-network');
      expect(result.stdout).toContain('Output Contract');
      expect(result.stdout).toContain('Paged.js timeout');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits review dashboard and plan report runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-review-'));
    try {
      const dashboard = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section review-dashboard',
        home,
      );
      const report = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-file-review-report',
        home,
      );

      expect(dashboard.status).toBe(0);
      expect(dashboard.stdout).toContain('REVIEW READINESS DASHBOARD');
      expect(dashboard.stdout).toContain('gstack-review-read');
      expect(dashboard.stdout).toContain('codex-plan-review');

      expect(report.status).toBe(0);
      expect(report.stdout).toContain('GSTACK REVIEW REPORT');
      expect(report.stdout).toContain('delete-then-append flow');
      expect(report.stdout).toContain('Do NOT replace the section in place');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits CEO output next-step runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ceo-output-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-output-next-steps',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Required Outputs');
      expect(result.stdout).toContain('"NOT in scope"');
      expect(result.stdout).toContain('"What already exists"');
      expect(result.stdout).toContain('"Dream state delta"');
      expect(result.stdout).toContain('Error & Rescue Registry');
      expect(result.stdout).toContain('Failure Modes Registry');
      expect(result.stdout).toContain('AskUserQuestion. Never batch TODOs');
      expect(result.stdout).toContain('Completion Summary');
      expect(result.stdout).toContain('Unresolved Decisions');
      expect(result.stdout).toContain('gstack-review-log');
      expect(result.stdout).toContain('review-dashboard');
      expect(result.stdout).toContain('plan-file-review-report');
      expect(result.stdout).toContain('Review Chaining');
      expect(result.stdout).toContain('/plan-eng-review');
      expect(result.stdout).toContain('/plan-design-review');
      expect(result.stdout).toContain('docs/designs');
      expect(result.stdout).toContain('Formatting Rules');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits review Fix-First runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-review-fix-first-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section review-fix-first-flow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 5a: Classify each finding');
      expect(result.stdout).toContain('AUTO-FIX or ASK');
      expect(result.stdout).toContain('test_stub');
      expect(result.stdout).toContain('ONE AskUserQuestion');
      expect(result.stdout).toContain('Verification of claims');
      expect(result.stdout).toContain('Greptile comment resolution');
      expect(result.stdout).toContain('False Positive reply template');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits review advisory runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-review-advisory-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section review-advisory-checks',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Workspace-Aware Queue Status');
      expect(result.stdout).toContain('BRANCH_VERSION');
      expect(result.stdout).toContain('Slop Scan');
      expect(result.stdout).toContain('TODOS Cross-Reference');
      expect(result.stdout).toContain('Documentation Staleness Check');
      expect(result.stdout).toContain('Persist Eng Review Result');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-review-log`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits review lifecycle runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-review-lifecycle-'));
    try {
      const sections = [
        ['review-scope-drift', ['SCOPE CREEP detection', 'MISSING REQUIREMENTS detection']],
        ['review-plan-completion-audit', ['Plan File Discovery', 'Actionable Item Extraction', 'Integration with Scope Drift Detection']],
        ['review-confidence-calibration', ['confidence score', '9-10', '[P1] (confidence:']],
        ['review-cross-review-dedup', ['gstack-review-read', 'skipped', 'Pre-Landing Review']],
        ['review-adversarial-step', ['Claude adversarial subagent', 'Codex adversarial', 'ADVERSARIAL REVIEW SYNTHESIS']],
      ] as const;

      for (const [section, expected] of sections) {
        const result = runBash(
          `bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ${section}`,
          home,
        );

        expect(result.status).toBe(0);
        for (const needle of expected) {
          expect(result.stdout).toContain(needle);
        }
        expect(result.stdout).not.toContain('{{BIN_DIR}}');
        expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
      }
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits mode-specific Review Army sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-review-army-'));
    try {
      const review = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section review-army --mode review',
        home,
      );
      const ship = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section review-army --mode ship',
        home,
      );

      expect(review.status).toBe(0);
      expect(review.stdout).toContain('Step 4.5: Review Army');
      expect(review.stdout).toContain('Step 4.6: Collect and merge findings');
      expect(review.stdout).toContain('testing.md');
      expect(review.stdout).toContain('PR Quality Score');

      expect(ship.status).toBe(0);
      expect(ship.stdout).toContain('Step 9.1: Review Army');
      expect(ship.stdout).toContain('Step 9.2: Collect and merge findings');
      expect(ship.stdout).toContain('the Fix-First flow');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Codex plan-review runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-codex-plan-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section codex-plan-review',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Independent Plan Challenge');
      expect(result.stdout).toContain('which codex');
      expect(result.stdout).toContain('CODEX_NOT_AVAILABLE');
      expect(result.stdout).toContain('OUTSIDE VOICE (Claude subagent)');
      expect(result.stdout).toContain('CROSS-MODEL TENSION');
      expect(result.stdout).toContain('User Sovereignty');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Codex second-opinion runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-codex-second-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section codex-second-opinion',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Cross-Model Second Opinion');
      expect(result.stdout).toContain('which codex');
      expect(result.stdout).toContain('CODEX_NOT_AVAILABLE');
      expect(result.stdout).toContain('SECOND OPINION (Claude subagent)');
      expect(result.stdout).toContain('Where Claude agrees with the second opinion');
      expect(result.stdout).toContain('Codex challenged premise');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Codex review mode runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-codex-review-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section codex-review-mode',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Review Mode');
      expect(result.stdout).toContain('codex review');
      expect(result.stdout).toContain('filesystem boundary');
      expect(result.stdout).toContain('CODEX SAYS (code review)');
      expect(result.stdout).toContain('GATE: PASS');
      expect(result.stdout).toContain('Synthesis recommendation');
      expect(result.stdout).toContain('CROSS-MODEL ANALYSIS');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Codex setup/routing runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-codex-setup-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section codex-setup-routing',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Codex Setup And Routing');
      expect(result.stdout).toContain('CODEX_BIN=$(which codex');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-codex-probe`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-paths`);
      expect(result.stdout).toContain('AUTH_FAILED');
      expect(result.stdout).toContain('/codex review');
      expect(result.stdout).toContain('--xhigh');
      expect(result.stdout).toContain('--enable web_search_cached');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Claude review mode runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-claude-review-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section claude-review-mode',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Claude Review Mode');
      expect(result.stdout).toContain('claude -p');
      expect(result.stdout).toContain('--disable-slash-commands');
      expect(result.stdout).toContain('--tools ""');
      expect(result.stdout).toContain('CLAUDE SAYS (code review)');
      expect(result.stdout).toContain('Nothing to review');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Claude challenge and consult mode runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-claude-modes-'));
    try {
      const challenge = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section claude-challenge-mode',
        home,
      );
      const consult = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section claude-consult-mode',
        home,
      );

      expect(challenge.status).toBe(0);
      expect(challenge.stdout).toContain('Claude Challenge Mode');
      expect(challenge.stdout).toContain('adversarial Claude Code reviewer');
      expect(challenge.stdout).toContain('CLAUDE SAYS (adversarial challenge)');
      expect(challenge.stdout).toContain('--tools ""');
      expect(challenge.stdout).not.toContain('{{BIN_DIR}}');

      expect(consult.status).toBe(0);
      expect(consult.stdout).toContain('Claude Consult Mode');
      expect(consult.stdout).toContain('claude-session-id');
      expect(consult.stdout).toContain('--allowedTools Read,Grep,Glob');
      expect(consult.stdout).toContain('--disallowedTools Bash,Edit,Write');
      expect(consult.stdout).toContain('CLAUDE SAYS (consult)');
      expect(consult.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits health scoring/reporting runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-health-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section health-scoring-reporting',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Health Workflow, Scoring, Reporting, And Trends');
      expect(result.stdout).toContain('Step 1: Detect Health Stack');
      expect(result.stdout).toContain('TYPECHECK: tsc --noEmit');
      expect(result.stdout).toContain('Step 2: Run Tools');
      expect(result.stdout).toContain('TOOL:typecheck');
      expect(result.stdout).toContain('Type check | 22%');
      expect(result.stdout).toContain('GBrain');
      expect(result.stdout).toContain('COMPOSITE SCORE');
      expect(result.stdout).toContain('health-history.jsonl');
      expect(result.stdout).toContain('HEALTH TREND');
      expect(result.stdout).toContain('RECOMMENDATIONS');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits Codex challenge and consult mode runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-codex-modes-'));
    try {
      const challenge = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section codex-challenge-mode',
        home,
      );
      const consult = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section codex-consult-mode',
        home,
      );

      expect(challenge.status).toBe(0);
      expect(challenge.stdout).toContain('Challenge (Adversarial) Mode');
      expect(challenge.stdout).toContain('JSONL output');
      expect(challenge.stdout).toContain('[codex thinking]');
      expect(challenge.stdout).toContain('Synthesis recommendation');
      expect(challenge.stdout).not.toContain('{{BIN_DIR}}');

      expect(consult.status).toBe(0);
      expect(consult.stdout).toContain('Consult Mode');
      expect(consult.stdout).toContain('SESSION_ID');
      expect(consult.stdout).toContain('embed content');
      expect(consult.stdout).toContain('Synthesis recommendation');
      expect(consult.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits mode-specific coverage audit sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-coverage-'));
    try {
      const plan = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section test-coverage-audit --mode plan',
        home,
      );
      const ship = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section test-coverage-audit --mode ship',
        home,
      );

      expect(plan.status).toBe(0);
      expect(plan.stdout).toContain('Trace every codepath in the plan');
      expect(plan.stdout).toContain('eng-review-test-plan');
      expect(ship.status).toBe(0);
      expect(ship.stdout).toContain('Trace every codepath changed');
      expect(ship.stdout).toContain('Coverage gate');
      expect(ship.stdout).toContain('ship-test-plan');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship coverage and pre-landing runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-lifecycle-'));
    try {
      const sections = [
        ['ship-coverage-audit', ['subagent_type: "general-purpose"', 'test-coverage-audit -M ship', 'LAST LINE', 'coverage_pct']],
        ['ship-prelanding-review', ['Design Review Lite', 'review-army -M ship', 'ship-cross-review-dedup', 'via":"ship']],
        ['ship-cross-review-dedup', ['previously skipped by user', 'gstack-review-read', 'Pre-Landing Review']],
        ['ship-adversarial-step', ['Claude Adversarial Subagent', 'Codex Adversarial Challenge', 'Step 5', 'adversarial-review', 'ADVERSARIAL REVIEW SYNTHESIS']],
      ] as const;

      for (const [section, expected] of sections) {
        const result = runBash(
          `bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ${section}`,
          home,
        );

        expect(result.status).toBe(0);
        for (const needle of expected) {
          expect(result.stdout).toContain(needle);
        }
        expect(result.stdout).not.toContain('{{BIN_DIR}}');
        expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
      }
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship eval-suite runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-evals-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-eval-suites',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Evals are mandatory when prompt-related files change');
      expect(result.stdout).toContain('PROMPT_SOURCE_FILES');
      expect(result.stdout).toContain('EVAL_JUDGE_TIER=full');
      expect(result.stdout).toContain('cost dashboard');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship TODO and WIP runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-cold-'));
    try {
      const todos = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-todos-workflow',
        home,
      );
      const wip = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-wip-squash',
        home,
      );

      expect(todos.status).toBe(0);
      expect(todos.stdout).toContain('TODOS-format.md');
      expect(todos.stdout).toContain('Be conservative');
      expect(wip.status).toBe(0);
      expect(wip.stdout).toContain('WIP_COMMITS');
      expect(wip.stdout).toContain('NEVER blind `git reset --soft`');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-deploy platform config runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-deploy-platform-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-deploy-platform-config',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Setup Deploy Platform Config');
      expect(result.stdout).toContain('Step 1: Existing config');
      expect(result.stdout).toContain('grep -A 20 "## Deploy Configuration"');
      expect(result.stdout).toContain('Step 2: Detect platform');
      expect(result.stdout).toContain('gstack-deploy-detect');
      expect(result.stdout).toContain('Fly.io');
      expect(result.stdout).toContain('https://{app}.fly.dev');
      expect(result.stdout).toContain('Render');
      expect(result.stdout).toContain('Vercel');
      expect(result.stdout).toContain('Netlify');
      expect(result.stdout).toContain('GitHub Actions only');
      expect(result.stdout).toContain('## Deploy Configuration');
      expect(result.stdout).toContain('curl -sf "{health-check-url}"');
      expect(result.stdout).toContain('DEPLOY CONFIGURATION - COMPLETE');
      expect(result.stdout).toContain('Important Rules');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship core audit and commit runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-core-'));
    try {
      const plan = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-plan-completion-audit',
        home,
      );
      const commits = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-bisectable-commits',
        home,
      );
      const verification = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-plan-verification',
        home,
      );

      expect(plan.status).toBe(0);
      expect(plan.stdout).toContain('Step 8: Plan Completion Audit');
      expect(plan.stdout).toContain('Plan File Discovery');
      expect(plan.stdout).toContain('Verification Mode');
      expect(plan.stdout).toContain('Path concreteness rule');
      expect(plan.stdout).toContain('Per-item confirmation is mandatory');
      expect(plan.stdout).toContain('LAST LINE');
      expect(plan.stdout).toContain('do NOT silently pass');
      expect(plan.stdout).not.toContain('{{BIN_DIR}}');
      expect(plan.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(commits.status).toBe(0);
      expect(commits.stdout).toContain('Step 15.1: Bisectable Commits');
      expect(commits.stdout).toContain('one coherent change');
      expect(commits.stdout).toContain('VERSION + CHANGELOG + TODOS.md');
      expect(commits.stdout).toContain('Each commit must be independently valid');
      expect(commits.stdout).toContain('<HOST_CO_AUTHOR_TRAILER_FROM_LOADER>');
      expect(commits.stdout).not.toContain('{{BIN_DIR}}');
      expect(commits.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(verification.status).toBe(0);
      expect(verification.stdout).toContain('Ship Plan Verification');
      expect(verification.stdout).toContain('Step 8.1: Plan Verification');
      expect(verification.stdout).toContain('localhost:3000');
      expect(verification.stdout).toContain('NO_SERVER');
      expect(verification.stdout).toContain('qa-only/SKILL.md');
      expect(verification.stdout).toContain('Verification Results');
      expect(verification.stdout).not.toContain('{{BIN_DIR}}');
      expect(verification.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship version-bump runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-version-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-version-bump',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 12: Version bump');
      expect(result.stdout).toContain('STATE: FRESH');
      expect(result.stdout).toContain('ALREADY_BUMPED');
      expect(result.stdout).toContain('DRIFT_STALE_PKG');
      expect(result.stdout).toContain('gstack-next-version');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-learnings-search`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship changelog runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-changelog-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-changelog-workflow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 13: CHANGELOG');
      expect(result.stdout).toContain('git log <base>..HEAD --oneline');
      expect(result.stdout).toContain('git diff <base>...HEAD');
      expect(result.stdout).toContain('Group commits by theme');
      expect(result.stdout).toContain('### Added');
      expect(result.stdout).toContain('Every commit must map to at least one bullet point');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship release gate runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-gates-'));
    try {
      const distribution = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-distribution-pipeline',
        home,
      );
      const greptile = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-greptile-review',
        home,
      );
      const verification = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-verification-gate',
        home,
      );
      const push = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-push',
        home,
      );

      expect(distribution.status).toBe(0);
      expect(distribution.stdout).toContain('Distribution Pipeline Check');
      expect(distribution.stdout).toContain('release workflow');
      expect(distribution.stdout).toContain('GITLAB_CI_RELEASE');

      expect(greptile.status).toBe(0);
      expect(greptile.stdout).toContain('Greptile review comments');
      expect(greptile.stdout).toContain('escalation_tier');
      expect(greptile.stdout).toContain(`${process.cwd()}/review/greptile-triage.md`);
      expect(greptile.stdout).toContain('valid_actionable');
      expect(greptile.stdout).toContain('false_positive');
      expect(greptile.stdout).not.toContain('{{BIN_DIR}}');
      expect(greptile.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(verification.status).toBe(0);
      expect(verification.stdout).toContain('Verification Gate');
      expect(verification.stdout).toContain('NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE');
      expect(verification.stdout).toContain('Stale output from Step 5 is NOT acceptable');

      expect(push.status).toBe(0);
      expect(push.stdout).toContain('ALREADY_PUSHED');
      expect(push.stdout).toContain('PUSH_NEEDED');
      expect(push.stdout).toContain('git push -u origin <branch-name>');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits ship finalization runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-ship-finalization-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section ship-finalization',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 18: Documentation sync');
      expect(result.stdout).toContain('document-release');
      expect(result.stdout).toContain('Step 19: Create PR/MR');
      expect(result.stdout).toContain('gh pr create');
      expect(result.stdout).toContain('glab mr create');
      expect(result.stdout).toContain('gstack-pr-title-rewrite.sh');
      expect(result.stdout).toContain('## Test Coverage');
      expect(result.stdout).toContain('## Documentation');
      expect(result.stdout).toContain('Step 20: Persist ship metrics');
      expect(result.stdout).toContain('coverage_pct');
      expect(result.stdout).toContain('plan_items_total');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-pr-title-rewrite.sh`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits document-release finalization runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-document-release-finalization-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section document-release-finalization',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 9: Commit & Output');
      expect(result.stdout).toContain('git status');
      expect(result.stdout).toContain('never `git add -A` or `git add .`');
      expect(result.stdout).toContain('## Documentation');
      expect(result.stdout).toContain('doc diff preview');
      expect(result.stdout).toContain('PR/MR title sync');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-pr-title-rewrite.sh`);
      expect(result.stdout).toContain('Documentation health:');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits context-save runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-context-save-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section context-save-flow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Context Save Flow');
      expect(result.stdout).toContain('git status --short');
      expect(result.stdout).toContain('SESSION_DURATION_S=$DURATION');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-paths`);
      expect(result.stdout).toContain("tr -cd 'a-z0-9.-'");
      expect(result.stdout).toContain('status: in-progress');
      expect(result.stdout).toContain('CONTEXT SAVED');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits context-save list runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-context-save-list-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section context-save-list-flow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Context Save List Flow');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-paths`);
      expect(result.stdout).toContain('CHECKPOINT_DIR="$GSTACK_STATE_ROOT/projects/$SLUG/checkpoints"');
      expect(result.stdout).toContain('find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md" -type f');
      expect(result.stdout).toContain('current branch only');
      expect(result.stdout).toContain('SAVED CONTEXTS (all branches)');
      expect(result.stdout).toContain('No saved contexts yet. Run /context-save to save your current working state.');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits context-restore runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-context-restore-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section context-restore-flow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Context Restore Flow');
      expect(result.stdout).toContain('find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md"');
      expect(result.stdout).toContain('sort -r | head -20');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-paths`);
      expect(result.stdout).toContain('NO_CHECKPOINTS');
      expect(result.stdout).toContain('RESUMING CONTEXT');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits document-release audit runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-document-release-audit-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section document-release-audit-workflow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Document Release Audit Workflow');
      expect(result.stdout).toContain('git diff <base>...HEAD --stat');
      expect(result.stdout).toContain('find . -maxdepth 2 -name "*.md"');
      expect(result.stdout).toContain('README.md');
      expect(result.stdout).toContain('ARCHITECTURE.md');
      expect(result.stdout).toContain('CONTRIBUTING.md');
      expect(result.stdout).toContain('CLAUDE.md');
      expect(result.stdout).toContain('Auto-update');
      expect(result.stdout).toContain('AskUserQuestion');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits document-release maintenance runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-document-release-maintenance-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section document-release-maintenance',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Document Release Maintenance Pass');
      expect(result.stdout).toContain('NEVER CLOBBER CHANGELOG ENTRIES');
      expect(result.stdout).toContain('Discoverability');
      expect(result.stdout).toContain('TODOS.md Cleanup');
      expect(result.stdout).toContain('NEVER BUMP VERSION WITHOUT ASKING');
      expect(result.stdout).toContain('VERSION: Already bumped to vX.Y.Z, covers all changes.');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan-tune question-log runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-tune-question-log-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-question-log',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Plan Tune Question Log Review');
      expect(result.stdout).toContain('question-log.jsonl');
      expect(result.stdout).toContain('NO_LOG');
      expect(result.stdout).toContain('followed_recommendation');
      expect(result.stdout).toContain('followed:');
      expect(result.stdout).toContain('overridden:');
      expect(result.stdout).toContain('Want to set a preference on any of these?');
      expect(result.stdout).toContain('Do not end with a terse status-only message');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan-tune setup runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-tune-setup-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-setup',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Plan Tune Setup Flow');
      expect(result.stdout).toContain('question_tuning');
      expect(result.stdout).toContain('Question tuning is off');
      expect(result.stdout).toContain('Enable + set up');
      expect(result.stdout).toContain('scope_appetite');
      expect(result.stdout).toContain('risk_tolerance');
      expect(result.stdout).toContain('detail_preference');
      expect(result.stdout).toContain('autonomy');
      expect(result.stdout).toContain('architecture_care');
      expect(result.stdout).toContain('0.25/0.5/0.85');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-developer-profile --read`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-paths`);
      expect(result.stdout).toContain('developer-profile.json');
      expect(result.stdout).toContain('Profile set. Question tuning is now on.');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan-tune profile runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-tune-profile-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-profile',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Plan Tune Profile, Gap, And Stats');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-developer-profile --profile`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-developer-profile --vibe`);
      expect(result.stdout).toContain('sample_size >= 20');
      expect(result.stdout).toContain('gstack-developer-profile --gap');
      expect(result.stdout).toContain('Never auto-update declared');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-question-preference --stats`);
      expect(result.stdout).toContain('TOTAL_LOGGED');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan-tune preferences runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-tune-preferences-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-tune-preferences',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Plan Tune Preferences And Declared Profile Mutations');
      expect(result.stdout).toContain('never-ask');
      expect(result.stdout).toContain('always-ask');
      expect(result.stdout).toContain('ask-only-for-one-way');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-question-preference --write`);
      expect(result.stdout).toContain('source":"plan-tune');
      expect(result.stdout).toContain('user-origin');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-paths`);
      expect(result.stdout).toContain('developer-profile.json');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits skillify runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-skillify-'));
    try {
      const scrapePrototype = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section scrape-prototype-flow',
        home,
      );
      const provenance = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section skillify-provenance-naming',
        home,
      );
      const synthesis = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section skillify-artifact-synthesis',
        home,
      );
      const staging = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section skillify-stage-approval',
        home,
      );
      const verify = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section skillify-verify-limits',
        home,
      );

      expect(scrapePrototype.status).toBe(0);
      expect(scrapePrototype.stdout).toContain('Scrape Prototype Flow');
      expect(scrapePrototype.stdout).toContain('$B goto <url>');
      expect(scrapePrototype.stdout).toContain('Say /skillify to make this a permanent skill');
      expect(scrapePrototype.stdout).toContain('one JSON document on stdout');
      expect(scrapePrototype.stdout).not.toContain('{{BIN_DIR}}');
      expect(scrapePrototype.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(provenance.status).toBe(0);
      expect(provenance.stdout).toContain('Iron Contract');
      expect(provenance.stdout).toContain('No recent /scrape result found');
      expect(provenance.stdout).toContain('Step 2 - Propose Name + Triggers');
      expect(provenance.stdout).toContain('$B skill list');
      expect(provenance.stdout).not.toContain('{{BIN_DIR}}');
      expect(provenance.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(synthesis.status).toBe(0);
      expect(synthesis.stdout).toContain('Synthesize script.ts');
      expect(synthesis.stdout).toContain('parseFromHtml');
      expect(synthesis.stdout).toContain('Capture The Fixture');
      expect(synthesis.stdout).toContain('script.test.ts');
      expect(synthesis.stdout).toContain('browse-client.ts');
      expect(synthesis.stdout).not.toContain('{{BIN_DIR}}');
      expect(synthesis.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(staging.status).toBe(0);
      expect(staging.stdout).toContain('stageSkill');
      expect(staging.stdout).toContain('$B skill test');
      expect(staging.stdout).toContain('Approval Gate');
      expect(staging.stdout).toContain('commitSkill');
      expect(staging.stdout).toContain('discardStaged');
      expect(staging.stdout).not.toContain('{{BIN_DIR}}');
      expect(staging.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(verify.status).toBe(0);
      expect(verify.stdout).toContain('Confirm + Verify');
      expect(verify.stdout).toContain('$B skill run <name>');
      expect(verify.stdout).toContain('Limits - Be Honest');
      expect(verify.stdout).toContain('What This Skill Does Not Do');
      expect(verify.stdout).not.toContain('{{BIN_DIR}}');
      expect(verify.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design rubric runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-rubrics-'));
    try {
      const setup = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-setup',
        home,
      );
      const ux = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-ux-principles',
        home,
      );
      const hardRules = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-hard-rules',
        home,
      );
      const methodology = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-methodology',
        home,
      );

      expect(setup.status).toBe(0);
      expect(setup.stdout).toContain('Design Setup');
      expect(setup.stdout).toContain('DESIGN_READY');
      expect(setup.stdout).toContain('DESIGN_NOT_AVAILABLE');
      expect(setup.stdout).toContain('BROWSE_READY');
      expect(setup.stdout).toContain('BROWSE_NOT_AVAILABLE');
      expect(setup.stdout).toContain('$D generate');
      expect(setup.stdout).toContain('$D variants');
      expect(setup.stdout).toContain('$D compare');
      expect(setup.stdout).toContain('~/.gstack/projects/$SLUG/designs/');
      expect(setup.stdout).not.toContain('{{BIN_DIR}}');
      expect(setup.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(ux.status).toBe(0);
      expect(ux.stdout).toContain('Design Philosophy');
      expect(ux.stdout).toContain('Design Principles');
      expect(ux.stdout).toContain('Cognitive Patterns');
      expect(ux.stdout).toContain('Subtraction default');
      expect(ux.stdout).toContain('Three Laws Of Usability');
      expect(ux.stdout).toContain('Goodwill Reservoir');
      expect(ux.stdout).toContain('Mobile');

      expect(hardRules.status).toBe(0);
      expect(hardRules.stdout).toContain('Design Hard Rules');
      expect(hardRules.stdout).toContain('Hard Rejection Criteria');
      expect(hardRules.stdout).toContain('Litmus Checks');
      expect(hardRules.stdout).toContain('AI Slop Blacklist');

      expect(methodology.status).toBe(0);
      expect(methodology.stdout).toContain('Design Review Methodology');
      expect(methodology.stdout).toContain('Phase 1: First Impression');
      expect(methodology.stdout).toContain('Checklist Categories');
      expect(methodology.stdout).toContain('Phase 6: Compile Report');
      expect(methodology.stdout).not.toContain('{{BIN_DIR}}');
      expect(methodology.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design outside voices runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-outside-voices-'));
    try {
      const plan = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-outside-voices-plan-review',
        home,
      );
      const review = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-outside-voices-source-audit',
        home,
      );
      const consult = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-outside-voices-consultation',
        home,
      );

      expect(plan.status).toBe(0);
      expect(plan.stdout).toContain('Design Outside Voices - Plan Review');
      expect(plan.stdout).toContain('LITMUS SCORECARD');
      expect(plan.stdout).toContain('model_reasoning_effort="high"');
      expect(plan.stdout).toContain('gstack-review-log');
      expect(plan.stdout).not.toContain('{{BIN_DIR}}');
      expect(plan.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(review.status).toBe(0);
      expect(review.stdout).toContain('Design Outside Voices - Source Audit');
      expect(review.stdout).toContain('source-code design audit');
      expect(review.stdout).toContain('file:line');
      expect(review.stdout).toContain('model_reasoning_effort="high"');
      expect(review.stdout).not.toContain('{{BIN_DIR}}');
      expect(review.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(consult.status).toBe(0);
      expect(consult.stdout).toContain('Design Outside Voices - Consultation');
      expect(consult.stdout).toContain('design direction');
      expect(consult.stdout).toContain('model_reasoning_effort="medium"');
      expect(consult.stdout).toContain('Phase 3 proposal');
      expect(consult.stdout).not.toContain('{{BIN_DIR}}');
      expect(consult.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design-review fix/report runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-review-fix-'));
    try {
      const setup = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-review-setup',
        home,
      );
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-review-fix-verify-report',
        home,
      );

      expect(setup.status).toBe(0);
      expect(setup.stdout).toContain('Design Review Setup Runtime');
      expect(setup.stdout).toContain('git status --porcelain');
      expect(setup.stdout).toContain('AskUserQuestion');
      expect(setup.stdout).toContain('Mode: cdp');
      expect(setup.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(setup.stdout).not.toContain('{{BIN_DIR}}');
      expect(setup.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Phase 7 - Triage');
      expect(result.stdout).toContain('Phase 8 - Fix Loop');
      expect(result.stdout).toContain('Target Mockup');
      expect(result.stdout).toContain('before/after screenshot pair');
      expect(result.stdout).toContain('DESIGN-FIX RISK');
      expect(result.stdout).toContain('Phase 10 - Report');
      expect(result.stdout).toContain('TODOS.md Update');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design-consultation runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-consultation-'));
    try {
      const proposal = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-consultation-proposal-guidance',
        home,
      );
      const preview = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-consultation-preview-output',
        home,
      );
      const research = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-consultation-research',
        home,
      );
      const aiMockups = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-consultation-ai-mockups',
        home,
      );
      const tasteProfile = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-consultation-taste-profile',
        home,
      );

      expect(proposal.status).toBe(0);
      expect(proposal.stdout).toContain('Phase 3: The Complete Proposal');
      expect(proposal.stdout).toContain('AskUserQuestion Q2');
      expect(proposal.stdout).toContain('SAFE CHOICES');
      expect(proposal.stdout).toContain('RISKS');
      expect(proposal.stdout).toContain('Phase 4: Drill-downs');
      expect(proposal.stdout).toContain('Your Design Knowledge');
      expect(proposal.stdout).toContain('Font blacklist');
      expect(proposal.stdout).toContain('Overused fonts');
      expect(proposal.stdout).toContain('Anti-convergence directive');
      expect(proposal.stdout).toContain('AI slop anti-patterns');
      expect(proposal.stdout).toContain('Coherence Validation');
      expect(proposal.stdout).not.toContain('{{BIN_DIR}}');
      expect(proposal.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(preview.status).toBe(0);
      expect(preview.stdout).toContain('Preview Page Requirements');
      expect(preview.stdout).toContain('single, self-contained HTML file');
      expect(preview.stdout).toContain('Light/dark mode toggle');
      expect(preview.stdout).toContain('Phase 6: Write DESIGN.md & Confirm');
      expect(preview.stdout).toContain('## Product Context');
      expect(preview.stdout).toContain('Always read DESIGN.md before making any visual or UI decisions');
      expect(preview.stdout).not.toContain('{{BIN_DIR}}');
      expect(preview.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(research.status).toBe(0);
      expect(research.stdout).toContain('Design Consultation Research');
      expect(research.stdout).toContain('Three-Layer Synthesis');
      expect(research.stdout).toContain('Eureka Check');
      expect(research.stdout).toContain('Graceful degradation');
      expect(research.stdout).not.toContain('{{BIN_DIR}}');
      expect(research.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(aiMockups.status).toBe(0);
      expect(aiMockups.stdout).toContain('Design Consultation AI Mockups');
      expect(aiMockups.stdout).toContain('$D variants');
      expect(aiMockups.stdout).toContain('Quality Gate');
      expect(aiMockups.stdout).toContain('$D extract');
      expect(aiMockups.stdout).toContain('Plan Mode Vs Implementation Mode');
      expect(aiMockups.stdout).not.toContain('{{BIN_DIR}}');
      expect(aiMockups.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(tasteProfile.status).toBe(0);
      expect(tasteProfile.stdout).toContain('Design Consultation Taste Profile');
      expect(tasteProfile.stdout).toContain('TASTE_PROFILE_FOUND');
      expect(tasteProfile.stdout).toContain('NO_TASTE_PROFILE');
      expect(tasteProfile.stdout).toContain('approved.json');
      expect(tasteProfile.stdout).toContain(`${process.cwd()}/bin/gstack-taste-update`);
      expect(tasteProfile.stdout).not.toContain('{{BIN_DIR}}');
      expect(tasteProfile.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits shared design feedback loop runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-feedback-loop-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-shotgun-feedback-loop',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Comparison Board + Feedback Loop');
      expect(result.stdout).toContain('$D compare');
      expect(result.stdout).toContain('SERVE_STARTED: port=XXXXX');
      expect(result.stdout).toContain('AskUserQuestion with board URL');
      expect(result.stdout).toContain('feedback.json');
      expect(result.stdout).toContain('feedback-pending.json');
      expect(result.stdout).toContain('SUBMIT_RECEIVED');
      expect(result.stdout).toContain('REGENERATE_RECEIVED');
      expect(result.stdout).toContain('regenerateAction');
      expect(result.stdout).toContain('remixSpec');
      expect(result.stdout).toContain('/api/reload');
      expect(result.stdout).toContain('approved.json');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits devex-review audit runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-devex-review-audit-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section devex-review-audit-workflow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Scope, Target Discovery, And Baseline');
      expect(result.stdout).toContain('gstack-review-read');
      expect(result.stdout).toContain('Step 1: Getting Started Audit');
      expect(result.stdout).toContain('API/CLI/SDK Ergonomics Audit');
      expect(result.stdout).toContain('Error Message Audit');
      expect(result.stdout).toContain('DX LIVE AUDIT - SCORECARD');
      expect(result.stdout).toContain('PLAN vs REALITY');
      expect(result.stdout).toContain('gstack-review-log');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-review-read`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design-html Pretext API runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-html-pretext-'));
    try {
      const input = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-html-input-routing',
        home,
      );
      const implementation = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-html-implementation-contract',
        home,
      );
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-html-pretext-api',
        home,
      );
      const preview = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-html-preview-finalization',
        home,
      );

      expect(input.status).toBe(0);
      expect(input.stdout).toContain('Step 0: Input Detection');
      expect(input.stdout).toContain('CEO_PLAN');
      expect(input.stdout).toContain('APPROVED');
      expect(input.stdout).toContain('Case A: approved.json exists');
      expect(input.stdout).toContain('Case C: nothing found');
      expect(input.stdout).toContain('Context summary');
      expect(input.stdout).not.toContain('{{BIN_DIR}}');
      expect(input.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(implementation.status).toBe(0);
      expect(implementation.stdout).toContain('Step 1: Design Analysis');
      expect(implementation.stdout).toContain('Smart Pretext API Routing');
      expect(implementation.stdout).toContain('Framework Detection');
      expect(implementation.stdout).toContain('Generate Pretext-Native HTML');
      expect(implementation.stdout).toContain('VENDOR_MISSING');
      expect(implementation.stdout).toContain('@chenglou/pretext');
      expect(implementation.stdout).toContain('contenteditable');
      expect(implementation.stdout).toContain('AI slop defaults');
      expect(implementation.stdout).not.toContain('{{BIN_DIR}}');
      expect(implementation.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Pretext Wiring Patterns');
      expect(result.stdout).toContain('Pattern 1: Basic height computation');
      expect(result.stdout).toContain('Pattern 2: Shrinkwrap / tight-fit containers');
      expect(result.stdout).toContain('Pattern 3: Text around obstacles');
      expect(result.stdout).toContain('Pattern 4: Full line-by-line rendering');
      expect(result.stdout).toContain('PRETEXT API CHEATSHEET');
      expect(result.stdout).toContain('prepare(text, font)');
      expect(result.stdout).toContain('layoutWithLines');
      expect(result.stdout).toContain('layoutNextLine');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(preview.status).toBe(0);
      expect(preview.stdout).toContain('Live Reload Server');
      expect(preview.stdout).toContain('python3 -m http.server');
      expect(preview.stdout).toContain('Preview + Refinement Loop');
      expect(preview.stdout).toContain('gstack-verify-mobile.png');
      expect(preview.stdout).toContain('finalized.json');
      expect(preview.stdout).toContain('One page per invocation');
      expect(preview.stdout).not.toContain('{{BIN_DIR}}');
      expect(preview.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design-shotgun variant generation runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-shotgun-generate-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-shotgun-generate-variants',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 3: Generate Variants');
      expect(result.stdout).toContain('Step 3a: Concept Generation');
      expect(result.stdout).toContain('Anti-convergence directive');
      expect(result.stdout).toContain('Step 3b: Concept Confirmation');
      expect(result.stdout).toContain('AskUserQuestion');
      expect(result.stdout).toContain('Launch N Agent subagents');
      expect(result.stdout).toContain('$D path propagation');
      expect(result.stdout).toContain('/tmp/ then cp');
      expect(result.stdout).toContain('Quality check');
      expect(result.stdout).toContain('Parallel generation failed');
      expect(result.stdout).toContain('_IMAGES');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits design-shotgun intake runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-design-shotgun-intake-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section design-shotgun-intake',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Design Shotgun Intake, Context, And Taste Memory');
      expect(result.stdout).toContain('PREVIOUS_SESSIONS_FOUND');
      expect(result.stdout).toContain('NO_PREVIOUS_SESSIONS');
      expect(result.stdout).toContain('$_DESIGN_BRIEF');
      expect(result.stdout).toContain('Standalone runs need five dimensions');
      expect(result.stdout).toContain('NO_LOCAL_SITE');
      expect(result.stdout).toContain('$D evolve');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-skill-guidance -x design-consultation-taste-profile`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-taste-update approved`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits land-and-deploy first-run runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-land-first-run-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section land-deploy-first-run',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('First-run dry-run validation');
      expect(result.stdout).toContain('DEPLOY INFRASTRUCTURE VALIDATION');
      expect(result.stdout).toContain('Validation failures are WARNINGs, not BLOCKERs');
      expect(result.stdout).toContain('First deploy dry-run');
      expect(result.stdout).toContain('gstack-review-read');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits land-and-deploy readiness gate runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-land-readiness-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section land-deploy-readiness-gate',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Pre-merge readiness gate');
      expect(result.stdout).toContain('Review staleness check');
      expect(result.stdout).toContain('Inline review offer');
      expect(result.stdout).toContain('PRE-MERGE READINESS REPORT');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-review-read`);
      expect(result.stdout).toContain(`${process.cwd()}/review/checklist.md`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits land-and-deploy version drift runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-land-version-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section land-deploy-version-drift',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 3.4: VERSION drift detection');
      expect(result.stdout).toContain('BRANCH_VERSION');
      expect(result.stdout).toContain('gstack-next-version');
      expect(result.stdout).toContain('VERSION drift detected');
      expect(result.stdout).toContain('Rerun /ship');
      expect(result.stdout).toContain('Do NOT auto-bump');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits land-and-deploy merge runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-land-merge-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section land-deploy-merge',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 4: Merge the PR');
      expect(result.stdout).toContain('gh pr merge --auto --delete-branch');
      expect(result.stdout).toContain('gh pr merge --squash --delete-branch');
      expect(result.stdout).toContain('Merge queue detection');
      expect(result.stdout).toContain('gh pr view --json state -q .state');
      expect(result.stdout).toContain('gh run list --branch <base>');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits land-and-deploy execution runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-land-execution-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section land-deploy-execution',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 5: Deploy strategy detection');
      expect(result.stdout).toContain('Step 6: Wait for deploy');
      expect(result.stdout).toContain('Step 7: Canary verification');
      expect(result.stdout).toContain('Step 8: Revert');
      expect(result.stdout).toContain('LAND & DEPLOY REPORT');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-diff-scope`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours resource pool runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-resources-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-resources',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Resource Pool');
      expect(result.stdout).toContain('GARRY TAN VIDEOS');
      expect(result.stdout).toContain('LIGHTCONE PODCAST');
      expect(result.stdout).toContain('YC STARTUP SCHOOL');
      expect(result.stdout).toContain('PAUL GRAHAM ESSAYS');
      expect(result.stdout).toContain('Vertical AI Agents Could Be 10X Bigger Than SaaS');
      expect(result.stdout).toContain('Relentlessly Resourceful');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours context gathering runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-context-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-context-gathering',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Office Hours Context Gathering');
      expect(result.stdout).toContain('CLAUDE.md');
      expect(result.stdout).toContain('git log --oneline -30');
      expect(result.stdout).toContain('Prior designs for this project');
      expect(result.stdout).toContain('Learnings Search');
      expect(result.stdout).toContain("Before we dig in - what's your goal with this?");
      expect(result.stdout).toContain('Building a startup');
      expect(result.stdout).toContain('Intrapreneurship');
      expect(result.stdout).toContain('Startup mode');
      expect(result.stdout).toContain('Builder mode');
      expect(result.stdout).toContain('has paying customers');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours mode runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-modes-'));
    try {
      const startup = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-startup-diagnostic',
        home,
      );
      const builder = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-builder-mode',
        home,
      );

      expect(startup.status).toBe(0);
      expect(startup.stdout).toContain('Startup Mode - YC Product Diagnostic');
      expect(startup.stdout).toContain('The Six Forcing Questions');
      expect(startup.stdout).toContain('Q3: Desperate Specificity');
      expect(startup.stdout).toContain('Narrowest Wedge');
      expect(startup.stdout).not.toContain('{{BIN_DIR}}');
      expect(startup.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(builder.status).toBe(0);
      expect(builder.stdout).toContain('Builder Mode - Design Partner');
      expect(builder.stdout).toContain('Delight is the currency');
      expect(builder.stdout).toContain('Wild exemplar');
      expect(builder.stdout).toContain('Startup mode');
      expect(builder.stdout).not.toContain('{{BIN_DIR}}');
      expect(builder.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours discovery and premise runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-discovery-'));
    try {
      const discovery = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-discovery',
        home,
      );
      const premise = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-premise-challenge',
        home,
      );

      expect(discovery.status).toBe(0);
      expect(discovery.stdout).toContain('Phase 2.5: Related Design Discovery');
      expect(discovery.stdout).toContain('Phase 2.75: Landscape Awareness');
      expect(discovery.stdout).toContain('Privacy gate');
      expect(discovery.stdout).toContain('generalized category terms');
      expect(discovery.stdout).toContain('three-layer synthesis');
      expect(discovery.stdout).toContain('EUREKA');
      expect(discovery.stdout).not.toContain('{{BIN_DIR}}');
      expect(discovery.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(premise.status).toBe(0);
      expect(premise.stdout).toContain('Phase 3: Premise Challenge');
      expect(premise.stdout).toContain('Is this the right problem?');
      expect(premise.stdout).toContain('distribution channel');
      expect(premise.stdout).toContain('PREMISES:');
      expect(premise.stdout).toContain('AskUserQuestion');
      expect(premise.stdout).not.toContain('{{BIN_DIR}}');
      expect(premise.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours Phase 4 runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-phase4-'));
    try {
      const alternatives = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-alternatives',
        home,
      );
      const signals = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-founder-signals',
        home,
      );

      expect(alternatives.status).toBe(0);
      expect(alternatives.stdout).toContain('Phase 4: Alternatives Generation');
      expect(alternatives.stdout).toContain('At least 2 approaches required');
      expect(alternatives.stdout).toContain('minimal viable');
      expect(alternatives.stdout).toContain('ideal architecture');
      expect(alternatives.stdout).toContain('creative/lateral');
      expect(alternatives.stdout).toContain('AskUserQuestion');
      expect(alternatives.stdout).toContain('STOP');
      expect(alternatives.stdout).not.toContain('{{BIN_DIR}}');
      expect(alternatives.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(signals.status).toBe(0);
      expect(signals.stdout).toContain('Phase 4.5: Founder Signal Synthesis');
      expect(signals.stdout).toContain('real problem');
      expect(signals.stdout).toContain('specific users');
      expect(signals.stdout).toContain('Defended premise with reasoning');
      expect(signals.stdout).toContain('Builder Profile Append');
      expect(signals.stdout).toContain('builder-profile.jsonl');
      expect(signals.stdout).toContain('resources_shown');
      expect(signals.stdout).not.toContain('{{BIN_DIR}}');
      expect(signals.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours visual design runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-visual-'));
    try {
      const mockup = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-design-mockup',
        home,
      );
      const sketch = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-design-sketch',
        home,
      );

      expect(mockup.status).toBe(0);
      expect(mockup.stdout).toContain('Office Hours Visual Design Mockups');
      expect(mockup.stdout).toContain('DESIGN_READY');
      expect(mockup.stdout).toContain('DESIGN_NOT_AVAILABLE');
      expect(mockup.stdout).toContain('office-hours-design-sketch');
      expect(mockup.stdout).toContain('$D variants');
      expect(mockup.stdout).toContain('$D compare');
      expect(mockup.stdout).toContain('approved.json');
      expect(mockup.stdout).not.toContain('{{BIN_DIR}}');
      expect(mockup.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(sketch.status).toBe(0);
      expect(sketch.stdout).toContain('Office Hours Visual Sketch');
      expect(sketch.stdout).toContain('DESIGN.md');
      expect(sketch.stdout).toContain('wireframe');
      expect(sketch.stdout).toContain('$B goto');
      expect(sketch.stdout).toContain('$B screenshot');
      expect(sketch.stdout).toContain('Outside design voices');
      expect(sketch.stdout).not.toContain('{{BIN_DIR}}');
      expect(sketch.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours design doc templates runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-templates-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-design-doc-templates',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Startup mode design doc template');
      expect(result.stdout).toContain('Builder mode design doc template');
      expect(result.stdout).toContain('Demand Evidence');
      expect(result.stdout).toContain('What Makes This Cool');
      expect(result.stdout).toContain('What I noticed about how you think');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours spec review loop runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-spec-review-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-spec-review-loop',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Dispatch Reviewer Subagent');
      expect(result.stdout).toContain('Completeness');
      expect(result.stdout).toContain('Consistency');
      expect(result.stdout).toContain('Clarity');
      expect(result.stdout).toContain('Scope');
      expect(result.stdout).toContain('Feasibility');
      expect(result.stdout).toContain('maximum of 3 iterations');
      expect(result.stdout).toContain('Convergence guard');
      expect(result.stdout).toContain('spec-review.jsonl');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits office-hours closing runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-office-hours-closing-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section office-hours-closing',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Phase 6: Handoff');
      expect(result.stdout).toContain('TIER = introduction');
      expect(result.stdout).toContain('TIER = welcome_back');
      expect(result.stdout).toContain('TIER = regular');
      expect(result.stdout).toContain('TIER = inner_circle');
      expect(result.stdout).toContain('Founder Resources');
      expect(result.stdout).toContain('office-hours-resources');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-skill-guidance`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits retro global-mode runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-retro-global-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section retro-global-mode',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Global Retrospective Mode');
      expect(result.stdout).toContain('gstack-global-discover');
      expect(result.stdout).toContain('Tweetable summary');
      expect(result.stdout).toContain('Your Week');
      expect(result.stdout).toContain('Global Engineering Retro');
      expect(result.stdout).toContain('~/.gstack/retros');
      expect(result.stdout).toContain('global-${today}-${next}.json');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits retro repo-mode runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-retro-repo-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section retro-repo-mode',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Non-git context');
      expect(result.stdout).toContain('Step 1: Gather Raw Data');
      expect(result.stdout).toContain('Summary Table');
      expect(result.stdout).toContain('Team Member Analysis');
      expect(result.stdout).toContain('Save Retro History');
      expect(result.stdout).toContain('Engineering Retro: [date range]');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain Supabase auto-provision runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-supabase-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-supabase-auto-provision',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Path 2a (Supabase, auto-provision');
      expect(result.stdout).toContain('Personal Access Token grants full read/write/delete access');
      expect(result.stdout).toContain('read_secret_to_env SUPABASE_ACCESS_TOKEN');
      expect(result.stdout).toContain('Which Supabase tier?');
      expect(result.stdout).toContain('gstack-gbrain-supabase-provision list-orgs');
      expect(result.stdout).toContain('INFLIGHT_REF');
      expect(result.stdout).toContain('gbrain init --non-interactive --json');
      expect(result.stdout).toContain('Revoke the PAT');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-gbrain-lib.sh`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits open-gstack-browser user guide runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-open-browser-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section open-gstack-browser-user-guide',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Open GStack Browser User Guide');
      expect(result.stdout).toContain('puzzle piece -> gstack browse -> pin -> gstack icon');
      expect(result.stdout).toContain('chrome://extensions');
      expect(result.stdout).toContain('$B goto https://news.ycombinator.com');
      expect(result.stdout).toContain('$B snapshot -i');
      expect(result.stdout).toContain('up to 5 minutes');
      expect(result.stdout).toContain('$B disconnect');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain flow controls runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-flow-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-flow-controls',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Setup GBrain Flow Controls');
      expect(result.stdout).toContain('/setup-gbrain --repo');
      expect(result.stdout).toContain('Where should your brain live?');
      expect(result.stdout).toContain('Remote gbrain MCP');
      expect(result.stdout).toContain('gstack-gbrain-repo-policy get');
      expect(result.stdout).toContain('gbrain import "$(pwd)" --no-embed');
      expect(result.stdout).toContain('repo-flip-only');
      expect(result.stdout).toContain('SUPABASE_ACCESS_TOKEN');
      expect(result.stdout).toContain('mkdir ~/.gstack/.setup-gbrain.lock.d');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain remote MCP runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-remote-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-remote-mcp',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Path 4 (Remote gbrain MCP');
      expect(result.stdout).toContain('read_secret_to_env GBRAIN_MCP_TOKEN');
      expect(result.stdout).toContain('gstack-gbrain-mcp-verify');
      expect(result.stdout).toContain('NETWORK / AUTH / MALFORMED');
      expect(result.stdout).toContain('Do NOT continue to Step 5a');
      expect(result.stdout).toContain('SERVER_VERSION');
      expect(result.stdout).toContain('URL_FORM_SUPPORTED');
      expect(result.stdout).toContain('Skip Steps 3, 4 (other paths), 5 (local doctor), 7.5');
      expect(result.stdout).toContain('unset GBRAIN_MCP_TOKEN');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-gbrain-lib.sh`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain local init runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-local-init-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-local-init',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Setup GBrain Local Init');
      expect(result.stdout).toContain('Path 1 (Supabase, existing URL)');
      expect(result.stdout).toContain('read_secret_to_env GBRAIN_POOLER_URL');
      expect(result.stdout).toContain('gstack-gbrain-supabase-verify');
      expect(result.stdout).toContain('GBRAIN_DATABASE_URL="$GBRAIN_POOLER_URL" gbrain init --non-interactive --json');
      expect(result.stdout).toContain('Path 2b (Supabase, manual)');
      expect(result.stdout).toContain('Connection Pooler');
      expect(result.stdout).toContain('Path 3 (PGLite local)');
      expect(result.stdout).toContain('gbrain init --pglite --json');
      expect(result.stdout).toContain('timeout 180s gbrain migrate --to supabase');
      expect(result.stdout).toContain('gbrain doctor --json');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-gbrain-lib.sh`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain MCP registration runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-mcp-registration-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-mcp-registration',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Setup GBrain MCP Registration');
      expect(result.stdout).toContain('which claude');
      expect(result.stdout).toContain('claude mcp add --scope user --transport http');
      expect(result.stdout).toContain('Authorization: Bearer $GBRAIN_MCP_TOKEN');
      expect(result.stdout).toContain('unset GBRAIN_MCP_TOKEN');
      expect(result.stdout).toContain('Token-storage note');
      expect(result.stdout).toContain('GBRAIN_BIN=$(command -v gbrain)');
      expect(result.stdout).toContain('claude mcp add --scope user gbrain -- "$GBRAIN_BIN" serve');
      expect(result.stdout).toContain('MCP registration skipped');
      expect(result.stdout).toContain('Restart any open Claude Code sessions');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain sync and ingest runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-sync-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-sync-ingest',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 7: Offer artifacts sync');
      expect(result.stdout).toContain('gstack-artifacts-init');
      expect(result.stdout).toContain('Send this to your brain admin');
      expect(result.stdout).toContain('gstack-gbrain-source-wireup --strict');
      expect(result.stdout).toContain('Step 7.5: Transcript & memory ingest gate');
      expect(result.stdout).toContain('gstack-memory-ingest --probe');
      expect(result.stdout).toMatch(/current repo\s+only, last 90 days/i);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-gbrain-sync --full --no-brain-sync`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits setup-gbrain finalization runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-setup-gbrain-finalization-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section setup-gbrain-finalization',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Step 8: Persist');
      expect(result.stdout).toContain('Mode: remote-http');
      expect(result.stdout).toContain('Mode: local-stdio');
      expect(result.stdout).toContain('GBrain Search Guidance');
      expect(result.stdout).toContain('gstack-gbrain-search-guidance:start');
      expect(result.stdout).toContain('Step 9: Smoke test');
      expect(result.stdout).toContain('Authorization: Bearer <YOUR_TOKEN>');
      expect(result.stdout).toContain('Step 10: GREEN/YELLOW/RED verdict block');
      expect(result.stdout).toContain('mode: remote-http');
      expect(result.stdout).toContain('mode: local-stdio');
      expect(result.stdout).toContain('/setup-gbrain --cleanup-orphans');
      expect(result.stdout).toContain('unset SUPABASE_ACCESS_TOKEN');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits sync-gbrain guidance-block runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-sync-gbrain-guidance-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section sync-gbrain-guidance-block',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Sync GBrain Guidance Block');
      expect(result.stdout).toContain('CAPABILITY_OK=1');
      expect(result.stdout).toContain('CAPABILITY_OK=0');
      expect(result.stdout).toContain('GBrain Search Guidance');
      expect(result.stdout).toContain('gstack-gbrain-search-guidance:start');
      expect(result.stdout).toContain('.gbrain-source');
      expect(result.stdout).toContain('gbrain code-def');
      expect(result.stdout).toContain('gbrain autopilot --install');
      expect(result.stdout).toContain('CLAUDE.md.sync-gbrain.tmp');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits autoplan final gate runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-autoplan-final-gate-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section autoplan-final-gate',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Pre-Gate Verification');
      expect(result.stdout).toContain('Premise challenge with specific premises named');
      expect(result.stdout).toContain('Architecture ASCII diagram produced');
      expect(result.stdout).toContain('Decision Audit Trail has at least one row');
      expect(result.stdout).toContain('Phase 4: Final Approval Gate');
      expect(result.stdout).toContain('/autoplan Review Complete');
      expect(result.stdout).toContain('User Challenges');
      expect(result.stdout).toContain('Approve as-is');
      expect(result.stdout).toContain('Approve with user challenge responses');
      expect(result.stdout).toContain('Cognitive load management');
      expect(result.stdout).toContain('Completion: Write Review Logs');
      expect(result.stdout).toContain('autoplan-voices');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-review-log`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits autoplan intake/preflight runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-autoplan-intake-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section autoplan-intake-preflight',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Phase 0: Intake + Restore Point');
      expect(result.stdout).toContain('# /autoplan Restore Point');
      expect(result.stdout).toContain('Original Plan State');
      expect(result.stdout).toContain('/autoplan restore point');
      expect(result.stdout).toContain('CLAUDE.md');
      expect(result.stdout).toContain('TODOS.md');
      expect(result.stdout).toContain('UI scope');
      expect(result.stdout).toContain('DX scope');
      expect(result.stdout).toContain('plan-ceo-review/SKILL.md');
      expect(result.stdout).toContain('Section skip list');
      expect(result.stdout).toContain('Phase 0.5: Codex Auth + Version Preflight');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-codex-probe`);
      expect(result.stdout).toContain('_gstack_codex_auth_probe');
      expect(result.stdout).toContain('_CODEX_AVAILABLE=false');
      expect(result.stdout).toContain('codex-unavailable');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits autoplan review phases runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-autoplan-review-phases-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section autoplan-review-phases',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Phase 1: CEO Review');
      expect(result.stdout).toContain('Phase 2: Design Review');
      expect(result.stdout).toContain('Phase 3: Eng Review');
      expect(result.stdout).toContain('Phase 3.5: DX Review');
      expect(result.stdout).toContain('CEO DUAL VOICES');
      expect(result.stdout).toContain('ENG DUAL VOICES');
      expect(result.stdout).toContain('DX DUAL VOICES');
      expect(result.stdout).toContain('Architecture ASCII diagram');
      expect(result.stdout).toContain('Test plan artifact');
      expect(result.stdout).toContain('Developer journey map');
      expect(result.stdout).toContain('USER CHALLENGE');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits investigate workflow runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-investigate-workflow-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section investigate-workflow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Investigate Workflow');
      expect(result.stdout).toContain('Root Cause Investigation');
      expect(result.stdout).toContain('Pattern Analysis');
      expect(result.stdout).toContain('Hypothesis Testing');
      expect(result.stdout).toContain('3-strike rule');
      expect(result.stdout).toContain('DEBUG REPORT');
      expect(result.stdout).toContain('gstack-learnings-log');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-learnings-search`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits pair-agent remote runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-pair-agent-remote-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section pair-agent-remote',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Pair Agent Remote Flow');
      expect(result.stdout).toContain('NGROK_INSTALLED');
      expect(result.stdout).toContain('NGROK_AUTHED');
      expect(result.stdout).toContain('$B pair-agent --client TARGET_HOST');
      expect(result.stdout).toContain('$B pair-agent --admin --client TARGET_HOST');
      expect(result.stdout).toContain('full instruction block');
      expect(result.stdout).toContain('ngrok config add-authtoken');
      expect(result.stdout).toContain('brew install ngrok');
      expect(result.stdout).toContain('snap install ngrok');
      expect(result.stdout).toContain('setup key expires in 5 minutes');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits pair-agent reference runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-pair-agent-reference-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section pair-agent-reference',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Pair Agent Reference');
      expect(result.stdout).toContain('Default read+write access');
      expect(result.stdout).toContain('Admin access');
      expect(result.stdout).toContain('Tab not owned by your agent');
      expect(result.stdout).toContain('Rate limit exceeded');
      expect(result.stdout).toContain('OpenClaw / AlphaClaw');
      expect(result.stdout).toContain('~/.codex/skills/gstack/browse-remote.json');
      expect(result.stdout).toContain('$B tunnel revoke AGENT_NAME');
      expect(result.stdout).toContain('$B tunnel rotate');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits benchmark analysis/reporting runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-benchmark-analysis-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section benchmark-analysis-reporting',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Benchmark Analysis And Reporting');
      expect(result.stdout).toContain('Phase 1: Setup');
      expect(result.stdout).toContain('Phase 3: Performance Data Collection');
      expect(result.stdout).toContain('Phase 4: Baseline Capture');
      expect(result.stdout).toContain('$B perf');
      expect(result.stdout).toContain('baseline.json');
      expect(result.stdout).toContain('PERFORMANCE REPORT - [url]');
      expect(result.stdout).toContain('REGRESSIONS DETECTED');
      expect(result.stdout).toContain('TOP 10 SLOWEST RESOURCES');
      expect(result.stdout).toContain('PERFORMANCE BUDGET CHECK');
      expect(result.stdout).toContain('FCP `< 1.8s`');
      expect(result.stdout).toContain('LCP `< 2.5s`');
      expect(result.stdout).toContain('last 5 benchmarks');
      expect(result.stdout).toContain('.gstack/benchmark-reports/{date}-benchmark.md');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits canary monitoring/reporting runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-canary-monitoring-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section canary-monitoring-reporting',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Canary Monitoring And Reporting');
      expect(result.stdout).toContain('Phase 1: Setup');
      expect(result.stdout).toContain('Phase 2: Baseline Capture');
      expect(result.stdout).toContain('baseline.json');
      expect(result.stdout).toContain('Phase 3: Page Discovery');
      expect(result.stdout).toContain('Phase 4: Pre-Deploy Snapshot');
      expect(result.stdout).toContain('CANARY ALERT');
      expect(result.stdout).toContain('Investigate now');
      expect(result.stdout).toContain('Rollback');
      expect(result.stdout).toContain('CANARY REPORT - [url]');
      expect(result.stdout).toContain('HEALTHY');
      expect(result.stdout).toContain('DEGRADED');
      expect(result.stdout).toContain('BROKEN');
      expect(result.stdout).toContain('.gstack/canary-reports/{date}-canary.md');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(result.stdout).toContain('"skill":"canary"');
      expect(result.stdout).toContain('Update baseline');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits gstack-upgrade flow runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-upgrade-flow-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section gstack-upgrade-flow',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('gstack Upgrade Flow');
      expect(result.stdout).toContain('Ask Or Auto-Upgrade');
      expect(result.stdout).toContain('Detect Install');
      expect(result.stdout).toContain('local-git');
      expect(result.stdout).toContain('.agents/skills/gstack');
      expect(result.stdout).toContain('Version Migrations');
      expect(result.stdout).toContain('Standalone `/gstack-upgrade`');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-config`);
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-update-check`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits CSO false-positive verification runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-cso-fp-'));
    try {
      const infra = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section cso-infra-supply-chain',
        home,
      );
      const aiSkill = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section cso-ai-skill-supply-chain',
        home,
      );
      const owasp = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section cso-owasp-stride-data',
        home,
      );
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section cso-false-positive-verification',
        home,
      );
      const report = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section cso-report-save',
        home,
      );

      expect(infra.status).toBe(0);
      expect(infra.stdout).toContain('Phase 2: Secrets Archaeology');
      expect(infra.stdout).toContain('Phase 3: Dependency Supply Chain');
      expect(infra.stdout).toContain('Phase 4: CI/CD Pipeline Security');
      expect(infra.stdout).toContain('Phase 5: Infrastructure Shadow Surface');
      expect(infra.stdout).toContain('Phase 6: Webhook And Integration Audit');
      expect(infra.stdout).toContain('pull_request_target');
      expect(infra.stdout).not.toContain('{{BIN_DIR}}');
      expect(infra.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(aiSkill.status).toBe(0);
      expect(aiSkill.stdout).toContain('Phase 7: LLM And AI Security');
      expect(aiSkill.stdout).toContain('Prompt injection vectors');
      expect(aiSkill.stdout).toContain('Phase 8: Skill Supply Chain');
      expect(aiSkill.stdout).toContain('AskUserQuestion');
      expect(aiSkill.stdout).not.toContain('{{BIN_DIR}}');
      expect(aiSkill.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(owasp.status).toBe(0);
      expect(owasp.stdout).toContain('OWASP Top 10 Assessment');
      expect(owasp.stdout).toContain('A01: Broken Access Control');
      expect(owasp.stdout).toContain('A10: Server-Side Request Forgery');
      expect(owasp.stdout).toContain('STRIDE Threat Model');
      expect(owasp.stdout).toContain('DATA CLASSIFICATION');
      expect(owasp.stdout).toContain('RESTRICTED');
      expect(owasp.stdout).not.toContain('{{BIN_DIR}}');
      expect(owasp.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('False Positive Filtering + Active Verification');
      expect(result.stdout).toContain('8/10 confidence gate');
      expect(result.stdout).toContain('2/10 confidence gate');
      expect(result.stdout).toContain('LLM cost/spend amplification');
      expect(result.stdout).toContain('pull_request_target');
      expect(result.stdout).toContain('SKILL.md files are NOT documentation');
      expect(result.stdout).toContain('Active Verification');
      expect(result.stdout).toContain('Variant Analysis');
      expect(result.stdout).toContain('Parallel Finding Verification');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(report.status).toBe(0);
      expect(report.stdout).toContain('CSO Report And Save Workflow');
      expect(report.stdout).toContain('SECURITY FINDINGS');
      expect(report.stdout).toContain('Confidence Calibration');
      expect(report.stdout).toContain('SECURITY POSTURE TREND');
      expect(report.stdout).toContain('Remediation Roadmap');
      expect(report.stdout).toContain('.gstack/security-reports/{date}-{HHMMSS}.json');
      expect(report.stdout).toContain('supply_chain_summary');
      expect(report.stdout).not.toContain('{{BIN_DIR}}');
      expect(report.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits CEO pre-review runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-ceo-pre-'));
    try {
      const principles = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-principles',
        home,
      );
      const pre = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-pre-review',
        home,
      );
      const scan = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-context-scan',
        home,
      );

      expect(principles.status).toBe(0);
      expect(principles.stdout).toContain('CEO Review Principles');
      expect(principles.stdout).toContain('Prime Directives');
      expect(principles.stdout).toContain('Engineering Preferences');
      expect(principles.stdout).toContain('Mode Quick Reference');
      expect(principles.stdout).toContain('COMPLETENESS IS CHEAP');

      expect(pre.status).toBe(0);
      expect(pre.stdout).toContain('CEO Thinking Patterns');
      expect(pre.stdout).toContain('Invocation Target Gate');
      expect(pre.stdout).toContain('Pre-Review System Audit');
      expect(pre.stdout).toContain('Design Doc Check');
      expect(pre.stdout).toContain('Handoff Note Check');
      expect(pre.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(pre.stdout).not.toContain('{{BIN_DIR}}');
      expect(pre.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(scan.status).toBe(0);
      expect(scan.stdout).toContain('CEO Review Context Scan');
      expect(scan.stdout).toContain('TODOS.md');
      expect(scan.stdout).toContain('Frontend/UI Scope Detection');
      expect(scan.stdout).toContain('Taste Calibration');
      expect(scan.stdout).toContain('Landscape Check');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits prerequisite and child-skill invocation sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-prerequisite-'));
    try {
      const prereq = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section prerequisite-skill-offer --child-skill office-hours',
        home,
      );
      const invoke = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section invoke-skill-inline --child-skill office-hours',
        home,
      );

      expect(prereq.status).toBe(0);
      expect(prereq.stdout).toContain('Prerequisite Skill Offer');
      expect(prereq.stdout).toContain('Run /office-hours now');
      expect(prereq.stdout).toContain('No worries');
      expect(prereq.stdout).toContain('invoke-skill-inline');
      expect(prereq.stdout).not.toContain('{{CHILD_SKILL}}');

      expect(invoke.status).toBe(0);
      expect(invoke.stdout).toContain('Inline Child Skill Invocation');
      expect(invoke.stdout).toContain('/office-hours');
      expect(invoke.stdout).toContain('Preamble (run first)');
      expect(invoke.stdout).toContain('Could not load /office-hours');
      expect(invoke.stdout).not.toContain('{{CHILD_SKILL}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits CEO Step 0 runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-ceo-step0-'));
    try {
      const scope = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-scope-challenge',
        home,
      );
      const mode = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-mode-selection',
        home,
      );
      const persist = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-persist-plan',
        home,
      );

      expect(scope.status).toBe(0);
      expect(scope.stdout).toContain('Premise Challenge');
      expect(scope.stdout).toContain('Implementation Alternatives (MANDATORY)');
      expect(scope.stdout).toContain('Do NOT proceed to Step 0D or 0F');
      expect(scope.stdout).toContain('Expansion opt-in ceremony');
      expect(scope.stdout).toContain('Cherry-pick ceremony');
      expect(scope.stdout).not.toContain('{{BIN_DIR}}');
      expect(scope.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(mode.status).toBe(0);
      expect(mode.stdout).toContain('Temporal Interrogation');
      expect(mode.stdout).toContain('SCOPE EXPANSION');
      expect(mode.stdout).toContain('SELECTIVE EXPANSION');
      expect(mode.stdout).toContain('Note: options differ in kind, not coverage');
      expect(mode.stdout).toContain('Do NOT make any code changes');
      expect(mode.stdout).not.toContain('{{BIN_DIR}}');
      expect(mode.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(persist.status).toBe(0);
      expect(persist.stdout).toContain('Persist CEO Plan');
      expect(persist.stdout).toContain('EXPANSION and SELECTIVE EXPANSION');
      expect(persist.stdout).toContain('ceo-plans');
      expect(persist.stdout).toContain('archive');
      expect(persist.stdout).toContain('status: ACTIVE');
      expect(persist.stdout).toContain('Scope Decisions');
      expect(persist.stdout).toContain('Deferred to TODOS.md');
      expect(persist.stdout).toContain('office-hours-spec-review-loop');
      expect(persist.stdout).not.toContain('{{BIN_DIR}}');
      expect(persist.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan CEO review sections runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-ceo-sections-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-ceo-review-sections',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Section 1: Architecture Review');
      expect(result.stdout).toContain('Section 2: Error & Rescue Map');
      expect(result.stdout).toContain('Section 6: Test Review');
      expect(result.stdout).toContain('Section 11: Design & UX Review');
      expect(result.stdout).toContain('AskUserQuestion once per issue');
      expect(result.stdout).toContain('Do NOT make any code changes');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan DevEx review passes runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-devex-passes-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-devex-review-passes',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('DX Trend Check');
      expect(result.stdout).toContain('Pass 1: Getting Started Experience');
      expect(result.stdout).toContain('Pass 3: Error Messages & Debugging');
      expect(result.stdout).toContain('Pass 8: DX Measurement & Feedback Loops');
      expect(result.stdout).toContain('Claude Code Skill DX Checklist');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-review-read`);
      expect(result.stdout).toContain(`${process.cwd()}/plan-devex-review/dx-hall-of-fame.md`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan DevEx framework runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-devex-framework-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-devex-framework',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('DX First Principles');
      expect(result.stdout).toContain('Zero friction at T0');
      expect(result.stdout).toContain('The Seven DX Characteristics');
      expect(result.stdout).toContain('Cognitive Patterns');
      expect(result.stdout).toContain('DX Scoring Rubric');
      expect(result.stdout).toContain('TTHW Benchmarks');
      expect(result.stdout).toContain(`${process.cwd()}/plan-devex-review/dx-hall-of-fame.md`);
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan DevEx pre-review runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-devex-pre-'));
    try {
      const pre = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-devex-pre-review',
        home,
      );
      const investigation = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-devex-investigation',
        home,
      );

      expect(pre.status).toBe(0);
      expect(pre.stdout).toContain('Priority Hierarchy Under Context Pressure');
      expect(pre.stdout).toContain('Pre-Review System Audit');
      expect(pre.stdout).toContain('DX artifacts scan');
      expect(pre.stdout).toContain('Design Doc Check');
      expect(pre.stdout).toContain(`${process.cwd()}/bin/gstack-slug`);
      expect(pre.stdout).not.toContain('{{BIN_DIR}}');
      expect(pre.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(investigation.status).toBe(0);
      expect(investigation.stdout).toContain('Auto-Detect Product Type');
      expect(investigation.stdout).toContain('Developer Persona Interrogation');
      expect(investigation.stdout).toContain('Competitive DX Benchmarking');
      expect(investigation.stdout).toContain('Magical Moment Design');
      expect(investigation.stdout).toContain('First-Time Developer Roleplay');
      expect(investigation.stdout).toContain(`${process.cwd()}/plan-devex-review/dx-hall-of-fame.md`);
      expect(investigation.stdout).not.toContain('{{BIN_DIR}}');
      expect(investigation.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan DevEx rating and output runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-devex-output-'));
    try {
      const rating = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-devex-rating-questions',
        home,
      );
      const output = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-devex-output-next-steps',
        home,
      );

      expect(rating.status).toBe(0);
      expect(rating.stdout).toContain('The 0-10 Rating Method');
      expect(rating.stdout).toContain('One issue = one AskUserQuestion call');
      expect(rating.stdout).toContain('Mode Quick Reference');
      expect(rating.stdout).toContain('After each pass, pause and wait for feedback');
      expect(rating.stdout).not.toContain('{{BIN_DIR}}');
      expect(rating.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(output.status).toBe(0);
      expect(output.stdout).toContain('Required Outputs');
      expect(output.stdout).toContain('DX PLAN REVIEW — SCORECARD');
      expect(output.stdout).toContain('DX IMPLEMENTATION CHECKLIST');
      expect(output.stdout).toContain('Review Chaining');
      expect(output.stdout).toContain('/devex-review after implementation');
      expect(output.stdout).not.toContain('{{BIN_DIR}}');
      expect(output.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan design review passes runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-design-passes-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-review-passes',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('The 0-10 Rating Method');
      expect(result.stdout).toContain('Show me what 10/10 looks like');
      expect(result.stdout).toContain('Anti-skip rule');
      expect(result.stdout).toContain('Pass 1: Information Architecture');
      expect(result.stdout).toContain('Pass 4: AI Slop Risk');
      expect(result.stdout).toContain('Pass 7: Unresolved Design Decisions');
      expect(result.stdout).toContain('Post-Pass: Update Mockups');
      expect(result.stdout).toContain('Critical Rule - How To Ask Questions');
      expect(result.stdout).toContain('One issue = one AskUserQuestion call');
      expect(result.stdout).toContain('Design Hard Rules printed in the hot Review Sections setup');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan design pre-review and finalization runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-design-final-'));
    try {
      const preReview = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-pre-review',
        home,
      );
      const scope = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-scope-assessment',
        home,
      );
      const output = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-output-contract',
        home,
      );
      const next = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-next-steps',
        home,
      );

      expect(preReview.status).toBe(0);
      expect(preReview.stdout).toContain('Pre-Review System Audit');
      expect(preReview.stdout).toContain('git log --oneline -15');
      expect(preReview.stdout).toContain('UI scope detection');
      expect(preReview.stdout).toContain('This plan has no UI scope');
      expect(preReview.stdout).not.toContain('{{BIN_DIR}}');
      expect(preReview.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(scope.status).toBe(0);
      expect(scope.stdout).toContain('Step 0: Design Scope Assessment');
      expect(scope.stdout).toContain('Initial Design Rating');
      expect(scope.stdout).toContain('DESIGN.md Status');
      expect(scope.stdout).toContain('AskUserQuestion');
      expect(scope.stdout).toContain('STOP');
      expect(scope.stdout).not.toContain('{{BIN_DIR}}');
      expect(scope.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(output.status).toBe(0);
      expect(output.stdout).toContain('Required Outputs');
      expect(output.stdout).toContain('TODOS.md updates');
      expect(output.stdout).toContain('Completion Summary');
      expect(output.stdout).toContain('Approved Mockups');
      expect(output.stdout).toContain(`${process.cwd()}/bin/gstack-review-log`);
      expect(output.stdout).not.toContain('{{BIN_DIR}}');
      expect(output.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(next.status).toBe(0);
      expect(next.stdout).toContain('Next Steps - Review Chaining');
      expect(next.stdout).toContain('/plan-eng-review');
      expect(next.stdout).toContain('/plan-ceo-review');
      expect(next.stdout).toContain('/design-shotgun');
      expect(next.stdout).toContain('Formatting Rules');
      expect(next.stdout).not.toContain('{{BIN_DIR}}');
      expect(next.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan design visual mockup runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-design-mockups-'));
    try {
      const setup = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-visual-mockups',
        home,
      );
      const outcome = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-design-mockup-outcome',
        home,
      );

      expect(setup.status).toBe(0);
      expect(setup.stdout).toContain('Step 0.5: Visual Mockups');
      expect(setup.stdout).toContain('DESIGN_READY');
      expect(setup.stdout).toContain('PLAN MODE EXCEPTION');
      expect(setup.stdout).toContain('~/.gstack/projects/$SLUG/designs/');
      expect(setup.stdout).toContain('Generate mockups ONE AT A TIME');
      expect(setup.stdout).toContain('$D variants');
      expect(setup.stdout).toContain('$D check');
      expect(setup.stdout).toContain('Comparison Board + Feedback Loop');
      expect(setup.stdout).not.toContain('feedback-pending.json');
      expect(setup.stdout).not.toContain('{{BIN_DIR}}');
      expect(setup.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(outcome.status).toBe(0);
      expect(outcome.stdout).toContain('feedback.json');
      expect(outcome.stdout).toContain('preferred variant');
      expect(outcome.stdout).toContain('visual reference');
      expect(outcome.stdout).toContain('Multiple variants/screens');
      expect(outcome.stdout).toContain('DESIGN_NOT_AVAILABLE');
      expect(outcome.stdout).not.toContain('{{BIN_DIR}}');
      expect(outcome.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan Eng review sections runtime section', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-eng-sections-'));
    try {
      const result = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-eng-review-sections',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('1. Architecture review');
      expect(result.stdout).toContain('2. Code quality review');
      expect(result.stdout).toContain('3. Test review');
      expect(result.stdout).toContain('4. Performance review');
      expect(result.stdout).toContain('Confidence Calibration');
      expect(result.stdout).toContain(`${process.cwd()}/bin/gstack-skill-guidance -x test-coverage-audit -M plan`);
      expect(result.stdout).toContain('AskUserQuestion individually');
      expect(result.stdout).not.toContain('{{BIN_DIR}}');
      expect(result.stdout).not.toContain('{{SKILL_ROOT}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits plan Eng lifecycle runtime sections', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-plan-eng-lifecycle-'));
    try {
      const pre = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-eng-pre-review',
        home,
      );
      const scope = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-eng-scope-challenge',
        home,
      );
      const questions = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-eng-question-rules',
        home,
      );
      const output = runBash(
        'bin/gstack-skill-guidance --skill-root "$PWD" --bin-dir "$PWD/bin" --section plan-eng-output-next-steps',
        home,
      );

      expect(pre.status).toBe(0);
      expect(pre.stdout).toContain('Cognitive Patterns');
      expect(pre.stdout).toContain('Design Doc Check');
      expect(pre.stdout).toContain(`${process.cwd()}/browse/bin/remote-slug`);
      expect(pre.stdout).not.toContain('{{SKILL_ROOT}}');

      expect(scope.status).toBe(0);
      expect(scope.stdout).toContain('Step 0 Scope Challenge');
      expect(scope.stdout).toContain('Distribution check');
      expect(scope.stdout).toContain('STOP before any review-section work');

      expect(questions.status).toBe(0);
      expect(questions.stdout).toContain('One issue = one AskUserQuestion call');
      expect(questions.stdout).toContain('Coverage vs kind');

      expect(output.status).toBe(0);
      expect(output.stdout).toContain('Required Outputs');
      expect(output.stdout).toContain('Worktree Parallelization Strategy');
      expect(output.stdout).toContain('Review Chaining');
      expect(output.stdout).toContain(`${process.cwd()}/bin/gstack-review-log`);
      expect(output.stdout).not.toContain('{{BIN_DIR}}');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-learnings search preserves cross-project opt-in guidance', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-learnings-search-'));
    try {
      const result = runBash(
        'bin/gstack-skill-learnings search --skill review --host claude --bin-dir "$PWD/bin" --query "foo bar"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Prior Learnings');
      expect(result.stdout).toContain('gstack-learnings-search --limit 10 --query "foo bar"');
      expect(result.stdout).toContain('CROSS_PROJECT: unset');
      expect(result.stdout).toContain('cross_project_learnings');
      expect(result.stdout).toContain('--cross-project');
      expect(result.stdout).toContain('Enable cross-project learnings');
      expect(result.stdout).toContain('project-scoped only');
      expect(result.stdout).toContain('Prior learning applied');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-learnings search keeps codex project-scoped behavior', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-learnings-codex-'));
    try {
      const result = runBash(
        'bin/gstack-skill-learnings search --skill review --host codex --bin-dir "$PWD/bin" --query "foo bar"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Prior Learnings');
      expect(result.stdout).toContain('gstack-learnings-search --limit 10 --query "foo bar"');
      expect(result.stdout).not.toContain('cross_project_learnings');
      expect(result.stdout).not.toContain('--cross-project');
      expect(result.stdout).toContain('Prior learning applied');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-learnings log preserves the learning capture contract', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-learnings-log-'));
    try {
      const result = runBash(
        'bin/gstack-skill-learnings log --skill review --host claude --bin-dir "$PWD/bin"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Capture Learnings');
      expect(result.stdout).toContain('gstack-learnings-log');
      for (const type of ['pattern', 'pitfall', 'preference', 'architecture', 'tool', 'operational']) {
        expect(result.stdout).toContain(type);
      }
      for (const source of ['observed', 'user-stated', 'inferred', 'cross-model']) {
        expect(result.stdout).toContain(source);
      }
      expect(result.stdout).toContain('"files"');
      expect(result.stdout).toContain('staleness detection');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-browse-setup finds a fallback browse binary', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-ready-'));
    try {
      const result = runBash(
        'mkdir -p "$HOME/fake-browse"; printf "%s\\n" "#!/usr/bin/env bash" > "$HOME/fake-browse/browse"; chmod +x "$HOME/fake-browse/browse"; bin/gstack-skill-browse-setup --local-skill-root missing --browse-dir "$HOME/fake-browse"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe(`READY: ${home}/fake-browse/browse`);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-browse-setup shell mode sets B and expands skill root', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-shell-ready-'));
    try {
      const result = runBash(
        'mkdir -p "$HOME/fake-browse" "$HOME/skill-root"; printf "%s\\n" "#!/usr/bin/env bash" > "$HOME/fake-browse/browse"; chmod +x "$HOME/fake-browse/browse"; source <(bin/gstack-skill-browse-setup --shell --skill-root "~/skill-root" --local-skill-root missing --browse-dir "$HOME/fake-browse"); printf "ENV:%s|%s|%s\\n" "${_GSTACK_BROWSE_STATUS:-}" "${B:-}" "${_GSTACK_SKILL_DIR:-}"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe([
        `READY: ${home}/fake-browse/browse`,
        `ENV:READY: ${home}/fake-browse/browse|${home}/fake-browse/browse|${home}/skill-root`,
      ].join('\n'));
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-browse-setup delegates to repo-local helper when called globally', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-delegate-home-'));
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-delegate-repo-'));
    try {
      const result = spawnSync('bash', ['-lc', [
        'git init -q',
        'mkdir -p bin',
        'printf "%s\\n" "#!/usr/bin/env bash" "echo LOCAL_HELPER:\\$*" > bin/gstack-skill-browse-setup',
        'chmod +x bin/gstack-skill-browse-setup',
        `${ROOT}/bin/gstack-skill-browse-setup -s`,
      ].join('; ')], {
        cwd: repo,
        env: {
          ...process.env,
          HOME: home,
          GSTACK_HOME: home,
          GSTACK_STATE_DIR: home,
        },
        encoding: 'utf-8',
        timeout: 10_000,
      });

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe('LOCAL_HELPER:-s');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });

  test('gstack-skill-browse-setup reports NEEDS_SETUP when browse is missing', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-missing-'));
    try {
      const result = runBash(
        'bin/gstack-skill-browse-setup --local-skill-root missing --browse-dir "$HOME/missing-browse"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe('NEEDS_SETUP');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-browse-setup shell mode clears stale B when browse is missing', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-shell-missing-'));
    try {
      const result = runBash(
        'mkdir -p "$HOME/skill-root"; B=stale; source <(bin/gstack-skill-browse-setup --shell --skill-root "~/skill-root" --local-skill-root missing --browse-dir "$HOME/missing-browse"); printf "ENV:%s|%s|%s\\n" "${_GSTACK_BROWSE_STATUS:-}" "${B-unset}" "${_GSTACK_SKILL_DIR:-}"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe([
        'NEEDS_SETUP',
        `ENV:NEEDS_SETUP|unset|${home}/skill-root`,
      ].join('\n'));
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-browse-setup guidance preserves checksum install instructions', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-browse-guidance-'));
    try {
      const result = runBash('bin/gstack-skill-browse-setup --guidance', home);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('gstack browse needs a one-time build');
      expect(result.stdout).toContain('cd <SKILL_DIR> && ./setup');
      expect(result.stdout).toContain('BUN_INSTALL_SHA');
      expect(result.stdout).toContain('shasum -a 256');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-base-branch falls back to main outside a git repo', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-base-branch-nogit-'));
    try {
      const result = runBash('HELPER="$PWD/bin/gstack-base-branch"; cd "$HOME"; "$HELPER"', home);

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe('main');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-base-branch uses GitHub PR target when available', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-base-branch-gh-'));
    try {
      const result = runBash(
        [
          'HELPER="$PWD/bin/gstack-base-branch"',
          'mkdir -p "$HOME/bin" "$HOME/repo"',
          "printf '%s\\n' '#!/usr/bin/env bash' 'if [ \"$1 $2\" = \"auth status\" ]; then exit 0; fi' 'if [ \"$1 $2\" = \"pr view\" ]; then echo release/next; exit 0; fi' 'if [ \"$1 $2\" = \"repo view\" ]; then echo main; exit 0; fi' 'exit 1' > \"$HOME/bin/gh\"",
          'chmod +x "$HOME/bin/gh"',
          'git -C "$HOME/repo" init -b feature >/dev/null',
          'git -C "$HOME/repo" remote add origin git@github.com:org/repo.git',
          'cd "$HOME/repo"',
          'PATH="$HOME/bin:$PATH" "$HELPER"',
        ].join('; '),
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe('release/next');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-base-branch uses GitLab MR target when available', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-base-branch-glab-'));
    try {
      const result = runBash(
        [
          'HELPER="$PWD/bin/gstack-base-branch"',
          'mkdir -p "$HOME/bin" "$HOME/repo"',
          "printf '%s\\n' '#!/usr/bin/env bash' 'if [ \"$1 $2\" = \"auth status\" ]; then exit 0; fi' 'if [ \"$1 $2\" = \"mr view\" ]; then echo \"{\\\"target_branch\\\":\\\"develop\\\"}\"; exit 0; fi' 'if [ \"$1 $2\" = \"repo view\" ]; then echo \"{\\\"default_branch\\\":\\\"main\\\"}\"; exit 0; fi' 'exit 1' > \"$HOME/bin/glab\"",
          'chmod +x "$HOME/bin/glab"',
          'git -C "$HOME/repo" init -b feature >/dev/null',
          'git -C "$HOME/repo" remote add origin git@gitlab.com:org/repo.git',
          'cd "$HOME/repo"',
          'PATH="$HOME/bin:$PATH" "$HELPER"',
        ].join('; '),
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe('develop');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits inherited model overlays from runtime assets', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-model-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const result = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill plan-ceo-review --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2 --model opus-4-7`,
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('MODEL_SPECIFIC_BEHAVIORAL_PATCH (opus-4-7) guidance');
      expect(result.stdout).toContain('subordinate to skill workflow');
      expect(result.stdout).toContain('Todo-list discipline');
      expect(result.stdout).toContain('Pace questions to the skill');
      expect(result.stdout).toContain('Literal interpretation awareness');
      expect(result.stdout.indexOf('AskUserQuestion Format guidance')).toBeLessThan(
        result.stdout.indexOf('MODEL_SPECIFIC_BEHAVIORAL_PATCH'),
      );
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits writing style only for tier 2+ non-terse runs', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-writing-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const tierTwo = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=default _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const tierOne = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=default _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 1`,
        home,
      );
      const terse = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );

      expect(tierTwo.status).toBe(0);
      expect(tierTwo.stdout).toContain('WRITING_STYLE runtime guidance');
      expect(tierTwo.stdout).toContain('race condition');
      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).not.toContain('WRITING_STYLE runtime guidance');
      expect(terse.status).toBe(0);
      expect(terse.stdout).not.toContain('WRITING_STYLE runtime guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance keeps context recovery guidance conditional', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-context-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const shown = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _CONTEXT_RECOVERY=shown _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const hidden = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _CONTEXT_RECOVERY=none _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );

      expect(shown.status).toBe(0);
      expect(shown.stdout).toContain('CONTEXT_RECOVERY guidance');
      expect(shown.stdout).toContain('welcome back summary');
      expect(hidden.status).toBe(0);
      expect(hidden.stdout).not.toContain('CONTEXT_RECOVERY guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits checkpoint contract only in continuous mode', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-checkpoint-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const continuous = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _CHECKPOINT_MODE=continuous _CHECKPOINT_PUSH=false _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const explicit = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _CHECKPOINT_MODE=explicit _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const tierOne = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _CHECKPOINT_MODE=continuous _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 1`,
        home,
      );

      expect(continuous.status).toBe(0);
      expect(continuous.stdout).toContain('CONTINUOUS_CHECKPOINT guidance');
      expect(continuous.stdout).toContain('WIP: <concise description of what changed>');
      expect(continuous.stdout).toContain('[gstack-context]');
      expect(continuous.stdout).toContain('NEVER git add -A');
      expect(continuous.stdout).toContain('CHECKPOINT_PUSH is "true"');
      expect(explicit.status).toBe(0);
      expect(explicit.stdout).not.toContain('CONTINUOUS_CHECKPOINT guidance');
      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).not.toContain('CONTINUOUS_CHECKPOINT guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits common tier 2 behavioral guardrails', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-guardrails-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const tierTwo = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const tierOne = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 1`,
        home,
      );

      expect(tierTwo.status).toBe(0);
      expect(tierTwo.stdout).toContain('CONFUSION_PROTOCOL guidance');
      expect(tierTwo.stdout).toContain('high-stakes ambiguity');
      expect(tierTwo.stdout).toContain('CONTEXT_HEALTH guidance');
      expect(tierTwo.stdout).toContain('[PROGRESS] summary');
      expect(tierTwo.stdout).toContain('Progress summaries must NEVER mutate git state');
      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).not.toContain('CONFUSION_PROTOCOL guidance');
      expect(tierOne.stdout).not.toContain('CONTEXT_HEALTH guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits question tuning only when enabled', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-question-tuning-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const enabled = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _QUESTION_TUNING=true _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill ship --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const disabled = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _QUESTION_TUNING=false _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill ship --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );
      const tierOne = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _QUESTION_TUNING=true _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill ship --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 1`,
        home,
      );

      expect(enabled.status).toBe(0);
      expect(enabled.stdout).toContain('QUESTION_TUNING guidance');
      expect(enabled.stdout).toContain('gstack-question-preference --check');
      expect(enabled.stdout).toContain('gstack-question-log');
      expect(enabled.stdout).toContain('"skill":"ship"');
      expect(enabled.stdout).toContain('Profile-poisoning defense');
      expect(enabled.stdout).toContain('inline-user');
      expect(disabled.status).toBe(0);
      expect(disabled.stdout).not.toContain('QUESTION_TUNING guidance');
      expect(tierOne.status).toBe(0);
      expect(tierOne.stdout).not.toContain('QUESTION_TUNING guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance emits repo and search guidance only for tier 3+', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-repo-search-'));
    try {
      const baseSetup = [
        'mkdir -p "$HOME/skills"',
        'touch "$HOME/skills/.feature-prompted-continuous-checkpoint"',
        'touch "$HOME/skills/.feature-prompted-model-overlay"',
      ].join('; ');
      const tierThree = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill plan-ceo-review --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 3`,
        home,
      );
      const tierTwo = runBash(
        `${baseSetup}; _EXPLAIN_LEVEL=terse _LAKE_SEEN=yes _TEL_PROMPTED=yes bin/gstack-skill-guidance --skill plan-ceo-review --skill-root "$HOME/skills" --bin-dir "$PWD/bin" --preamble-tier 2`,
        home,
      );

      expect(tierThree.status).toBe(0);
      expect(tierThree.stdout).toContain('REPO_OWNERSHIP guidance');
      expect(tierThree.stdout).toContain('solo = investigate');
      expect(tierThree.stdout).toContain('SEARCH_BEFORE_BUILDING guidance');
      expect(tierThree.stdout).toContain(`${home}/skills/ETHOS.md`);
      expect(tierThree.stdout).toContain('--arg skill "plan-ceo-review"');
      expect(tierTwo.status).toBe(0);
      expect(tierTwo.stdout).not.toContain('REPO_OWNERSHIP guidance');
      expect(tierTwo.stdout).not.toContain('SEARCH_BEFORE_BUILDING guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('gstack-skill-guidance suppresses interactive onboarding in spawned sessions', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-skill-guidance-spawned-'));
    try {
      const result = runBash(
        'SPAWNED_SESSION=true _UPD="UPGRADE_AVAILABLE 1 2" WRITING_STYLE_PENDING=yes _LAKE_SEEN=no _TEL_PROMPTED=no _PROACTIVE_PROMPTED=yes _HAS_ROUTING=no _ROUTING_DECLINED=false _VENDORED=yes bin/gstack-skill-guidance --skill-root "$HOME/skills" --bin-dir "$PWD/bin"',
        home,
      );

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('SPAWNED_SESSION guidance');
      expect(result.stdout).not.toContain('UPGRADE guidance');
      expect(result.stdout).not.toContain('TELEMETRY guidance');
      expect(result.stdout).not.toContain('ROUTING guidance');
      expect(result.stdout).not.toContain('VENDORED_GSTACK guidance');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
