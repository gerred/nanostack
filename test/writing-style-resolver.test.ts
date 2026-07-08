/**
 * Writing Style runtime guidance - gate-tier assertions on generated prose.
 *
 * These tests assert the V1 Writing Style contract is preserved through the
 * shared runtime guidance helper. Since the block itself is prose the agent
 * obeys at runtime, we can't test the agent's compliance here - that's the
 * periodic LLM-judge E2E test.
 *
 * What this test enforces:
 * - Tier-2+ generated preamble calls runtime guidance with tier metadata
 * - Compact semantic contract present (gloss, outcome, impact, override)
 * - Jargon list preserved in the helper (sample terms appear)
 * - Terse-mode gate condition text present
 * - Codex output uses $GSTACK_BIN, not ~/.claude/... (host-aware paths)
 * - Tier-1 preamble passes tier 1 so the helper can skip writing style
 */
import { describe, test, expect } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import type { TemplateContext } from '../scripts/resolvers/types';
import { HOST_PATHS } from '../scripts/resolvers/types';
import { generatePreamble } from '../scripts/resolvers/preamble';

const ROOT = path.resolve(import.meta.dir, '..');
const guidanceHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-guidance'), 'utf-8');

function makeCtx(host: 'claude' | 'codex', tier: 1 | 2 | 3 | 4): TemplateContext {
  return {
    skillName: 'test-skill',
    tmplPath: 'test.tmpl',
    host,
    paths: HOST_PATHS[host],
    preambleTier: tier,
  };
}

describe('Writing Style runtime guidance', () => {
  test('tier 2+ Claude preamble calls runtime guidance with tier metadata', () => {
    const out = generatePreamble(makeCtx('claude', 2));
    expect(out).toContain('gstack-skill-guidance');
    expect(out).toContain('-t 2');
  });

  test('tier 2+ preamble includes EXPLAIN_LEVEL echo in bash', () => {
    const out = generatePreamble(makeCtx('claude', 2));
    const startHelper = fs.readFileSync(path.join(ROOT, 'bin', 'gstack-skill-start'), 'utf-8');
    expect(out).toContain('gstack-skill-start');
    expect(startHelper).toContain('_EXPLAIN_LEVEL');
    expect(startHelper).toContain('EXPLAIN_LEVEL:');
  });

  test('runtime helper includes the compact writing-style contract', () => {
    expect(guidanceHelper).toMatch(/gloss.*first use|first-use.*gloss/i);
    expect(guidanceHelper).toMatch(/outcome/i);
    expect(guidanceHelper).toMatch(/user impact|user.*experience|what.*user.*sees/i);
    expect(guidanceHelper).toMatch(/terse|no explanations|user-turn override|current message/i);
  });

  test('runtime helper preserves jargon list', () => {
    // Spot-check a few terms from scripts/jargon-list.json
    expect(guidanceHelper).toContain('idempotent');
    expect(guidanceHelper).toContain('race condition');
  });

  test('runtime helper includes terse-mode gate condition', () => {
    expect(guidanceHelper).toContain('_EXPLAIN_LEVEL:-default');
    expect(guidanceHelper).toContain('!= "terse"');
    expect(guidanceHelper).toMatch(/skip.*terse|Terse mode.*shorter/is);
  });

  test('Codex tier-2 preamble uses host-aware path (no .claude/)', () => {
    const out = generatePreamble(makeCtx('codex', 2));
    const guidanceLine = out.split('\n').find(l => l.includes('gstack-skill-guidance'));
    expect(guidanceLine).toBeDefined();
    expect(guidanceLine).not.toMatch(/~\/\.claude\//);
    expect(guidanceLine).toContain('$GSTACK_BIN');
  });

  test('tier 1 preamble passes tier 1 to runtime guidance', () => {
    const out = generatePreamble(makeCtx('claude', 1));
    expect(out).toContain('-t 1');
    expect(out).not.toContain('WRITING_STYLE runtime guidance');
  });

  test('runtime helper composition note references AskUserQuestion Format', () => {
    expect(guidanceHelper).toContain('AskUserQuestion Format');
  });

  test('tier 2+ preamble migration-prompt block appears', () => {
    expect(guidanceHelper).toContain('WRITING_STYLE_PENDING');
    expect(guidanceHelper).toMatch(/writing-style-prompt-pending/);
  });
});
