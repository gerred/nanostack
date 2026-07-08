import type { TemplateContext } from '../types';

/**
 * Plan-mode-skill semantics block.
 *
 * Lives at the TOP of the preamble (position 1) so models read the authoritative
 * plan-mode rule before any other instructions. Replaces the vestigial
 * generate-plan-mode-handshake.ts that used to sit at this position and told
 * interactive review skills to emit an exit-and-rerun handshake instead of
 * running their interactive STOP-Ask workflow.
 *
 * Text preserves the old "Plan Mode Safe Operations" + "Skill Invocation
 * During Plan Mode" contract in one compact block. All skills (not just
 * interactive: true) see this.
 *
 * Composition position: index 1 in scripts/resolvers/preamble.ts — after
 * generatePreambleBash (so gstack-skill-start has emitted _SESSION_ID /
 * _BRANCH / _TEL env vars before any plan-mode-aware telemetry) and before
 * generateRuntimeGuidance + onboarding
 * gates. See ceo-plan 2026-04-24 "remove vestigial plan-mode handshake" for
 * the full rationale.
 */
export function generatePlanModeInfo(_ctx: TemplateContext): string {
  return `## Skill Invocation During Plan Mode
Follow the preamble command's \`PLAN_MODE\` output. Fallback: safe ops \`$B\`/\`$D\`/codex/\`~/.gstack/\`/plan files/artifact \`open\`; invoked skill starts Step 0; AskUserQuestion ends turn (else \`## Decisions to confirm\` or \`BLOCKED — AskUserQuestion unavailable\`); STOP stops; ExitPlanMode only fallback/completion/cancel; run \`PLAN MODE EXCEPTION — ALWAYS RUN\`.`;
}
