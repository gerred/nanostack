import type { TemplateContext } from './types';

/**
 * {{INVOKE_SKILL:skill-name}} — emits prose instructing Claude to read
 * another skill's SKILL.md and follow it, skipping preamble sections.
 *
 * Supports optional skip= parameter for additional sections to skip:
 *   {{INVOKE_SKILL:plan-ceo-review:skip=Outside Voice,Design Outside Voices}}
 */
export function generateInvokeSkill(ctx: TemplateContext, args?: string[]): string {
  const skillName = args?.[0];
  if (!skillName || skillName === '') {
    throw new Error('{{INVOKE_SKILL}} requires a skill name, e.g. {{INVOKE_SKILL:plan-ceo-review}}');
  }

  // Parse optional skip= parameter from args[1+]
  const extraSkips = (args?.slice(1) || [])
    .filter(a => a.startsWith('skip='))
    .flatMap(a => a.slice(5).split(','))
    .map(s => s.trim())
    .filter(Boolean);

  const DEFAULT_SKIPS = [
    'Preamble (run first)',
    'Completeness Principle — Boil the Lake',
    'Search Before Building',
    'Contributor Mode',
    'Completion / Learning / Telemetry',
    'Step 0: Detect platform and base branch',
    'Review Readiness Dashboard',
    'Plan File Review Report',
    'Prerequisite Skill Offer',
  ];

  const allSkips = [...DEFAULT_SKIPS, ...extraSkips].join(', ');

  return `Load \`/${skillName}\` inline invocation guidance:

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x invoke-skill-inline -c ${skillName} 2>/dev/null || echo "INVOKE_SKILL_INLINE_ERROR"
\`\`\`

Skip parent-handled sections: ${allSkips}.`;
}
