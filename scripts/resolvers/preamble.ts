/**
 * Preamble composition root.
 *
 * Each generator lives in its own file under ./preamble/*.ts. This file only
 * wires them together via generatePreamble(). Keep composition declarative —
 * no inline logic beyond tier gating.
 *
 * Each skill runs independently via `claude -p` (or the host's equivalent).
 * There is no shared loader. The preamble provides: update checks, session
 * tracking, user preferences, repo mode detection, model overlays, and
 * telemetry.
 *
 * Telemetry data flow:
 *   1. gstack-skill-start emits status/export lines and local start analytics.
 *   2. gstack-skill-complete delegates completion events to gstack-telemetry-log.
 */


import type { TemplateContext } from './types';
// Core bootstrap
import { generatePreambleBash } from './preamble/generate-preamble-bash';
import { generateRuntimeGuidance } from './preamble/generate-runtime-guidance';
import { generatePlanModeInfo } from './preamble/generate-completion-status';

// GBrain cross-machine sync (runs at skill start; end-side handled in completion-status)
import { generateBrainSyncBlock } from './preamble/generate-brain-sync-block';

import { generateMakePdfSetup } from './make-pdf';

// Standalone export used directly by the resolver registry
export { generateTestFailureTriage } from './preamble/generate-test-failure-triage';

// Preamble Composition (tier → sections)
// ─────────────────────────────────────────────
// T1: core + upgrade + lake + telemetry/closeout/voice via runtime guidance
// T2: T1 + ask/completeness + runtime context-recovery/confusion/checkpoint/context-health/question-tuning
// T3: T2 + runtime repo-mode/search
// T4: (same as T3 — TEST_FAILURE_TRIAGE is a separate {{}} placeholder, not preamble)
//
// Skills by tier:
//   T1: browse, setup-cookies, benchmark
//   T2: investigate, cso, retro, doc-release, setup-deploy, canary, context-save, context-restore, health
//   T3: autoplan, codex, design-consult, office-hours, ceo/design/eng-review
//   T4: ship, review, qa, qa-only, design-review, land-deploy
export function generatePreamble(ctx: TemplateContext): string {
  const tier = ctx.preambleTier ?? 4;
  if (tier < 1 || tier > 4) {
    throw new Error(`Invalid preamble-tier: ${tier} in ${ctx.tmplPath}. Must be 1-4.`);
  }
  const sections = [
    generatePreambleBash(ctx),
    ...(ctx.skillName === 'make-pdf' ? [generateMakePdfSetup(ctx)] : []),
    // Plan-mode-skill semantics stays near the top: after bash (so
    // gstack-skill-start has emitted _SESSION_ID / _BRANCH / _TEL env vars) and
    // before all onboarding gates so models read the authoritative
    // "AskUserQuestion satisfies plan mode's end-of-turn" rule before any
    // other instruction. Renders for all skills (not interactive-gated); the
    // text applies universally.
    generatePlanModeInfo(ctx),
    // Runtime guidance starts with the AskUserQuestion fallback before the
    // command that emits runtime onboarding and model overlays. Opus 4.7 reads
    // top-to-bottom and absorbs the first pacing directive it hits; keep AUQ
    // before generated runtime/model output (v1.6.4.0 bug).
    generateRuntimeGuidance(ctx),
    generateBrainSyncBlock(ctx),
  ];
  return sections
    .map(s => s.trim())
    .filter(s => s.length > 0)
    .join('\n\n');
}
