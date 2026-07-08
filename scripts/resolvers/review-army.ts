import type { TemplateContext } from './types';

export function generateReviewArmy(ctx: TemplateContext): string {
  if (ctx.host === 'codex') return '';

  const mode = ctx.skillName === 'ship' ? 'ship' : 'review';
  const stepSel = mode === 'ship' ? '9.1' : '4.5';
  const stepMerge = mode === 'ship' ? '9.2' : '4.6';

  return `## Step ${stepSel}: Review Army — Specialist Dispatch

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x review-army -M ${mode} 2>/dev/null || echo "REVIEW_ARMY_ERROR"
\`\`\`

Follow output through Step ${stepMerge}.`;
}
