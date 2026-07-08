/**
 * Preamble composition order — gate-tier test.
 *
 * Asserts that the AskUserQuestion fallback renders at the start of Runtime
 * Guidance, before the command that emits runtime onboarding/model overlays.
 * This order is load-bearing: Opus 4.7 reads top-to-bottom and absorbs
 * the first pacing directive it hits. v1.6.4.0 regressed plan-review
 * cadence because the overlay rendered first with "Batch your questions"
 * as the ambient default.
 *
 * If someone later moves the fallback below the runtime command, this test
 * catches it before the next model migration can silently re-break pacing.
 */
import { describe, test, expect } from 'bun:test';
import type { TemplateContext } from '../scripts/resolvers/types';
import { HOST_PATHS } from '../scripts/resolvers/types';
import { generatePreamble } from '../scripts/resolvers/preamble';

function makeCtx(
  host: 'claude' | 'codex',
  tier: 1 | 2 | 3 | 4,
  model?: string,
): TemplateContext {
  return {
    skillName: 'test-skill',
    tmplPath: 'test.tmpl',
    host,
    paths: HOST_PATHS[host],
    preambleTier: tier,
    ...(model ? { model } : {}),
  };
}

describe('Preamble composition order', () => {
  test('AskUserQuestion fallback starts Runtime Guidance (tier 2)', () => {
    const out = generatePreamble(makeCtx('claude', 2, 'claude'));
    const runtimeIdx = out.indexOf('## Runtime Guidance');
    const askIdx = out.indexOf('Ask fallback before any prompt');
    const runIdx = out.indexOf('Run and follow output');
    expect(runtimeIdx).toBeGreaterThan(-1);
    expect(askIdx).toBeGreaterThan(runtimeIdx);
    expect(askIdx).toBeLessThan(runIdx);
  });

  test('Runtime Guidance uses default Claude model without explicit flag', () => {
    const out = generatePreamble(makeCtx('claude', 2, 'claude'));
    const runtimeIdx = out.indexOf('## Runtime Guidance');
    const askIdx = out.indexOf('Ask fallback before any prompt');
    const runIdx = out.indexOf('Run and follow output');
    expect(runtimeIdx).toBeGreaterThan(-1);
    expect(askIdx).toBeGreaterThan(runtimeIdx);
    expect(askIdx).toBeLessThan(runIdx);
    expect(out).not.toContain('--model claude');
    expect(out).toContain('-t 2');
    expect(out).not.toContain('## Model-Specific Behavioral Patch');
  });

  test('Runtime Guidance passes inherited overlay model (tier 2, opus-4-7)', () => {
    const out = generatePreamble(makeCtx('claude', 2, 'opus-4-7'));
    const runtimeIdx = out.indexOf('## Runtime Guidance');
    const askIdx = out.indexOf('Ask fallback before any prompt');
    const runIdx = out.indexOf('Run and follow output');
    expect(runtimeIdx).toBeGreaterThan(-1);
    expect(askIdx).toBeGreaterThan(runtimeIdx);
    expect(askIdx).toBeLessThan(runIdx);
    expect(out).toContain('-m opus-4-7');
    expect(out).not.toContain('## Model-Specific Behavioral Patch');
  });

  test('AskUserQuestion fallback starts Runtime Guidance (tier 3)', () => {
    const out = generatePreamble(makeCtx('claude', 3, 'opus-4-7'));
    const runtimeIdx = out.indexOf('## Runtime Guidance');
    const askIdx = out.indexOf('Ask fallback before any prompt');
    const runIdx = out.indexOf('Run and follow output');
    expect(askIdx).toBeGreaterThan(runtimeIdx);
    expect(askIdx).toBeLessThan(runIdx);
  });

  test('Runtime Guidance passes model for codex host', () => {
    const out = generatePreamble(makeCtx('codex', 2, 'opus-4-7'));
    const runtimeIdx = out.indexOf('## Runtime Guidance');
    const askIdx = out.indexOf('Ask fallback before any prompt');
    const runIdx = out.indexOf('Run and follow output');
    expect(askIdx).toBeGreaterThan(runtimeIdx);
    expect(askIdx).toBeLessThan(runIdx);
    expect(out).toContain('-m opus-4-7');
  });

  test('tier 1 preamble does NOT include AskUserQuestion fallback (but MAY include overlay)', () => {
    const out = generatePreamble(makeCtx('claude', 1));
    expect(out).not.toContain('Ask fallback before any prompt');
  });
});
