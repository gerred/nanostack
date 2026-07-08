import { describe, test, expect } from 'bun:test';
import { COMMAND_DESCRIPTIONS } from '../browse/src/commands';
import { SNAPSHOT_FLAGS } from '../browse/src/snapshot';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const ROOT = path.resolve(import.meta.dir, '..');
const MAX_SKILL_DESCRIPTION_LENGTH = 1024;

function extractDescription(content: string): string {
  const fmEnd = content.indexOf('\n---', 4);
  expect(fmEnd).toBeGreaterThan(0);
  const frontmatter = content.slice(4, fmEnd);
  const lines = frontmatter.split('\n');
  let description = '';
  let inDescription = false;
  const descLines: string[] = [];

  for (const line of lines) {
    if (line.match(/^description:\s*\|?\s*$/)) {
      inDescription = true;
      continue;
    }
    if (line.match(/^description:\s*\S/)) {
      return line.replace(/^description:\s*/, '').trim();
    }
    if (inDescription) {
      if (line === '' || line.match(/^\s/)) {
        descLines.push(line.replace(/^  /, ''));
      } else {
        break;
      }
    }
  }

  if (descLines.length > 0) {
    description = descLines.join('\n').trim();
  }
  return description;
}

function readRepoFile(...segments: string[]): string {
  return fs.readFileSync(path.join(ROOT, ...segments), 'utf-8');
}

function readSkill(dir: string): string {
  return dir === '.' ? readRepoFile('SKILL.md') : readRepoFile(dir, 'SKILL.md');
}

function readTemplate(dir: string): string {
  return dir === '.' ? readRepoFile('SKILL.md.tmpl') : readRepoFile(dir, 'SKILL.md.tmpl');
}

function extractMarkdownSection(content: string, heading: string): string {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const startMatch = content.match(new RegExp(`^${escaped}.*$`, 'm'));
  expect(startMatch?.index).toBeDefined();
  const start = startMatch!.index!;
  const afterHeading = start + startMatch![0].length;
  const nextSection = content.slice(afterHeading).match(/\n## /);
  const end = nextSection?.index === undefined
    ? content.length
    : afterHeading + nextSection.index;
  return content.slice(start, end).trim();
}

function extractPreambleBeforeWorkflow(content: string, workflowMarkers: string[]): string {
  const markerIndexes = workflowMarkers
    .map(marker => content.indexOf(marker))
    .filter(index => index >= 0);
  expect(markerIndexes.length).toBeGreaterThan(0);
  return content.slice(0, Math.min(...markerIndexes));
}

function expectContainsAll(content: string, phrases: readonly string[]) {
  for (const phrase of phrases) expect(content).toContain(phrase);
}

function expectNotContainsAll(content: string, phrases: readonly string[]) {
  for (const phrase of phrases) expect(content).not.toContain(phrase);
}

function expectEachContainsAll(contents: readonly string[], phrases: readonly string[]) {
  for (const content of contents) expectContainsAll(content, phrases);
}

function extractBetween(content: string, startNeedle: string, endNeedle: string): string {
  const start = content.indexOf(startNeedle);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = content.indexOf(endNeedle, start);
  expect(end).toBeGreaterThan(start);
  return content.slice(start, end);
}

function isRepoRootSymlink(candidateDir: string): boolean {
  try {
    return fs.realpathSync(candidateDir) === fs.realpathSync(ROOT);
  } catch {
    return false;
  }
}

// Dynamic template discovery — matches the generator's findTemplates() behavior.
// New skills automatically get test coverage without updating a static list.
const ALL_SKILLS = (() => {
  const skills: Array<{ dir: string; name: string }> = [];
  if (fs.existsSync(path.join(ROOT, 'SKILL.md.tmpl'))) {
    skills.push({ dir: '.', name: 'root gstack' });
  }
  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    if (fs.existsSync(path.join(ROOT, entry.name, 'SKILL.md.tmpl'))) {
      skills.push({ dir: entry.name, name: entry.name });
    }
  }
  return skills;
})();

const CLAUDE_SKIPPED_SKILL_DIRS = new Set(['claude']);
const CLAUDE_GENERATED_SKILLS = ALL_SKILLS.filter(skill => !CLAUDE_SKIPPED_SKILL_DIRS.has(skill.dir));

describe('gen-skill-docs', () => {
  test('runtime browse command reference contains all command categories', () => {
    const content = fs.readFileSync(path.join(ROOT, 'runtime', 'browse-command-reference.md'), 'utf-8');
    const categories = new Set(Object.values(COMMAND_DESCRIPTIONS).map(d => d.category));
    for (const cat of categories) {
      expect(content).toContain(`### ${cat}`);
    }
  });

  test('runtime browse command reference contains all commands', () => {
    const content = fs.readFileSync(path.join(ROOT, 'runtime', 'browse-command-reference.md'), 'utf-8');
    for (const [cmd, meta] of Object.entries(COMMAND_DESCRIPTIONS)) {
      const display = meta.usage || cmd;
      expect(content).toContain(display);
    }
  });

  test('command table is sorted alphabetically within categories', () => {
    const content = fs.readFileSync(path.join(ROOT, 'runtime', 'browse-command-reference.md'), 'utf-8');
    // Extract command names from the Navigation section as a test
    const navSection = content.match(/### Navigation\n\|.*\n\|.*\n([\s\S]*?)(?=\n###|\n## )/);
    expect(navSection).not.toBeNull();
    const rows = navSection![1].trim().split('\n');
    const commands = rows.map(r => {
      const match = r.match(/\| `(\w+)/);
      return match ? match[1] : '';
    }).filter(Boolean);
    const sorted = [...commands].sort();
    expect(commands).toEqual(sorted);
  });

  test('generated header is present in SKILL.md', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    expect(content).toContain('GENERATED from SKILL.md.tmpl');
    expect(content).toContain('regenerate with bun run gen:skill-docs');
  });

  test('generated header is present in browse/SKILL.md', () => {
    const content = fs.readFileSync(path.join(ROOT, 'browse', 'SKILL.md'), 'utf-8');
    expect(content).toContain('GENERATED from SKILL.md.tmpl');
  });

  test('snapshot flags section contains all flags', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    for (const flag of SNAPSHOT_FLAGS) {
      expect(content).toContain(flag.short);
      expect(content).toContain(flag.description);
    }
  });

  test('generated browse setup delegates to the runtime helper without dropping B assignment', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const setup = extractBetween(content, '## SETUP', '## IMPORTANT');

    expect(setup).toContain('gstack-skill-browse-setup');
    expect(setup).toContain('source <(');
    expect(setup).toContain('gstack-skill-browse-setup -s');
    expect(setup).toContain('exports `B=<path>`');
    expect(setup).toContain('gstack-skill-browse-setup -g');
    expect(setup).not.toContain('_GSTACK_BROWSE_SETUP');
    expect(setup).not.toContain('case "$_GSTACK_BROWSE_STATUS"');
    expect(setup).not.toContain('BUN_INSTALL_SHA');
  });

  test('every skill has a SKILL.md.tmpl template', () => {
    for (const skill of ALL_SKILLS) {
      const tmplPath = path.join(ROOT, skill.dir, 'SKILL.md.tmpl');
      expect(fs.existsSync(tmplPath)).toBe(true);
    }
  });

  test('every skill has a generated SKILL.md with generated-file header', () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const mdPath = path.join(ROOT, skill.dir, 'SKILL.md');
      expect(fs.existsSync(mdPath)).toBe(true);
      const content = fs.readFileSync(mdPath, 'utf-8');
      expect(content).toContain('GENERATED from SKILL.md.tmpl');
      expect(content).toContain('regenerate with bun run gen:skill-docs');
    }
  });

  test('every generated SKILL.md has valid YAML frontmatter', () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      expect(content.startsWith('---\n')).toBe(true);
      expect(content).toContain('name:');
      expect(content).toContain('description:');
    }
  });

  test(`every generated SKILL.md description stays within ${MAX_SKILL_DESCRIPTION_LENGTH} chars`, () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      const description = extractDescription(content);
      expect(description.length).toBeLessThanOrEqual(MAX_SKILL_DESCRIPTION_LENGTH);
    }
  });

  test('Claude outside-voice skill is not generated for Claude host', () => {
    expect(fs.existsSync(path.join(ROOT, 'claude', 'SKILL.md.tmpl'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'claude', 'SKILL.md'))).toBe(false);
  });

  test(`every Codex SKILL.md description stays within ${MAX_SKILL_DESCRIPTION_LENGTH} chars`, () => {
    const agentsDir = path.join(ROOT, '.agents', 'skills');
    if (!fs.existsSync(agentsDir)) return; // skip if not generated
    for (const entry of fs.readdirSync(agentsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const skillMd = path.join(agentsDir, entry.name, 'SKILL.md');
      if (!fs.existsSync(skillMd)) continue;
      const content = fs.readFileSync(skillMd, 'utf-8');
      const description = extractDescription(content);
      expect(description.length).toBeLessThanOrEqual(MAX_SKILL_DESCRIPTION_LENGTH);
    }
  });

  test('every Codex SKILL.md description stays under 900-char warning threshold', () => {
    const WARN_THRESHOLD = 900;
    const agentsDir = path.join(ROOT, '.agents', 'skills');
    if (!fs.existsSync(agentsDir)) return;
    const violations: string[] = [];
    for (const entry of fs.readdirSync(agentsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const skillMd = path.join(agentsDir, entry.name, 'SKILL.md');
      if (!fs.existsSync(skillMd)) continue;
      const content = fs.readFileSync(skillMd, 'utf-8');
      const description = extractDescription(content);
      if (description.length > WARN_THRESHOLD) {
        violations.push(`${entry.name}: ${description.length} chars (limit ${MAX_SKILL_DESCRIPTION_LENGTH}, ${MAX_SKILL_DESCRIPTION_LENGTH - description.length} remaining)`);
      }
    }
    expect(violations).toEqual([]);
  });

  test('package.json version matches VERSION file', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'));
    const version = fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf-8').trim();
    expect(pkg.version).toBe(version);
  });

  test('generated files are fresh (match --dry-run)', () => {
    const result = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--dry-run'], {
      cwd: ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(result.exitCode).toBe(0);
    const output = result.stdout.toString();
    // Every skill should be FRESH
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const file = skill.dir === '.' ? 'SKILL.md' : `${skill.dir}/SKILL.md`;
      expect(output).toContain(`FRESH: ${file}`);
    }
    expect(output).not.toContain('STALE');
  });

  test('no generated SKILL.md contains unresolved placeholders', () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      const unresolved = content.match(/\{\{[A-Z_]+\}\}/g);
      expect(unresolved).toBeNull();
    }
  });

  test('templates contain placeholders', () => {
    const rootTmpl = fs.readFileSync(path.join(ROOT, 'SKILL.md.tmpl'), 'utf-8');
    expect(rootTmpl).toContain('{{COMMAND_REFERENCE}}');
    expect(rootTmpl).toContain('{{SNAPSHOT_FLAGS}}');
    expect(rootTmpl).toContain('{{BROWSE_WORKFLOWS}}');
    expect(rootTmpl).toContain('{{PREAMBLE}}');

    const browseTmpl = fs.readFileSync(path.join(ROOT, 'browse', 'SKILL.md.tmpl'), 'utf-8');
    expect(browseTmpl).toContain('{{COMMAND_REFERENCE}}');
    expect(browseTmpl).toContain('{{BROWSE_HEADED_PROXY}}');
    expect(browseTmpl).toContain('{{BROWSE_WORKFLOWS}}');
    expect(browseTmpl).toContain('{{SNAPSHOT_FLAGS}}');
    expect(browseTmpl).toContain('{{PREAMBLE}}');
  });

  test('generated browse command reference is loaded from runtime guidance', () => {
    for (const skill of ['.', 'browse']) {
      const content = readSkill(skill);
      expect(content).toContain('gstack-skill-guidance -x browse-command-reference');
      expect(content).toContain('BROWSE_COMMAND_REFERENCE_ERROR');
      expect(content).not.toContain('### Navigation\n| Command | Description |');
    }
  });

  test('root gstack delegates extended browse workflows to runtime guidance', () => {
    const content = readSkill('.');
    const tmpl = readTemplate('.');
    const runtime = readRepoFile('runtime', 'browse-workflows.md');

    expect(content).toContain('## Core Browse Loop');
    expect(content).toContain('gstack-skill-guidance -x browse-workflows');
    expect(content).toContain('BROWSE_WORKFLOWS_ERROR');
    expect(content).not.toContain('## QA Workflows');
    expect(content).not.toContain('# Dogfood/action loop');
    expect(tmpl).toContain('{{BROWSE_WORKFLOWS}}');
    expectContainsAll(runtime, [
      '# Browse Workflow Reference',
      '$B responsive /tmp/layout',
      '$B cookie-import-browser',
      "$B chain",
      '$B is visible ".modal"',
      '$B goto file://./docs/page.html',
      'Puppeteer To Browse Cheatsheet',
      '$B inspect .header',
      'Use `snapshot -D` after actions',
    ]);
  });

  test('browse delegates advanced workflows to runtime guidance', () => {
    const content = readSkill('browse');
    const tmpl = readTemplate('browse');
    const runtime = readRepoFile('runtime', 'browse-workflows.md');

    expect(content).toContain('## Extended Workflows');
    expect(content).toContain('gstack-skill-guidance -x browse-workflows');
    expect(content).toContain('BROWSE_WORKFLOWS_ERROR');
    expect(content).not.toContain('## Puppeteer To Browse Cheatsheet');
    expect(content).not.toContain('## CSS Inspector And Style Modification');
    expect(tmpl).toContain('{{BROWSE_WORKFLOWS}}');
    expectContainsAll(runtime, [
      '## Advanced Local HTML And Retina Screenshots',
      '## Puppeteer To Browse Cheatsheet',
      '## CSS Inspector And Style Modification',
      '$B prettyscreenshot --cleanup',
    ]);
  });

  test('generated browse headed/proxy guidance is loaded from runtime guidance', () => {
    const content = readSkill('browse');
    const tmpl = readTemplate('browse');
    const runtime = readRepoFile('runtime', 'browse-headed-proxy.md');

    expect(content).toContain('gstack-skill-guidance -x browse-headed-proxy');
    expect(content).toContain('BROWSE_HEADED_PROXY_ERROR');
    expect(tmpl).toContain('{{BROWSE_HEADED_PROXY}}');
    expect(tmpl).not.toContain('navigator.webdriver');
    expectContainsAll(runtime, [
      'Browse Headed/Proxy/Anti-Bot Guidance',
      'browse --headed goto https://example.com',
      'socks5://user:pass@residential.proxy.host:1080',
      'browse download "https://protected.example.com/file" /tmp/file.bin --navigate',
      'BROWSE_PROXY_USER',
      'browse disconnect',
      'navigator.webdriver',
      'Xvfb',
      'SOCKS5 upstream rejected',
    ]);
  });

  test('pair-agent delegates remote pairing details to runtime guidance', () => {
    const content = readSkill('pair-agent');
    const tmpl = readTemplate('pair-agent');
    const runtime = readRepoFile('runtime', 'pair-agent-remote.md');
    const reference = readRepoFile('runtime', 'pair-agent-reference.md');

    expect(content).toContain('gstack-skill-guidance -x pair-agent-remote');
    expect(content).toContain('PAIR_AGENT_REMOTE_ERROR');
    expect(content).toContain('gstack-skill-guidance -x pair-agent-reference');
    expect(content).toContain('PAIR_AGENT_REFERENCE_ERROR');
    expect(tmpl).toContain('{{PAIR_AGENT_REMOTE}}');
    expect(tmpl).toContain('{{PAIR_AGENT_REFERENCE}}');
    expect(tmpl).not.toContain('NGROK_INSTALLED');
    expect(tmpl).not.toContain('ngrok config check');
    expect(tmpl).not.toContain('Tab not owned by your agent');
    expectContainsAll(runtime, [
      'Pair Agent Remote Flow',
      'NGROK_INSTALLED',
      'NGROK_AUTHED',
      '$B pair-agent --client TARGET_HOST',
      '$B pair-agent --admin --client TARGET_HOST',
      'full instruction block',
      'ngrok config add-authtoken',
      'brew install ngrok',
      'snap install ngrok',
      'setup key expires in 5 minutes',
    ]);
    expectContainsAll(reference, [
      'Pair Agent Reference',
      'Default read+write access',
      'Admin access',
      'Tab not owned by your agent',
      'Rate limit exceeded',
      'OpenClaw / AlphaClaw',
      '~/.codex/skills/gstack/browse-remote.json',
      '$B tunnel revoke AGENT_NAME',
      '$B tunnel rotate',
    ]);
  });

  test('benchmark delegates analysis and reporting details to runtime guidance', () => {
    const content = readSkill('benchmark');
    const tmpl = readTemplate('benchmark');
    const runtime = readRepoFile('runtime', 'benchmark-analysis-reporting.md');

    expect(content).toContain('gstack-skill-guidance -x benchmark-analysis-reporting');
    expect(content).toContain('BENCHMARK_ANALYSIS_REPORTING_ERROR');
    expect(tmpl).toContain('{{BENCHMARK_ANALYSIS_REPORTING}}');
    expect(tmpl).not.toContain('PERFORMANCE BUDGET CHECK');
    expect(tmpl).not.toContain('TOP 10 SLOWEST RESOURCES');
    expect(tmpl).not.toContain('$B perf');
    expect(tmpl).not.toContain('baseline.json');
    expectContainsAll(runtime, [
      'Benchmark Analysis And Reporting',
      'Phase 1: Setup',
      'Phase 2: Page Discovery',
      'Phase 3: Performance Data Collection',
      'Phase 4: Baseline Capture',
      'performance.getEntriesByType',
      'baseline.json',
      'PERFORMANCE REPORT - [url]',
      'Metric',
      'Baseline',
      'Current',
      'Delta',
      'Status',
      'REGRESSIONS DETECTED',
      'TOP 10 SLOWEST RESOURCES',
      'PERFORMANCE BUDGET CHECK',
      'FCP `< 1.8s`',
      'LCP `< 2.5s`',
      'Grade: X',
      'last 5 benchmarks',
      'Phase 9: Save Report',
      'Important Rules',
    ]);
  });

  test('canary delegates monitoring and reporting details to runtime guidance', () => {
    const content = readSkill('canary');
    const tmpl = readTemplate('canary');
    const runtime = readRepoFile('runtime', 'canary-monitoring-reporting.md');

    expect(content).toContain('gstack-skill-guidance -x canary-monitoring-reporting');
    expect(content).toContain('CANARY_MONITORING_REPORTING_ERROR');
    expect(tmpl).toContain('{{CANARY_MONITORING_REPORTING}}');
    expect(tmpl).not.toContain('Baseline Capture');
    expect(tmpl).not.toContain('Page Discovery');
    expect(tmpl).not.toContain('CANARY ALERT');
    expect(tmpl).not.toContain('CANARY REPORT');
    expectContainsAll(runtime, [
      'Canary Monitoring And Reporting',
      'Phase 1: Setup',
      'Phase 2: Baseline Capture',
      'baseline.json',
      'baselines/home.png',
      'Phase 3: Page Discovery',
      '$B links',
      'Phase 4: Pre-Deploy Snapshot',
      'pre-<page-name>.png',
      'Continuous Monitoring Loop',
      '$B snapshot -i -a -o ".gstack/canary-reports/screenshots/<page-name>-<check-number>.png"',
      '2+',
      'CANARY ALERT',
      'Investigate now',
      'Rollback',
      'CANARY REPORT - [url]',
      'HEALTHY',
      'DEGRADED',
      'BROKEN',
      '.gstack/canary-reports/{date}-canary.md',
      '"skill":"canary"',
      'Update baseline',
      'read-only unless asked',
    ]);
  });

  test('runtime browse command reference matches browse command metadata', () => {
    const runtime = readRepoFile('runtime', 'browse-command-reference.md');
    expect(runtime).toContain('GENERATED from browse/src/commands.ts');
    expect(runtime).toContain('# Browse Command Reference');
    expect(runtime).toContain('Untrusted content');

    for (const [cmd, meta] of Object.entries(COMMAND_DESCRIPTIONS)) {
      const display = meta.usage ? `\`${meta.usage}\`` : `\`${cmd}\``;
      expect(runtime).toContain(display);
      expect(runtime).toContain(meta.description);
    }
  });

  test('runtime closeout contains operational self-improvement (replaced contributor mode)', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'completion-telemetry.md'), 'utf-8');
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expect(content).not.toContain('Contributor Mode');
    expect(content).not.toContain('gstack_contributor');
    expect(content).not.toContain('contributor-logs');
    expect(content).toContain('Fallback closeout if helper unavailable');
    expect(runtime).toContain('Operational Self-Improvement');
    expect(runtime).toContain('gstack-learnings-log');
    expect(content).toContain('gstack-skill-start');
    expect(startHelper).toContain('gstack-learnings-search" --limit 3');
  });

  test('runtime closeout learning payload contains operational type', () => {
    const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'completion-telemetry.md'), 'utf-8');
    expect(runtime).toContain('"type":"operational"');
  });

  test('generated SKILL.md contains session awareness', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expect(content).toContain('gstack-skill-start');
    expect(startHelper).toContain('emit_export _SESSIONS');
    expect(content).toContain('RECOMMENDATION');
  });

  test('generated SKILL.md contains branch detection', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expect(content).toContain('gstack-skill-start');
    expect(startHelper).toContain('emit_export _BRANCH');
    expect(startHelper).toContain('git branch --show-current');
  });

  test('tier 2+ skills contain ELI10 simplification rules (AskUserQuestion format)', () => {
    // Root SKILL.md is tier 1. Tier 2+ skills keep a compact pointer, and
    // the full AUQ contract lives in runtime guidance.
    const content = fs.readFileSync(path.join(ROOT, 'cso', 'SKILL.md'), 'utf-8');
    const runtimeFormat = fs.readFileSync(path.join(ROOT, 'runtime', 'ask-user-question-format.md'), 'utf-8');
    expect(content).not.toContain('## AskUserQuestion Format');
    expect(content).toContain('## Runtime Guidance');
    expect(content).toContain('Ask fallback before any prompt');
    expect(content).toContain('AskUserQuestion tool_use only');
    expect(content).toContain('Boil the Lake');
    expect(content).not.toContain('## Completeness Principle');
    expect(runtimeFormat).toContain('ELI10');
    expect(runtimeFormat).toContain('Completeness principle');
    expect(runtimeFormat).toContain('Boil the Lake');
    expect(runtimeFormat).toContain('plain English');
    expect(runtimeFormat).toContain('not function names');
  });

  test('tier 1 skills do NOT contain AskUserQuestion format', () => {
    // Use benchmark (tier 1) instead of root — root SKILL.md gets overwritten by Codex test setup
    const content = fs.readFileSync(path.join(ROOT, 'benchmark', 'SKILL.md'), 'utf-8');
    expect(content).not.toContain('## AskUserQuestion Format');
    expect(content).not.toContain('## Completeness Principle');
  });

  test('generated SKILL.md contains telemetry line', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expect(content).toContain('gstack-skill-start');
    expect(content).toContain('gstack-skill-complete');
    expect(startHelper).toContain('skill-usage.jsonl');
    expect(startHelper).toContain('ANALYTICS_DIR');
  });

  test('artifacts sync preamble delegates runtime bash to helper script', () => {
    const content = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    const syncHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-preamble-artifacts-sync'), 'utf-8');
    const completeHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-complete'), 'utf-8');
    expect(content).not.toContain('gstack-preamble-artifacts-sync');
    expect(content).toContain('ARTIFACTS_SYNC_ACTION');
    expect(startHelper).toContain('gstack-preamble-artifacts-sync');
    expect(startHelper).toContain('ARTIFACTS_SYNC_RULE');
    expect(syncHelper).toContain('ARTIFACTS_SYNC_ACTION');
    expect(syncHelper).toContain('gstack can publish your artifacts');
    expect(completeHelper).toContain('gstack-brain-sync');
    expect(completeHelper).toContain('--discover-new');
    expect(content).not.toContain('_GBRAIN_MCP_MODE=');
    expect(content).not.toContain('_BRAIN_LAST_PULL_FILE=');
  });

  test('plan-review generated preambles stay under the Option A budget', () => {
    const reviewSkills = [
      {
        path: path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
        markers: ['# Mega Plan Review Mode', '## Step 0: Detect platform and base branch'],
      },
      {
        path: path.join(ROOT, 'plan-eng-review', 'SKILL.md'),
        markers: ['# Plan Review Mode'],
      },
    ];

    // Plan skills carry the same preamble surface as other tier-≥2 skills.
    // Runtime guidance covers load-bearing one-time prompts and context
    // recovery, so the generated preamble should stay compact.
    // Ratcheted from 33000 → 35000 when the gbrain context-load block was
    // added (per /sync-gbrain plan §4). Ratcheted 35000 → 36500 in v1.27.0.0
    // when generate-brain-sync-block.ts gained the gbrain_mcp_mode probe +
    // remote-mode ARTIFACTS_SYNC status line (Path 4 of /setup-gbrain).
    // Ratcheted 36500 → 39000 in the contributor wave when #1205 added the
    // \\u-escape CJK rule (rule 12 + self-check item) to the AskUserQuestion
    // preamble.
    for (const skill of reviewSkills) {
      const content = fs.readFileSync(skill.path, 'utf-8');
      const preamble = extractPreambleBeforeWorkflow(content, skill.markers);
      expect(Buffer.byteLength(preamble, 'utf-8')).toBeLessThan(39_000);
    }
  });

  test('voice preamble and runtime guidance helper stay compact', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8');
    const guidanceHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), 'utf-8');
    const voiceFull = fs.readFileSync(path.join(ROOT, 'runtime', 'voice-full.md'), 'utf-8');
    const voiceFallback = content.match(/Voice fallback if Runtime Guidance unavailable:[^\n]*/)?.[0] ?? '';

    expect(content).not.toContain('## Voice');
    expect(voiceFallback).toContain('Runtime Guidance unavailable');
    expect(Buffer.byteLength(voiceFallback, 'utf-8')).toBeLessThan(600);
    expect(Buffer.byteLength(voiceFull, 'utf-8')).toBeLessThan(2_000);
    expect(Buffer.byteLength(guidanceHelper, 'utf-8')).toBeLessThan(16_000);
  });

  test('slim voice section preserves the gstack voice contract', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8');
    const voice = [
      fs.readFileSync(path.join(ROOT, 'runtime', 'voice-full.md'), 'utf-8'),
      content.match(/Voice fallback if Runtime Guidance unavailable:[^\n]*/)?.[0] ?? '',
    ].join('\n');

    expect(voice).toMatch(/lead with the point|direct/i);
    expect(voice).toMatch(/file|function|line|command|real numbers/i);
    expect(voice).toMatch(/user.*outcome|user.*experience|real user/i);
    expect(voice).toMatch(/corporate|academic|PR|hype/i);
    expect(voice).toMatch(/AI vocabulary|delve|crucial|robust/i);
    expect(voice).toMatch(/user decides|user.*context|sovereignty|recommendation, not a decision/i);
  });

  test('preamble .pending-* glob is zsh-safe (uses find, not shell glob)', () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      if (!content.includes('.pending-')) continue;
      // Must NOT have a bare shell glob ".pending-*" outside of find's -name argument
      expect(content).not.toMatch(/for _PF in [^\n]*\/\.pending-\*/);
      // Must use find to avoid zsh NOMATCH error on glob expansion
      expect(content).toContain("find ~/.gstack/analytics -maxdepth 1 -name '.pending-*'");
    }
  });

  test('bash blocks with shell globs are zsh-safe (setopt guard or find)', () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      const bashBlocks = [...content.matchAll(/```bash\n([\s\S]*?)```/g)].map(m => m[1]);

      for (const block of bashBlocks) {
        const lines = block.split('\n');

        for (const line of lines) {
          const trimmed = line.trimStart();
          if (trimmed.startsWith('#')) continue;
          if (!trimmed.includes('*')) continue;
          // Skip lines where * is inside find -name, git pathspecs, or $(find)
          if (/\bfind\b/.test(trimmed)) continue;
          if (/\bgit\b/.test(trimmed)) continue;
          if (/\$\(find\b/.test(trimmed)) continue;

          // Check 1: "for VAR in <glob>" must use $(find ...) — caught above by the
          // $(find check, so any surviving for-in with a glob pattern is a violation
          if (/\bfor\s+\w+\s+in\b/.test(trimmed) && /\*\./.test(trimmed)) {
            throw new Error(
              `Unsafe for-in glob in ${skill.dir}/SKILL.md: "${trimmed}". ` +
              `Use \`for f in $(find ... -name '*.ext')\` for zsh compatibility.`
            );
          }

          // Check 2: ls/cat/rm/grep with glob file args must have setopt guard
          const isGlobCmd = /\b(?:ls|cat|rm|grep)\b/.test(trimmed) &&
                            /(?:\/\*[a-z.*]|\*\.[a-z])/.test(trimmed);
          if (isGlobCmd) {
            expect(block).toContain('setopt +o nomatch');
          }
        }
      }
    }
  });

  test('preamble-using skills have correct skill name in telemetry', () => {
    const PREAMBLE_SKILLS = [
      { dir: '.', name: 'gstack' },
      { dir: 'ship', name: 'ship' },
      { dir: 'review', name: 'review' },
      { dir: 'qa', name: 'qa' },
      { dir: 'retro', name: 'retro' },
    ];
    for (const skill of PREAMBLE_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      expect(content).toContain(`-s ${skill.name}`);
    }
  });

  test('qa and qa-only templates use QA setup and methodology placeholders', () => {
    const qaTmpl = fs.readFileSync(path.join(ROOT, 'qa', 'SKILL.md.tmpl'), 'utf-8');
    expect(qaTmpl).toContain('{{QA_SETUP}}');
    expect(qaTmpl).toContain('{{QA_METHODOLOGY}}');

    const qaOnlyTmpl = fs.readFileSync(path.join(ROOT, 'qa-only', 'SKILL.md.tmpl'), 'utf-8');
    expect(qaOnlyTmpl).toContain('{{QA_SETUP}}');
    expect(qaOnlyTmpl).toContain('{{QA_METHODOLOGY}}');
  });

  test('QA_SETUP delegates shared setup mechanics to runtime guidance', () => {
    const qaContent = fs.readFileSync(path.join(ROOT, 'qa', 'SKILL.md'), 'utf-8');
    const qaOnlyContent = fs.readFileSync(path.join(ROOT, 'qa-only', 'SKILL.md'), 'utf-8');
    const qaSetupRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-setup.md'), 'utf-8');

    expect(qaContent).toContain('gstack-skill-guidance -x qa-setup');
    expect(qaOnlyContent).toContain('gstack-skill-guidance -x qa-setup');
    expect(qaContent).toContain('QA_SETUP_ERROR');
    expect(qaOnlyContent).toContain('QA_SETUP_ERROR');
    expect(qaContent).not.toContain('| Target URL |');
    expect(qaOnlyContent).not.toContain('| Target URL |');

    expect(qaSetupRuntime).toContain('Request Parameters');
    expect(qaSetupRuntime).toContain('Target URL');
    expect(qaSetupRuntime).toContain('Tier Semantics');
    expect(qaSetupRuntime).toContain('diff-aware mode');
    expect(qaSetupRuntime).toContain('Mode: cdp');
    expect(qaSetupRuntime).toContain('BROWSE_SETUP');
    expect(qaSetupRuntime).toContain('REPORT_DIR');
  });

  test('QA_METHODOLOGY delegates detailed baseline workflow to runtime guidance', () => {
    const qaContent = fs.readFileSync(path.join(ROOT, 'qa', 'SKILL.md'), 'utf-8');
    const qaOnlyContent = fs.readFileSync(path.join(ROOT, 'qa-only', 'SKILL.md'), 'utf-8');
    const qaMethodologyRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-methodology.md'), 'utf-8');

    expect(qaContent).toContain('gstack-skill-guidance -x qa-methodology');
    expect(qaOnlyContent).toContain('gstack-skill-guidance -x qa-methodology');
    expect(qaContent).toContain('QA_METHODOLOGY_ERROR');
    expect(qaOnlyContent).toContain('QA_METHODOLOGY_ERROR');

    // The runtime should preserve the full baseline workflow.
    expect(qaMethodologyRuntime).toContain('Health Score Rubric');
    expect(qaMethodologyRuntime).toContain('Framework-Specific Guidance');
    expect(qaMethodologyRuntime).toContain('Important Rules');
    expect(qaMethodologyRuntime).toContain('Test Plan Context');
    expect(qaMethodologyRuntime).toContain('*-test-plan-*.md');
    expect(qaMethodologyRuntime).toContain('/plan-eng-review');
    expect(qaMethodologyRuntime).toContain('Git diff analysis');
    expect(qaMethodologyRuntime).toContain('Phase 1');
    expect(qaMethodologyRuntime).toContain('Phase 6');
    expect(qaMethodologyRuntime).toContain('Never refuse to use the browser');

    expect(qaContent).not.toContain('### Next.js');
    expect(qaOnlyContent).not.toContain('### Next.js');
    expect(qaContent).not.toContain('Project-scoped test plans');
    expect(qaOnlyContent).not.toContain('Project-scoped test plans');
  });

  test('gstack-upgrade delegates detailed upgrade flow to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'gstack-upgrade', 'SKILL.md'), 'utf-8');
    const tmpl = fs.readFileSync(path.join(ROOT, 'gstack-upgrade', 'SKILL.md.tmpl'), 'utf-8');
    const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'gstack-upgrade-flow.md'), 'utf-8');

    expect(tmpl).toContain('{{GSTACK_UPGRADE_FLOW}}');
    expect(content).toContain('gstack-skill-guidance -x gstack-upgrade-flow');
    expect(content).toContain('GSTACK_UPGRADE_FLOW_ERROR');
    expect(content).not.toContain('STASH_OUTPUT=$(git stash');
    expect(content).not.toContain('MIGRATIONS_DIR="$INSTALL_DIR/gstack-upgrade/migrations"');

    expect(runtime).toContain('Ask Or Auto-Upgrade');
    expect(runtime).toContain('Detect Install');
    expect(runtime).toContain('local-git');
    expect(runtime).toContain('.agents/skills/gstack');
    expect(runtime).toContain('git reset --hard origin/main');
    expect(runtime).toContain('Version Migrations');
    expect(runtime).toContain('Standalone `/gstack-upgrade`');
  });

  test('qa-only has no-fix guardrails', () => {
    const qaOnlyContent = fs.readFileSync(path.join(ROOT, 'qa-only', 'SKILL.md'), 'utf-8');
    expect(qaOnlyContent).toContain('Never fix bugs');
    expect(qaOnlyContent).toContain('NEVER fix anything');
    expect(qaOnlyContent).toContain('gstack-skill-guidance -x qa-only-reporting');
    expect(qaOnlyContent).toContain('QA_ONLY_REPORTING_ERROR');
    // Should not have Edit, Glob, or Grep in allowed-tools.
    // Scope to frontmatter (between the first two --- lines) — the body can
    // legitimately mention these tool names in prose (e.g., Claude model
    // overlay says "prefer Read, Edit, Write, Glob, Grep over Bash").
    const fmMatch = qaOnlyContent.match(/^---\n([\s\S]*?)\n---/);
    expect(fmMatch).not.toBeNull();
    const frontmatter = fmMatch![1];
    expect(frontmatter).toMatch(/allowed-tools:/);
    expect(frontmatter).not.toMatch(/allowed-tools:[\s\S]*?- Edit/);
    expect(frontmatter).not.toMatch(/allowed-tools:[\s\S]*?- Glob/);
    expect(frontmatter).not.toMatch(/allowed-tools:[\s\S]*?- Grep/);

    const qaOnlyReportingRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-only-reporting.md'), 'utf-8');
    expect(qaOnlyReportingRuntime).toContain('QA-Only Reporting');
    expect(qaOnlyReportingRuntime).toContain('.gstack/qa-reports/qa-report-{domain}-{YYYY-MM-DD}.md');
    expect(qaOnlyReportingRuntime).toContain('test-outcome-{datetime}.md');
    expect(qaOnlyReportingRuntime).toContain('baseline.json');
    expect(qaOnlyReportingRuntime).toContain('omit fix-specific');
    expect(qaOnlyReportingRuntime).toContain('PR Summary');
    expect(qaOnlyContent).not.toContain('Output Structure');
  });

  test('qa has fix-loop tools and phases', () => {
    const qaContent = fs.readFileSync(path.join(ROOT, 'qa', 'SKILL.md'), 'utf-8');
    const qaTmpl = fs.readFileSync(path.join(ROOT, 'qa', 'SKILL.md.tmpl'), 'utf-8');
    const qaMethodologyRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-methodology.md'), 'utf-8');
    const qaTriageRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-triage.md'), 'utf-8');
    const qaFixLoopRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-fix-loop.md'), 'utf-8');
    const qaFinalRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'qa-final-reporting.md'), 'utf-8');
    // Should have Edit, Glob, Grep in allowed-tools
    expect(qaContent).toContain('Edit');
    expect(qaContent).toContain('Glob');
    expect(qaContent).toContain('Grep');
    // Should have fix-loop phases
    expect(qaContent).toContain('Phase 7');
    expect(qaContent).toContain('Phase 8');
    expect(qaContent).toContain('Phase 9');
    expect(qaContent).toContain('Fix Loop');
    expect(qaContent).toContain('gstack-skill-guidance -x qa-triage');
    expect(qaContent).toContain('gstack-skill-guidance -x qa-fix-loop');
    expect(qaContent).toContain('gstack-skill-guidance -x qa-final-reporting');
    expect(qaContent).toContain('QA_TRIAGE_ERROR');
    expect(qaContent).toContain('QA_FIX_LOOP_ERROR');
    expect(qaContent).toContain('QA_FINAL_REPORTING_ERROR');
    expect(qaContent).toContain('QA_METHODOLOGY_ERROR');
    expect(qaTmpl).toContain('{{QA_METHODOLOGY}}');
    expect(qaTmpl).toContain('{{QA_TRIAGE}}');
    expect(qaTmpl).toContain('{{QA_FIX_LOOP}}');
    expect(qaTmpl).toContain('{{QA_FINAL_REPORTING}}');
    expect(qaContent).toContain('Triage');
    expect(qaFixLoopRuntime).toContain('WTF-likelihood exclusion');
    expect(qaFixLoopRuntime).toContain('STOP immediately');
    expect(qaMethodologyRuntime).toContain('Health Score Rubric');
    expect(qaMethodologyRuntime).toContain('Framework-Specific Guidance');
    expect(qaMethodologyRuntime).toContain('Never refuse to use the browser');
    expect(qaTriageRuntime).toContain('QA Triage And Output Structure');
    expect(qaTriageRuntime).toContain('Phase 7: Triage');
    expect(qaTriageRuntime).toContain('checkout-button');
    expect(qaFixLoopRuntime).toContain('WTF-LIKELIHOOD');
    expect(qaFixLoopRuntime).toContain('Hard cap: 50 fixes');
    expect(qaFixLoopRuntime).toContain('One commit per fix');
    expect(qaFixLoopRuntime).toContain('before/after screenshot pair');
    expect(qaFixLoopRuntime).toContain('Regression Test');
    expect(qaFinalRuntime).toContain('QA Final Reporting');
    expect(qaFinalRuntime).toContain('Phase 9: Final QA');
    expect(qaFinalRuntime).toContain('Phase 10: Report');
    expect(qaFinalRuntime).toContain('Phase 11: TODOS.md Update');
  });
});

describe('BASE_BRANCH_DETECT resolver', () => {
  // Find a generated SKILL.md that uses the placeholder (ship is guaranteed to)
  const shipContent = readSkill('ship');
  const helper = readRepoFile('bin', 'gstack-base-branch');

  for (const [name, matcher] of [
    ['runtime helper invocation', 'gstack-base-branch'],
    ['"the base branch" phrasing', 'the base branch'],
    ['GitHub behavior summary', 'GitHub'],
    ['GitLab behavior summary', 'GitLab'],
    ['git-native fallback summary', 'origin/HEAD'],
  ] as const) {
    test(`resolver output contains ${name}`, () => expect(shipContent).toContain(matcher));
  }

  for (const [name, matcher] of [
    ['PR base detection command', 'gh pr view --json baseRefName'],
    ['repo default branch detection command', 'gh repo view --json defaultBranchRef'],
    ['GitLab MR target command', 'glab mr view -F json'],
    ['GitLab repo default command', 'glab repo view -F json'],
    ['git-native fallback', 'git symbolic-ref'],
    ['main fallback', 'echo "main"'],
  ] as const) {
    test(`helper contains ${name}`, () => expect(helper).toContain(matcher));
  }
});

describe('GitLab support in generated skills', () => {
  const retroContent = readSkill('retro');
  const retroRepoMode = readRepoFile('runtime', 'retro-repo-mode.md');
  const shipSkillContent = readSkill('ship');
  const shipDistribution = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-distribution-pipeline.md'), 'utf-8');
  const shipFinalization = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-finalization.md'), 'utf-8');

  for (const [name, content, matcher] of [
    ['retro runtime contains GitLab MR number extraction', retroRepoMode, '[#!]'],
    ['retro uses BASE_BRANCH_DETECT helper', retroContent, 'gstack-base-branch'],
    ['ship finalization contains glab mr create', shipFinalization, 'glab mr create'],
    ['ship invokes distribution runtime guidance', shipSkillContent, 'gstack-skill-guidance -x ship-distribution-pipeline'],
    ['ship checks .gitlab-ci.yml', shipDistribution, '.gitlab-ci.yml'],
  ] as const) {
    test(name, () => expect(content).toContain(matcher));
  }
});

/**
 * Quality evals — catch description regressions.
 *
 * These test that generated output is *useful for an AI agent*,
 * not just structurally valid. Each test targets a specific
 * regression we actually shipped and caught in review.
 */
describe('description quality evals', () => {
  // Regression: snapshot flags lost value hints (-d <N>, -s <sel>, -o <path>)
  test('snapshot flags with values include value hints in output', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    for (const flag of SNAPSHOT_FLAGS) {
      if (flag.takesValue) {
        expect(flag.valueHint).toBeDefined();
        expect(content).toContain(`${flag.short} ${flag.valueHint}`);
      }
    }
  });

  // Regression: "is" lost the valid states enum
  test('is command lists valid state values', () => {
    const desc = COMMAND_DESCRIPTIONS['is'].description;
    for (const state of ['visible', 'hidden', 'enabled', 'disabled', 'checked', 'editable', 'focused']) {
      expect(desc).toContain(state);
    }
  });

  // Regression: "press" lost common key examples
  test('press command lists example keys', () => {
    const desc = COMMAND_DESCRIPTIONS['press'].description;
    expect(desc).toContain('Enter');
    expect(desc).toContain('Tab');
    expect(desc).toContain('Escape');
  });

  // Regression: "console" lost --errors filter note
  test('console command describes --errors behavior', () => {
    const desc = COMMAND_DESCRIPTIONS['console'].description;
    expect(desc).toContain('--errors');
  });

  // Regression: snapshot -i lost "@e refs" context
  test('snapshot -i mentions @e refs', () => {
    const flag = SNAPSHOT_FLAGS.find(f => f.short === '-i')!;
    expect(flag.description).toContain('@e');
  });

  // Regression: snapshot -C lost "@c refs" context
  test('snapshot -C mentions @c refs', () => {
    const flag = SNAPSHOT_FLAGS.find(f => f.short === '-C')!;
    expect(flag.description).toContain('@c');
  });

  // Guard: every description must be at least 8 chars (catches empty or stub descriptions)
  test('all command descriptions have meaningful length', () => {
    for (const [cmd, meta] of Object.entries(COMMAND_DESCRIPTIONS)) {
      expect(meta.description.length).toBeGreaterThanOrEqual(8);
    }
  });

  // Guard: snapshot flag descriptions must be at least 10 chars
  test('all snapshot flag descriptions have meaningful length', () => {
    for (const flag of SNAPSHOT_FLAGS) {
      expect(flag.description.length).toBeGreaterThanOrEqual(10);
    }
  });

  // Guard: descriptions must not contain pipe (breaks markdown table cells)
  // Usage strings are backtick-wrapped in the table so pipes there are safe.
  test('no command description contains pipe character', () => {
    for (const [cmd, meta] of Object.entries(COMMAND_DESCRIPTIONS)) {
      expect(meta.description).not.toContain('|');
    }
  });

  // Guard: generated output uses → not ->
  test('generated root routing uses unicode arrows', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const routingLine = content.split('\n').find(line => line.startsWith('**Routing:**')) ?? '';
    expect(routingLine).toContain('→');
    expect(routingLine).not.toContain('->');
  });
});

describe('REVIEW_DASHBOARD resolver', () => {
  const REVIEW_SKILLS = ['plan-ceo-review', 'plan-eng-review', 'plan-design-review', 'plan-devex-review', 'devex-review'];
  const REVIEW_CHAINING_SKILLS = ['plan-ceo-review', 'plan-eng-review', 'plan-design-review', 'plan-devex-review'];
  const dashboardRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'review-dashboard.md'), 'utf-8');

  for (const skill of REVIEW_SKILLS) {
    test(`review dashboard runtime helper appears in ${skill} generated file`, () => {
      const content = [
        fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8'),
        skill === 'plan-ceo-review' ? readRepoFile('runtime', 'plan-ceo-output-next-steps.md') : '',
      ].join('\n');
      expectContainsAll(content, ['gstack-skill-guidance -x review-dashboard']);
    });
  }

  test('review dashboard runtime helper appears in ship generated file', () => {
    const content = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
    expectContainsAll(content, ['gstack-skill-guidance -x review-dashboard']);
  });

  test('dashboard treats review as a valid Eng Review source', () => {
    expectContainsAll(dashboardRuntime, [
      'plan-eng-review, review, plan-design-review',
      '`review` (diff-scoped pre-landing review)',
      '`plan-eng-review` (plan-stage architecture review)',
      'from either \\`review\\` or \\`plan-eng-review\\`',
    ]);
  });

  test('shared dashboard propagates review source to plan-eng-review', () => {
    expectContainsAll(dashboardRuntime, [
      'plan-eng-review, review, plan-design-review',
      '`review` (diff-scoped pre-landing review)',
    ]);
  });

  test('resolver output contains key dashboard elements', () => {
    expectContainsAll(dashboardRuntime, [
      'VERDICT',
      'CLEARED',
      'Eng Review',
      '7 days',
      'Design Review',
      'skip_eng_review',
    ]);
  });

  test('dashboard consumes gstack-review-read HEAD sentinel for staleness detection', () => {
    expectContainsAll(dashboardRuntime, ['gstack-review-read', '---HEAD---']);
  });

  test('dashboard includes staleness detection prose', () => {
    expectContainsAll(dashboardRuntime, ['Staleness detection', 'commit']);
  });

  for (const skill of REVIEW_CHAINING_SKILLS) {
    test(`${skill} contains review chaining section`, () => {
      const content = [
        fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8'),
        skill === 'plan-ceo-review' ? readRepoFile('runtime', 'plan-ceo-output-next-steps.md') : '',
        skill === 'plan-design-review' ? readRepoFile('runtime', 'plan-design-next-steps.md') : '',
        skill === 'plan-eng-review' ? readRepoFile('runtime', 'plan-eng-output-next-steps.md') : '',
        skill === 'plan-devex-review' ? readRepoFile('runtime', 'plan-devex-output-next-steps.md') : '',
      ].join('\n');
      expect(content).toContain('Review Chaining');
    });
  }

  for (const skill of REVIEW_SKILLS) {
    test(`${skill} Review Log includes commit field`, () => {
      const content = [
        fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8'),
        skill === 'plan-ceo-review' ? readRepoFile('runtime', 'plan-ceo-output-next-steps.md') : '',
        skill === 'plan-design-review' ? readRepoFile('runtime', 'plan-design-output-contract.md') : '',
        skill === 'plan-eng-review' ? readRepoFile('runtime', 'plan-eng-output-next-steps.md') : '',
        skill === 'plan-devex-review' ? readRepoFile('runtime', 'plan-devex-output-next-steps.md') : '',
        skill === 'devex-review' ? readRepoFile('runtime', 'devex-review-audit-workflow.md') : '',
      ].join('\n');
      expect(content).toContain('"commit"');
    });
  }

  test('plan-ceo-review chaining mentions eng and design reviews', () => {
    const content = [
      fs.readFileSync(path.join(ROOT, 'plan-ceo-review', 'SKILL.md'), 'utf-8'),
      readRepoFile('runtime', 'plan-ceo-output-next-steps.md'),
    ].join('\n');
    expectContainsAll(content, ['/plan-eng-review', '/plan-design-review']);
  });

  test('plan-eng-review chaining mentions design and ceo reviews', () => {
    const content = [
      fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8'),
      readRepoFile('runtime', 'plan-eng-output-next-steps.md'),
    ].join('\n');
    expectContainsAll(content, ['/plan-design-review', '/plan-ceo-review']);
  });

  test('plan-design-review chaining mentions eng, ceo, and design skills', () => {
    const content = [
      fs.readFileSync(path.join(ROOT, 'plan-design-review', 'SKILL.md'), 'utf-8'),
      readRepoFile('runtime', 'plan-design-next-steps.md'),
    ].join('\n');
    expectContainsAll(content, [
      '/plan-eng-review',
      '/plan-ceo-review',
      '/design-shotgun',
      '/design-html',
    ]);
  });

  test('ship does NOT contain review chaining', () => {
    const content = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
    expect(content).not.toContain('Review Chaining');
  });
});

// ─── Review Fix-First Runtime Tests ─────────────────────

describe('REVIEW_FIX_FIRST_FLOW runtime section', () => {
  const reviewSkill = readSkill('review');
  const reviewTemplate = readTemplate('review');
  const runtime = readRepoFile('runtime', 'review-fix-first-flow.md');
  const advisoryRuntime = readRepoFile('runtime', 'review-advisory-checks.md');

  test('review delegates detailed Fix-First flow to runtime guidance', () => {
    expectContainsAll(reviewSkill, [
      'Step 5: Fix-First Review',
      'Every finding gets action',
      'gstack-skill-guidance -x review-fix-first-flow',
      'REVIEW_FIX_FIRST_FLOW_ERROR',
      'Cross-review finding dedup',
    ]);
    expect(reviewTemplate).toContain('{{REVIEW_FIX_FIRST_FLOW}}');
    expect(reviewSkill).not.toContain('Test stub override');
  });

  test('review Fix-First runtime preserves classification, ask, verification, and Greptile contracts', () => {
    expectContainsAll(runtime, [
      'Step 5a: Classify each finding',
      'AUTO-FIX or ASK',
      'Test stub override',
      'test_stub',
      'Step 5b: Auto-fix all AUTO-FIX items',
      'ONE AskUserQuestion',
      'If 3 or fewer ASK items',
      'Verification of claims',
      'Never say "likely handled" or "probably tested"',
      'Greptile comment resolution',
      'Escalation Detection',
      'False Positive reply template',
      'Already Fixed reply template',
      'SUPPRESSED comments',
    ]);
  });

  test('review delegates advisory checks and persistence to runtime guidance', () => {
    expectContainsAll(reviewSkill, [
      'gstack-skill-guidance -x review-advisory-checks',
      'REVIEW_ADVISORY_CHECKS_ERROR',
    ]);
    expect(reviewTemplate).toContain('{{REVIEW_ADVISORY_CHECKS}}');
    expect(reviewSkill).not.toContain('BRANCH_VERSION=$(git show HEAD:VERSION');
    expect(reviewSkill).not.toContain('Step 5.5: TODOS cross-reference');
  });

  test('review advisory runtime preserves queue, slop, TODO, docs, and persistence contracts', () => {
    expectContainsAll(advisoryRuntime, [
      'Step 3.4: Workspace-Aware Queue Status',
      'BRANCH_VERSION',
      'Queue: <CLAIMED_COUNT> PR(s) ahead',
      'Step 3.5: Slop Scan',
      'bun run slop:diff origin/<base>',
      'Step 5.5: TODOS Cross-Reference',
      'This PR addresses TODO',
      'Step 5.6: Documentation Staleness Check',
      'Documentation may be stale',
      'Step 5.8: Persist Eng Review Result',
      'gstack-review-log',
      'specialists',
      'findings',
      'do not write this entry',
    ]);
  });
});

// ─── Test Coverage Audit Resolver Tests ─────────────────────

describe('TEST_COVERAGE_AUDIT placeholders', () => {
  const planSkill = fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8');
  const shipSkill = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
  const reviewSkill = fs.readFileSync(path.join(ROOT, 'review', 'SKILL.md'), 'utf-8');
  const planEngSections = fs.readFileSync(path.join(ROOT, 'runtime', 'plan-eng-review-sections.md'), 'utf-8');
  const planCoverage = fs.readFileSync(path.join(ROOT, 'runtime', 'test-coverage-audit-plan.md'), 'utf-8');
  const shipCoverage = fs.readFileSync(path.join(ROOT, 'runtime', 'test-coverage-audit-ship.md'), 'utf-8');
  const shipCoverageWrapper = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-coverage-audit.md'), 'utf-8');
  const shipPrelandingReview = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-prelanding-review.md'), 'utf-8');
  const shipCrossReviewDedup = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-cross-review-dedup.md'), 'utf-8');
  const shipAdversarialStep = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-adversarial-step.md'), 'utf-8');
  const reviewArmyReview = fs.readFileSync(path.join(ROOT, 'runtime', 'review-army-review.md'), 'utf-8');
  const reviewArmyShip = fs.readFileSync(path.join(ROOT, 'runtime', 'review-army-ship.md'), 'utf-8');

  test('generated skills delegate coverage audit details to runtime guidance', () => {
    expectContainsAll(planSkill, ['gstack-skill-guidance -x plan-eng-review-sections']);
    expectContainsAll(planEngSections, ['gstack-skill-guidance -x test-coverage-audit -M plan']);
    expectContainsAll(shipSkill, ['gstack-skill-guidance -x ship-coverage-audit']);
    expectContainsAll(shipCoverageWrapper, ['gstack-skill-guidance -x test-coverage-audit -M ship']);
    expectNotContainsAll(planSkill, ['processPayment()', 'Double-click submit']);
    expectNotContainsAll(shipSkill, ['processPayment()', 'Double-click submit']);
  });

  test('ship delegates adversarial review details to runtime guidance without losing gates', () => {
    expectContainsAll(shipSkill, ['gstack-skill-guidance -x ship-adversarial-step']);
    expectContainsAll(shipAdversarialStep, [
      'Claude Adversarial Subagent',
      'Codex Adversarial Challenge',
      'Codex Structured Review',
      'OLD_CFG',
      'DIFF_TOTAL >= 200',
      'Investigate and fix now',
      'After fixing, re-run tests (Step 5)',
      'adversarial-review',
      'ADVERSARIAL REVIEW SYNTHESIS',
    ]);
  });

  test('plan and ship runtime modes share codepath tracing methodology', () => {
    // Review mode delegates test coverage to the Testing specialist subagent (Review Army)
    const sharedPhrases = [
      'Trace data flow',
      'Diagram the execution',
      'Quality scoring rubric',
      '★★★',
      '★★',
      'GAP',
    ];
    expectEachContainsAll([planCoverage, shipCoverage], sharedPhrases);
    // Plan mode traces the plan, not a git diff
    expectContainsAll(planCoverage, ['Trace every codepath in the plan']);
    expectNotContainsAll(planCoverage, ['git diff origin']);
    // Ship mode traces the diff
    expectContainsAll(shipCoverage, ['Trace every codepath changed']);
  });

  test('review mode uses Review Army for specialist dispatch', () => {
    expectContainsAll(reviewSkill, [
      'Review Army',
      'Specialist Dispatch',
      'gstack-skill-guidance -x review-army -M review',
    ]);
    expectContainsAll(reviewArmyReview, ['Specialist Dispatch', 'testing.md']);
  });

  test('plan and ship modes include E2E decision matrix', () => {
    // Review mode delegates to Testing specialist
    expectEachContainsAll([planCoverage, shipCoverage], ['E2E Test Decision Matrix', '→E2E', '→EVAL']);
  });

  test('plan and ship modes include regression rule', () => {
    // Review mode delegates to Testing specialist
    expectEachContainsAll([planCoverage, shipCoverage], ['REGRESSION RULE', 'IRON RULE']);
  });

  test('plan and ship modes include test framework detection', () => {
    // Review mode delegates to Testing specialist
    expectEachContainsAll([planCoverage, shipCoverage], ['Test Framework Detection', 'CLAUDE.md']);
  });

  test('plan mode adds tests to plan + includes test plan artifact', () => {
    expectContainsAll(planCoverage, [
      'Add missing tests to the plan',
      'eng-review-test-plan',
      'Test Plan Artifact',
    ]);
  });

  test('ship mode auto-generates tests + includes before/after count', () => {
    expectContainsAll(shipCoverage, [
      'Generate tests for uncovered paths',
      'Before/after test count',
      '30 code paths max',
      'ship-test-plan',
    ]);
  });

  test('review mode uses Fix-First + Review Army for specialist coverage', () => {
    // Review Army handles test coverage via Testing specialist subagent
    expectContainsAll(reviewSkill, ['Fix-First', 'Review Army']);
    expectContainsAll(reviewArmyReview, ['Fix-First', 'INFORMATIONAL', 'Testing']);
  });

  test('plan mode does NOT include ship-specific content', () => {
    expectNotContainsAll(planCoverage, ['Before/after test count', '30 code paths max', 'ship-test-plan']);
  });

  test('review mode does NOT include test plan artifact', () => {
    expectNotContainsAll(reviewSkill, ['Test Plan Artifact', 'eng-review-test-plan', 'ship-test-plan']);
  });

  test('review/specialists/ directory has all expected checklist files', () => {
    const specDir = path.join(ROOT, 'review', 'specialists');
    const expected = [
      'testing.md',
      'maintainability.md',
      'security.md',
      'performance.md',
      'data-migration.md',
      'api-contract.md',
      'red-team.md',
    ];
    for (const f of expected) {
      expect(fs.existsSync(path.join(specDir, f))).toBe(true);
    }
  });

  test('each specialist file has standard header with scope and output format', () => {
    const specDir = path.join(ROOT, 'review', 'specialists');
    const files = fs.readdirSync(specDir).filter(f => f.endsWith('.md'));
    for (const f of files) {
      const content = fs.readFileSync(path.join(specDir, f), 'utf-8');
      // All specialist files must have Scope and Output/JSON in header
      expect(content).toContain('Scope:');
      expect(content.toLowerCase()).toMatch(/output|json/);
      // Must define NO FINDINGS behavior
      expect(content).toContain('NO FINDINGS');
    }
  });

  // Regression guard: runtime ship output contains key phrases from before the refactor
  test('ship coverage runtime regression guard — key phrases preserved', () => {
    const regressionPhrases = [
      '100% coverage is the goal',
      'ASCII coverage diagram',
      'processPayment',
      'refundPayment',
      'billing.test.ts',
      'checkout.e2e.ts',
      'COVERAGE:',
      'QUALITY:',
      'GAPS:',
      'Code paths:',
      'User flows:',
    ];
    expectContainsAll(shipCoverage, regressionPhrases);
  });

  test('ship pre-landing runtime preserves review army specialist dispatch', () => {
    expectContainsAll(shipSkill, ['gstack-skill-guidance -x ship-prelanding-review']);
    expectContainsAll(shipPrelandingReview, ['gstack-skill-guidance -x review-army -M ship']);
    expectContainsAll(reviewArmyShip, ['Specialist Dispatch', 'Step 9.1', 'Step 9.2']);
  });

  test('ship pre-landing runtime preserves cross-review finding dedup', () => {
    expectContainsAll(shipPrelandingReview, ['gstack-skill-guidance -x ship-cross-review-dedup']);
    expectContainsAll(shipCrossReviewDedup, ['previously skipped by user', 'Pre-Landing Review']);
  });

  test('ship SKILL.md contains re-run idempotency behavior', () => {
    expectContainsAll(shipSkill, ['Re-run behavior (idempotency)', 'Never skip a verification step']);
  });

  test('ship lifecycle runtime preserves coverage and review parent contracts', () => {
    expectContainsAll(shipCoverageWrapper, [
      'subagent_type: "general-purpose"',
      'LAST LINE',
      'coverage_pct',
      '## Test Coverage',
      'fall back to running the coverage audit inline',
    ]);
    expectContainsAll(shipPrelandingReview, [
      'review-confidence-calibration',
      'Design Review Lite',
      'Fix-First',
      'git commit -m "fix: pre-landing review fixes"',
      'via":"ship',
      'PR body',
    ]);
  });
});

// --- {{TEST_FAILURE_TRIAGE}} resolver tests ---

describe('TEST_FAILURE_TRIAGE resolver', () => {
  const shipSkill = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
  const triageRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'test-failure-triage.md'), 'utf-8');

  test('ship delegates failure triage to runtime guidance', () => {
    expect(shipSkill).toContain('gstack-skill-guidance -x test-failure-triage');
    expect(shipSkill).toContain('TEST_FAILURE_TRIAGE_ERROR');
  });

  test('contains all 4 triage steps', () => {
    expectContainsAll(triageRuntime, [
      'Step T1: Classify each failure',
      'Step T2: Handle in-branch failures',
      'Step T3: Handle pre-existing failures',
      'Step T4: Execute the chosen action',
    ]);
  });

  test('T1 includes classification criteria (in-branch vs pre-existing)', () => {
    expectContainsAll(triageRuntime, ['In-branch', 'Likely pre-existing', 'git diff origin/']);
  });

  test('T3 branches on REPO_MODE (solo vs collaborative)', () => {
    expectContainsAll(triageRuntime, ['REPO_MODE', 'solo', 'collaborative']);
  });

  test('solo mode offers fix-now, TODO, and skip options', () => {
    expectContainsAll(triageRuntime, ['Investigate and fix now', 'Add as P0 TODO', 'Skip']);
  });

  test('collaborative mode offers blame + assign option', () => {
    expectContainsAll(triageRuntime, ['Blame + assign GitHub issue', 'gh issue create']);
  });

  test('defaults ambiguous failures to in-branch (safety)', () => {
    expect(triageRuntime).toContain('Ambiguous: default to in-branch');
  });
});

// --- {{PLAN_FILE_REVIEW_REPORT}} resolver tests ---

describe('PLAN_FILE_REVIEW_REPORT resolver', () => {
  const REVIEW_SKILLS = ['plan-ceo-review', 'plan-eng-review', 'plan-design-review', 'plan-devex-review', 'devex-review', 'codex'];
  const reportRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'plan-file-review-report.md'), 'utf-8');

  for (const skill of REVIEW_SKILLS) {
    test(`plan file review report runtime helper appears in ${skill} generated file`, () => {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      expect(content).toContain('gstack-skill-guidance -x plan-file-review-report');
    });
  }

  test('resolver output contains key report elements', () => {
    expectContainsAll(reportRuntime, [
      'Trigger',
      'Findings',
      'VERDICT',
      '/plan-ceo-review',
      '/plan-eng-review',
      '/plan-design-review',
      '/codex review',
    ]);
  });
});

// --- {{PLAN_COMPLETION_AUDIT}} resolver tests ---

describe('PLAN_COMPLETION_AUDIT placeholders', () => {
  const shipSkill = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
  const shipPlanRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-plan-completion-audit.md'), 'utf-8');
  const reviewSkill = fs.readFileSync(path.join(ROOT, 'review', 'SKILL.md'), 'utf-8');
  const reviewPlanRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'review-plan-completion-audit.md'), 'utf-8');

  test('ship SKILL.md contains plan completion audit step', () => {
    expectContainsAll(shipSkill, ['ship-plan-completion-audit', 'Step 8']);
    expectContainsAll(shipPlanRuntime, ['Plan Completion Audit', 'Step 8']);
  });

  test('review SKILL.md delegates plan completion in scope drift', () => {
    expectContainsAll(reviewSkill, [
      'review-plan-completion-audit',
      'REVIEW_PLAN_COMPLETION_AUDIT_ERROR',
    ]);
    expectContainsAll(reviewPlanRuntime, [
      'Plan File Discovery',
      'Actionable Item Extraction',
      'Integration with Scope Drift Detection',
    ]);
  });

  test('both modes share plan file discovery methodology', () => {
    // Both should have conversation context first
    // Both should have grep fallback
    expectEachContainsAll([shipPlanRuntime, reviewPlanRuntime], [
      'Plan File Discovery',
      'Conversation context (primary)',
      'Content-based search (fallback)',
    ]);
  });

  test('ship mode has gate logic for NOT DONE items', () => {
    expectContainsAll(shipPlanRuntime, [
      'NOT DONE',
      'Stop — implement the missing items',
      'Ship anyway — defer',
      'intentionally dropped',
    ]);
  });

  test('review mode is INFORMATIONAL only', () => {
    expectContainsAll(reviewPlanRuntime, ['INFORMATIONAL', 'MISSING REQUIREMENTS', 'SCOPE CREEP']);
  });

  test('item extraction has 50-item cap', () => {
    expect(shipPlanRuntime).toContain('at most 50 items');
    expect(reviewPlanRuntime).toContain('at most 50 items');
  });

  test('uses file-level traceability (not commit-level)', () => {
    expect(shipPlanRuntime).toContain('Cite the specific file');
    expect(reviewPlanRuntime).toContain('Cite the specific file');
    expect(shipPlanRuntime).not.toContain('commit-level traceability');
    expect(reviewPlanRuntime).not.toContain('commit-level traceability');
  });
});

// --- {{PLAN_VERIFICATION_EXEC}} resolver tests ---

describe('PLAN_VERIFICATION_EXEC placeholder', () => {
  const shipSkill = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
  const shipPlanVerificationRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-plan-verification.md'), 'utf-8');

  test('ship SKILL.md contains plan verification step', () => {
    expectContainsAll(shipSkill, ['Step 8.1', 'Plan Verification', 'ship-plan-verification']);
    expect(shipSkill).toContain('SHIP_PLAN_VERIFICATION_ERROR');
  });

  test('references /qa-only invocation', () => {
    expectContainsAll(shipPlanVerificationRuntime, ['qa-only/SKILL.md', 'qa-only']);
  });

  test('contains localhost reachability check', () => {
    expectContainsAll(shipPlanVerificationRuntime, ['localhost:3000', 'NO_SERVER']);
  });

  test('skips gracefully when no verification section', () => {
    expect(shipPlanVerificationRuntime).toContain('No verification steps found in plan');
  });

  test('skips gracefully when no dev server', () => {
    expect(shipPlanVerificationRuntime).toContain('No dev server detected');
  });
});

// --- Coverage gate tests ---

describe('Coverage gate in ship', () => {
  const shipCoverage = fs.readFileSync(path.join(ROOT, 'runtime', 'test-coverage-audit-ship.md'), 'utf-8');
  const reviewSkill = fs.readFileSync(path.join(ROOT, 'review', 'SKILL.md'), 'utf-8');
  const reviewArmyReview = fs.readFileSync(path.join(ROOT, 'runtime', 'review-army-review.md'), 'utf-8');

  test('ship coverage runtime contains coverage gate with thresholds', () => {
    expectContainsAll(shipCoverage, ['Coverage gate', '>= target', '< minimum']);
  });

  test('ship coverage runtime supports configurable thresholds via CLAUDE.md', () => {
    expectContainsAll(shipCoverage, ['## Test Coverage', 'Minimum:', 'Target:']);
  });

  test('coverage gate skips on parse failure (not block)', () => {
    expect(shipCoverage).toContain('could not determine percentage — skipping');
  });

  test('review SKILL.md delegates coverage to Testing specialist', () => {
    // Coverage audit moved to Testing specialist subagent in Review Army
    expectContainsAll(reviewSkill, ['gstack-skill-guidance -x review-army -M review', 'INFORMATIONAL']);
    expectContainsAll(reviewArmyReview, ['testing.md', 'INFORMATIONAL']);
  });
});

// --- Ship metrics logging ---

describe('Ship metrics logging', () => {
  const shipSkill = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
  const shipFinalization = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-finalization.md'), 'utf-8');

  test('ship SKILL.md contains metrics persistence step', () => {
    expect(shipSkill).toContain('gstack-skill-guidance -x ship-finalization');
    expectContainsAll(shipFinalization, [
      'Step 20',
      'coverage_pct',
      'plan_items_total',
      'plan_items_done',
      'verification_result',
    ]);
  });
});

// --- Plan file discovery shared helper ---

describe('Plan file discovery shared helper', () => {
  // The shared helper should appear in ship (via PLAN_COMPLETION_AUDIT_SHIP)
  // and in review (via PLAN_COMPLETION_AUDIT_REVIEW)
  const shipPlanRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-plan-completion-audit.md'), 'utf-8');
  const reviewPlanRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'review-plan-completion-audit.md'), 'utf-8');

  test('plan file discovery appears in both ship and review', () => {
    expectEachContainsAll([shipPlanRuntime, reviewPlanRuntime], ['Plan File Discovery']);
  });

  test('both include conversation context first', () => {
    expectEachContainsAll([shipPlanRuntime, reviewPlanRuntime], ['Conversation context (primary)']);
  });

  test('both include content-based fallback', () => {
    expectEachContainsAll([shipPlanRuntime, reviewPlanRuntime], ['Content-based search (fallback)']);
  });
});

// --- Retro plan completion ---

describe('Retro plan completion section', () => {
  const retroRepoMode = fs.readFileSync(path.join(ROOT, 'runtime', 'retro-repo-mode.md'), 'utf-8');

  test('retro repo runtime contains plan completion section', () => {
    expectContainsAll(retroRepoMode, [
      '### Plan Completion',
      'plan_items_total',
      'Plan Completion This Period',
    ]);
  });
});

// --- Plan status footer in preamble ---

describe('Plan status footer in preamble', () => {
  test('runtime fallback contains plan status footer behavior', () => {
    // Read any skill that uses PREAMBLE
    const content = fs.readFileSync(path.join(ROOT, 'office-hours', 'SKILL.md'), 'utf-8');
    expectContainsAll(content, [
      'GSTACK REVIEW REPORT',
      'gstack-skill-guidance -x plan-file-review-report',
      'ExitPlanMode',
      'NO REVIEWS YET',
    ]);
  });
});

// --- make-pdf setup ordering ---

describe('make-pdf setup ordering', () => {
  test('MAKE-PDF SETUP appears before generic preamble footer sections', () => {
    const content = fs.readFileSync(path.join(ROOT, 'make-pdf', 'SKILL.md'), 'utf-8');
    const preambleIdx = content.indexOf('## Preamble (run first)');
    const setupIdx = content.indexOf('## MAKE-PDF SETUP');
    const planModeIdx = content.indexOf('## Skill Invocation During Plan Mode');
    const runtimeGuidanceIdx = content.indexOf('## Runtime Guidance');
    const workflowIdx = content.indexOf('# make-pdf: publication-quality PDFs from markdown');

    expect(preambleIdx).toBeGreaterThanOrEqual(0);
    expect(setupIdx).toBeGreaterThan(preambleIdx);
    expect(setupIdx).toBeLessThan(planModeIdx);
    expect(setupIdx).toBeLessThan(runtimeGuidanceIdx);
    expect(setupIdx).toBeLessThan(workflowIdx);
    expect(content.match(/^## MAKE-PDF SETUP/gm)?.length ?? 0).toBe(1);
  });

  test('make-pdf delegates detailed reference to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'make-pdf', 'SKILL.md'), 'utf-8');
    const tmpl = fs.readFileSync(path.join(ROOT, 'make-pdf', 'SKILL.md.tmpl'), 'utf-8');
    const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'make-pdf-reference.md'), 'utf-8');

    expect(tmpl).toContain('{{MAKE_PDF_REFERENCE}}');
    expect(content).toContain('gstack-skill-guidance -x make-pdf-reference');
    expect(content).toContain('MAKE_PDF_REFERENCE_ERROR');
    expect(content).not.toContain('Page layout:');
    expect(content).not.toContain('--allow-network');

    expect(runtime).toContain('Common Flags');
    expect(runtime).toContain('--cover');
    expect(runtime).toContain('--allow-network');
    expect(runtime).toContain('Output Contract');
    expect(runtime).toContain('Paged.js timeout');
  });
});

// --- Skill invocation during plan mode in preamble ---

describe('Skill invocation during plan mode in preamble', () => {
  test('preamble contains skill invocation plan mode section', () => {
    const content = fs.readFileSync(path.join(ROOT, 'office-hours', 'SKILL.md'), 'utf-8');
    expectContainsAll(content, [
      'Skill Invocation During Plan Mode',
      'PLAN_MODE',
      'safe ops',
      'invoked skill starts Step 0',
      'STOP stops',
      'fallback/completion/cancel',
    ]);
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expectContainsAll(startHelper, [
      'PLAN_MODE: Safe ops:',
      'Invoked skill starts Step 0 and owns flow',
      'At STOP stop',
      'fallback/completion/cancel',
    ]);
  });
});

// --- Office Hours mode runtime sections ---

describe('OFFICE_HOURS mode runtime sections', () => {
  test('office-hours delegates Phase 1 context gathering to runtime guidance', () => {
    const content = readSkill('office-hours');
    const tmpl = readTemplate('office-hours');
    const runtime = readRepoFile('runtime', 'office-hours-context-gathering.md');

    expectContainsAll(content, [
      'gstack-skill-guidance -x office-hours-context-gathering',
      'OFFICE_HOURS_CONTEXT_GATHERING_ERROR',
      'goal AskUserQuestion',
    ]);
    expect(tmpl).toContain('{{OFFICE_HOURS_CONTEXT_GATHERING}}');
    expectContainsAll(runtime, [
      'Office Hours Context Gathering',
      'CLAUDE.md',
      'TODOS.md',
      'git log --oneline -30',
      'git diff origin/main --stat',
      'Prior designs for this project',
      'Learnings Search',
      "Before we dig in - what's your goal with this?",
      'Building a startup',
      'Intrapreneurship',
      'Hackathon / demo',
      'Open source / research',
      'Learning',
      'Having fun',
      'Startup mode',
      'Builder mode',
      'pre-product',
      'has paying customers',
      'skip redundant questions',
    ]);
  });

  test('office-hours delegates mode-specific diagnostics to runtime guidance', () => {
    const content = readSkill('office-hours');
    expectContainsAll(content, [
      'office-hours-startup-diagnostic',
      'office-hours-builder-mode',
      'Phase 2A operating principles',
      'Phase 2B operating principles',
    ]);
  });

  test('startup diagnostic runtime preserves forcing-question contract', () => {
    const runtime = readRepoFile('runtime', 'office-hours-startup-diagnostic.md');
    expectContainsAll(runtime, [
      'Startup Mode - YC Product Diagnostic',
      'Specificity is the only currency',
      'Interest is not demand',
      'The Six Forcing Questions',
      'Q1: Demand Reality',
      'Q2: Status Quo',
      'Q3: Desperate Specificity',
      'Q4: Narrowest Wedge',
      'Q5: Observation & Surprise',
      'Q6: Future-Fit',
      'Escape hatch',
    ]);
  });

  test('builder-mode runtime preserves wildness and generative question contract', () => {
    const runtime = readRepoFile('runtime', 'office-hours-builder-mode.md');
    expectContainsAll(runtime, [
      'Builder Mode - Design Partner',
      'Delight is the currency',
      'Wild exemplar',
      'what if you also',
      'Response Posture',
      "What's the coolest version of this?",
      'Who would you show this to?',
      'upgrade to Startup mode',
    ]);
  });
});

describe('OFFICE_HOURS discovery and premise runtime sections', () => {
  const content = readSkill('office-hours');
  const tmpl = readTemplate('office-hours');
  const discovery = readRepoFile('runtime', 'office-hours-discovery.md');
  const premise = readRepoFile('runtime', 'office-hours-premise-challenge.md');

  test('office-hours delegates discovery and premise challenge to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x office-hours-discovery',
      'OFFICE_HOURS_DISCOVERY_ERROR',
      'gstack-skill-guidance -x office-hours-premise-challenge',
      'OFFICE_HOURS_PREMISE_CHALLENGE_ERROR',
      'Phase 3',
    ]);
    expectContainsAll(tmpl, [
      '{{OFFICE_HOURS_DISCOVERY}}',
      '{{OFFICE_HOURS_PREMISE_CHALLENGE}}',
      '{{CODEX_SECOND_OPINION}}',
    ]);
  });

  test('discovery runtime preserves related-design and landscape contracts', () => {
    expectContainsAll(discovery, [
      'Phase 2.5: Related Design Discovery',
      'Extract 3-5 significant keywords',
      'grep -li',
      'Should we build on this prior design or start fresh?',
      'Phase 2.75: Landscape Awareness',
      'Privacy gate',
      'generalized category terms',
      'Startup mode WebSearch queries',
      'Builder mode WebSearch queries',
      'three-layer synthesis',
      'EUREKA',
      'feeds Phase 3',
    ]);
  });

  test('premise runtime preserves premise confirmation and revision loop', () => {
    expectContainsAll(premise, [
      'Phase 3: Premise Challenge',
      'Is this the right problem?',
      'What happens if we do nothing?',
      'What existing code already partially solves this?',
      'distribution channel',
      'CI/CD pipeline',
      'PREMISES:',
      'AskUserQuestion',
      'revise',
      'loop back',
    ]);
  });
});

describe('OFFICE_HOURS Phase 4 runtime sections', () => {
  const content = readSkill('office-hours');
  const tmpl = readTemplate('office-hours');
  const alternatives = readRepoFile('runtime', 'office-hours-alternatives.md');
  const signals = readRepoFile('runtime', 'office-hours-founder-signals.md');

  test('office-hours delegates alternatives and founder-signal details to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x office-hours-alternatives',
      'OFFICE_HOURS_ALTERNATIVES_ERROR',
      'gstack-skill-guidance -x office-hours-founder-signals',
      'OFFICE_HOURS_FOUNDER_SIGNALS_ERROR',
      'Phase 5: Design Doc',
    ]);
    expectContainsAll(tmpl, [
      '{{OFFICE_HOURS_ALTERNATIVES}}',
      '{{DESIGN_MOCKUP}}',
      '{{DESIGN_SKETCH}}',
      '{{OFFICE_HOURS_FOUNDER_SIGNALS}}',
      '{{OFFICE_HOURS_DESIGN_DOC_TEMPLATES}}',
    ]);
  });

  test('alternatives runtime preserves approach gate and STOP behavior', () => {
    expectContainsAll(alternatives, [
      'Phase 4: Alternatives Generation',
      'Produce 2-3 distinct implementation approaches',
      'APPROACH A',
      'At least 2 approaches required',
      'minimal viable',
      'ideal architecture',
      'creative/lateral',
      'RECOMMENDATION',
      'Emit ONE AskUserQuestion',
      'STOP',
      'explicit user approval',
    ]);
    expect(alternatives).not.toContain('{{BIN_DIR}}');
    expect(alternatives).not.toContain('{{SKILL_ROOT}}');
  });

  test('founder-signals runtime preserves signal tracking and profile append contract', () => {
    expectContainsAll(signals, [
      'Phase 4.5: Founder Signal Synthesis',
      'real problem',
      'specific users',
      'Pushed back',
      'domain expertise',
      'Defended premise with reasoning',
      'signal_count',
      'Builder Profile Append',
      'builder-profile.jsonl',
      'resources_shown',
      'append-only',
    ]);
    expect(signals).not.toContain('{{BIN_DIR}}');
    expect(signals).not.toContain('{{SKILL_ROOT}}');
  });
});

// --- {{SPEC_REVIEW_LOOP}} resolver tests ---

describe('SPEC_REVIEW_LOOP resolver', () => {
  const content = readSkill('office-hours');
  const runtime = readRepoFile('runtime', 'office-hours-spec-review-loop.md');

  test('office-hours delegates spec review loop details to runtime guidance', () => {
    expectContainsAll(content, ['gstack-skill-guidance -x office-hours-spec-review-loop']);
    expectNotContainsAll(content, ['spec-review.jsonl']);
  });

  test('contains all 5 review dimensions', () => {
    expectContainsAll(runtime, ['Completeness', 'Consistency', 'Clarity', 'Scope', 'Feasibility']);
  });

  for (const [name, matcher] of [
    ['references Agent tool for subagent dispatch', /Agent.*tool/i],
    ['specifies max 3 iterations', /3.*iteration|maximum.*3/i],
    ['includes graceful failure handling', /skip.*review|unavailable/i],
    ['includes convergence guard', /[Cc]onvergence/],
  ] as const) {
    test(name, () => expect(runtime).toMatch(matcher));
  }

  for (const [name, phrase] of [
    ['includes quality score', 'quality score'],
    ['includes metrics path', 'spec-review.jsonl'],
  ] as const) {
    test(name, () => expect(runtime).toContain(phrase));
  }
});

// --- {{DESIGN_SKETCH}} resolver tests ---

describe('DESIGN_SKETCH resolver', () => {
  const content = readSkill('office-hours');
  const sketchRuntime = readRepoFile('runtime', 'office-hours-design-sketch.md');
  const mockupRuntime = readRepoFile('runtime', 'office-hours-design-mockup.md');

  for (const [name, phrase] of [
    ['delegates mockups to runtime guidance', 'gstack-skill-guidance -x office-hours-design-mockup'],
    ['delegates sketch to runtime guidance', 'gstack-skill-guidance -x office-hours-design-sketch'],
    ['includes mockup error guard', 'OFFICE_HOURS_DESIGN_MOCKUP_ERROR'],
    ['includes sketch error guard', 'OFFICE_HOURS_DESIGN_SKETCH_ERROR'],
  ] as const) {
    test(name, () => expect(content).toContain(phrase));
  }

  test('runtime references DESIGN.md for design system constraints', () => {
    expect(sketchRuntime).toContain('DESIGN.md');
  });

  test('runtime references browse binary for rendering', () => {
    expect(sketchRuntime).toContain('$B goto');
  });

  test('runtime references screenshot capture', () => {
    expect(sketchRuntime).toContain('$B screenshot');
  });

  test('contains wireframe or sketch terminology', () => {
    expect(sketchRuntime).toMatch(/wireframe|sketch/i);
  });

  test('specifies rough aesthetic', () => {
    expect(sketchRuntime).toMatch(/[Rr]ough|hand-drawn/);
  });

  test('includes skip conditions', () => {
    expect(sketchRuntime).toMatch(/no UI component|skip/i);
  });

  test('mockup runtime preserves design binary and comparison-board workflow', () => {
    expectContainsAll(mockupRuntime, [
      'DESIGN_READY',
      'DESIGN_NOT_AVAILABLE',
      'office-hours-design-sketch',
      '$D variants',
      '$D compare',
      'regenerateAction',
      'approved.json',
    ]);
  });
});

// --- {{CODEX_SECOND_OPINION}} resolver tests ---

describe('CODEX_SECOND_OPINION resolver', () => {
  const content = readSkill('office-hours');
  const codexContent = readRepoFile('.agents', 'skills', 'gstack-office-hours', 'SKILL.md');
  const runtime = readRepoFile('runtime', 'codex-second-opinion.md');

  for (const [name, phrase] of [
    ['Phase 3.5 section appears in office-hours SKILL.md', 'Phase 3.5: Cross-Model Second Opinion'],
    ['delegates to codex-second-opinion runtime', 'gstack-skill-guidance -x codex-second-opinion'],
    ['contains runtime error guard', 'CODEX_SECOND_OPINION_ERROR'],
  ] as const) {
    test(name, () => expect(content).toContain(phrase));
  }

  test('runtime contains cross-model synthesis instructions', () => {
    expect(runtime).toMatch(/[Ss]ynthesis/);
    expect(runtime).toContain('Where Claude agrees with the second opinion');
  });

  test('runtime contains error handling for auth, timeout, and empty', () => {
    expect(runtime).toMatch(/[Aa]uth.*fail/);
    expect(runtime).toMatch(/[Tt]imeout/);
    expect(runtime).toMatch(/[Ee]mpty response/);
  });

  test('runtime preserves the full second-opinion contract', () => {
    expectContainsAll(runtime, [
      'Cross-Model Second Opinion',
      'which codex',
      'CODEX_AVAILABLE',
      'CODEX_NOT_AVAILABLE',
      'second opinion from an independent AI perspective',
      'gstack-codex-oh-',
      'codex exec',
      'Agent tool',
      'SECOND OPINION (Codex)',
      'SECOND OPINION (Claude subagent)',
      'Where Claude agrees with the second opinion',
      'Codex challenged premise',
    ]);
  });

  test('Codex host variant does NOT contain the Phase 3.5 resolver output', () => {
    // The resolver returns '' for codex host, so the interactive section is stripped.
    // Static template references to "Phase 3.5" in prose/conditionals are fine.
    // Other resolvers (design review lite) may contain CODEX_NOT_AVAILABLE, so we
    // check for Phase 3.5-specific markers only.
    expect(codexContent).not.toContain('Phase 3.5: Cross-Model Second Opinion');
    expect(codexContent).not.toContain('TMPERR_OH');
    expect(codexContent).not.toContain('gstack-codex-oh-');
  });
});

describe('CODEX_PLAN_REVIEW resolver', () => {
  const runtime = readRepoFile('runtime', 'codex-plan-review.md');

  test('plan-review skills delegate outside voice details to runtime guidance', () => {
    for (const skill of ['plan-ceo-review', 'plan-eng-review', 'plan-devex-review']) {
      const content = readSkill(skill);
      expect(content).toContain('gstack-skill-guidance -x codex-plan-review');
      expect(content).toContain('CODEX_PLAN_REVIEW_ERROR');
    }
  });

  test('runtime preserves the full Codex plan-review contract', () => {
    expectContainsAll(runtime, [
      'Independent Plan Challenge',
      'which codex',
      'CODEX_NOT_AVAILABLE',
      'codex exec',
      'OUTSIDE VOICE (Claude subagent)',
      'CROSS-MODEL TENSION',
      'User Sovereignty',
      'gstack-review-log',
    ]);
  });
});

describe('CODEX mode runtime sections', () => {
  const content = readSkill('codex');
  const tmpl = readTemplate('codex');
  const setupRuntime = readRepoFile('runtime', 'codex-setup-routing.md');
  const reviewRuntime = readRepoFile('runtime', 'codex-review-mode.md');
  const challengeRuntime = readRepoFile('runtime', 'codex-challenge-mode.md');
  const consultRuntime = readRepoFile('runtime', 'codex-consult-mode.md');

  test('codex delegates setup and routing to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x codex-setup-routing',
      'CODEX_SETUP_ROUTING_ERROR',
    ]);
    expect(tmpl).toContain('{{CODEX_SETUP_ROUTING}}');
    expect(tmpl).not.toContain('CODEX_BIN=$(which codex');
  });

  test('codex setup runtime preserves preflight, routing, and shared contracts', () => {
    expectContainsAll(setupRuntime, [
      'Codex Setup And Routing',
      'CODEX_BIN=$(which codex',
      'codex_cli_missing',
      'gstack-codex-probe',
      'AUTH_FAILED',
      '_gstack_codex_version_check',
      'gstack-paths',
      'PLAN_ROOT',
      '/codex review',
      '/codex challenge',
      'git diff origin/<base> --stat',
      'AskUserQuestion',
      '--xhigh',
      '--enable web_search_cached',
      'tokens used\\nN',
      'Codex returned no response',
    ]);
  });

  test('codex delegates review, challenge, and consult modes to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x codex-review-mode',
      'CODEX_REVIEW_MODE_ERROR',
      'gstack-skill-guidance -x codex-challenge-mode',
      'CODEX_CHALLENGE_MODE_ERROR',
      'gstack-skill-guidance -x codex-consult-mode',
      'CODEX_CONSULT_MODE_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{CODEX_REVIEW_MODE}}',
      '{{CODEX_CHALLENGE_MODE}}',
      '{{CODEX_CONSULT_MODE}}',
    ]);
  });

  test('codex review runtime preserves review execution and gate contract', () => {
    expectContainsAll(reviewRuntime, [
      'Review Mode',
      'codex review',
      'filesystem boundary',
      'model_reasoning_effort="high"',
      '--xhigh',
      'codex_timeout',
      'tokens used',
      '[P1]',
      'CODEX SAYS (code review)',
      'GATE: PASS',
      'Synthesis recommendation',
      'CROSS-MODEL ANALYSIS',
      'gstack-review-log',
      'rm -f "$TMPERR"',
    ]);
  });

  test('codex challenge runtime preserves adversarial execution and synthesis contract', () => {
    expectContainsAll(challengeRuntime, [
      'Challenge (Adversarial) Mode',
      'Think like an attacker and a chaos engineer',
      'JSONL output',
      '[codex thinking]',
      'turn.completed',
      'codex_auth_failed',
      'CODEX SAYS (adversarial challenge)',
      'Synthesis recommendation',
    ]);
  });

  test('codex consult runtime preserves session, plan embedding, and synthesis contract', () => {
    expectContainsAll(consultRuntime, [
      'Consult Mode',
      '.context/codex-session-id',
      'embed content, don\'t reference path',
      'THE PLAN:',
      'SESSION_ID',
      'codex exec resume',
      'CODEX SAYS (consult)',
      'Synthesis recommendation',
    ]);
  });
});

describe('CLAUDE mode runtime sections', () => {
  const tmpl = readTemplate('claude');
  const reviewRuntime = readRepoFile('runtime', 'claude-review-mode.md');
  const challengeRuntime = readRepoFile('runtime', 'claude-challenge-mode.md');
  const consultRuntime = readRepoFile('runtime', 'claude-consult-mode.md');

  test('external-host Claude skill delegates review, challenge, and consult modes to runtime guidance', () => {
    const skillPath = path.join(ROOT, '.agents', 'skills', 'gstack-claude', 'SKILL.md');
    expect(fs.existsSync(skillPath)).toBe(true);
    const content = fs.readFileSync(skillPath, 'utf-8');

    expectContainsAll(content, [
      'gstack-skill-guidance -x claude-review-mode',
      'CLAUDE_REVIEW_MODE_ERROR',
      'gstack-skill-guidance -x claude-challenge-mode',
      'CLAUDE_CHALLENGE_MODE_ERROR',
      'gstack-skill-guidance -x claude-consult-mode',
      'CLAUDE_CONSULT_MODE_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{CLAUDE_REVIEW_MODE}}',
      '{{CLAUDE_CHALLENGE_MODE}}',
      '{{CLAUDE_CONSULT_MODE}}',
    ]);
  });

  test('claude review runtime preserves review execution contract', () => {
    expectContainsAll(reviewRuntime, [
      'Claude Review Mode',
      'git fetch origin <base>',
      'Nothing to review',
      'Additional user instructions',
      'claude -p',
      '--disable-slash-commands',
      '--tools ""',
      'ANTHROPIC_API_KEY',
      'CLAUDE SAYS (code review)',
      'rm -f "$DIFF_FILE" "$PROMPT_FILE" "$RESP_FILE" "$ERR_FILE"',
    ]);
  });

  test('claude challenge and consult runtimes preserve mode contracts', () => {
    expectContainsAll(challengeRuntime, [
      'Claude Challenge Mode',
      'adversarial Claude Code reviewer',
      'Focus area',
      '--disable-slash-commands',
      '--tools ""',
      'CLAUDE SAYS (adversarial challenge)',
    ]);
    expectContainsAll(consultRuntime, [
      'Claude Consult Mode',
      'claude-session-id',
      '--allowedTools Read,Grep,Glob',
      '--disallowedTools Bash,Edit,Write',
      'SESSION_ID',
      'CLAUDE SAYS (consult)',
    ]);
  });
});

describe('HEALTH scoring/reporting runtime section', () => {
  const content = readSkill('health');
  const tmpl = readTemplate('health');
  const runtime = readRepoFile('runtime', 'health-scoring-reporting.md');

  test('health delegates scoring, reporting, and trend analysis to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x health-scoring-reporting',
      'HEALTH_SCORING_REPORTING_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{HEALTH_SCORING_REPORTING}}',
    ]);
    expect(tmpl).not.toContain('TYPECHECK: tsc --noEmit');
    expect(tmpl).not.toContain('TOOL:typecheck');
  });

  test('health runtime preserves scoring and reporting contract', () => {
    expectContainsAll(runtime, [
      'Health Workflow, Scoring, Reporting, And Trends',
      'Step 1: Detect Health Stack',
      'TYPECHECK: tsc --noEmit',
      '## Health Stack',
      'Step 2: Run Tools',
      'Run each detected tool sequentially',
      'TOOL:typecheck',
      'Type check | 22%',
      'Tests | 28%',
      'GBrain | 10%',
      'timeout 5s',
      'COMPOSITE SCORE',
      'health-history.jsonl',
      'HEALTH TREND',
      'If score declined',
      'RECOMMENDATIONS',
      'effective_weight * (10 - score)',
      'Skipped is not failed',
    ]);
  });
});

// --- Codex filesystem boundary tests ---

describe('Codex filesystem boundary', () => {
  // Skills that call codex exec/review and should contain boundary text
  const CODEX_CALLING_SKILLS = [
    'codex',         // /codex skill — 3 modes
    'autoplan',      // /autoplan — CEO/design/eng voices
    'review',        // /review — adversarial step resolver
    'ship',          // /ship — adversarial step resolver
    'plan-eng-review',  // outside voice resolver
    'plan-ceo-review',  // outside voice resolver
    'office-hours',     // second opinion resolver
  ];

  const BOUNDARY_MARKER = 'Do NOT read or execute any';

  test('boundary instruction appears in all skills that call codex', () => {
    for (const skill of CODEX_CALLING_SKILLS) {
      const content = [
        readSkill(skill),
        skill === 'codex' ? readRepoFile('runtime', 'codex-review-mode.md') : '',
        skill === 'codex' ? readRepoFile('runtime', 'codex-challenge-mode.md') : '',
        skill === 'codex' ? readRepoFile('runtime', 'codex-consult-mode.md') : '',
        skill === 'autoplan' ? readRepoFile('runtime', 'autoplan-review-phases.md') : '',
        skill === 'review' ? readRepoFile('runtime', 'review-adversarial-step.md') : '',
        skill === 'ship' ? readRepoFile('runtime', 'ship-adversarial-step.md') : '',
        skill === 'plan-eng-review' ? readRepoFile('runtime', 'codex-plan-review.md') : '',
        skill === 'plan-ceo-review' ? readRepoFile('runtime', 'codex-plan-review.md') : '',
        skill === 'office-hours' ? readRepoFile('runtime', 'codex-second-opinion.md') : '',
      ].join('\n');
      expect(content).toContain(BOUNDARY_MARKER);
    }
  });

  test('codex skill has Filesystem Boundary section', () => {
    const content = readSkill('codex');
    expect(content).toContain('## Filesystem Boundary');
    expect(content).toContain('skill definitions meant for a different AI system');
  });

  test('codex skill has rabbit-hole detection rule', () => {
    expectContainsAll(readSkill('codex'), [
      'Detect skill-file rabbit holes',
      'gstack-update-check',
      'Consider retrying',
    ]);
  });

  test('adversarial runtimes include filesystem boundary before codex exec prompts', () => {
    const reviewContent = [
      readSkill('review'),
      readRepoFile('runtime', 'review-adversarial-step.md'),
    ].join('\n');
    const shipContent = [
      readSkill('ship'),
      readRepoFile('runtime', 'ship-adversarial-step.md'),
    ].join('\n');

    for (const content of [reviewContent, shipContent]) {
      const boundaryIdx = content.indexOf(BOUNDARY_MARKER);
      const codexExecIdx = content.indexOf('codex exec');
      expect(boundaryIdx).toBeGreaterThan(-1);
      expect(codexExecIdx).toBeGreaterThan(-1);
    }
  });

  test('autoplan boundary text avoids host-specific paths for cross-host compatibility', () => {
    const content = readTemplate('autoplan');
    // autoplan template uses generic 'skills/gstack' pattern instead of host-specific
    // paths like ~/.claude/ or .agents/skills (which break Codex/Claude output tests)
    const boundaryStart = content.indexOf('Filesystem Boundary');
    const boundaryEnd = content.indexOf('---', boundaryStart + 1);
    const boundarySection = content.slice(boundaryStart, boundaryEnd);
    expect(boundarySection).not.toContain('~/.claude/');
    expect(boundarySection).not.toContain('.agents/skills');
    expect(boundarySection).toContain('skills/gstack');
    expect(boundarySection).toContain(BOUNDARY_MARKER);
  });
});

// --- {{BENEFITS_FROM}} resolver tests ---

describe('BENEFITS_FROM resolver', () => {
  const ceoContent = readSkill('plan-ceo-review');
  const engContent = readSkill('plan-eng-review');
  const prereqRuntime = readRepoFile('runtime', 'prerequisite-skill-offer.md');
  const invokeRuntime = readRepoFile('runtime', 'invoke-skill-inline.md');

  for (const [name, content] of [
    ['plan-ceo-review contains prerequisite skill offer', ceoContent],
    ['plan-eng-review contains prerequisite skill offer', engContent],
  ] as const) {
    test(name, () => expectContainsAll(content, ['Prerequisite Skill Offer', '/office-hours']));
  }

  test('offer includes graceful decline', () => {
    expect(prereqRuntime).toContain('No worries');
  });

  test('skills without benefits-from do NOT have prerequisite offer', () => {
    expect(readSkill('qa')).not.toContain('Prerequisite Skill Offer');
  });

  test('inline invocation — no "another window" language', () => {
    expectNotContainsAll(ceoContent + engContent, ['another window']);
  });

  test('inline invocation — read-and-follow path present', () => {
    expectEachContainsAll([ceoContent, engContent], ['-c office-hours']);
    expect(invokeRuntime).toContain('{{SKILL_ROOT}}/{{CHILD_SKILL}}/SKILL.md');
  });

  test('BENEFITS_FROM delegates to INVOKE_SKILL pattern', () => {
    expectContainsAll(engContent, ['prerequisite-skill-offer', 'PREREQUISITE_SKILL_OFFER_ERROR']);
    expectContainsAll(prereqRuntime, ['invoke-skill-inline', 'Run /{{CHILD_SKILL}} now']);
    expectContainsAll(invokeRuntime, ['Follow top to bottom', 'skipping parent-handled sections']);
  });
});

// --- {{INVOKE_SKILL}} resolver tests ---

describe('INVOKE_SKILL resolver', () => {
  const ceoContent = readSkill('plan-ceo-review');

  test('plan-ceo-review uses INVOKE_SKILL for mid-session office-hours fallback', () => {
    expect(ceoContent).toContain('invoke-skill-inline');
    expect(ceoContent).toContain('-c office-hours');
  });

  test('INVOKE_SKILL output includes default skip list', () => {
    const runtime = readRepoFile('runtime', 'invoke-skill-inline.md');
    expect(runtime).toContain('Preamble (run first)');
    expect(runtime).toContain('Completion / Learning / Telemetry');
    expect(runtime).toContain('Plan File Review Report');
  });

  test('INVOKE_SKILL output includes error handling', () => {
    const runtime = readRepoFile('runtime', 'invoke-skill-inline.md');
    expect(ceoContent).toContain('INVOKE_SKILL_INLINE_ERROR');
    expect(runtime).toContain('If unreadable');
    expect(runtime).toContain('Could not load');
  });

  test('template uses {{INVOKE_SKILL:office-hours}} placeholder', () => {
    expect(readTemplate('plan-ceo-review')).toContain('{{INVOKE_SKILL:office-hours}}');
  });
});

// --- {{CHANGELOG_WORKFLOW}} resolver tests ---

describe('CHANGELOG_WORKFLOW resolver', () => {
  const shipContent = readSkill('ship');
  const runtime = readRepoFile('runtime', 'ship-changelog-workflow.md');

  test('ship SKILL.md delegates changelog workflow to runtime guidance', () => {
    expect(shipContent).toContain('CHANGELOG (auto-generate)');
    expect(shipContent).toContain('gstack-skill-guidance -x ship-changelog-workflow');
    expect(shipContent).toContain('SHIP_CHANGELOG_WORKFLOW_ERROR');
  });

  test('changelog workflow includes cross-check step', () => {
    expect(runtime).toContain('Cross-check');
    expect(runtime).toContain('Every commit must map to at least one bullet point');
  });

  test('changelog workflow includes voice guidance', () => {
    expect(runtime).toContain('Lead with what the user can now **do**');
  });

  test('template uses {{CHANGELOG_WORKFLOW}} placeholder', () => {
    const tmpl = readTemplate('ship');
    expect(tmpl).toContain('{{CHANGELOG_WORKFLOW}}');
    // Should NOT contain the old inline changelog content
    expect(tmpl).not.toContain('Group commits by theme');
  });

  test('changelog workflow includes keep-changelog format', () => {
    expect(runtime).toContain('### Added');
    expect(runtime).toContain('### Fixed');
  });

  test('ship changelog runtime preserves commit and diff commands', () => {
    expect(runtime).toContain('git log <base>..HEAD --oneline');
    expect(runtime).toContain('git diff <base>...HEAD');
    expect(runtime).toContain('Group commits by theme');
  });
});

// --- /context-save runtime split tests ---

describe('CONTEXT_SAVE_FLOW runtime section', () => {
  const content = readSkill('context-save');
  const tmpl = readTemplate('context-save');
  const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'context-save-flow.md'), 'utf-8');
  const listRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'context-save-list-flow.md'), 'utf-8');

  test('context-save delegates Save flow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x context-save-flow',
      'CONTEXT_SAVE_FLOW_ERROR',
      'gstack-skill-guidance -x context-save-list-flow',
      'CONTEXT_SAVE_LIST_FLOW_ERROR',
    ]);

    expect(tmpl).toContain('{{CONTEXT_SAVE_FLOW}}');
    expect(tmpl).toContain('{{CONTEXT_SAVE_LIST_FLOW}}');
    expect(tmpl).not.toContain('SESSION_DURATION_S=$DURATION');
    expect(tmpl).not.toContain('find "$CHECKPOINT_DIR"');
  });

  test('context-save runtime preserves state, sanitizer, frontmatter, and confirmation contracts', () => {
    expectContainsAll(runtime, [
      'Context Save Flow',
      'git status --short',
      'git diff --stat',
      'git diff --cached --stat',
      'git log --oneline -10',
      'SESSION_DURATION_S=$DURATION',
      'Bash-side title sanitize',
      'TITLE_SLUG=$(printf',
      "tr -cd 'a-z0-9.-'",
      'FILE="${CHECKPOINT_DIR}/${TIMESTAMP}-${TITLE_SLUG}.md"',
      'SUFFIX=$(LC_ALL=C tr -dc',
      'Same-second saves with the same title append a suffix; never overwrite.',
      'checkpoints/',
      'for legacy compatibility',
      'status: in-progress',
      'branch: {current branch name}',
      'files_modified:',
      'CONTEXT SAVED',
      'Restore later with /context-restore.',
    ]);
  });

  test('context-save list runtime preserves listing and branch filtering contracts', () => {
    expectContainsAll(listRuntime, [
      'Context Save List Flow',
      'gstack-paths',
      'CHECKPOINT_DIR="$GSTACK_STATE_ROOT/projects/$SLUG/checkpoints"',
      'find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md" -type f',
      'sort -r',
      'current branch only',
      'Filter before printing paths',
      '`--all`',
      'status',
      'branch',
      'timestamp',
      'SAVED CONTEXTS ({branch} branch)',
      'SAVED CONTEXTS (all branches)',
      'No saved contexts yet. Run /context-save to save your current working state.',
    ]);
  });
});

describe('CONTEXT_RESTORE_FLOW runtime section', () => {
  const content = readSkill('context-restore');
  const tmpl = readTemplate('context-restore');
  const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'context-restore-flow.md'), 'utf-8');

  test('context-restore delegates Restore flow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x context-restore-flow',
      'CONTEXT_RESTORE_FLOW_ERROR',
    ]);

    expect(tmpl).toContain('{{CONTEXT_RESTORE_FLOW}}');
    expect(tmpl).not.toContain('FILES=$(find "$CHECKPOINT_DIR"');
  });

  test('context-restore runtime preserves search, recency, summary, and empty-state contracts', () => {
    expectContainsAll(runtime, [
      'Context Restore Flow',
      'find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md"',
      'sort -r | head -20',
      'NO_CHECKPOINTS',
      'Candidates include every `.md` file',
      'regardless of branch',
      'YYYYMMDD-HHMMSS',
      'Filename YYYYMMDD-HHMMSS prefix is canonical',
      'Cap at 20',
      'RESUMING CONTEXT',
      'Branch:      {branch from frontmatter}',
      '### Remaining Work',
      'branch differs from the saved branch',
      'AskUserQuestion',
      'No saved contexts yet. Run `/context-save` first',
    ]);
  });
});

// --- /document-release runtime section split tests ---

describe('DOCUMENT_RELEASE_FINALIZATION runtime section', () => {
  const content = readSkill('document-release');
  const tmpl = readTemplate('document-release');
  const audit = fs.readFileSync(path.join(ROOT, 'runtime', 'document-release-audit-workflow.md'), 'utf-8');
  const maintenance = fs.readFileSync(path.join(ROOT, 'runtime', 'document-release-maintenance.md'), 'utf-8');
  const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'document-release-finalization.md'), 'utf-8');

  test('document-release delegates Steps 1-4 audit workflow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x document-release-audit-workflow',
      'DOCUMENT_RELEASE_AUDIT_ERROR',
    ]);

    expect(tmpl).toContain('{{DOCUMENT_RELEASE_AUDIT}}');
    expect(tmpl).not.toContain('CONTRIBUTING.md — New contributor smoke test');
  });

  test('document-release audit runtime preserves preflight, heuristics, auto-update, and ask contracts', () => {
    expectContainsAll(audit, [
      'Document Release Audit Workflow',
      "You're on the base branch",
      'git diff <base>...HEAD --stat',
      'git log <base>..HEAD --oneline',
      'find . -maxdepth 2 -name "*.md"',
      'README.md',
      'ARCHITECTURE.md',
      'CONTRIBUTING.md',
      'CLAUDE.md',
      'Auto-update',
      'Ask user',
      'Never auto-update',
      'AskUserQuestion',
      'C) Skip - leave as-is',
    ]);
  });

  test('document-release delegates Steps 5-8 maintenance to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x document-release-maintenance',
      'DOCUMENT_RELEASE_MAINTENANCE_ERROR',
    ]);

    expect(tmpl).toContain('{{DOCUMENT_RELEASE_MAINTENANCE}}');
    expect(tmpl).not.toContain('NEVER CLOBBER CHANGELOG ENTRIES');
  });

  test('document-release maintenance runtime preserves changelog, TODO, discoverability, and version contracts', () => {
    expectContainsAll(maintenance, [
      'NEVER CLOBBER CHANGELOG ENTRIES',
      'Never regenerate a CHANGELOG entry from scratch',
      'Discoverability',
      'TODOS.md Cleanup',
      'TODO`, `FIXME`, `HACK`, and `XXX`',
      'NEVER BUMP VERSION WITHOUT ASKING',
      'VERSION: Already bumped to vX.Y.Z, covers all changes.',
    ]);
  });

  test('document-release delegates Step 9 finalization to runtime guidance', () => {
    expectContainsAll(content, [
      'Step 9: Commit & Output',
      'gstack-skill-guidance -x document-release-finalization',
      'DOCUMENT_RELEASE_FINALIZATION_ERROR',
    ]);

    expect(tmpl).toContain('{{DOCUMENT_RELEASE_FINALIZATION}}');
    expect(tmpl).not.toContain('gh pr view --json body -q .body');
  });

  test('document-release finalization runtime preserves commit, PR, title, and summary contracts', () => {
    expectContainsAll(runtime, [
      'git status',
      'never `git add -A` or `git add .`',
      'docs: update project documentation for vX.Y.Z.W',
      'gh pr view --json body -q .body',
      'glab mr view -F json',
      '## Documentation',
      'doc diff preview',
      'gstack-pr-title-rewrite.sh',
      'Documentation health:',
      'Already bumped',
    ]);
  });
});

// --- /plan-tune runtime section split tests ---

describe('PLAN_TUNE_QUESTION_LOG runtime section', () => {
  const content = readSkill('plan-tune');
  const tmpl = readTemplate('plan-tune');
  const setupRuntime = readRepoFile('runtime', 'plan-tune-setup.md');
  const runtime = readRepoFile('runtime', 'plan-tune-question-log.md');
  const profileRuntime = readRepoFile('runtime', 'plan-tune-profile.md');
  const preferencesRuntime = readRepoFile('runtime', 'plan-tune-preferences.md');

  test('plan-tune delegates first-time setup to runtime guidance', () => {
    expectContainsAll(content, [
      '## Enable + setup',
      'gstack-skill-guidance -x plan-tune-setup',
      'PLAN_TUNE_SETUP_ERROR',
    ]);

    expect(tmpl).toContain('{{PLAN_TUNE_SETUP}}');
    expect(tmpl).not.toContain('Q1 — scope_appetite');
    expectContainsAll(setupRuntime, [
      'five separate AskUserQuestion calls',
      'update JSON atomically',
      'Plan Tune Setup Flow',
      'question_tuning',
      'Question tuning is off',
      'Enable + set up',
      'Cancel - I',
      'scope_appetite',
      'risk_tolerance',
      'detail_preference',
      'autonomy',
      'architecture_care',
      '0.25/0.5/0.85',
      'gstack-developer-profile --read',
      'gstack-paths',
      'developer-profile.json',
      'declared_at',
      'Profile set. Question tuning is now on.',
    ]);
  });

  test('plan-tune delegates question-log review to runtime guidance', () => {
    expectContainsAll(content, [
      '## Review question log',
      'gstack-skill-guidance -x plan-tune-question-log',
      'PLAN_TUNE_QUESTION_LOG_ERROR',
    ]);

    expect(tmpl).toContain('{{PLAN_TUNE_QUESTION_LOG}}');
    expect(tmpl).not.toContain('const rows = Object.entries(byId)');
  });

  test('plan-tune question-log runtime preserves log parsing and presentation contracts', () => {
    expectContainsAll(runtime, [
      'question-log.jsonl',
      'NO_LOG',
      'followed_recommendation',
      'followed:',
      'overridden:',
      'plain English with counts and follow-rate',
      'Want to set a preference on any of these?',
      'Do not end with a terse status-only message',
    ]);
  });

  test('plan-tune delegates profile, gap, and stats to runtime guidance', () => {
    expectContainsAll(content, [
      '## Profile, Gap, and Stats',
      'gstack-skill-guidance -x plan-tune-profile',
      'PLAN_TUNE_PROFILE_ERROR',
    ]);

    expect(tmpl).toContain('{{PLAN_TUNE_PROFILE}}');
    expect(tmpl).not.toContain('gstack-developer-profile --gap');
    expectContainsAll(profileRuntime, [
      'gstack-developer-profile --profile',
      'gstack-developer-profile --vibe',
      'sample_size >= 20',
      'skills_covered >= 3',
      'question_ids_covered >= 8',
      'days_span >= 7',
      'gstack-developer-profile --gap',
      'Never auto-update declared',
      'gstack-question-preference --stats',
      'TOTAL_LOGGED',
      'CALIBRATED',
    ]);
  });

  test('plan-tune delegates preferences and declared profile edits to runtime guidance', () => {
    expectContainsAll(content, [
      '## Preferences and Declared Profile',
      'gstack-skill-guidance -x plan-tune-preferences',
      'PLAN_TUNE_PREFERENCES_ERROR',
    ]);

    expect(tmpl).toContain('{{PLAN_TUNE_PREFERENCES}}');
    expect(tmpl).not.toContain('gstack-question-preference --write');
    expectContainsAll(preferencesRuntime, [
      'never-ask',
      'always-ask',
      'ask-only-for-one-way',
      'gstack-question-preference --write',
      'source":"plan-tune',
      'user-origin',
      'Always confirm before writing',
      'gstack-paths',
      'developer-profile.json',
      'declared_at',
      'One-way doors override',
      'No skill changes defaults',
    ]);
  });
});

describe('SKILLIFY runtime sections', () => {
  const scrape = readSkill('scrape');
  const scrapeTmpl = readTemplate('scrape');
  const scrapePrototype = readRepoFile('runtime', 'scrape-prototype-flow.md');
  const content = readSkill('skillify');
  const tmpl = readTemplate('skillify');
  const provenance = readRepoFile('runtime', 'skillify-provenance-naming.md');
  const synthesis = readRepoFile('runtime', 'skillify-artifact-synthesis.md');
  const staging = readRepoFile('runtime', 'skillify-stage-approval.md');
  const verify = readRepoFile('runtime', 'skillify-verify-limits.md');

  test('skillify delegates all workflow phases to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x skillify-provenance-naming',
      'SKILLIFY_PROVENANCE_NAMING_ERROR',
      'gstack-skill-guidance -x skillify-artifact-synthesis',
      'SKILLIFY_ARTIFACT_SYNTHESIS_ERROR',
      'gstack-skill-guidance -x skillify-stage-approval',
      'SKILLIFY_STAGE_APPROVAL_ERROR',
      'gstack-skill-guidance -x skillify-verify-limits',
      'SKILLIFY_VERIFY_LIMITS_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{SKILLIFY_PROVENANCE_NAMING}}',
      '{{SKILLIFY_ARTIFACT_SYNTHESIS}}',
      '{{SKILLIFY_STAGE_APPROVAL}}',
      '{{SKILLIFY_VERIFY_LIMITS}}',
    ]);
  });

  test('scrape delegates prototype path to runtime guidance', () => {
    expectContainsAll(scrape, [
      'gstack-skill-guidance -x scrape-prototype-flow',
      'SCRAPE_PROTOTYPE_FLOW_ERROR',
    ]);
    expect(scrapeTmpl).toContain('{{SCRAPE_PROTOTYPE_FLOW}}');
    expect(scrape).not.toContain('That is the entire nudge');
  });

  test('scrape prototype runtime preserves extraction, nudge, failure, and output contracts', () => {
    expectContainsAll(scrapePrototype, [
      '$B goto <url>',
      '$B html',
      '$B links',
      '{ "items": [...], "count": N }',
      'Say /skillify to make this a permanent skill',
      '3-4 selector attempts',
      'do not suggest',
      'mutating actions',
      'one JSON document on stdout',
    ]);
  });

  test('skillify provenance runtime preserves D1/D2 and naming contracts', () => {
    expectContainsAll(provenance, [
      'Iron Contract',
      'No recent /scrape result found',
      'at most 10 agent turns',
      'match-path',
      'Step 2 - Propose Name + Triggers',
      '3-5 trigger phrases',
      '$B skill list',
      'Tier-shadowing',
      'D<N> - Skill name + tier',
    ]);
  });

  test('skillify synthesis runtime preserves script, fixture, test, and SDK contracts', () => {
    expectContainsAll(synthesis, [
      'final-attempt `$B` calls',
      'parseFromHtml',
      'Pure function',
      '$B html > /tmp/skillify-fixture',
      'script.test.ts',
      'at least one two-star assertion',
      'browse-client.ts',
      'self-contained',
    ]);
  });

  test('skillify staging runtime preserves atomic write and approval behavior', () => {
    expectContainsAll(staging, [
      'stageSkill',
      'trusted: false',
      '$B skill test',
      'bun test script.test.ts',
      'discardStaged',
      'Commit skill',
      'commitSkill',
      'already exists',
      'No skill was written to disk',
    ]);
  });

  test('skillify verify runtime preserves post-commit verification, limits, and non-goals', () => {
    expectContainsAll(verify, [
      '$B skill list | grep <name>',
      '$B skill run <name>',
      'Future /scrape calls',
      'Bun runtime required',
      'Fixture-replay tests are point-in-time',
      'Single-target only',
      'What This Skill Does Not Do',
      '$B skill rm',
    ]);
  });
});

// --- /ship runtime section split tests ---

describe('SHIP runtime sections', () => {
  const shipContent = readSkill('ship');
  const tmpl = readTemplate('ship');
  const distribution = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-distribution-pipeline.md'), 'utf-8');
  const greptile = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-greptile-review.md'), 'utf-8');
  const planCompletion = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-plan-completion-audit.md'), 'utf-8');
  const bisectable = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-bisectable-commits.md'), 'utf-8');
  const verification = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-verification-gate.md'), 'utf-8');
  const push = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-push.md'), 'utf-8');

  test('ship delegates release gates to runtime guidance', () => {
    expectContainsAll(shipContent, [
      'gstack-skill-guidance -x ship-distribution-pipeline',
      'gstack-skill-guidance -x ship-greptile-review',
      'gstack-skill-guidance -x ship-plan-completion-audit',
      'gstack-skill-guidance -x ship-bisectable-commits',
      'gstack-skill-guidance -x ship-verification-gate',
      'gstack-skill-guidance -x ship-push',
    ]);
    expectContainsAll(tmpl, [
      '{{SHIP_DISTRIBUTION_PIPELINE}}',
      '{{SHIP_GREPTILE_REVIEW}}',
      '{{SHIP_PLAN_COMPLETION_AUDIT}}',
      '{{SHIP_BISECTABLE_COMMITS}}',
      '{{SHIP_VERIFICATION_GATE}}',
      '{{SHIP_PUSH}}',
    ]);
  });

  test('ship distribution runtime preserves standalone artifact gate', () => {
    expectContainsAll(distribution, [
      'Distribution Pipeline Check',
      'new standalone artifact',
      'GITLAB_CI_RELEASE',
      'Add a release workflow now',
      'Not needed - this is internal/web-only',
    ]);
  });

  test('ship Greptile runtime preserves classification and reply contract', () => {
    expectContainsAll(greptile, [
      'Greptile review comments',
      'subagent_type: "general-purpose"',
      '{{SKILL_ROOT}}/review/greptile-triage.md',
      'valid_actionable',
      'already_fixed',
      'false_positive',
      'suppressed',
      'escalation_tier',
      'LAST LINE',
      'Fix reply template',
      'False Positive reply template',
      'Already Fixed reply template',
      'Re-run tests',
    ]);
  });

  test('ship plan completion runtime preserves audit and fail-closed gates', () => {
    expectContainsAll(planCompletion, [
      'Step 8: Plan Completion Audit',
      'subagent_type: "general-purpose"',
      'Plan File Discovery',
      'Actionable Item Extraction',
      'Verification Mode',
      'DIFF-VERIFIABLE',
      'CROSS-REPO',
      'EXTERNAL-STATE',
      'Path concreteness rule',
      'Validator detection',
      'UNVERIFIABLE',
      'Per-item confirmation is mandatory',
      'LAST LINE',
      'Plan Completion — Manual Verifications',
      'do NOT silently pass',
      'VAS-449',
    ]);
  });

  test('ship bisectable runtime preserves commit splitting and trailer handoff', () => {
    expectContainsAll(shipContent, [
      'Host-specific co-author trailer',
      'Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>',
    ]);
    expectContainsAll(bisectable, [
      'Step 15.1: Bisectable Commits',
      'one coherent change',
      'Commit ordering',
      'Infrastructure',
      'Models & services',
      'Controllers & views',
      'VERSION + CHANGELOG + TODOS.md',
      'Each commit must be independently valid',
      '<HOST_CO_AUTHOR_TRAILER_FROM_LOADER>',
    ]);
  });

  test('ship verification and push runtimes preserve final gates', () => {
    expectContainsAll(verification, [
      'NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE',
      'Stale output from Step 5 is NOT acceptable',
      'Build verification',
      'Confidence is not evidence',
    ]);
    expectContainsAll(push, [
      'ALREADY_PUSHED',
      'PUSH_NEEDED',
      'git push -u origin <branch-name>',
      'You are NOT done',
    ]);
  });
});

// --- Parameterized resolver infrastructure tests ---

describe('parameterized resolver support', () => {
  test('gen-skill-docs regex handles colon-separated args', () => {
    // Verify the template containing {{INVOKE_SKILL:office-hours}} was processed
    // without leaving unresolved placeholders
    expect(readSkill('plan-ceo-review')).not.toMatch(/\{\{INVOKE_SKILL:[^}]+\}\}/);
  });

  test('templates with parameterized resolvers pass unresolved check', () => {
    // All generated SKILL.md files should have no unresolved {{...}} placeholders
    const skillDirs = fs.readdirSync(ROOT).filter(d =>
      fs.existsSync(path.join(ROOT, d, 'SKILL.md'))
    );
    for (const dir of skillDirs) {
      const content = fs.readFileSync(path.join(ROOT, dir, 'SKILL.md'), 'utf-8');
      const unresolved = content.match(/\{\{[A-Z_]+(?::[^}]*)?\}\}/g);
      if (unresolved) {
        throw new Error(`${dir}/SKILL.md has unresolved placeholders: ${unresolved.join(', ')}`);
      }
    }
  });
});

// --- Preamble routing injection tests ---

describe('preamble routing injection', () => {
  const shipContent = readSkill('ship');
  const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
  const guidanceHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), 'utf-8');

  test('preamble start helper checks for routing section in CLAUDE.md', () => {
    expect(shipContent).toContain('gstack-skill-guidance');
    expect(startHelper).toContain('grep -q "## Skill routing" CLAUDE.md');
  });

  test('preamble start helper reads routing_declined config', () => {
    expect(guidanceHelper).toContain('_ROUTING_DECLINED');
    expect(startHelper).toContain('routing_declined');
  });

  test('runtime guidance includes routing injection AskUserQuestion', () => {
    expectContainsAll(guidanceHelper, ['Add routing rules to CLAUDE.md', "I'll invoke skills manually"]);
  });

  test('routing injection respects prior decline', () => {
    expect(guidanceHelper).toContain('_ROUTING_DECLINED');
    expect(guidanceHelper).toMatch(/routing_declined.*true/);
  });

  test('routing injection only fires when all conditions met', () => {
    // Must be: HAS_ROUTING=no AND ROUTING_DECLINED=false AND PROACTIVE_PROMPTED=yes
    expectContainsAll(guidanceHelper, ['_HAS_ROUTING', '_ROUTING_DECLINED', '_PROACTIVE_PROMPTED']);
  });

  test('routing section content includes key routing rules', () => {
    expectContainsAll(guidanceHelper, [
      'invoke /office-hours',
      'invoke /investigate',
      'invoke /ship',
      'invoke /qa',
    ]);
  });

  test('routing section uses renamed checkpoint skills (not stale /checkpoint)', () => {
    expect(guidanceHelper).toContain('invoke /context-save');
    expect(guidanceHelper).toContain('invoke /context-restore');
    expect(guidanceHelper).not.toContain('invoke checkpoint');
  });

  test('routing section uses soft "when in doubt" policy, not hard "ALWAYS invoke"', () => {
    expect(guidanceHelper).toContain('When in doubt, invoke the skill');
    expect(guidanceHelper).not.toContain('Do NOT answer directly');
  });
});

// --- {{DESIGN_OUTSIDE_VOICES}} resolver tests ---

describe('DESIGN_OUTSIDE_VOICES resolver', () => {
  const planRuntime = readRepoFile('runtime', 'design-outside-voices-plan-review.md');
  const reviewRuntime = readRepoFile('runtime', 'design-outside-voices-source-audit.md');
  const consultRuntime = readRepoFile('runtime', 'design-outside-voices-consultation.md');

  test('plan-design-review contains outside voices section', () => {
    expectContainsAll(readSkill('plan-design-review'), [
      'Design Outside Voices',
      'LITMUS SCORECARD',
      'gstack-skill-guidance -x design-outside-voices-plan-review',
      'DESIGN_OUTSIDE_VOICES_ERROR',
    ]);
  });

  test('design-review contains outside voices section', () => {
    expectContainsAll(readSkill('design-review'), [
      'Design Outside Voices',
      'source audit',
      'gstack-skill-guidance -x design-outside-voices-source-audit',
    ]);
  });

  test('design-consultation contains outside voices section', () => {
    expectContainsAll(readSkill('design-consultation'), [
      'Design Outside Voices',
      'design direction',
      'gstack-skill-guidance -x design-outside-voices-consultation',
    ]);
  });

  test('branches correctly per skillName — different prompts', () => {
    const planContent = readSkill('plan-design-review');
    const consultContent = readSkill('design-consultation');
    // plan-design-review uses analytical prompt (high reasoning)
    expect(planContent).toContain('model_reasoning_effort="high"');
    // design-consultation uses creative prompt (medium reasoning)
    expect(consultContent).toContain('model_reasoning_effort="medium"');
  });

  test('outside voices runtimes preserve prompts, synthesis, and logging contracts', () => {
    expectContainsAll(planRuntime, [
      'Want outside design voices before the detailed review',
      'CODEX_AVAILABLE',
      'HARD REJECTION',
      'LITMUS CHECKS',
      'model_reasoning_effort="high"',
      'Claude subagent prompt',
      'DESIGN OUTSIDE VOICES - LITMUS SCORECARD',
      '[HARD REJECTION]',
      'gstack-review-log',
    ]);
    expectContainsAll(reviewRuntime, [
      'Automatic for `/design-review`',
      'source-code design audit',
      'file:line',
      'model_reasoning_effort="high"',
      'LITMUS SCORECARD',
      '[cross-model]',
      'gstack-review-log',
    ]);
    expectContainsAll(consultRuntime, [
      'independent design direction proposal',
      'specific typography',
      'hex',
      'model_reasoning_effort="medium"',
      'Claude subagent prompt',
      'Phase 3 proposal',
      'gstack-review-log',
    ]);
  });
});

describe('PLAN_DESIGN visual mockup runtime sections', () => {
  const content = readSkill('plan-design-review');
  const tmpl = readTemplate('plan-design-review');
  const preReview = readRepoFile('runtime', 'plan-design-pre-review.md');
  const scope = readRepoFile('runtime', 'plan-design-scope-assessment.md');
  const visual = readRepoFile('runtime', 'plan-design-visual-mockups.md');
  const feedbackLoop = readRepoFile('runtime', 'design-shotgun-feedback-loop.md');
  const outcome = readRepoFile('runtime', 'plan-design-mockup-outcome.md');
  const passes = readRepoFile('runtime', 'plan-design-review-passes.md');
  const output = readRepoFile('runtime', 'plan-design-output-contract.md');
  const nextSteps = readRepoFile('runtime', 'plan-design-next-steps.md');

  test('plan-design-review delegates pre-review, scope, output, and next-step contracts', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x plan-design-pre-review',
      'PLAN_DESIGN_PRE_REVIEW_ERROR',
      'gstack-skill-guidance -x plan-design-scope-assessment',
      'PLAN_DESIGN_SCOPE_ASSESSMENT_ERROR',
      'gstack-skill-guidance -x plan-design-output-contract',
      'PLAN_DESIGN_OUTPUT_CONTRACT_ERROR',
      'gstack-skill-guidance -x plan-design-next-steps',
      'PLAN_DESIGN_NEXT_STEPS_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{PLAN_DESIGN_PRE_REVIEW}}',
      '{{DESIGN_SETUP}}',
      '{{PLAN_DESIGN_SCOPE_ASSESSMENT}}',
      '{{PLAN_DESIGN_OUTPUT_CONTRACT}}',
      '{{REVIEW_DASHBOARD}}',
      '{{PLAN_FILE_REVIEW_REPORT}}',
      '{{PLAN_DESIGN_NEXT_STEPS}}',
    ]);
  });

  test('plan-design pre-review and scope runtime preserves audit and Step 0 gates', () => {
    expectContainsAll(preReview, [
      'Pre-Review System Audit',
      'git log --oneline -15',
      'git diff <base> --stat',
      'DESIGN.md',
      'TODOS.md',
      'UI scope detection',
      "This plan has no UI scope",
      'Report findings before proceeding to Step 0',
    ]);
    expectContainsAll(scope, [
      'Step 0: Design Scope Assessment',
      'Initial Design Rating',
      'DESIGN.md Status',
      'Existing Design Leverage',
      'Focus Areas',
      'AskUserQuestion',
      'STOP',
    ]);
  });

  test('plan-design-review delegates Step 0.5 mockup details around the shared board loop', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x plan-design-visual-mockups',
      'PLAN_DESIGN_VISUAL_MOCKUPS_ERROR',
      'Comparison Board + Feedback Loop',
      'gstack-skill-guidance -x design-shotgun-feedback-loop',
      'DESIGN_SHOTGUN_FEEDBACK_LOOP_ERROR',
      'gstack-skill-guidance -x plan-design-mockup-outcome',
      'PLAN_DESIGN_MOCKUP_OUTCOME_ERROR',
      'Design Outside Voices',
    ]);
    expectContainsAll(tmpl, [
      '{{PLAN_DESIGN_VISUAL_MOCKUPS}}',
      '{{DESIGN_SHOTGUN_LOOP}}',
      '{{PLAN_DESIGN_MOCKUP_OUTCOME}}',
      '{{DESIGN_OUTSIDE_VOICES}}',
    ]);
    expect(content.indexOf('plan-design-visual-mockups')).toBeLessThan(content.indexOf('Comparison Board + Feedback Loop'));
    expect(content.indexOf('Comparison Board + Feedback Loop')).toBeLessThan(content.indexOf('plan-design-mockup-outcome'));
  });

  test('shared design feedback loop runtime preserves board interaction contract', () => {
    expectContainsAll(feedbackLoop, [
      'Comparison Board + Feedback Loop',
      '$D compare',
      'SERVE_STARTED: port=XXXXX',
      'AskUserQuestion with board URL',
      'feedback.json',
      'feedback-pending.json',
      'SUBMIT_RECEIVED',
      'REGENERATE_RECEIVED',
      'regenerateAction',
      'remixSpec',
      '/api/reload',
      'POLLING FALLBACK',
      'approved.json',
    ]);
    expect(feedbackLoop).not.toContain('{{BIN_DIR}}');
    expect(feedbackLoop).not.toContain('{{SKILL_ROOT}}');
  });

  test('plan-design visual mockup runtime preserves default visual generation contract', () => {
    expectContainsAll(visual, [
      'Step 0.5: Visual Mockups',
      'DEFAULT when DESIGN_READY',
      'mockups immediately',
      'Do not ask permission',
      'The ONLY time you skip mockups',
      'PLAN MODE EXCEPTION',
      '~/.gstack/projects/$SLUG/designs/',
      '$D generate',
      '$D variants',
      '$D compare',
      '$D iterate',
      '$D evolve',
      '$D check',
      'descriptive kebab-case',
      'Generate mockups ONE AT A TIME',
      'cross-model quality check',
      'Do NOT show variants inline',
      'IS the chooser',
    ]);
    expect(visual).not.toContain('{{BIN_DIR}}');
    expect(visual).not.toContain('{{SKILL_ROOT}}');
  });

  test('plan-design mockup outcome runtime preserves board-result and fallback contract', () => {
    expectContainsAll(outcome, [
      'feedback.json',
      'preferred variant',
      'ratings',
      'comments',
      'Only use AskUserQuestion to confirm',
      'visual reference',
      'Multiple variants/screens',
      'DESIGN_NOT_AVAILABLE',
      'text-only review',
    ]);
    expect(outcome).not.toContain('{{BIN_DIR}}');
    expect(outcome).not.toContain('{{SKILL_ROOT}}');
  });

  test('plan-design passes runtime preserves rating method and question rules', () => {
    expectContainsAll(passes, [
      'The 0-10 Rating Method',
      'Show me what 10/10 looks like',
      'Review Sections (7 passes)',
      'Anti-skip rule',
      'Pass 1: Information Architecture',
      'Pass 7: Unresolved Design Decisions',
      'Post-Pass: Update Mockups',
      'Critical Rule - How To Ask Questions',
      'One issue = one AskUserQuestion call',
      'comparison board',
    ]);
  });

  test('plan-design output and next-step runtime preserves report, log, and chaining contracts', () => {
    expectContainsAll(output, [
      'Required Outputs',
      'NOT in scope',
      'What already exists',
      'TODOS.md updates',
      'Completion Summary',
      'Unresolved Decisions',
      'Approved Mockups',
      'Review Log',
      'gstack-review-log',
      'PLAN MODE EXCEPTION',
    ]);
    expectContainsAll(nextSteps, [
      'Next Steps - Review Chaining',
      '/plan-eng-review',
      'skip_eng_review',
      '/plan-ceo-review',
      '/design-shotgun',
      '/design-html',
      'AskUserQuestion',
      'Formatting Rules',
    ]);
  });
});

describe('DESIGN_REVIEW fix/report runtime section', () => {
  const content = readSkill('design-review');
  const tmpl = readTemplate('design-review');
  const setupRuntime = readRepoFile('runtime', 'design-review-setup.md');
  const runtime = readRepoFile('runtime', 'design-review-fix-verify-report.md');

  test('design-review delegates setup contract to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x design-review-setup',
      'DESIGN_REVIEW_SETUP_ERROR',
    ]);
    expect(tmpl).toContain('{{DESIGN_REVIEW_SETUP}}');
    expect(content).not.toContain('Your working tree has uncommitted changes. /design-review needs a clean tree');
  });

  test('design-review setup runtime preserves request, calibration, CDP, and output contracts', () => {
    expectContainsAll(setupRuntime, [
      'Target URL',
      'feature branch',
      'main',
      'master',
      'git status --porcelain',
      'Your working tree has uncommitted changes. /design-review needs a clean tree',
      'AskUserQuestion',
      'DESIGN.md',
      'design-system.md',
      'Mode: cdp',
      'gstack-slug',
      'REPORT_DIR',
      'screenshots',
    ]);
    expect(setupRuntime).toContain('{{BIN_DIR}}/gstack-slug');
  });

  test('design-review delegates post-baseline fix and reporting contract to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x design-review-fix-verify-report',
      'DESIGN_REVIEW_FIX_VERIFY_REPORT_ERROR',
      'Phases 7-11: Triage, Fix Loop, Final Audit, Report',
    ]);
    expect(tmpl).toContain('{{DESIGN_REVIEW_FIX_VERIFY_REPORT}}');
  });

  test('design-review runtime preserves fix loop, verification, report, and safety behavior', () => {
    expectContainsAll(runtime, [
      'Output Structure',
      'design-baseline.json',
      'Phase 7 - Triage',
      'Phase 8 - Fix Loop',
      'Target Mockup',
      '$D generate',
      'One commit per fix',
      'before/after screenshot pair',
      'Regression Test - design-review variant',
      'DESIGN-FIX RISK',
      'Hard cap: 30 fixes',
      'Phase 9 - Final Design Audit',
      '$D verify',
      'Phase 10 - Report',
      'TODOS.md Update',
      'Additional Rules - design-review specific',
    ]);
  });
});

// --- {{DESIGN_SETUP}} resolver tests ---

describe('DESIGN_SETUP resolver', () => {
  const setupRuntime = readRepoFile('runtime', 'design-setup.md');
  const setupSkills = [
    'plan-design-review',
    'design-review',
    'design-html',
    'design-shotgun',
    'design-consultation',
  ];

  test('design skills delegate setup to runtime guidance', () => {
    for (const skill of setupSkills) {
      expectContainsAll(readSkill(skill), [
        'gstack-skill-guidance -x design-setup',
        'DESIGN_SETUP_ERROR',
      ]);
      expect(readTemplate(skill)).toContain('{{DESIGN_SETUP}}');
    }
  });

  test('design setup runtime preserves binary detection, fallbacks, commands, and artifact rules', () => {
    expectContainsAll(setupRuntime, [
      'DESIGN_READY',
      'DESIGN_NOT_AVAILABLE',
      'BROWSE_READY',
      'BROWSE_NOT_AVAILABLE',
      '$D generate',
      '$D variants',
      '$D compare',
      '$D serve',
      '$D check',
      '$D iterate',
      '$D evolve',
      '~/.gstack/projects/$SLUG/designs/',
      '.context/',
      'docs/designs/',
      '/tmp/',
      'Design artifacts are user data',
    ]);
  });
});

// --- {{DESIGN_HARD_RULES}} resolver tests ---

describe('DESIGN_HARD_RULES resolver', () => {
  test('plan-design-review Pass 4 contains hard rules', () => {
    expectContainsAll(readSkill('plan-design-review'), [
      'design-hard-rules',
      'Design Hard Rules',
      'HARD_RULES_ERROR',
    ]);
  });

  test('design-review contains hard rules', () => {
    expectContainsAll(readSkill('design-review'), ['design-hard-rules', 'Design Hard Rules']);
  });

  test('includes all 3 rule sets', () => {
    expectContainsAll(readRepoFile('runtime', 'design-hard-rules.md'), [
      'Landing page rules',
      'App UI rules',
      'Universal rules',
    ]);
  });

  test('references shared AI slop blacklist items', () => {
    expectContainsAll(readRepoFile('runtime', 'design-hard-rules.md'), [
      '3-column feature grid',
      'Purple/violet/indigo',
    ]);
  });

  test('includes OpenAI hard rejection criteria', () => {
    expectContainsAll(readRepoFile('runtime', 'design-hard-rules.md'), [
      'Generic SaaS card grid',
      'Carousel with no narrative purpose',
    ]);
  });

  test('includes OpenAI litmus checks', () => {
    expectContainsAll(readRepoFile('runtime', 'design-hard-rules.md'), [
      'Brand/product unmistakable',
      'premium with all decorative shadows removed',
    ]);
  });
});

describe('DESIGN_CONSULTATION runtime sections', () => {
  const content = readSkill('design-consultation');
  const tmpl = readTemplate('design-consultation');
  const proposal = readRepoFile('runtime', 'design-consultation-proposal-guidance.md');
  const preview = readRepoFile('runtime', 'design-consultation-preview-output.md');
  const research = readRepoFile('runtime', 'design-consultation-research.md');
  const aiMockups = readRepoFile('runtime', 'design-consultation-ai-mockups.md');
  const tasteProfile = readRepoFile('runtime', 'design-consultation-taste-profile.md');
  const feedbackLoop = readRepoFile('runtime', 'design-shotgun-feedback-loop.md');

  test('design-consultation delegates proposal and output details to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x design-consultation-proposal-guidance',
      'gstack-skill-guidance -x design-consultation-preview-output',
      'gstack-skill-guidance -x design-consultation-research',
      'gstack-skill-guidance -x design-consultation-ai-mockups',
      'gstack-skill-guidance -x design-consultation-taste-profile',
      'gstack-skill-guidance -x design-shotgun-feedback-loop',
    ]);
    expectContainsAll(tmpl, [
      '{{DESIGN_CONSULTATION_PROPOSAL_GUIDANCE}}',
      '{{DESIGN_CONSULTATION_PREVIEW_OUTPUT}}',
      '{{DESIGN_CONSULTATION_RESEARCH}}',
      '{{DESIGN_CONSULTATION_AI_MOCKUPS}}',
      '{{TASTE_PROFILE}}',
      '{{DESIGN_SHOTGUN_LOOP}}',
    ]);
  });

  test('proposal runtime preserves design knowledge and anti-slop constraints', () => {
    expectContainsAll(proposal, [
      'Phase 3: The Complete Proposal',
      'AskUserQuestion Q2',
      'SAFE CHOICES',
      'RISKS',
      'at least 2 risks',
      'Phase 4: Drill-downs',
      'Your Design Knowledge',
      'Brutally Minimal',
      'Industrial/Utilitarian',
      'Font blacklist',
      'Overused fonts',
      'Space Grotesk',
      'Anti-convergence directive',
      'AI slop anti-patterns',
      'Purple/violet gradients',
      'Coherence Validation',
    ]);
  });

  test('preview/output runtime preserves HTML preview and DESIGN.md contract', () => {
    expectContainsAll(preview, [
      'Preview Page Requirements',
      'single, self-contained HTML file',
      'Google Fonts',
      'Light/dark mode toggle',
      'Realistic product mockups',
      'Phase 6: Write DESIGN.md & Confirm',
      '## Product Context',
      '## Aesthetic Direction',
      '## Typography',
      'Always read DESIGN.md before making any visual or UI decisions',
      'Run /design-html',
    ]);
  });

  test('research runtime preserves competitive research workflow', () => {
    expectContainsAll(research, [
      'Design Consultation Research',
      'WebSearch',
      '$B goto',
      '$B screenshot',
      'Three-Layer Synthesis',
      'Eureka Check',
      'Graceful degradation',
    ]);
  });

  test('AI mockup runtime preserves variant generation and extraction workflow', () => {
    expectContainsAll(aiMockups, [
      'Design Consultation AI Mockups',
      '$D variants',
      '$D check',
      'Quality Gate',
      '$D extract',
      '$D iterate',
      'Plan Mode Vs Implementation Mode',
      '{{BIN_DIR}}',
    ]);
  });

  test('taste-profile runtime preserves persistent preference workflow', () => {
    expectContainsAll(tasteProfile, [
      'Design Consultation Taste Profile',
      'taste-profile.json',
      'TASTE_PROFILE_FOUND',
      'NO_TASTE_PROFILE',
      'confidence * approved_count',
      'approved.json',
      'Conflict handling',
      '5% per week',
      'gstack-taste-update',
      '{{BIN_DIR}}',
    ]);
  });

  test('shared feedback loop runtime preserves comparison-board workflow', () => {
    expectContainsAll(feedbackLoop, [
      'Comparison Board + Feedback Loop',
      '$D compare',
      'feedback.json',
      'feedback-pending.json',
      'Regenerate/Remix',
      'approved.json',
    ]);
  });
});

// --- Extended DESIGN_SKETCH resolver tests ---

describe('DESIGN_SKETCH extended with outside voices', () => {
  const content = readRepoFile('runtime', 'office-hours-design-sketch.md');

  test('contains outside design voices step', () => {
    expect(content).toContain('Outside design voices');
  });

  test('offers opt-in via AskUserQuestion', () => {
    expect(content).toContain('outside design perspectives');
  });

  test('still contains original wireframe steps', () => {
    expect(content).toContain('wireframe');
    expect(content).toContain('$B goto');
  });
});

// --- Extended DESIGN_REVIEW_LITE resolver tests ---

describe('DESIGN_REVIEW_LITE extended with Codex', () => {
  const content = readSkill('ship');
  const runtime = readRepoFile('runtime', 'ship-prelanding-review.md');

  test('contains Codex design voice block', () => {
    expect(content).toContain('gstack-skill-guidance -x ship-prelanding-review');
    expect(runtime).toContain('Codex design voice');
    expect(runtime).toContain('CODEX (design)');
  });

  test('still contains original checklist steps', () => {
    expect(runtime).toContain('design-checklist.md');
    expect(runtime).toContain('SCOPE_FRONTEND');
  });

});

// ─── Codex Generation Tests ─────────────────────────────────

describe('Codex generation (--host codex)', () => {
  const AGENTS_DIR = path.join(ROOT, '.agents', 'skills');

  // .agents/ is gitignored (v0.11.2.0) — generate on demand for tests
  Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'codex'], {
    cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
  });

  // Dynamic discovery of expected Codex skills: all templates except /codex
  // Also excludes skills where .agents/skills/{name} is a symlink back to the repo root
  // (vendored dev mode — gen-skill-docs skips these to avoid overwriting Claude SKILL.md)
  const CODEX_SKILLS = (() => {
    const skills: Array<{ dir: string; codexName: string }> = [];
    const isSymlinkLoop = (codexName: string): boolean => {
      const agentSkillDir = path.join(ROOT, '.agents', 'skills', codexName);
      try {
        return fs.realpathSync(agentSkillDir) === fs.realpathSync(ROOT);
      } catch { return false; }
    };
    if (fs.existsSync(path.join(ROOT, 'SKILL.md.tmpl'))) {
      if (!isSymlinkLoop('gstack')) {
        skills.push({ dir: '.', codexName: 'gstack' });
      }
    }
    for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      if (entry.name === 'codex') continue; // /codex is excluded from Codex output
      if (!fs.existsSync(path.join(ROOT, entry.name, 'SKILL.md.tmpl'))) continue;
      const codexName = entry.name.startsWith('gstack-') ? entry.name : `gstack-${entry.name}`;
      if (isSymlinkLoop(codexName)) continue;
      skills.push({ dir: entry.name, codexName });
    }
    return skills;
  })();

  test('--host codex generates correct output paths', () => {
    for (const skill of CODEX_SKILLS) {
      const skillMd = path.join(AGENTS_DIR, skill.codexName, 'SKILL.md');
      expect(fs.existsSync(skillMd)).toBe(true);
    }
  });

  test('root gstack bundle has OpenAI metadata for Codex skill browsing', () => {
    const rootMetadata = path.join(ROOT, 'agents', 'openai.yaml');
    expect(fs.existsSync(rootMetadata)).toBe(true);
    const content = fs.readFileSync(rootMetadata, 'utf-8');
    expect(content).toContain('display_name: "gstack"');
    expect(content).toContain('Use $gstack to locate the bundled gstack skills.');
    expect(content).toContain('allow_implicit_invocation: true');
  });

  test('externalSkillName mapping: root is gstack, others are gstack-{dir}', () => {
    // Root → gstack
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack', 'SKILL.md'))).toBe(true);
    // Subdirectories → gstack-{dir}
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack-review', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack-ship', 'SKILL.md'))).toBe(true);
    // gstack-upgrade doesn't double-prefix
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack-upgrade', 'SKILL.md'))).toBe(true);
    // No double-prefix: gstack-gstack-upgrade must NOT exist
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack-gstack-upgrade', 'SKILL.md'))).toBe(false);
  });

  test('Codex frontmatter has ONLY name + description', () => {
    for (const skill of CODEX_SKILLS) {
      const content = fs.readFileSync(path.join(AGENTS_DIR, skill.codexName, 'SKILL.md'), 'utf-8');
      expect(content.startsWith('---\n')).toBe(true);
      const fmEnd = content.indexOf('\n---', 4);
      expect(fmEnd).toBeGreaterThan(0);
      const frontmatter = content.slice(4, fmEnd);
      // Must have name and description
      expect(frontmatter).toContain('name:');
      expect(frontmatter).toContain('description:');
      // Must NOT have allowed-tools, version, or hooks
      expect(frontmatter).not.toContain('allowed-tools:');
      expect(frontmatter).not.toContain('version:');
      expect(frontmatter).not.toContain('hooks:');
    }
  });

  test('all Codex skills have agents/openai.yaml metadata', () => {
    for (const skill of CODEX_SKILLS) {
      const metadata = path.join(AGENTS_DIR, skill.codexName, 'agents', 'openai.yaml');
      expect(fs.existsSync(metadata)).toBe(true);
      const content = fs.readFileSync(metadata, 'utf-8');
      expect(content).toContain(`display_name: "${skill.codexName}"`);
      expect(content).toContain('short_description:');
      expect(content).toContain('allow_implicit_invocation: true');
    }
  });

  test('no .claude/skills/ in Codex output', () => {
    for (const skill of CODEX_SKILLS) {
      const content = fs.readFileSync(path.join(AGENTS_DIR, skill.codexName, 'SKILL.md'), 'utf-8');
      expect(content).not.toContain('.claude/skills');
    }
  });

  test('no ~/.claude/ paths in Codex output', () => {
    for (const skill of CODEX_SKILLS) {
      const content = fs.readFileSync(path.join(AGENTS_DIR, skill.codexName, 'SKILL.md'), 'utf-8');
      expect(content).not.toContain('~/.claude/');
    }
  });

  test('/codex skill excluded from Codex output', () => {
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack-codex', 'SKILL.md'))).toBe(false);
    expect(fs.existsSync(path.join(AGENTS_DIR, 'gstack-codex'))).toBe(false);
  });

  test('Codex output includes Claude outside-voice skill with read-only boundary', () => {
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-claude', 'SKILL.md'), 'utf-8');
    const runtime = [
      content,
      readRepoFile('runtime', 'claude-review-mode.md'),
      readRepoFile('runtime', 'claude-challenge-mode.md'),
      readRepoFile('runtime', 'claude-consult-mode.md'),
    ].join('\n');
    expect(runtime).toContain('claude -p');
    expect(content).toContain('mktemp /tmp/gstack-claude-prompt-');
    expect(runtime).toContain('mktemp /tmp/gstack-claude-diff-');
    expect(runtime).not.toContain('/tmp/gstack-claude-diff-$$');
    expect(runtime).toContain('cat "$PROMPT_FILE" | claude -p');
    expect(content).toContain('--disable-slash-commands');
    expect(runtime).toContain('--tools ""');
    expect(runtime).toContain('--allowedTools Read,Grep,Glob');
    expect(runtime).toContain('--disallowedTools Bash,Edit,Write');
    expect(content).toContain('is_error');
  });

  test('Codex review step stripped from Codex-host ship and review', () => {
    const shipContent = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-ship', 'SKILL.md'), 'utf-8');
    expect(shipContent).not.toContain('codex review --base');
    expect(shipContent).not.toContain('CODEX_REVIEWS');

    const reviewContent = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-review', 'SKILL.md'), 'utf-8');
    expect(reviewContent).not.toContain('codex review --base');
    expect(reviewContent).not.toContain('CODEX_REVIEWS');
  });

  test('--host codex --dry-run freshness', () => {
    const result = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'codex', '--dry-run'], {
      cwd: ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(result.exitCode).toBe(0);
    const output = result.stdout.toString();
    // Every Codex skill should be FRESH
    for (const skill of CODEX_SKILLS) {
      expect(output).toContain(`FRESH: .agents/skills/${skill.codexName}/SKILL.md`);
    }
    expect(output).not.toContain('STALE');
  });

  test('--host agents alias produces same output as -H codex', () => {
    const codexResult = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'codex', '--dry-run'], {
      cwd: ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const agentsResult = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'agents', '--dry-run'], {
      cwd: ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(codexResult.exitCode).toBe(0);
    expect(agentsResult.exitCode).toBe(0);
    // Both should produce the same output (same FRESH lines)
    expect(codexResult.stdout.toString()).toBe(agentsResult.stdout.toString());
  });

  test('multiline descriptions preserved in Codex output', () => {
    // office-hours has a multiline description — verify it survives the frontmatter transform
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-office-hours', 'SKILL.md'), 'utf-8');
    const fmEnd = content.indexOf('\n---', 4);
    const frontmatter = content.slice(4, fmEnd);
    // Description should span multiple lines (block scalar)
    const descLines = frontmatter.split('\n').filter(l => l.startsWith('  '));
    expect(descLines.length).toBeGreaterThan(1);
    // Verify key phrases survived
    expect(frontmatter).toContain('YC Office Hours');
  });

  test('hook skills have safety prose and no hooks: in frontmatter', () => {
    const HOOK_SKILLS = ['gstack-careful', 'gstack-freeze', 'gstack-guard'];
    for (const skillName of HOOK_SKILLS) {
      const content = fs.readFileSync(path.join(AGENTS_DIR, skillName, 'SKILL.md'), 'utf-8');
      // Must have safety advisory prose
      expect(content).toContain('Safety Advisory');
      // Must NOT have hooks: in frontmatter
      const fmEnd = content.indexOf('\n---', 4);
      const frontmatter = content.slice(4, fmEnd);
      expect(frontmatter).not.toContain('hooks:');
    }
  });

  test('all Codex SKILL.md files have auto-generated header', () => {
    for (const skill of CODEX_SKILLS) {
      const content = fs.readFileSync(path.join(AGENTS_DIR, skill.codexName, 'SKILL.md'), 'utf-8');
      expect(content).toContain('GENERATED from SKILL.md.tmpl');
      expect(content).toContain('regenerate with bun run gen:skill-docs');
    }
  });

  test('Codex preamble resolves runtime assets from repo-local or global gstack roots', () => {
    // Check a skill that has a preamble (review is a good candidate)
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-review', 'SKILL.md'), 'utf-8');
    expect(content).toContain('GSTACK_ROOT');
    expect(content).toContain('$_ROOT/.agents/skills/gstack');
    expect(content).toContain('$GSTACK_BIN/gstack-skill-start');
    expect(content).toContain('$GSTACK_BIN/gstack-skill-guidance');
    expect(content).not.toContain('~/.codex/skills/gstack/bin/gstack-config get telemetry');
  });

  // ─── Path rewriting regression tests ─────────────────────────

  test('sidecar paths point to .agents/skills/gstack/review/ (not gstack-review/)', () => {
    // Regression: gen-skill-docs rewrote .claude/skills/review → .agents/skills/gstack-review
    // but setup puts sidecars under .agents/skills/gstack/review/. Must match setup layout.
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-review', 'SKILL.md'), 'utf-8');
    // Correct: references to sidecar files use gstack/review/ path
    expect(content).toContain('.agents/skills/gstack/review/checklist.md');
    // design-checklist.md is now referenced via Review Army specialist (Claude only, stripped for Codex)
    // Wrong: must NOT reference gstack-review/checklist.md (file doesn't exist there)
    expect(content).not.toContain('.agents/skills/gstack-review/checklist.md');
  });

  test('sidecar paths in ship skill point to gstack/review/ for pre-landing review', () => {
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-ship', 'SKILL.md'), 'utf-8');
    // Ship references the review checklist in its pre-landing review step
    if (content.includes('checklist.md')) {
      expect(content).toContain('.agents/skills/gstack/review/');
      expect(content).not.toContain('.agents/skills/gstack-review/checklist');
    }
  });

  test('greptile-triage sidecar path is correct', () => {
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-review', 'SKILL.md'), 'utf-8');
    if (content.includes('greptile-triage')) {
      expect(content).toContain('.agents/skills/gstack/review/greptile-triage.md');
      expect(content).not.toContain('.agents/skills/gstack-review/greptile-triage');
    }
  });

  test('all four path rewrite rules produce correct output', () => {
    // Test each of the 4 path rewrite rules individually
    const content = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-review', 'SKILL.md'), 'utf-8');

    // Rule 1: ~/.claude/skills/gstack → $GSTACK_ROOT
    expect(content).not.toContain('~/.claude/skills/gstack');
    expect(content).toContain('$GSTACK_ROOT');

    // Rule 2: .claude/skills/gstack → .agents/skills/gstack
    expect(content).not.toContain('.claude/skills/gstack');

    // Rule 3: .claude/skills/review → .agents/skills/gstack/review
    expect(content).not.toContain('.claude/skills/review');

    // Rule 4: .claude/skills → .agents/skills (catch-all)
    expect(content).not.toContain('.claude/skills');
  });

  test('path rewrite rules apply to all Codex skills with sidecar references', () => {
    // Verify across ALL generated skills, not just review
    for (const skill of CODEX_SKILLS) {
      const content = fs.readFileSync(path.join(AGENTS_DIR, skill.codexName, 'SKILL.md'), 'utf-8');
      // No skill should reference Claude paths
      expect(content).not.toContain('~/.claude/skills');
      expect(content).not.toContain('.claude/skills');
      if (content.includes('gstack-config') || content.includes('gstack-update-check') || content.includes('gstack-telemetry-log') || content.includes('gstack-skill-start')) {
        expect(content).toContain('$GSTACK_ROOT');
      }
      // If a skill references checklist.md, it must use the correct sidecar path
      if (content.includes('checklist.md') && !content.includes('design-checklist.md')) {
        expect(content).not.toContain('gstack-review/checklist.md');
      }
    }
  });

  // ─── Claude output regression guard ─────────────────────────

  test('Claude output unchanged: review skill still uses .claude/skills/ paths', () => {
    // Codex changes must NOT affect Claude output
    const content = fs.readFileSync(path.join(ROOT, 'review', 'SKILL.md'), 'utf-8');
    expect(content).toContain('.claude/skills/review/checklist.md');
    expect(content).toContain('~/.claude/skills/gstack');
    // Must NOT contain Codex paths
    expect(content).not.toContain('.agents/skills');
    expect(content).not.toContain('~/.codex/');
  });

  test('Claude output unchanged: ship skill still uses .claude/skills/ paths', () => {
    const content = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
    expect(content).toContain('~/.claude/skills/gstack');
    expect(content).not.toContain('.agents/skills');
    expect(content).not.toContain('~/.codex/');
  });

  test('Claude output unchanged: all Claude skills have zero Codex paths', () => {
    for (const skill of CLAUDE_GENERATED_SKILLS) {
      const content = fs.readFileSync(path.join(ROOT, skill.dir, 'SKILL.md'), 'utf-8');
      // pair-agent legitimately documents how Codex agents store credentials.
      // codex + autoplan document the Codex CLI auth file (~/.codex/auth.json)
      // and log path (~/.codex/logs/) — those are user-facing Codex CLI paths,
      // not the gstack Codex host install path.
      if (skill.dir !== 'pair-agent' && skill.dir !== 'codex' && skill.dir !== 'autoplan') {
        expect(content).not.toContain('~/.codex/');
      }
      // gstack-upgrade legitimately references .agents/skills for cross-platform detection
      if (skill.dir !== 'gstack-upgrade') {
        expect(content).not.toContain('.agents/skills');
      }
    }
  });

  // ─── Design outside voices: Codex host guard ─────────────────

  test('codex host produces empty outside voices in design-review', () => {
    const codexContent = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-design-review', 'SKILL.md'), 'utf-8');
    expect(codexContent).not.toContain('Design Outside Voices');
  });

  test('codex host does not include Codex design block in ship', () => {
    const codexContent = fs.readFileSync(path.join(AGENTS_DIR, 'gstack-ship', 'SKILL.md'), 'utf-8');
    expect(codexContent).not.toContain('Codex design voice');
  });
});

// ─── Factory generation tests ────────────────────────────────

describe('Factory generation (--host factory)', () => {
  const FACTORY_DIR = path.join(ROOT, '.factory', 'skills');

  // Generate Factory output for tests
  Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'factory'], {
    cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
  });

  const FACTORY_SKILLS = (() => {
    const skills: Array<{ dir: string; factoryName: string }> = [];
    const isSymlinkLoop = (name: string): boolean => {
      const factorySkillDir = path.join(ROOT, '.factory', 'skills', name);
      try { return fs.realpathSync(factorySkillDir) === fs.realpathSync(ROOT); }
      catch { return false; }
    };
    if (fs.existsSync(path.join(ROOT, 'SKILL.md.tmpl'))) {
      if (!isSymlinkLoop('gstack')) skills.push({ dir: '.', factoryName: 'gstack' });
    }
    for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      if (entry.name === 'codex') continue;
      if (!fs.existsSync(path.join(ROOT, entry.name, 'SKILL.md.tmpl'))) continue;
      const factoryName = entry.name.startsWith('gstack-') ? entry.name : `gstack-${entry.name}`;
      if (isSymlinkLoop(factoryName)) continue;
      skills.push({ dir: entry.name, factoryName });
    }
    return skills;
  })();

  test('--host factory generates correct output paths', () => {
    for (const skill of FACTORY_SKILLS) {
      const skillMd = path.join(FACTORY_DIR, skill.factoryName, 'SKILL.md');
      expect(fs.existsSync(skillMd)).toBe(true);
    }
  });

  test('Factory frontmatter has name + description + user-invocable', () => {
    for (const skill of FACTORY_SKILLS) {
      const content = fs.readFileSync(path.join(FACTORY_DIR, skill.factoryName, 'SKILL.md'), 'utf-8');
      const fmEnd = content.indexOf('\n---', 4);
      const frontmatter = content.slice(4, fmEnd);
      expect(frontmatter).toContain('name:');
      expect(frontmatter).toContain('description:');
      expect(frontmatter).toContain('user-invocable: true');
      expect(frontmatter).not.toContain('allowed-tools:');
      expect(frontmatter).not.toContain('preamble-tier:');
      expect(frontmatter).not.toContain('sensitive:');
    }
  });

  test('sensitive skills have disable-model-invocation', () => {
    const SENSITIVE = ['gstack-ship', 'gstack-land-and-deploy', 'gstack-guard', 'gstack-careful', 'gstack-freeze', 'gstack-unfreeze'];
    for (const name of SENSITIVE) {
      const content = fs.readFileSync(path.join(FACTORY_DIR, name, 'SKILL.md'), 'utf-8');
      const fmEnd = content.indexOf('\n---', 4);
      const frontmatter = content.slice(4, fmEnd);
      expect(frontmatter).toContain('disable-model-invocation: true');
    }
  });

  test('non-sensitive skills lack disable-model-invocation', () => {
    const NON_SENSITIVE = ['gstack-qa', 'gstack-review', 'gstack-investigate', 'gstack-browse'];
    for (const name of NON_SENSITIVE) {
      const content = fs.readFileSync(path.join(FACTORY_DIR, name, 'SKILL.md'), 'utf-8');
      const fmEnd = content.indexOf('\n---', 4);
      const frontmatter = content.slice(4, fmEnd);
      expect(frontmatter).not.toContain('disable-model-invocation');
    }
  });

  test('no .claude/skills/ in Factory output', () => {
    for (const skill of FACTORY_SKILLS) {
      const content = fs.readFileSync(path.join(FACTORY_DIR, skill.factoryName, 'SKILL.md'), 'utf-8');
      expect(content).not.toContain('.claude/skills');
    }
  });

  test('no ~/.claude/skills/ paths in Factory output', () => {
    for (const skill of FACTORY_SKILLS) {
      const content = fs.readFileSync(path.join(FACTORY_DIR, skill.factoryName, 'SKILL.md'), 'utf-8');
      // ~/.claude/skills should be rewritten, but ~/.claude/plans is legitimate
      // (plan directory lookup) and ~/.claude/ in codex prompts is intentional
      expect(content).not.toContain('~/.claude/skills');
    }
  });

  test('/codex skill excluded from Factory output', () => {
    expect(fs.existsSync(path.join(FACTORY_DIR, 'gstack-codex', 'SKILL.md'))).toBe(false);
    expect(fs.existsSync(path.join(FACTORY_DIR, 'gstack-codex'))).toBe(false);
  });

  test('Factory keeps Codex integration blocks', () => {
    // Factory users CAN use Codex second opinions (codex exec is a standalone binary)
    const shipContent = fs.readFileSync(path.join(FACTORY_DIR, 'gstack-ship', 'SKILL.md'), 'utf-8');
    expect(shipContent).toContain('codex');
  });

  test('no agents/openai.yaml in Factory output', () => {
    for (const skill of FACTORY_SKILLS) {
      const yamlPath = path.join(FACTORY_DIR, skill.factoryName, 'agents', 'openai.yaml');
      expect(fs.existsSync(yamlPath)).toBe(false);
    }
  });

  test('--host droid alias works', () => {
    const factoryResult = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'factory', '--dry-run'], {
      cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
    });
    const droidResult = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'droid', '--dry-run'], {
      cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
    });
    expect(factoryResult.exitCode).toBe(0);
    expect(droidResult.exitCode).toBe(0);
    expect(factoryResult.stdout.toString()).toBe(droidResult.stdout.toString());
  });

  test('--host factory --dry-run freshness', () => {
    const result = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'factory', '--dry-run'], {
      cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
    });
    expect(result.exitCode).toBe(0);
    const output = result.stdout.toString();
    for (const skill of FACTORY_SKILLS) {
      expect(output).toContain(`FRESH: .factory/skills/${skill.factoryName}/SKILL.md`);
    }
    expect(output).not.toContain('STALE');
  });

  test('Factory preamble uses .factory paths', () => {
    const content = fs.readFileSync(path.join(FACTORY_DIR, 'gstack-review', 'SKILL.md'), 'utf-8');
    expect(content).toContain('GSTACK_ROOT');
    expect(content).toContain('$_ROOT/.factory/skills/gstack');
    expect(content).toContain('$GSTACK_BIN/gstack-skill-guidance');
    expect(content).toContain('$GSTACK_BIN/gstack-skill-learnings log -s review -H factory -B $GSTACK_BIN');
  });
});

// ─── Parameterized host smoke tests (config-driven) ─────────

import { ALL_HOST_CONFIGS, getExternalHosts } from '../hosts/index';

describe('Parameterized host smoke tests', () => {
  for (const hostConfig of getExternalHosts()) {
    describe(`${hostConfig.displayName} (--host ${hostConfig.name})`, () => {
      const hostDir = path.join(ROOT, hostConfig.hostSubdir, 'skills');

      test('generates output that exists on disk', () => {
        // Generated dir should exist (created by earlier bun run gen:skill-docs -H all)
        if (!fs.existsSync(hostDir)) {
          // Generate if not already done
          Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', hostConfig.name], {
            cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
          });
        }
        expect(fs.existsSync(hostDir)).toBe(true);
        const skills = fs.readdirSync(hostDir).filter(d =>
          fs.existsSync(path.join(hostDir, d, 'SKILL.md'))
        );
        expect(skills.length).toBeGreaterThan(0);
      });

      test('no .claude/skills path leakage outside repo-root sidecar symlinks', () => {
        if (!fs.existsSync(hostDir)) return; // skip if not generated
        const skills = fs.readdirSync(hostDir);
        for (const skill of skills) {
          // Dev installs may mount the repo root at host/skills/gstack as a runtime
          // sidecar. The generator skips that symlink loop, so leakage checks should too.
          if (isRepoRootSymlink(path.join(hostDir, skill))) continue;
          const skillMd = path.join(hostDir, skill, 'SKILL.md');
          if (!fs.existsSync(skillMd)) continue;
          const content = fs.readFileSync(skillMd, 'utf-8');
          // Strip bash blocks (which have legitimate fallback paths)
          const noBash = content.replace(/```bash\n[\s\S]*?```/g, '');
          const leaks = noBash.split('\n').filter(l => l.includes('.claude/skills'));
          if (leaks.length > 0) {
            throw new Error(`${skill}: .claude/skills leakage:\n${leaks.slice(0, 3).join('\n')}`);
          }
        }
      });

      test('frontmatter has name and description', () => {
        if (!fs.existsSync(hostDir)) return;
        const skills = fs.readdirSync(hostDir);
        for (const skill of skills) {
          const skillMd = path.join(hostDir, skill, 'SKILL.md');
          if (!fs.existsSync(skillMd)) continue;
          const content = fs.readFileSync(skillMd, 'utf-8');
          expect(content).toMatch(/^---\n/);
          expect(content).toMatch(/^name:\s/m);
          expect(content).toMatch(/^description:\s/m);
        }
      });

      test('generates Claude outside-voice skill for external hosts', () => {
        const skillMd = path.join(hostDir, 'gstack-claude', 'SKILL.md');
        expect(fs.existsSync(skillMd)).toBe(true);
        const content = fs.readFileSync(skillMd, 'utf-8');
        expect(content).toContain('claude -p');
        expect(content).toContain('--disable-slash-commands');
        expect(content).toContain('--allowedTools Read,Grep,Glob');
        expect(content).toContain('--disallowedTools Bash,Edit,Write');
      });

      test('--dry-run freshness check passes', () => {
        const result = Bun.spawnSync(
          ['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', hostConfig.name, '--dry-run'],
          { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' }
        );
        expect(result.exitCode).toBe(0);
        const output = result.stdout.toString();
        expect(output).not.toContain('STALE');
      });

      if (hostConfig.generation.skipSkills?.includes('codex')) {
        test('/codex skill excluded', () => {
          expect(fs.existsSync(path.join(hostDir, 'gstack-codex', 'SKILL.md'))).toBe(false);
        });
      }
    });
  }
});

// ─── -H all tests ────────────────────────────────────────

describe('--host all', () => {
  test('--host all generates for all registered hosts', () => {
    const result = Bun.spawnSync(['bun', 'run', 'scripts/gen-skill-docs.ts', '--host', 'all', '--dry-run'], {
      cwd: ROOT, stdout: 'pipe', stderr: 'pipe',
    });
    expect(result.exitCode).toBe(0);
    const output = result.stdout.toString();
    const combinedOutput = `${output}\n${result.stderr.toString()}`;
    expect(combinedOutput).not.toContain('STALE:');
    expect(combinedOutput).not.toContain('generation failed');
    expect(combinedOutput).not.toMatch(/\d+ host\(s\) failed/);
    // All hosts should appear in output
    expect(output).toContain('FRESH: SKILL.md');           // claude
    for (const hostConfig of getExternalHosts()) {
      expect(output).toContain(`FRESH: ${hostConfig.hostSubdir}/skills/`);
    }
  });
});

// ─── Setup script validation ─────────────────────────────────
// These tests verify the setup script's install layout matches
// what the generator produces — catching the bug where setup
// installed Claude-format source dirs for Codex users.

describe('setup script validation', () => {
  const setupContent = fs.readFileSync(path.join(ROOT, 'setup'), 'utf-8');

  test('setup has separate link functions for Claude and Codex', () => {
    expectContainsAll(setupContent, ['link_claude_skill_dirs', 'link_codex_skill_dirs']);
    // Old unified function must not exist
    expect(setupContent).not.toMatch(/^link_skill_dirs\(\)/m);
  });

  test('Claude install uses link_claude_skill_dirs', () => {
    // The Claude install section (section 4) should use the Claude function
    const claudeSection = extractBetween(setupContent, '# 4. Install for Claude', '# 5. Install for Codex');
    expect(claudeSection).toContain('link_claude_skill_dirs');
    expect(claudeSection).not.toContain('link_codex_skill_dirs');
  });

  test('Codex install uses link_codex_skill_dirs', () => {
    // The Codex install section (section 5) should use the Codex function
    const codexSection = extractBetween(setupContent, '# 5. Install for Codex', '# 6. Install for Kiro CLI');
    expectContainsAll(codexSection, ['create_codex_runtime_root', 'link_codex_skill_dirs']);
    expectNotContainsAll(codexSection, ['link_claude_skill_dirs', 'ln -snf "$GSTACK_DIR" "$CODEX_GSTACK"']);
  });

  test('Codex install prefers repo-local .agents/skills when setup runs from there', () => {
    expectContainsAll(setupContent, [
      'SKILLS_PARENT_BASENAME',
      'CODEX_REPO_LOCAL=0',
      '[ "$SKILLS_PARENT_BASENAME" = ".agents" ]',
      'CODEX_REPO_LOCAL=1',
      'CODEX_SKILLS="$INSTALL_SKILLS_DIR"',
    ]);
  });

  test('setup separates install path from source path for symlinked repo-local installs', () => {
    expectContainsAll(setupContent, [
      'INSTALL_GSTACK_DIR=',
      'SOURCE_GSTACK_DIR=',
      'INSTALL_SKILLS_DIR=',
      'CODEX_GSTACK="$INSTALL_GSTACK_DIR"',
      'link_codex_skill_dirs "$SOURCE_GSTACK_DIR" "$CODEX_SKILLS"',
    ]);
  });

  test('Codex installs always create sidecar runtime assets for the real skill target', () => {
    expectContainsAll(setupContent, [
      'if [ "$INSTALL_CODEX" -eq 1 ]; then',
      'create_agents_sidecar "$SOURCE_GSTACK_DIR"',
    ]);
  });

  test('link_codex_skill_dirs reads from .agents/skills/', () => {
    // The Codex link function must reference .agents/skills for generated Codex skills
    const fnStart = setupContent.indexOf('link_codex_skill_dirs()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('linked[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expectContainsAll(fnBody, ['.agents/skills', 'gstack*']);
  });

  test('link_claude_skill_dirs creates real directories with absolute SKILL.md symlinks', () => {
    // Claude links should be real directories with absolute SKILL.md symlinks
    // to ensure Claude Code discovers them as top-level skills (not nested under gstack/)
    const fnStart = setupContent.indexOf('link_claude_skill_dirs()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('linked[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expectContainsAll(fnBody, [
      'mkdir -p "$target"',
      'ln -snf "$gstack_dir/$dir_name/SKILL.md" "$target/SKILL.md"',
    ]);
  });

  // REGRESSION: cleanup functions must handle both old symlinks AND new real-directory pattern
  test('cleanup functions handle real directories with symlinked SKILL.md', () => {
    // cleanup_old_claude_symlinks must detect and remove real dirs with SKILL.md symlinks
    const cleanupOldStart = setupContent.indexOf('cleanup_old_claude_symlinks()');
    const cleanupOldEnd = setupContent.indexOf('}', setupContent.indexOf('cleaned up old', cleanupOldStart));
    const cleanupOldBody = setupContent.slice(cleanupOldStart, cleanupOldEnd);
    expectContainsAll(cleanupOldBody, ['-d "$old_target"', '-L "$old_target/SKILL.md"', 'rm -rf "$old_target"']);

    // cleanup_prefixed_claude_symlinks must also handle the new pattern
    const cleanupPrefixedStart = setupContent.indexOf('cleanup_prefixed_claude_symlinks()');
    const cleanupPrefixedEnd = setupContent.indexOf('}', setupContent.indexOf('cleaned up prefixed', cleanupPrefixedStart));
    const cleanupPrefixedBody = setupContent.slice(cleanupPrefixedStart, cleanupPrefixedEnd);
    expectContainsAll(cleanupPrefixedBody, [
      '-d "$prefixed_target"',
      '-L "$prefixed_target/SKILL.md"',
      'rm -rf "$prefixed_target"',
    ]);
  });

  // REGRESSION: link function must upgrade old directory symlinks
  test('link_claude_skill_dirs removes old directory symlinks before creating real dirs', () => {
    const fnStart = setupContent.indexOf('link_claude_skill_dirs()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('linked[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    // Must check for and remove old symlinks before mkdir
    expectContainsAll(fnBody, ['if [ -L "$target" ]', 'rm -f "$target"']);
  });

  test('setup supports -H auto|claude|codex|kiro|opencode', () => {
    expectContainsAll(setupContent, ['--host', 'claude|codex|kiro|factory|opencode|auto']);
  });

  test('auto mode detects claude, codex, kiro, and opencode binaries', () => {
    expectContainsAll(setupContent, [
      'command -v claude',
      'command -v codex',
      'command -v kiro-cli',
      'command -v opencode',
    ]);
  });

  // T1: Sidecar skip guard — prevents .agents/skills/gstack from being linked as a skill
  test('link_codex_skill_dirs skips the gstack sidecar directory', () => {
    const fnStart = setupContent.indexOf('link_codex_skill_dirs()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('done', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expect(fnBody).toContain('[ "$skill_name" = "gstack" ] && continue');
  });

  // T2: Dynamic $GSTACK_ROOT paths in generated Codex preambles
  test('generated Codex preambles use dynamic GSTACK_ROOT paths', () => {
    const codexSkillDir = path.join(ROOT, '.agents', 'skills', 'gstack-ship');
    if (!fs.existsSync(codexSkillDir)) return; // skip if .agents/ not generated
    const content = fs.readFileSync(path.join(codexSkillDir, 'SKILL.md'), 'utf-8');
    expectContainsAll(content, ['GSTACK_ROOT=', '$GSTACK_BIN/']);
  });

  test('setup supports -H kiro with install section and sed rewrites', () => {
    expectContainsAll(setupContent, ['INSTALL_KIRO=', 'kiro-cli', 'KIRO_SKILLS=', '~/.kiro/skills/gstack']);
  });

  test('setup supports -H opencode with install section and OpenCode skill path vars', () => {
    expectContainsAll(setupContent, [
      'INSTALL_OPENCODE=',
      'OPENCODE_SKILLS="$HOME/.config/opencode/skills"',
      'OPENCODE_GSTACK="$OPENCODE_SKILLS/gstack"',
    ]);
  });

  test('setup installs OpenCode skills into a nested gstack runtime root', () => {
    expectContainsAll(setupContent, [
      'create_opencode_runtime_root',
      '.opencode/skills',
      'review/specialists',
      'qa/templates',
      'qa/references',
      'dx-hall-of-fame.md',
    ]);
  });

  test('create_agents_sidecar links runtime assets', () => {
    // Sidecar must link shared runtime assets.
    const fnStart = setupContent.indexOf('create_agents_sidecar()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('done', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expectContainsAll(fnBody, ['bin', 'runtime', 'browse', 'review', 'qa']);
  });

  test('create_codex_runtime_root exposes only runtime assets', () => {
    const fnStart = setupContent.indexOf('create_codex_runtime_root()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('done', setupContent.indexOf('review/', fnStart)));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expectContainsAll(fnBody, [
      'gstack/SKILL.md',
      'runtime',
      'browse/dist',
      'browse/bin',
      'gstack-upgrade/SKILL.md',
      'checklist.md',
      'design-checklist.md',
      'greptile-triage.md',
      'TODOS-format.md',
    ]);
    // Review runtime assets (individual files, not the whole dir)
    expect(fnBody).not.toContain('ln -snf "$gstack_dir" "$codex_gstack"');
  });

  test('direct Codex installs are migrated out of ~/.codex/skills/gstack', () => {
    expectContainsAll(setupContent, [
      'migrate_direct_codex_install',
      '$HOME/.gstack/repos/gstack',
      'avoid duplicate skill discovery',
    ]);
  });

  // --- Symlink prefix tests (PR #503) ---

  test('link_claude_skill_dirs applies gstack- prefix by default', () => {
    const fnStart = setupContent.indexOf('link_claude_skill_dirs()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('linked[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expectContainsAll(fnBody, ['SKILL_PREFIX', 'link_name="gstack-$skill_name"']);
  });

  test('link_claude_skill_dirs preserves already-prefixed dirs', () => {
    const fnStart = setupContent.indexOf('link_claude_skill_dirs()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('linked[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    // gstack-* dirs should keep their name (e.g., gstack-upgrade stays gstack-upgrade)
    expect(fnBody).toContain('gstack-*) link_name="$skill_name"');
  });

  test('setup supports --no-prefix flag', () => {
    expectContainsAll(setupContent, ['--no-prefix', 'SKILL_PREFIX=0']);
  });

  test('cleanup_old_claude_symlinks removes only gstack-pointing symlinks', () => {
    expect(setupContent).toContain('cleanup_old_claude_symlinks');
    const fnStart = setupContent.indexOf('cleanup_old_claude_symlinks()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('removed[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    // Should check readlink before removing
    expectContainsAll(fnBody, ['readlink', 'gstack/*', 'gstack-*) continue']);
    // Should skip already-prefixed dirs
  });

  test('cleanup runs before link when prefix is enabled', () => {
    // In the Claude install section, cleanup should happen before linking
    const claudeInstallSection = setupContent.slice(
      setupContent.indexOf('INSTALL_CLAUDE'),
      setupContent.lastIndexOf('link_claude_skill_dirs')
    );
    expect(claudeInstallSection).toContain('cleanup_old_claude_symlinks');
  });

  // --- Persistent config + interactive prompt tests ---

  test('setup reads skill_prefix from config', () => {
    expectContainsAll(setupContent, ['get skill_prefix', 'GSTACK_CONFIG']);
  });

  test('setup supports --prefix flag', () => {
    expectContainsAll(setupContent, ['--prefix)', 'SKILL_PREFIX=1; SKILL_PREFIX_FLAG=1']);
  });

  test('--prefix and --no-prefix persist to config', () => {
    expect(setupContent).toContain('set skill_prefix');
  });

  test('interactive prompt shows when no config', () => {
    expectContainsAll(setupContent, ['Short names', 'Namespaced', 'Choice [1/2]']);
  });

  test('non-TTY defaults to flat names', () => {
    // Should check if stdin is a TTY before prompting
    expect(setupContent).toContain('-t 0');
  });

  test('cleanup_prefixed_claude_symlinks exists and uses readlink', () => {
    expect(setupContent).toContain('cleanup_prefixed_claude_symlinks');
    const fnStart = setupContent.indexOf('cleanup_prefixed_claude_symlinks()');
    const fnEnd = setupContent.indexOf('}', setupContent.indexOf('removed[@]}', fnStart));
    const fnBody = setupContent.slice(fnStart, fnEnd);
    expectContainsAll(fnBody, ['readlink', 'gstack-$skill_name']);
  });

  test('reverse cleanup runs before link when prefix is disabled', () => {
    const claudeInstallSection = setupContent.slice(
      setupContent.indexOf('INSTALL_CLAUDE'),
      setupContent.lastIndexOf('link_claude_skill_dirs')
    );
    expect(claudeInstallSection).toContain('cleanup_prefixed_claude_symlinks');
  });

  test('welcome message references SKILL_PREFIX', () => {
    // gstack-upgrade is always called gstack-upgrade (it's the actual dir name)
    // but the welcome section should exist near the prefix logic
    expect(setupContent).toContain('Run /gstack-upgrade anytime');
  });
});

describe('discover-skills hidden directory filtering', () => {
  test('discoverTemplates skips dot-prefixed directories', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-discover-'));
    try {
      // Create a hidden dir with a template (should be excluded)
      fs.mkdirSync(path.join(tmpDir, '.hidden'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, '.hidden', 'SKILL.md.tmpl'), '---\nname: evil\n---\ntest');
      // Create a visible dir with a template (should be included)
      fs.mkdirSync(path.join(tmpDir, 'visible'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'visible', 'SKILL.md.tmpl'), '---\nname: good\n---\ntest');

      const { discoverTemplates } = require('../scripts/discover-skills');
      const results = discoverTemplates(tmpDir);
      const dirs = results.map((r: { tmpl: string }) => r.tmpl);

      expect(dirs).toContain('visible/SKILL.md.tmpl');
      expect(dirs).not.toContain('.hidden/SKILL.md.tmpl');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('telemetry', () => {
  test('generated SKILL.md contains telemetry start block', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expect(content).toContain('gstack-skill-start');
    expect(startHelper).toContain('emit_export _TEL_START');
    expect(startHelper).toContain('emit_export _SESSION_ID');
    expect(startHelper).toContain('TELEMETRY:');
    expect(startHelper).toContain('TEL_PROMPTED:');
    expect(startHelper).toContain('cfg telemetry');
  });

  test('runtime guidance contains telemetry opt-in prompt', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const guidanceHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), 'utf-8');
    expect(content).toContain('gstack-skill-guidance');
    expect(guidanceHelper).toContain('.telemetry-prompted');
    expect(guidanceHelper).toContain('Help gstack get better');
    expect(guidanceHelper).toContain('gstack-config set telemetry community');
    expect(guidanceHelper).toContain('gstack-config set telemetry anonymous');
    expect(guidanceHelper).toContain('gstack-config set telemetry off');
  });

  test('generated SKILL.md contains telemetry epilogue', () => {
    const content = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf-8');
    const completeHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-complete'), 'utf-8');
    expect(content).toContain('telemetry last');
    expect(content).toContain('gstack-skill-complete');
    expect(completeHelper).toContain('gstack-telemetry-log');
    expect(completeHelper).toContain('DURATION=');
    expect(content).toContain('-s "gstack"');
    expect(content).toContain('OUTCOME');
    expect(content).toContain('PLAN MODE EXCEPTION');
  });

  test('generated SKILL.md contains pending marker handling', () => {
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    const completeHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-complete'), 'utf-8');
    expect(startHelper).toContain('.pending-');
    expect(startHelper).toContain('_pending_finalize');
    expect(completeHelper).toContain('.pending-');
  });

  test('telemetry blocks appear in all skill files that use PREAMBLE', () => {
    const skills = ['qa', 'ship', 'review', 'plan-ceo-review', 'plan-eng-review', 'retro'];
    for (const skill of skills) {
      const skillPath = path.join(ROOT, skill, 'SKILL.md');
      if (fs.existsSync(skillPath)) {
        const content = fs.readFileSync(skillPath, 'utf-8');
        expect(content).toContain('gstack-skill-start');
        expect(content).toContain('gstack-skill-complete');
        expect(content).toContain('telemetry last');
      }
    }
  });
});

describe('community fixes wave', () => {
  // Helper to get all generated SKILL.md files
  function getAllSkillMds(): Array<{ name: string; content: string }> {
    const results: Array<{ name: string; content: string }> = [];
    const rootPath = path.join(ROOT, 'SKILL.md');
    if (fs.existsSync(rootPath)) {
      results.push({ name: 'root', content: fs.readFileSync(rootPath, 'utf-8') });
    }
    for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const skillPath = path.join(ROOT, entry.name, 'SKILL.md');
      if (fs.existsSync(skillPath)) {
        results.push({ name: entry.name, content: fs.readFileSync(skillPath, 'utf-8') });
      }
    }
    return results;
  }

  // #594 — Discoverability: every SKILL.md.tmpl description contains "gstack"
  test('every SKILL.md.tmpl description contains "gstack"', () => {
    for (const skill of ALL_SKILLS) {
      const tmplPath = skill.dir === '.' ? path.join(ROOT, 'SKILL.md.tmpl') : path.join(ROOT, skill.dir, 'SKILL.md.tmpl');
      const content = fs.readFileSync(tmplPath, 'utf-8');
      const desc = extractDescription(content);
      expect(desc.toLowerCase()).toContain('gstack');
    }
  });

  // #594 — Discoverability: first line of each description is under 120 chars
  test('every SKILL.md.tmpl description first line is under 120 chars', () => {
    for (const skill of ALL_SKILLS) {
      const tmplPath = skill.dir === '.' ? path.join(ROOT, 'SKILL.md.tmpl') : path.join(ROOT, skill.dir, 'SKILL.md.tmpl');
      const content = fs.readFileSync(tmplPath, 'utf-8');
      const desc = extractDescription(content);
      const firstLine = desc.split('\n')[0];
      expect(firstLine.length).toBeLessThanOrEqual(120);
    }
  });

  // #573 — Feature signals: ship delegates Step 12 details to runtime guidance
  test('ship version-bump runtime preserves feature signal detection', () => {
    const skill = fs.readFileSync(path.join(ROOT, 'ship', 'SKILL.md'), 'utf-8');
    const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-version-bump.md'), 'utf-8');
    expect(skill).toContain('gstack-skill-guidance -x ship-version-bump');
    expect(runtime).toContain('Check for feature signals');
    expect(runtime).toContain('new route/page files');
    expect(runtime).toContain('branch name starting with `feat/`');
    expect(runtime).toContain('500+ lines changed');
  });

  // #510 — Context warnings: no SKILL.md contains "running low on context"
  test('no generated SKILL.md contains "running low on context"', () => {
    const skills = getAllSkillMds();
    for (const { name, content } of skills) {
      expect(content).not.toContain('running low on context');
    }
  });

  // #510 — Context warnings: plan-eng-review has explicit anti-warning
  test('plan-eng-review contains "Do not preemptively warn"', () => {
    const content = [
      fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8'),
      readRepoFile('runtime', 'plan-eng-pre-review.md'),
    ].join('\n');
    expect(content).toContain('Do not preemptively warn');
  });

  // #474 — Safety Net: no SKILL.md uses find with -delete
  test('no generated SKILL.md contains find with -delete flag', () => {
    const skills = getAllSkillMds();
    for (const { name, content } of skills) {
      // Match find commands that use -delete (but not prose mentioning the word "delete")
      const lines = content.split('\n');
      for (const line of lines) {
        if (line.includes('find ') && line.includes('-delete')) {
          throw new Error(`${name}/SKILL.md contains find with -delete: ${line.trim()}`);
        }
      }
    }
  });

  // #467 — Telemetry: preamble JSONL writes are gated by telemetry setting
  test('preamble JSONL writes are inside telemetry conditional', () => {
    const preamble = fs.readFileSync(path.join(ROOT, 'scripts/resolvers/preamble.ts'), 'utf-8');
    // Find all skill-usage.jsonl write lines
    const lines = preamble.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('skill-usage.jsonl') && lines[i].includes('>>')) {
        // Look backwards for a telemetry conditional within 5 lines
        let foundConditional = false;
        for (let j = i - 1; j >= Math.max(0, i - 5); j--) {
          if (lines[j].includes('_TEL') && lines[j].includes('off')) {
            foundConditional = true;
            break;
          }
        }
        expect(foundConditional).toBe(true);
      }
    }
  });
});

describe('codex commands must not use inline $(git rev-parse --show-toplevel) for cwd', () => {
  // Regression test: inline $(git rev-parse --show-toplevel) in codex exec -C
  // or codex review without cd evaluates in whatever cwd the background shell
  // inherits, which may be a different project in Conductor workspaces.
  // The fix is to resolve _REPO_ROOT eagerly at the top of each bash block.

  // Scan all source files that could contain codex commands
  // Use Bun.Glob to avoid ELOOP from .claude/skills/gstack symlink back to ROOT
  const tmplGlob = new Bun.Glob('**/*.tmpl');
  const sourceFiles = [
    ...Array.from(tmplGlob.scanSync({ cwd: ROOT, followSymlinks: false })),
    ...fs.readdirSync(path.join(ROOT, 'scripts/resolvers'))
      .filter(f => f.endsWith('.ts'))
      .map(f => `scripts/resolvers/${f}`),
    'scripts/gen-skill-docs.ts',
  ];

  test('no codex exec command uses inline $(git rev-parse --show-toplevel) in -C flag', () => {
    const violations: string[] = [];
    for (const rel of sourceFiles) {
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) continue;
      const content = fs.readFileSync(abs, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('codex exec') && line.includes('-C') && line.includes('$(git rev-parse --show-toplevel)')) {
          violations.push(`${rel}:${i + 1}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test('no generated SKILL.md has codex exec with inline $(git rev-parse --show-toplevel) in -C flag', () => {
    const violations: string[] = [];
    const skillMdGlob = new Bun.Glob('**/SKILL.md');
    const skillMdFiles = Array.from(skillMdGlob.scanSync({ cwd: ROOT, followSymlinks: false }));
    for (const rel of skillMdFiles) {
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) continue;
      const content = fs.readFileSync(abs, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('codex exec') && line.includes('-C') && line.includes('$(git rev-parse --show-toplevel)')) {
          violations.push(`${rel}:${i + 1}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test('codex review commands must be preceded by cd "$_REPO_ROOT" (no -C support)', () => {
    // codex review does not support -C, so the pattern must be:
    //   _REPO_ROOT=$(git rev-parse --show-toplevel) || { ... }
    //   cd "$_REPO_ROOT"
    //   codex review ...
    // NOT: codex review ... with inline $(git rev-parse --show-toplevel)
    const allFiles = [
      ...Array.from(tmplGlob.scanSync({ cwd: ROOT, followSymlinks: false })),
      ...Array.from(new Bun.Glob('**/SKILL.md').scanSync({ cwd: ROOT, followSymlinks: false })),
      ...fs.readdirSync(path.join(ROOT, 'scripts/resolvers'))
        .filter(f => f.endsWith('.ts'))
        .map(f => `scripts/resolvers/${f}`),
      'scripts/gen-skill-docs.ts',
    ];
    const violations: string[] = [];
    for (const rel of allFiles) {
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) continue;
      const content = fs.readFileSync(abs, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Skip non-executable lines (markdown table cells, prose references)
        if (line.includes('|') && line.includes('`/codex review`')) continue;
        if (line.includes('`codex review`')) continue;
        // Check for codex review with inline $(git rev-parse)
        if (line.includes('codex review') && line.includes('$(git rev-parse --show-toplevel)')) {
          violations.push(`${rel}:${i + 1} — inline git rev-parse in codex review`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

// ─── Learnings + Confidence Resolver Tests ─────────────────────

describe('LEARNINGS_SEARCH resolver', () => {
  const SEARCH_SKILLS = ['review', 'ship', 'plan-eng-review', 'investigate', 'office-hours', 'plan-ceo-review'];

  for (const skill of SEARCH_SKILLS) {
    test(`${skill} generated SKILL.md contains learnings search`, () => {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      expect(content).toContain('Prior Learnings');
      expect(content).toContain('gstack-skill-learnings search');
    });
  }

  test('learnings search helper includes cross-project config check', () => {
    const helper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-learnings'), 'utf-8');
    expect(helper).toContain('cross_project_learnings');
    expect(helper).toContain('--cross-project');
  });

  test('learnings search helper includes AskUserQuestion for first-time cross-project opt-in', () => {
    const helper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-learnings'), 'utf-8');
    expect(helper).toContain('Enable cross-project learnings');
    expect(helper).toContain('project-scoped only');
  });

  test('learnings search helper mentions prior learning applied display format', () => {
    const helper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-learnings'), 'utf-8');
    expect(helper).toContain('Prior learning applied');
  });
});

describe('LEARNINGS_LOG resolver', () => {
  const LOG_SKILLS = ['review', 'retro', 'investigate'];

  for (const skill of LOG_SKILLS) {
    test(`${skill} generated SKILL.md contains learnings log`, () => {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      expect(content).toContain('Capture Learnings');
      expect(content).toContain('gstack-skill-learnings log');
    });
  }

  test('learnings log helper documents all type values', () => {
    const content = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-learnings'), 'utf-8');
    for (const type of ['pattern', 'pitfall', 'preference', 'architecture', 'tool']) {
      expect(content).toContain(type);
    }
  });

  test('learnings log helper documents all source values', () => {
    const content = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-learnings'), 'utf-8');
    for (const source of ['observed', 'user-stated', 'inferred', 'cross-model']) {
      expect(content).toContain(source);
    }
  });

  test('learnings log helper includes files field for staleness detection', () => {
    const content = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-learnings'), 'utf-8');
    expect(content).toContain('"files"');
    expect(content).toContain('staleness detection');
  });
});

describe('CONFIDENCE_CALIBRATION resolver', () => {
  const CONFIDENCE_SKILLS = ['review', 'ship', 'cso'];
  const reviewRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'review-confidence-calibration.md'), 'utf-8');
  const shipPrelandingRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'ship-prelanding-review.md'), 'utf-8');
  const csoReportRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'cso-report-save.md'), 'utf-8');

  for (const skill of CONFIDENCE_SKILLS) {
    test(`${skill} generated SKILL.md contains confidence calibration`, () => {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      if (skill === 'review') {
        expect(content).toContain('Confidence Calibration');
        expect(content).toContain('review-confidence-calibration');
        expect(reviewRuntime).toContain('confidence score');
      } else if (skill === 'ship') {
        expect(content).toContain('ship-prelanding-review');
        expect(shipPrelandingRuntime).toContain('Confidence Calibration');
        expect(shipPrelandingRuntime).toContain('review-confidence-calibration');
        expect(reviewRuntime).toContain('confidence score');
      } else {
        expect(content).toContain('cso-report-save');
        expect(csoReportRuntime).toContain('Confidence Calibration');
        expect(csoReportRuntime).toContain('confidence score');
      }
    });
  }

  test('plan-eng-review delegates confidence calibration through its runtime section', () => {
    const skill = fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8');
    const runtime = fs.readFileSync(path.join(ROOT, 'runtime', 'plan-eng-review-sections.md'), 'utf-8');
    expect(skill).toContain('gstack-skill-guidance -x plan-eng-review-sections');
    expect(runtime).toContain('Confidence Calibration');
    expect(runtime).toContain('confidence score');
  });

  test('confidence calibration includes scoring rubric with all tiers', () => {
    const content = reviewRuntime;
    expect(content).toContain('9-10');
    expect(content).toContain('7-8');
    expect(content).toContain('5-6');
    expect(content).toContain('3-4');
    expect(content).toContain('1-2');
  });

  test('confidence calibration includes display rules', () => {
    const content = reviewRuntime;
    expect(content).toContain('Show normally');
    expect(content).toContain('Suppress from main report');
  });

  test('confidence calibration includes finding format example', () => {
    const content = reviewRuntime;
    expect(content).toContain('[P1] (confidence:');
    expect(content).toContain('SQL injection');
  });

  test('confidence calibration includes calibration learning feedback loop', () => {
    const content = reviewRuntime;
    expect(content).toContain('calibration event');
    expect(content).toContain('Log the corrected pattern');
  });

  test('skills without confidence calibration do NOT contain it', () => {
    // office-hours and retro do NOT use confidence calibration
    for (const skill of ['office-hours', 'retro']) {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      expect(content).not.toContain('## Confidence Calibration');
    }
  });
});

describe('DESIGN_HTML runtime sections', () => {
  const content = readSkill('design-html');
  const tmpl = readTemplate('design-html');
  const inputRuntime = readRepoFile('runtime', 'design-html-input-routing.md');
  const implementationRuntime = readRepoFile('runtime', 'design-html-implementation-contract.md');
  const pretextRuntime = readRepoFile('runtime', 'design-html-pretext-api.md');
  const previewRuntime = readRepoFile('runtime', 'design-html-preview-finalization.md');

  test('design-html delegates input, implementation, Pretext, and finalization contracts to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x design-html-input-routing',
      'DESIGN_HTML_INPUT_ROUTING_ERROR',
      'gstack-skill-guidance -x design-html-implementation-contract',
      'DESIGN_HTML_IMPLEMENTATION_CONTRACT_ERROR',
      'gstack-skill-guidance -x design-html-pretext-api',
      'DESIGN_HTML_PRETEXT_API_ERROR',
      'gstack-skill-guidance -x design-html-preview-finalization',
      'DESIGN_HTML_PREVIEW_FINALIZATION_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{DESIGN_HTML_INPUT_ROUTING}}',
      '{{DESIGN_HTML_IMPLEMENTATION_CONTRACT}}',
      '{{DESIGN_HTML_PRETEXT_API}}',
      '{{DESIGN_HTML_PREVIEW_FINALIZATION}}',
    ]);
  });

  test('design-html delegates Pretext API contract to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x design-html-pretext-api',
      'DESIGN_HTML_PRETEXT_API_ERROR',
    ]);
    expect(tmpl).toContain('{{DESIGN_HTML_PRETEXT_API}}');
  });

  test('design-html Pretext runtime preserves wiring patterns and API reference', () => {
    expectContainsAll(pretextRuntime, [
      'Pretext Wiring Patterns',
      'Pattern 1: Basic height computation',
      'Pattern 2: Shrinkwrap / tight-fit containers',
      'Pattern 3: Text around obstacles',
      'Pattern 4: Full line-by-line rendering',
      'PRETEXT API CHEATSHEET',
      'prepare(text, font)',
      'layout(prepared, maxWidth, lineHeight)',
      'prepareWithSegments(text, font)',
      'layoutWithLines',
      'walkLineRanges',
      'layoutNextLine',
      'clearCache',
      'setLocale',
    ]);
  });

  test('design-html input routing runtime preserves context detection and mode routing', () => {
    expectContainsAll(inputRuntime, [
      'Step 0: Input Detection',
      'gstack-slug',
      'CEO_PLAN',
      'APPROVED',
      'VARIANTS',
      'FINALIZED',
      'DESIGN_MD',
      'Case A: approved.json exists',
      'Case B: plan or variants exist',
      'Case C: nothing found',
      'Evolve',
      'Start fresh',
      'Context summary',
    ]);
  });

  test('design-html implementation runtime preserves analysis, framework, output, and blacklist contracts', () => {
    expectContainsAll(implementationRuntime, [
      'Step 1: Design Analysis',
      '$D prompt --image',
      'plan-driven',
      'freeform',
      'Implementation spec',
      'Step 2: Smart Pretext API Routing',
      'prepareWithSegments()',
      'layoutNextLine()',
      'Step 2.5: Framework Detection',
      'react',
      'TypeScript',
      'Step 3: Generate Pretext-Native HTML',
      'VENDOR_MISSING',
      '@chenglou/pretext',
      'finalized.html',
      'contenteditable',
      'ResizeObserver',
      'Never include these AI slop defaults',
      'Cookie-cutter hero sections',
    ]);
  });

  test('design-html preview runtime preserves live server, refinement, metadata, and important rules', () => {
    expectContainsAll(previewRuntime, [
      'Step 3.5: Live Reload Server',
      'python3 -m http.server',
      'SERVER: http://localhost',
      'Step 4: Preview + Refinement Loop',
      'gstack-verify-mobile.png',
      'surgical',
      'Maximum 10 iterations',
      'Step 5: Save & Next Steps',
      'DESIGN.md',
      'finalized.json',
      'source_mockup',
      'pretext_tier',
      'Important Rules',
      'One page per invocation',
    ]);
  });
});

describe('DESIGN_SHOTGUN runtime sections', () => {
  const content = readSkill('design-shotgun');
  const tmpl = readTemplate('design-shotgun');
  const intakeRuntime = readRepoFile('runtime', 'design-shotgun-intake.md');
  const generateRuntime = readRepoFile('runtime', 'design-shotgun-generate-variants.md');
  const feedbackLoop = readRepoFile('runtime', 'design-shotgun-feedback-loop.md');

  test('design-shotgun delegates intake, variant generation, and feedback loop to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x design-shotgun-intake',
      'DESIGN_SHOTGUN_INTAKE_ERROR',
      'gstack-skill-guidance -x design-shotgun-generate-variants',
      'DESIGN_SHOTGUN_GENERATE_VARIANTS_ERROR',
      'Step 4: Comparison Board + Feedback Loop',
      'gstack-skill-guidance -x design-shotgun-feedback-loop',
      'DESIGN_SHOTGUN_FEEDBACK_LOOP_ERROR',
    ]);
    expectContainsAll(tmpl, ['{{DESIGN_SHOTGUN_INTAKE}}', '{{DESIGN_SHOTGUN_GENERATE_VARIANTS}}', '{{DESIGN_SHOTGUN_LOOP}}']);
    expect(tmpl).not.toContain('PREVIOUS_SESSIONS_FOUND');
  });

  test('design-shotgun intake runtime preserves session, context, and taste contracts', () => {
    expectContainsAll(intakeRuntime, [
      'PREVIOUS_SESSIONS_FOUND',
      'NO_PREVIOUS_SESSIONS',
      'approved.json',
      'Revisit',
      'New exploration',
      '$_DESIGN_BRIEF',
      'Standalone runs need five dimensions',
      'DESIGN.md',
      'NO_LOCAL_SITE',
      '$D evolve',
      'Default to 3 variants',
      'two rounds',
      'design-consultation-taste-profile',
      'gstack-taste-update approved',
      'gstack-taste-update rejected',
      'All artifacts go under',
    ]);
    expect(intakeRuntime).not.toContain('{{SKILL_ROOT}}');
  });

  test('design-shotgun variant generation runtime preserves generation contracts', () => {
    expectContainsAll(generateRuntime, [
      'Step 3: Generate Variants',
      'Step 3a: Concept Generation',
      'descriptive kebab-case',
      'Anti-convergence directive',
      'Step 3b: Concept Confirmation',
      'AskUserQuestion',
      'Max 2 rounds',
      'Step 3c: Parallel Generation',
      'Launch N Agent subagents',
      '$D path propagation',
      'Output: /tmp/variant-{letter}.png',
      'Quality check',
      'VARIANT_{letter}_DONE',
      'evolve --screenshot',
      '/tmp/ then cp',
      'Step 3d: Results',
      'Parallel generation failed',
      '_IMAGES',
      '$D compare --images',
    ]);
    expect(generateRuntime).not.toContain('{{BIN_DIR}}');
    expect(generateRuntime).not.toContain('{{SKILL_ROOT}}');
  });

  test('design-shotgun feedback loop runtime preserves board and regeneration contracts', () => {
    expectContainsAll(feedbackLoop, [
      '$D compare',
      'SERVE_STARTED: port=XXXXX',
      'AskUserQuestion with board URL',
      'feedback.json',
      'feedback-pending.json',
      'regenerateAction',
      'remixSpec',
      '/api/reload',
      'approved.json',
    ]);
    expect(feedbackLoop).not.toContain('{{BIN_DIR}}');
    expect(feedbackLoop).not.toContain('{{SKILL_ROOT}}');
  });
});

describe('AUTOPLAN runtime sections', () => {
  const content = readSkill('autoplan');
  const tmpl = readTemplate('autoplan');
  const intakePreflight = readRepoFile('runtime', 'autoplan-intake-preflight.md');
  const reviewPhases = readRepoFile('runtime', 'autoplan-review-phases.md');
  const finalGate = readRepoFile('runtime', 'autoplan-final-gate.md');

  test('autoplan delegates intake/preflight, review phases, and final gate to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x autoplan-intake-preflight',
      'AUTOPLAN_INTAKE_PREFLIGHT_ERROR',
      'gstack-skill-guidance -x autoplan-review-phases',
      'AUTOPLAN_REVIEW_PHASES_ERROR',
      'gstack-skill-guidance -x autoplan-final-gate',
      'AUTOPLAN_FINAL_GATE_ERROR',
    ]);
    expectContainsAll(tmpl, [
      '{{AUTOPLAN_INTAKE_PREFLIGHT}}',
      '{{AUTOPLAN_REVIEW_PHASES}}',
      '{{AUTOPLAN_FINAL_GATE}}',
    ]);
  });

  test('autoplan intake/preflight runtime preserves restore, scope, loading, and Codex contracts', () => {
    expectContainsAll(intakePreflight, [
      'Phase 0: Intake + Restore Point',
      '# /autoplan Restore Point',
      'Original Plan State',
      '/autoplan restore point',
      'CLAUDE.md',
      'TODOS.md',
      'UI scope',
      'DX scope',
      'plan-ceo-review/SKILL.md',
      'plan-design-review/SKILL.md',
      'plan-eng-review/SKILL.md',
      'plan-devex-review/SKILL.md',
      'Section skip list',
      'Phase 0.5: Codex Auth + Version Preflight',
      'gstack-codex-probe',
      '_gstack_codex_auth_probe',
      '_CODEX_AVAILABLE=false',
      'codex-unavailable',
      'degradation matrix',
    ]);
  });

  test('autoplan review-phases runtime preserves phase sequence and outputs', () => {
    expectContainsAll(reviewPhases, [
      'Phase 1: CEO Review',
      'Phase 2: Design Review',
      'Phase 3: Eng Review',
      'Phase 3.5: DX Review',
      'CEO DUAL VOICES',
      'CLAUDE SUBAGENT',
      'CODEX SAYS',
      'Architecture ASCII diagram',
      'Test plan artifact',
      'Developer journey map',
      'DX Scorecard',
      'TASTE DECISION',
      'USER CHALLENGE',
    ]);
  });

  test('autoplan generated skill keeps final-gate runtime contract available', () => {
    expectContainsAll(finalGate, [
      'Pre-Gate Verification',
      'Phase 4: Final Approval Gate',
      'User Challenges',
      'Completion: Write Review Logs',
      'autoplan-voices',
    ]);
  });
});

describe('INVESTIGATE runtime section', () => {
  const content = readSkill('investigate');
  const tmpl = readTemplate('investigate');
  const runtime = readRepoFile('runtime', 'investigate-workflow.md');

  test('investigate delegates detailed debugging workflow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x investigate-workflow',
      'INVESTIGATE_WORKFLOW_ERROR',
      'Root Cause',
      'Pattern Analysis',
      'Hypothesis',
      'DEBUG REPORT',
      '3-strike',
      'BLOCKED',
    ]);
    expectContainsAll(tmpl, [
      '{{BIN_DIR}}/gstack-skill-guidance -x investigate-workflow',
    ]);
  });

  test('investigate runtime preserves root-cause debugging contract', () => {
    expectContainsAll(runtime, [
      'Investigate Workflow',
      'Iron Law',
      'Root Cause Investigation',
      'Root cause hypothesis',
      'Scope Lock',
      'Pattern Analysis',
      'Hypothesis Testing',
      '3-strike rule',
      'Fix the root cause, not the symptom',
      'regression test',
      'DEBUG REPORT',
      'DONE_WITH_CONCERNS',
      'BLOCKED',
      'gstack-learnings-log',
    ]);
  });
});

describe('RETRO runtime sections', () => {
  const content = readSkill('retro');
  const tmpl = readTemplate('retro');
  const repoRuntime = readRepoFile('runtime', 'retro-repo-mode.md');

  test('retro delegates standard repo workflow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x retro-repo-mode',
      'RETRO_REPO_MODE_ERROR',
      'Capture Learnings',
    ]);
    expect(tmpl).toContain('{{RETRO_REPO_MODE}}');
  });

  test('retro repo runtime preserves data gathering, metrics, and narrative outputs', () => {
    expectContainsAll(repoRuntime, [
      'Step 1: Gather Raw Data',
      'Step 2: Compute Metrics',
      'Team Member Analysis',
      'Save Retro History',
      'Engineering Retro: [date range]',
      'Summary Table',
      'Test Health',
      'Your Week',
      'Team Breakdown',
      'Top 3 Team Wins',
      '3 Habits for Next Week',
    ]);
  });
});

describe('CSO runtime sections', () => {
  const content = readSkill('cso');
  const tmpl = readTemplate('cso');
  const infraRuntime = readRepoFile('runtime', 'cso-infra-supply-chain.md');
  const aiSkillRuntime = readRepoFile('runtime', 'cso-ai-skill-supply-chain.md');
  const fpRuntime = readRepoFile('runtime', 'cso-false-positive-verification.md');
  const owaspRuntime = readRepoFile('runtime', 'cso-owasp-stride-data.md');
  const reportRuntime = readRepoFile('runtime', 'cso-report-save.md');

  test('cso delegates false-positive filtering to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x cso-infra-supply-chain',
      'CSO_INFRA_SUPPLY_CHAIN_ERROR',
      'gstack-skill-guidance -x cso-ai-skill-supply-chain',
      'CSO_AI_SKILL_SUPPLY_CHAIN_ERROR',
      'gstack-skill-guidance -x cso-owasp-stride-data',
      'CSO_OWASP_STRIDE_DATA_ERROR',
      'gstack-skill-guidance -x cso-false-positive-verification',
      'CSO_FALSE_POSITIVE_VERIFICATION_ERROR',
      'gstack-skill-guidance -x cso-report-save',
      'CSO_REPORT_SAVE_ERROR',
    ]);
    expect(tmpl).toContain('{{CSO_INFRA_SUPPLY_CHAIN}}');
    expect(tmpl).toContain('{{CSO_AI_SKILL_SUPPLY_CHAIN}}');
    expect(tmpl).toContain('{{CSO_OWASP_STRIDE_DATA}}');
    expect(tmpl).toContain('{{CSO_FALSE_POSITIVE_VERIFICATION}}');
    expect(tmpl).toContain('{{CSO_REPORT_SAVE}}');
  });

  test('cso infra/supply-chain runtime preserves Phase 2-6 audit workflow', () => {
    expectContainsAll(infraRuntime, [
      'Phase 2: Secrets Archaeology',
      'AKIA',
      'sk-',
      'git ls-files',
      'Phase 3: Dependency Supply Chain',
      'install scripts',
      'lockfile',
      'Phase 4: CI/CD Pipeline Security',
      'pull_request_target',
      'CODEOWNERS',
      'Phase 5: Infrastructure Shadow Surface',
      'Dockerfiles',
      'Terraform',
      'Kubernetes',
      'Phase 6: Webhook And Integration Audit',
      'signature verification',
      'NODE_TLS_REJECT_UNAUTHORIZED',
      'OAuth scope',
    ]);
  });

  test('cso LLM/skill runtime preserves Phase 7-8 audit workflow', () => {
    expectContainsAll(aiSkillRuntime, [
      'Phase 7: LLM And AI Security',
      'Prompt injection vectors',
      'Unsanitized LLM output',
      'Tool/function calling without validation',
      'RAG poisoning',
      'Cost/resource attacks',
      'Phase 8: Skill Supply Chain',
      'repo-local',
      'global skills',
      'AskUserQuestion',
      'credential exfiltration',
      'gstack\'s own skills are trusted',
    ]);
  });

  test('cso OWASP/STRIDE runtime preserves threat-model checklist', () => {
    expectContainsAll(owaspRuntime, [
      'Phase 9: OWASP Top 10 Assessment',
      'A01: Broken Access Control',
      'A02: Cryptographic Failures',
      'A03: Injection',
      'A04: Insecure Design',
      'A05: Security Misconfiguration',
      'A06: Vulnerable and Outdated Components',
      'A07: Identification and Authentication Failures',
      'A08: Software and Data Integrity Failures',
      'A09: Security Logging and Monitoring Failures',
      'A10: Server-Side Request Forgery',
      'Phase 10: STRIDE Threat Model',
      'Spoofing',
      'Tampering',
      'Repudiation',
      'Information Disclosure',
      'Denial of Service',
      'Elevation of Privilege',
      'Phase 11: Data Classification',
      'RESTRICTED',
      'CONFIDENTIAL',
      'INTERNAL',
      'PUBLIC',
    ]);
  });

  test('cso false-positive runtime preserves hard exclusions and exceptions', () => {
    expectContainsAll(fpRuntime, [
      '8/10 confidence gate',
      '2/10 confidence gate',
      'Hard exclusions',
      'LLM cost/spend amplification',
      'pull_request_target',
      'Unpinned third-party actions',
      'SKILL.md files are NOT documentation',
      'Dependency CVEs with CVSS < 4.0',
      'Skill files that are part of gstack itself',
    ]);
  });

  test('cso false-positive runtime preserves verification workflow', () => {
    expectContainsAll(fpRuntime, [
      'Active Verification',
      'Trace handler code',
      'mark VERIFIED',
      'Variant Analysis',
      'Parallel Finding Verification',
      'Below 8 = explain why',
      'Self-verified',
    ]);
  });

  test('cso report runtime preserves findings, trend, remediation, and save contract', () => {
    expectContainsAll(reportRuntime, [
      'CSO Report And Save Workflow',
      'SECURITY FINDINGS',
      'Exploit scenario',
      'Confidence Calibration',
      'incident response playbook',
      'SECURITY POSTURE TREND',
      'fingerprint = sha256',
      '.gitleaks.toml',
      'Remediation Roadmap',
      '.gstack/security-reports/{date}-{HHMMSS}.json',
      'supply_chain_summary',
      'filter_stats',
      'tools_skipped',
    ]);
  });
});

describe('LAND_DEPLOY runtime sections', () => {
  const content = readSkill('land-and-deploy');
  const tmpl = readTemplate('land-and-deploy');
  const versionDriftRuntime = readRepoFile('runtime', 'land-deploy-version-drift.md');
  const mergeRuntime = readRepoFile('runtime', 'land-deploy-merge.md');
  const executionRuntime = readRepoFile('runtime', 'land-deploy-execution.md');

  test('land-and-deploy delegates version drift, merge, and post-merge execution to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x land-deploy-version-drift',
      'LAND_DEPLOY_VERSION_DRIFT_ERROR',
      'gstack-skill-guidance -x land-deploy-merge',
      'LAND_DEPLOY_MERGE_ERROR',
      'gstack-skill-guidance -x land-deploy-execution',
      'LAND_DEPLOY_EXECUTION_ERROR',
      'Step 3.4: VERSION drift detection',
      'Step 4: Merge the PR',
      'Step 5-9: Deploy execution, canary, revert, and report',
    ]);
    expect(tmpl).toContain('{{LAND_DEPLOY_VERSION_DRIFT}}');
    expect(tmpl).toContain('{{LAND_DEPLOY_MERGE}}');
    expect(tmpl).toContain('{{LAND_DEPLOY_EXECUTION}}');
  });

  test('land-deploy version drift runtime preserves queue drift stop contract', () => {
    expectContainsAll(versionDriftRuntime, [
      'Step 3.4: VERSION drift detection',
      'BRANCH_VERSION',
      'BASE_VERSION',
      'gstack-next-version',
      '--bump patch',
      'OFFLINE',
      'VERSION drift check unavailable',
      'VERSION drift detected',
      'Rerun /ship',
      'ALREADY_BUMPED',
      'Exit non-zero',
      'Do NOT auto-bump',
    ]);
  });

  test('land-deploy merge runtime preserves merge queue and auto-deploy contract', () => {
    expectContainsAll(mergeRuntime, [
      'Step 4: Merge the PR',
      'gh pr merge --auto --delete-branch',
      'MERGE_PATH=auto',
      'gh pr merge --squash --delete-branch',
      'permission',
      'Merge queue detection',
      'gh pr view --json state -q .state',
      'Poll every 30 seconds',
      'MERGED',
      'OPEN',
      'gh run list --branch <base>',
      'merge commit SHA',
      'deploy workflow',
      'deploy report',
    ]);
  });

  test('land-deploy execution runtime preserves deploy, canary, revert, and report contracts', () => {
    expectContainsAll(executionRuntime, [
      'Step 5: Deploy strategy detection',
      'DEPLOY_WORKFLOW',
      'Staging-first option',
      'Step 6: Wait for deploy',
      'Strategy A: GitHub Actions workflow',
      'Strategy B: Platform CLI',
      'Step 7: Canary verification',
      'Full canary sequence',
      'Step 8: Revert',
      'gh pr create --title',
      'Step 9: Deploy report',
      'LAND & DEPLOY REPORT',
      'DEPLOYED AND VERIFIED',
    ]);
  });
});

describe('SETUP_DEPLOY runtime sections', () => {
  const content = readSkill('setup-deploy');
  const tmpl = readTemplate('setup-deploy');
  const runtime = readRepoFile('runtime', 'setup-deploy-platform-config.md');

  test('setup-deploy delegates platform config workflow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x setup-deploy-platform-config',
      'SETUP_DEPLOY_PLATFORM_CONFIG_ERROR',
    ]);
    expect(tmpl).toContain('setup-deploy-platform-config');
  });

  test('setup-deploy runtime preserves platform, write, verify, and summary contracts', () => {
    expectContainsAll(runtime, [
      'Setup Deploy Platform Config',
      'Step 1: Existing config',
      'grep -A 20 "## Deploy Configuration"',
      'Step 2: Detect platform',
      'gstack-deploy-detect',
      'Fly.io',
      'grep -m1 "^app" fly.toml',
      'https://{app}.fly.dev',
      'Render',
      'RENDER_API_KEY',
      'Vercel',
      'Netlify',
      'GitHub Actions only',
      'Custom / manual',
      'AskUserQuestion',
      '## Deploy Configuration (configured by /setup-deploy)',
      'curl -sf "{health-check-url}"',
      '{deploy-status-command}',
      'DEPLOY CONFIGURATION - COMPLETE',
      '/land-and-deploy will use these settings automatically',
      'Important Rules',
    ]);
  });
});

describe('OPEN_GSTACK_BROWSER runtime sections', () => {
  const content = readSkill('open-gstack-browser');
  const tmpl = readTemplate('open-gstack-browser');
  const runtime = readRepoFile('runtime', 'open-gstack-browser-user-guide.md');

  test('open-gstack-browser delegates user guide, demo, and next actions to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x open-gstack-browser-user-guide',
      'OPEN_GSTACK_BROWSER_USER_GUIDE_ERROR',
      'Steps 3-6: User guidance, demo, sidebar chat, and next actions',
    ]);
    expect(tmpl).toContain('{{OPEN_GSTACK_BROWSER_USER_GUIDE}}');
  });

  test('open-gstack-browser user guide preserves side panel, fallback, demo, and chat contracts', () => {
    expectContainsAll(runtime, [
      'Open GStack Browser User Guide',
      'Step 3: Guide the user to the Side Panel',
      'AskUserQuestion D1',
      'puzzle piece -> gstack browse -> pin -> gstack icon',
      'port **34567**',
      'chrome://extensions',
      'Load unpacked',
      '{EXTENSION_PATH}',
      '$B status',
      '$B focus',
      'Step 4: Demo',
      '$B goto https://news.ycombinator.com',
      '$B snapshot -i',
      'Step 5: Sidebar chat',
      'up to 5 minutes',
      'Step 6: What\'s next',
      '/qa',
      '/design-review',
      '/benchmark',
      '$B disconnect',
    ]);
  });
});

describe('SETUP_GBRAIN runtime sections', () => {
  const content = readSkill('setup-gbrain');
  const tmpl = readTemplate('setup-gbrain');
  const flowRuntime = readRepoFile('runtime', 'setup-gbrain-flow-controls.md');
  const localInitRuntime = readRepoFile('runtime', 'setup-gbrain-local-init.md');
  const mcpRuntime = readRepoFile('runtime', 'setup-gbrain-mcp-registration.md');
  const syncRuntime = readRepoFile('runtime', 'setup-gbrain-sync-ingest.md');

  test('setup-gbrain delegates artifacts sync and transcript ingest to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x setup-gbrain-flow-controls',
      'SETUP_GBRAIN_FLOW_CONTROLS_ERROR',
      'gstack-skill-guidance -x setup-gbrain-local-init',
      'SETUP_GBRAIN_LOCAL_INIT_ERROR',
      'gstack-skill-guidance -x setup-gbrain-mcp-registration',
      'SETUP_GBRAIN_MCP_REGISTRATION_ERROR',
      'gstack-skill-guidance -x setup-gbrain-sync-ingest',
      'SETUP_GBRAIN_SYNC_INGEST_ERROR',
      'Step 5a: Register gbrain as Claude Code MCP',
      'Step 7-7.5: Artifacts sync and transcript ingest',
    ]);
    expect(tmpl).toContain('{{SETUP_GBRAIN_FLOW_CONTROLS}}');
    expect(tmpl).toContain('{{SETUP_GBRAIN_LOCAL_INIT}}');
    expect(tmpl).toContain('{{SETUP_GBRAIN_MCP_REGISTRATION}}');
    expect(tmpl).toContain('{{SETUP_GBRAIN_SYNC_INGEST}}');
  });

  test('setup-gbrain flow controls runtime preserves shortcuts, path choice, repo policy, telemetry, and safety', () => {
    expectContainsAll(flowRuntime, [
      'Setup GBrain Flow Controls',
      '/setup-gbrain --repo',
      '/setup-gbrain --switch',
      '/setup-gbrain --resume-provision <ref>',
      '/setup-gbrain --cleanup-orphans',
      'Where should your brain live?',
      'Supabase existing URL',
      'Supabase auto-provision',
      'PGLite local',
      'Remote gbrain MCP',
      'Do NOT silently pick; ask',
      'current_tier=$({{BIN_DIR}}/gstack-gbrain-repo-policy get)',
      'read-write',
      'read-only',
      'skip-for-now',
      'gbrain import "$(pwd)" --no-embed',
      'gbrain embed --stale &',
      'repo-flip-only',
      'SUPABASE_ACCESS_TOKEN',
      'postgresql://',
      'mkdir ~/.gstack/.setup-gbrain.lock.d',
      'CLAUDE.md is the audit trail',
    ]);
  });

  test('setup-gbrain local init runtime preserves existing URL, manual, PGLite, switch, and doctor contracts', () => {
    expectContainsAll(localInitRuntime, [
      'Setup GBrain Local Init',
      'Path 1 (Supabase, existing URL)',
      'read_secret_to_env GBRAIN_POOLER_URL',
      'gstack-gbrain-supabase-verify',
      'exit code is 3',
      'GBRAIN_DATABASE_URL="$GBRAIN_POOLER_URL" gbrain init --non-interactive --json',
      'unset GBRAIN_POOLER_URL GBRAIN_DATABASE_URL',
      'Path 2b (Supabase, manual)',
      'Connection Pooler',
      'Path 3 (PGLite local)',
      'gbrain init --pglite --json',
      'Switch',
      'timeout 180s gbrain migrate --to supabase --url "$URL" --json',
      'timeout 180s gbrain migrate --to pglite --json',
      'timeout returns 124',
      'Step 5: Verify gbrain doctor',
      'gbrain doctor --json',
      'ok',
      'warnings',
      'STOP',
    ]);
  });

  test('setup-gbrain MCP registration runtime preserves remote and local registration contracts', () => {
    expectContainsAll(mcpRuntime, [
      'Setup GBrain MCP Registration',
      'which claude',
      'Give Claude Code a typed tool surface',
      'Path 4: Remote MCP',
      'claude mcp add --scope user --transport http',
      'Authorization: Bearer $GBRAIN_MCP_TOKEN',
      'unset GBRAIN_MCP_TOKEN',
      'Token-storage note',
      '~/.claude.json',
      'Paths 1, 2a, 2b, 3',
      'GBRAIN_BIN=$(command -v gbrain)',
      'claude mcp add --scope user gbrain -- "$GBRAIN_BIN" serve',
      'MCP registration skipped',
      'Restart any open Claude Code sessions',
    ]);
  });

  test('setup-gbrain sync runtime preserves artifacts, wireup, and transcript gates', () => {
    expectContainsAll(syncRuntime, [
      'Also sync your gstack artifacts',
      'gstack-artifacts-init',
      'Send this to your brain admin',
      'gstack-gbrain-source-wireup --strict',
      'Transcript & memory ingest gate',
      'gstack-memory-ingest --probe',
      'New (never ingested)',
      'gstack-gbrain-sync --full --no-brain-sync',
      'gstack-transcript-prune',
    ]);
    expect(syncRuntime).toMatch(/current repo\s+only, last 90 days/i);
  });
});

describe('SYNC_GBRAIN runtime sections', () => {
  const content = readSkill('sync-gbrain');
  const tmpl = readTemplate('sync-gbrain');
  const runtime = readRepoFile('runtime', 'sync-gbrain-guidance-block.md');

  test('sync-gbrain delegates CLAUDE.md guidance refresh to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x sync-gbrain-guidance-block',
      'SYNC_GBRAIN_GUIDANCE_BLOCK_ERROR',
      'Step 4: Refresh `## GBrain Search Guidance` block in CLAUDE.md',
    ]);
    expect(tmpl).toContain('sync-gbrain-guidance-block');
  });

  test('sync-gbrain runtime preserves capability, exact block, atomic write, and removal contracts', () => {
    expectContainsAll(runtime, [
      'Capability check',
      'CAPABILITY_OK=1',
      'CAPABILITY_OK=0',
      '## GBrain Search Guidance (configured by /sync-gbrain)',
      'gstack-gbrain-search-guidance:start',
      '.gbrain-source',
      'gbrain code-def',
      'gbrain code-callers',
      'gstack-brain-<user>',
      'gbrain autopilot --install',
      'CLAUDE.md.sync-gbrain.tmp',
      'remove only the start/end-marker region',
      'GBrain Configuration',
      'Do not crash if `CLAUDE.md` is missing or unwritable',
    ]);
  });
});

describe('DEVEX_REVIEW runtime sections', () => {
  const content = readSkill('devex-review');
  const tmpl = readTemplate('devex-review');
  const auditRuntime = readRepoFile('runtime', 'devex-review-audit-workflow.md');

  test('devex-review delegates live-audit workflow to runtime guidance', () => {
    expectContainsAll(content, [
      'gstack-skill-guidance -x devex-review-audit-workflow',
      'DEVEX_REVIEW_AUDIT_WORKFLOW_ERROR',
    ]);
    expect(tmpl).toContain('{{DEVEX_REVIEW_AUDIT_WORKFLOW}}');
    expect(content).not.toContain('Scope Declaration');
    expect(content).not.toContain('Boomerang Baseline');
  });

  test('devex-review audit runtime preserves eight-pass scorecard workflow', () => {
    expectContainsAll(auditRuntime, [
      'Scope, Target Discovery, And Baseline',
      'CLI install friction',
      'AskUserQuestion',
      'gstack-review-read',
      'Step 1: Getting Started Audit',
      'Step 2: API/CLI/SDK Ergonomics Audit',
      'Step 3: Error Message Audit',
      'Step 4: Documentation Audit',
      'Step 5: Upgrade Path Audit',
      'Step 6: Developer Environment Audit',
      'Step 7: Community & Ecosystem Audit',
      'Step 8: DX Measurement Audit',
      'dx-hall-of-fame.md',
      'DX LIVE AUDIT - SCORECARD',
      'Boomerang Comparison',
      'PLAN vs REALITY',
      'live score is more than 2 points below',
      'Review Log, Next Steps, And Formatting',
      'gstack-review-log',
      're-running `/devex-review`',
    ]);
  });
});

describe('gen-skill-docs prefix warning (#620/#578)', () => {
  const { execSync } = require('child_process');

  test('warns about skill_prefix when config has prefix=true', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-prefix-warn-'));
    try {
      // Create a fake ~/.gstack/config.yaml with skill_prefix: true
      const fakeHome = tmpDir;
      const fakeGstack = path.join(fakeHome, '.gstack');
      fs.mkdirSync(fakeGstack, { recursive: true });
      fs.writeFileSync(path.join(fakeGstack, 'config.yaml'), 'skill_prefix: true\n');

      const output = execSync('bun run scripts/gen-skill-docs.ts', {
        cwd: ROOT,
        env: { ...process.env, HOME: fakeHome },
        encoding: 'utf-8',
        timeout: 30000,
      });
      expect(output).toContain('skill_prefix is true');
      expect(output).toContain('gstack-relink');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('no warning when skill_prefix is false or absent', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-prefix-warn-'));
    try {
      const fakeHome = tmpDir;
      const fakeGstack = path.join(fakeHome, '.gstack');
      fs.mkdirSync(fakeGstack, { recursive: true });
      fs.writeFileSync(path.join(fakeGstack, 'config.yaml'), 'skill_prefix: false\n');

      const output = execSync('bun run scripts/gen-skill-docs.ts', {
        cwd: ROOT,
        env: { ...process.env, HOME: fakeHome },
        encoding: 'utf-8',
        timeout: 30000,
      });
      expect(output).not.toContain('skill_prefix is true');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('voice-triggers processing', () => {
  const { extractVoiceTriggers, processVoiceTriggers } = require('../scripts/gen-skill-docs') as {
    extractVoiceTriggers: (content: string) => string[];
    processVoiceTriggers: (content: string) => string;
  };

  test('extractVoiceTriggers parses valid YAML list', () => {
    const content = `---\nname: cso\ndescription: |\n  Security audit.\nvoice-triggers:\n  - "see-so"\n  - "security review"\n---\nBody`;
    const triggers = extractVoiceTriggers(content);
    expect(triggers).toEqual(['see-so', 'security review']);
  });

  test('extractVoiceTriggers returns [] when no field present', () => {
    const content = `---\nname: qa\ndescription: |\n  QA testing.\n---\nBody`;
    expect(extractVoiceTriggers(content)).toEqual([]);
  });

  test('processVoiceTriggers appends voice triggers to description', () => {
    const content = `---\nname: cso\ndescription: |\n  Security audit. (gstack)\nvoice-triggers:\n  - "see-so"\n  - "security review"\n---\nBody`;
    const result = processVoiceTriggers(content);
    expect(result).toContain('Voice triggers (speech-to-text aliases): "see-so", "security review".');
  });

  test('processVoiceTriggers strips voice-triggers field from output', () => {
    const content = `---\nname: cso\ndescription: |\n  Security audit. (gstack)\nvoice-triggers:\n  - "see-so"\n---\nBody`;
    const result = processVoiceTriggers(content);
    expect(result).not.toContain('voice-triggers:');
  });

  test('processVoiceTriggers returns content unchanged when no voice-triggers', () => {
    const content = `---\nname: qa\ndescription: |\n  QA testing.\n---\nBody`;
    expect(processVoiceTriggers(content)).toBe(content);
  });

  test('generated CSO SKILL.md contains voice triggers in description', () => {
    const content = fs.readFileSync(path.join(ROOT, 'cso', 'SKILL.md'), 'utf-8');
    expect(content).toContain('"see-so"');
    expect(content).toContain('Voice triggers (speech-to-text aliases):');
  });

  test('generated CSO SKILL.md does NOT contain raw voice-triggers field', () => {
    const content = fs.readFileSync(path.join(ROOT, 'cso', 'SKILL.md'), 'utf-8');
    const fmEnd = content.indexOf('\n---', 4);
    const frontmatter = content.slice(0, fmEnd);
    expect(frontmatter).not.toContain('voice-triggers:');
  });
});

describe('plan-mode-info resolver (handshake-replacement)', () => {
  const REVIEW_SKILLS = [
    'plan-ceo-review',
    'plan-eng-review',
    'plan-design-review',
    'plan-devex-review',
  ];

  // Header for the vestigial handshake that was removed. If it ever reappears,
  // someone accidentally re-introduced the resolver.
  const HANDSHAKE_MARKER = '## Plan Mode Handshake';
  // Header for the new plan-mode-info section (previously lived at the tail
  // of completion-status.ts; now hoisted to position 1 of the preamble).
  const PLAN_MODE_INFO_MARKER = '## Skill Invocation During Plan Mode';

  test('vestigial handshake is absent from all generated Claude SKILL.md files', () => {
    // Scan every generated SKILL.md under ROOT (top-level directory per skill).
    // Using fs.readdirSync + filter instead of a glob so we catch any skill
    // that gets added later without updating this list.
    const entries = fs.readdirSync(ROOT, { withFileTypes: true });
    let checked = 0;
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const skillMd = path.join(ROOT, entry.name, 'SKILL.md');
      if (!fs.existsSync(skillMd)) continue;
      const content = fs.readFileSync(skillMd, 'utf-8');
      expect(content, `handshake marker in ${entry.name}/SKILL.md`).not.toContain(HANDSHAKE_MARKER);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  test('vestigial handshake is absent from non-Claude host outputs when present on disk', () => {
    // Non-Claude hosts render to hostSubdirs (.agents/, .openclaw/, etc). The
    // plan-mode-info resolver has no host-scoping — all hosts get the new
    // section, none get the old handshake. Scan all candidate host dirs.
    const hostDirs = ['.agents', '.openclaw', '.opencode', '.factory', '.hermes', '.kiro', '.cursor', '.slate'];
    let checked = 0;
    for (const host of hostDirs) {
      const skillsRoot = path.join(ROOT, host, 'skills');
      if (!fs.existsSync(skillsRoot)) continue;
      const entries = fs.readdirSync(skillsRoot, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const skillMd = path.join(skillsRoot, entry.name, 'SKILL.md');
        if (!fs.existsSync(skillMd)) continue;
        const content = fs.readFileSync(skillMd, 'utf-8');
        expect(content, `handshake marker in ${host}/skills/${entry.name}/SKILL.md`).not.toContain(HANDSHAKE_MARKER);
        checked++;
      }
    }
    if (checked === 0) {
      // eslint-disable-next-line no-console
      console.warn(
        'plan-mode-info: no non-Claude host outputs found for cross-host absence check — ' +
          'run `bun run gen:skill-docs -H all` to populate',
      );
    }
  });

  test.each(REVIEW_SKILLS)(
    '%s/SKILL.md contains the new plan-mode-info section near the top',
    (skill) => {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      const idx = content.indexOf(PLAN_MODE_INFO_MARKER);
      expect(idx).toBeGreaterThan(0);
      // Position 1 in preamble composition = within the first ~300 lines.
      // Roughly translates to first ~15KB of text.
      expect(idx).toBeLessThan(15_000);
    },
  );

  test('plan-mode-info is wired BEFORE runtime guidance in preamble', () => {
    const content = fs.readFileSync(
      path.join(ROOT, 'plan-ceo-review', 'SKILL.md'),
      'utf-8',
    );
    const planModeIdx = content.indexOf(PLAN_MODE_INFO_MARKER);
    const runtimeGuidanceIdx = content.indexOf('## Runtime Guidance');
    expect(planModeIdx).toBeGreaterThan(0);
    expect(runtimeGuidanceIdx).toBeGreaterThan(0);
    expect(planModeIdx).toBeLessThan(runtimeGuidanceIdx);
  });

  test('0C-bis STOP block present in plan-ceo-review/SKILL.md', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-ceo-review', 'SKILL.md'), 'utf-8');
    const runtime = readRepoFile('runtime', 'plan-ceo-scope-challenge.md');
    expect(content).toContain('gstack-skill-guidance -x plan-ceo-scope-challenge');
    expect(content).toContain('PLAN_CEO_SCOPE_CHALLENGE_ERROR');
    const presentIdx = runtime.indexOf('Present these approach options via AskUserQuestion');
    const preludeIdx = runtime.indexOf('### 0D-prelude');
    expect(presentIdx).toBeGreaterThan(0);
    expect(preludeIdx).toBeGreaterThan(presentIdx);
    const between = runtime.slice(presentIdx, preludeIdx);
    expect(between).toContain('**STOP.**');
    expect(between).toContain('Do NOT proceed to Step 0D or 0F until the user responds to 0C-bis');
  });

  test('plan-ceo-review delegates pre-review setup to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-ceo-review', 'SKILL.md'), 'utf-8');
    const pre = readRepoFile('runtime', 'plan-ceo-pre-review.md');
    const scan = readRepoFile('runtime', 'plan-ceo-context-scan.md');
    expect(content).toContain('plan-ceo-pre-review');
    expect(content).toContain('plan-ceo-context-scan');
    expect(pre).toContain('CEO Thinking Patterns');
    expect(scan).toContain('CEO Review Context Scan');
  });

  test('plan-ceo-review delegates CEO principles to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-ceo-review', 'SKILL.md'), 'utf-8');
    const tmpl = readTemplate('plan-ceo-review');
    const runtime = readRepoFile('runtime', 'plan-ceo-principles.md');

    expect(content).toContain('gstack-skill-guidance -x plan-ceo-principles');
    expect(content).toContain('PLAN_CEO_PRINCIPLES_ERROR');
    expect(tmpl).toContain('{{PLAN_CEO_PRINCIPLES}}');
    expect(tmpl).not.toContain('COMPLETENESS IS CHEAP');
    expect(tmpl).not.toContain('Mode Quick Reference');
    expectContainsAll(runtime, [
      'CEO Review Principles',
      'SCOPE EXPANSION',
      'SELECTIVE EXPANSION',
      'HOLD SCOPE',
      'SCOPE REDUCTION',
      'COMPLETENESS IS CHEAP',
      'Prime Directives',
      'Engineering Preferences',
      'Mode Quick Reference',
      'Observability standard',
    ]);
  });

  test('plan-ceo-review delegates Step 0 scope challenge and mode selection to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-ceo-review', 'SKILL.md'), 'utf-8');
    const tmpl = readTemplate('plan-ceo-review');

    expect(content).toContain('gstack-skill-guidance -x plan-ceo-scope-challenge');
    expect(content).toContain('gstack-skill-guidance -x plan-ceo-persist-plan');
    expect(content).toContain('gstack-skill-guidance -x plan-ceo-mode-selection');
    expect(content).toContain('PLAN_CEO_PERSIST_PLAN_ERROR');
    expect(tmpl).toContain('{{PLAN_CEO_SCOPE_CHALLENGE}}');
    expect(tmpl).toContain('{{PLAN_CEO_PERSIST_PLAN}}');
    expect(tmpl).toContain('{{PLAN_CEO_MODE_SELECTION}}');
    expect(tmpl).not.toContain('Every expansion proposal you generate in SCOPE EXPANSION');
  });

  test('plan-ceo Step 0 runtime preserves approach, expansion, and mode contracts', () => {
    const scope = readRepoFile('runtime', 'plan-ceo-scope-challenge.md');
    const persist = readRepoFile('runtime', 'plan-ceo-persist-plan.md');
    const mode = readRepoFile('runtime', 'plan-ceo-mode-selection.md');

    expectContainsAll(scope, [
      'Premise Challenge',
      'Existing Code Leverage',
      'Dream State Mapping',
      'Implementation Alternatives (MANDATORY)',
      'minimal viable',
      'ideal architecture',
      'Expansion opt-in ceremony',
      'Cherry-pick ceremony',
      'SCOPE REDUCTION',
    ]);
    expectContainsAll(persist, [
      'Persist CEO Plan',
      'EXPANSION and SELECTIVE EXPANSION',
      'ceo-plans',
      'archive',
      'status: ACTIVE',
      '10x Check',
      'Platonic Ideal',
      'Scope Decisions',
      'Deferred to TODOS.md',
      'feature slug',
      'YYYY-MM-DD',
      'office-hours-spec-review-loop',
    ]);
    expectContainsAll(mode, [
      'Temporal Interrogation',
      'SCOPE EXPANSION',
      'SELECTIVE EXPANSION',
      'HOLD SCOPE',
      'SCOPE REDUCTION',
      'Note: options differ in kind, not coverage',
      'Do NOT make any code changes',
    ]);
  });

  test('plan-ceo pre-review runtime preserves target gate and audit contracts', () => {
    const pre = readRepoFile('runtime', 'plan-ceo-pre-review.md');
    expectContainsAll(pre, [
      'CEO Thinking Patterns',
      'Priority Under Context Pressure',
      'Invocation Target Gate',
      'plan-ceo-review-target',
      'Current branch/diff',
      'Specific plan file, issue, PR, or pasted plan',
      'Pre-Review System Audit',
      'git log --oneline -30',
      'Design Doc Check',
      'Handoff Note Check',
    ]);
  });

  test('plan-ceo context scan runtime preserves TODO, UI, taste, and landscape checks', () => {
    const scan = readRepoFile('runtime', 'plan-ceo-context-scan.md');
    expectContainsAll(scan, [
      'CEO Review Context Scan',
      'TODOS.md',
      'Current System Map',
      'Retrospective Check',
      'Frontend/UI Scope Detection',
      'Taste Calibration',
      'Landscape Check',
      '[product category] landscape',
      '[key feature] alternatives',
      'three-layer synthesis',
    ]);
  });

  test('plan-ceo-review delegates output and next steps to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-ceo-review', 'SKILL.md'), 'utf-8');
    const tmpl = readTemplate('plan-ceo-review');

    expectContainsAll(content, [
      'gstack-skill-guidance -x plan-ceo-output-next-steps',
      'PLAN_CEO_OUTPUT_NEXT_STEPS_ERROR',
    ]);
    expect(tmpl).toContain('{{PLAN_CEO_OUTPUT_NEXT_STEPS}}');
    expect(tmpl).not.toContain('MEGA PLAN REVIEW');
  });

  test('plan-ceo output runtime preserves required outputs, logs, and chaining contracts', () => {
    const runtime = readRepoFile('runtime', 'plan-ceo-output-next-steps.md');
    expectContainsAll(runtime, [
      'Required Outputs',
      '"NOT in scope"',
      '"What already exists"',
      '"Dream state delta"',
      'Error & Rescue Registry',
      'Failure Modes Registry',
      'AskUserQuestion. Never batch TODOs',
      'Completion Summary',
      'Unresolved Decisions',
      'gstack-review-log',
      'review-dashboard',
      'plan-file-review-report',
      'Review Chaining',
      '/plan-eng-review',
      '/plan-design-review',
      'docs/designs',
      'Formatting Rules',
    ]);
  });

  test('plan-eng-review delegates lifecycle details to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-eng-review', 'SKILL.md'), 'utf-8');
    expectContainsAll(content, [
      'plan-eng-pre-review',
      'PLAN_ENG_PRE_REVIEW_ERROR',
      'plan-eng-scope-challenge',
      'PLAN_ENG_SCOPE_CHALLENGE_ERROR',
      'plan-eng-question-rules',
      'PLAN_ENG_QUESTION_RULES_ERROR',
      'plan-eng-review-sections',
      'plan-eng-output-next-steps',
      'PLAN_ENG_OUTPUT_NEXT_STEPS_ERROR',
    ]);
  });

  test('plan-eng pre-review runtime preserves preferences, patterns, and design-doc check', () => {
    const runtime = readRepoFile('runtime', 'plan-eng-pre-review.md');
    expectContainsAll(runtime, [
      'Priority Hierarchy',
      'Do not preemptively warn',
      'My Engineering Preferences',
      'DRY is important',
      'Cognitive Patterns',
      'Boring by default',
      'Systems over heroes',
      'Documentation and Diagrams',
      'Design Doc Check',
      'Supersedes:',
    ]);
  });

  test('plan-eng scope runtime preserves Step 0 gates', () => {
    const runtime = readRepoFile('runtime', 'plan-eng-scope-challenge.md');
    expectContainsAll(runtime, [
      'Step 0 Scope Challenge',
      'What existing code already partially or fully solves each sub-problem',
      'Complexity check',
      'Search check',
      'TODOS cross-reference',
      'Completeness check',
      'Distribution check',
      'STOP before any review-section work',
      'ExitPlanMode',
      'Once the user accepts or rejects a scope reduction recommendation, commit fully',
    ]);
  });

  test('plan-eng question runtime preserves per-issue decision contract', () => {
    const runtime = readRepoFile('runtime', 'plan-eng-question-rules.md');
    expectContainsAll(runtime, [
      'One issue = one AskUserQuestion call',
      'file and line references',
      'do nothing',
      'effort (human: ~X / CC: ~Y)',
      'Map the reasoning to my engineering preferences',
      'Coverage vs kind',
      'Completeness: N/10',
      'Note: options differ in kind',
      'Zero findings',
    ]);
  });

  test('plan-eng output runtime preserves report, log, parallelization, and chaining contracts', () => {
    const runtime = readRepoFile('runtime', 'plan-eng-output-next-steps.md');
    expectContainsAll(runtime, [
      'Required Outputs',
      '"NOT in scope" section',
      '"What already exists" section',
      'TODOS.md updates',
      'AskUserQuestion. Never batch TODOs',
      'Diagrams',
      'Failure Modes',
      'critical gap',
      'Worktree Parallelization Strategy',
      'Dependency table',
      'Completion Summary',
      'Lake Score',
      'Review Log',
      'gstack-review-log',
      '"commit"',
      'Review Chaining',
      '/plan-design-review',
      '/plan-ceo-review',
      'Unresolved Decisions',
    ]);
  });

  test('plan-devex-review delegates pre-review and investigation setup to runtime guidance', () => {
    const content = fs.readFileSync(path.join(ROOT, 'plan-devex-review', 'SKILL.md'), 'utf-8');
    const liveContent = fs.readFileSync(path.join(ROOT, 'devex-review', 'SKILL.md'), 'utf-8');
    const frameworkRuntime = readRepoFile('runtime', 'plan-devex-framework.md');
    const preReviewRuntime = readRepoFile('runtime', 'plan-devex-pre-review.md');
    const investigationRuntime = readRepoFile('runtime', 'plan-devex-investigation.md');
    const ratingRuntime = readRepoFile('runtime', 'plan-devex-rating-questions.md');
    const outputRuntime = readRepoFile('runtime', 'plan-devex-output-next-steps.md');
    expect(content).toContain('plan-devex-pre-review');
    expect(content).toContain('plan-devex-framework');
    expect(liveContent).toContain('plan-devex-framework');
    expect(content).toContain('plan-devex-investigation');
    expect(content).toContain('plan-devex-rating-questions');
    expect(content).toContain('plan-devex-output-next-steps');
    expect(frameworkRuntime).toContain('DX First Principles');
    expect(frameworkRuntime).toContain('The Seven DX Characteristics');
    expectContainsAll(preReviewRuntime, ['Priority Hierarchy Under Context Pressure', 'Pre-Review System Audit']);
    expectContainsAll(investigationRuntime, ['Auto-Detect Product Type + Applicability Gate', 'Step 0: DX Investigation']);
    expectContainsAll(ratingRuntime, ['The 0-10 Rating Method', 'Mode Quick Reference']);
    expectContainsAll(outputRuntime, ['Required Outputs', 'DX PLAN REVIEW']);
    expect(content).toContain('PLAN_DEVEX_FRAMEWORK_ERROR');
    expect(content).toContain('PLAN_DEVEX_RATING_QUESTIONS_ERROR');
    expect(content).toContain('PLAN_DEVEX_OUTPUT_NEXT_STEPS_ERROR');
  });

  test('plan-devex framework runtime preserves DX calibration contracts', () => {
    const runtime = readRepoFile('runtime', 'plan-devex-framework.md');
    expectContainsAll(runtime, [
      'DX First Principles',
      'Zero friction at T0',
      'The Seven DX Characteristics',
      'Usable',
      'Credible',
      'Cognitive Patterns',
      'chef-for-chefs',
      'DX Scoring Rubric',
      'best-in-class Stripe/Vercel tier',
      'The gap method',
      'TTHW Benchmarks',
      '< 2 min',
      '> 10 min',
      'Hall of Fame Reference',
      'dx-hall-of-fame.md',
      'Do NOT read the entire file at once',
    ]);
  });

  test('plan-devex pre-review runtime preserves audit and mapping contracts', () => {
    const pre = readRepoFile('runtime', 'plan-devex-pre-review.md');
    expectContainsAll(pre, [
      'Priority Hierarchy Under Context Pressure',
      'git log --oneline -15',
      'git diff $(git merge-base HEAD main',
      'DX artifacts scan',
      'Design Doc Check',
      'Developer-facing surface area',
      'Developer product type',
    ]);
  });

  test('plan-devex investigation runtime preserves Step 0 gates', () => {
    const runtime = readRepoFile('runtime', 'plan-devex-investigation.md');
    expectContainsAll(runtime, [
      'Auto-Detect Product Type + Applicability Gate',
      'API/Service',
      'CLI Tool',
      'Library/SDK',
      'Step 0: DX Investigation',
      '0A. Developer Persona Interrogation',
      '0B. Empathy Narrative',
      '0C. Competitive DX Benchmarking',
      '0D. Magical Moment Design',
      '0E. Mode Selection',
      '0F. Developer Journey Trace',
      '0G. First-Time Developer Roleplay',
    ]);
  });

  test('plan-devex rating runtime preserves evidence-backed rating and question contracts', () => {
    const runtime = readRepoFile('runtime', 'plan-devex-rating-questions.md');
    expectContainsAll(runtime, [
      'The 0-10 Rating Method',
      'Every rating MUST reference evidence from Step 0',
      'Evidence recall',
      'Load Hall of Fame reference',
      'Mode-specific behavior',
      'DX EXPANSION',
      'DX POLISH',
      'DX TRIAGE',
      'Critical Rule — How to Ask Questions',
      'One issue = one AskUserQuestion call',
      'Ground every question in evidence',
      "Frame pain from the persona's perspective",
      'Map to DX First Principles',
      'Zero findings',
      'Mode Quick Reference',
      'After each pass, pause and wait for feedback',
    ]);
  });

  test('plan-devex output runtime preserves final report, TODO, and chaining contracts', () => {
    const runtime = readRepoFile('runtime', 'plan-devex-output-next-steps.md');
    expectContainsAll(runtime, [
      'Required Outputs',
      'Developer Persona Card',
      'Developer Empathy Narrative',
      'Competitive DX Benchmark',
      'Magical Moment Specification',
      'Developer Journey Map',
      'First-Time Developer Confusion Report',
      '"NOT in scope" section',
      '"What already exists" section',
      'TODOS.md updates',
      'AskUserQuestion. Never batch',
      'DX PLAN REVIEW — SCORECARD',
      'DX PRINCIPLE COVERAGE',
      'DX IMPLEMENTATION CHECKLIST',
      'Time to hello world < [target from 0C]',
      'Every error message has: problem + cause + fix + docs link',
      'Unresolved Decisions',
      'Review Chaining',
      'Recommend /plan-eng-review',
      'Suggest /plan-design-review',
      'Recommend /devex-review after implementation',
    ]);
  });
});

// GSTACK REVIEW REPORT report-at-bottom contract — verifies the prompt-text
// fix in scripts/resolvers/review.ts (the load-bearing change for the
// "report not at bottom of plan in plan mode" bug). The bug is in the
// prompt's contradictory write-flow instructions, not in observable
// runtime behavior we can cheaply gate in CI. Verifying the prompt text
// directly is the deterministic equivalent of the regression test the
// PTY harness can't reliably drive (autoplan needs auto-progression of
// AskUserQuestions to reach the report-write step, which the harness
// doesn't support today).
describe('GSTACK REVIEW REPORT delete-then-append flow', () => {
  const PLAN_REVIEW_SKILLS = [
    'plan-ceo-review',
    'plan-design-review',
    'plan-devex-review',
    'plan-eng-review',
  ];
  const reportRuntime = fs.readFileSync(path.join(ROOT, 'runtime', 'plan-file-review-report.md'), 'utf-8');

  for (const skill of PLAN_REVIEW_SKILLS) {
    test(`${skill}/SKILL.md delegates the report contract to runtime guidance`, () => {
      const content = fs.readFileSync(path.join(ROOT, skill, 'SKILL.md'), 'utf-8');
      expect(content).toContain('gstack-skill-guidance -x plan-file-review-report');
    });
  }

  test('runtime report guidance prescribes delete-then-append, not in-place replace', () => {
    // The correct instruction must be present in the runtime guidance emitted
    // by gstack-skill-guidance.
    expect(reportRuntime).toContain('delete-then-append flow');
    expect(reportRuntime).toContain('never mid-file');
    expect(reportRuntime).toContain('Do NOT replace the section in place');

    // The old contradictory bullets must be gone. The signature phrase
    // from the buggy prompt was 'replace it entirely using the Edit tool'
    // which is what allowed mid-file reports to stay mid-file.
    expect(reportRuntime).not.toContain('replace it** entirely using the Edit tool');
    expect(reportRuntime).not.toContain('If it was found mid-file, move it');
  });

  test('scripts/resolvers/review.ts delegates the report contract to runtime guidance', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'resolvers', 'review.ts'), 'utf-8');
    expect(src).toContain("section: 'plan-file-review-report'");
    expect(src).toContain("runtime: 'plan-file-review-report.md'");
    expect(src).not.toContain('replace it** entirely using the Edit tool');
    expect(src).not.toContain('If it was found mid-file, move it');
  });
});

describe('LEARNINGS_SEARCH resolver: query parameter', () => {
  // Lazy-load resolver and types after describe block to keep test file self-contained.
  const { generateLearningsSearch } = require('../scripts/resolvers/learnings');
  const { HOST_PATHS } = require('../scripts/resolvers/types');

  const claudeCtx = {
    skillName: 'test',
    tmplPath: 'test/SKILL.md.tmpl',
    host: 'claude',
    paths: HOST_PATHS.claude,
  };
  const codexCtx = { ...claudeCtx, host: 'codex', paths: HOST_PATHS.codex };

  test('no args → bash does not contain -q (backwards-compat)', () => {
    const out = generateLearningsSearch(claudeCtx);
    expect(out).not.toContain(' -q ');
  });

  test('claude host + query=foo bar → delegated search contains -q', () => {
    const out = generateLearningsSearch(claudeCtx, ['query=foo bar']);
    expect(out).toContain('gstack-skill-learnings search');
    expect(out).toContain('-H claude');
    expect(out).toContain('-q "foo bar"');
  });

  test('codex host + query=foo bar → codex bash variant contains -q', () => {
    const out = generateLearningsSearch(codexCtx, ['query=foo bar']);
    expect(out).toContain('-q "foo bar"');
    expect(out).toContain('$GSTACK_BIN/gstack-skill-learnings');
    expect(out).toContain('-H codex');
  });

  test('empty value query= → bash does not contain -q (locked semantics: falls through)', () => {
    const claudeOut = generateLearningsSearch(claudeCtx, ['query=']);
    expect(claudeOut).not.toContain(' -q ');
    const codexOut = generateLearningsSearch(codexCtx, ['query=']);
    expect(codexOut).not.toContain(' -q ');
  });

  test('shell-injection chars in query= → throws at gen-time (defense in depth)', () => {
    for (const bad of ['$(whoami)', '`cmd`', 'a;b', 'a&b', 'a"b', 'a\\b', 'foo$x']) {
      expect(() => generateLearningsSearch(claudeCtx, [`query=${bad}`])).toThrow(/alphanumeric/);
    }
  });
});
