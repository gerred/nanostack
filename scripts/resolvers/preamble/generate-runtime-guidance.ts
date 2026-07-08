import type { TemplateContext } from '../types';
import { generateAskUserFallback } from './generate-ask-user-format';
import { generateVoiceDirective } from './generate-voice-directive';

export function generateRuntimeGuidance(ctx: TemplateContext): string {
  const tier = ctx.preambleTier ?? 4;
  const model = ctx.model ?? 'claude';
  const modelArg = model !== 'claude' ? ` -m ${model}` : '';
  const tierArg = tier !== 4 ? ` -t ${tier}` : '';
  const usesDefaultPaths =
    ctx.paths.skillRoot === '~/.claude/skills/gstack' &&
    ctx.paths.binDir === '~/.claude/skills/gstack/bin';
  const guidanceArgs = usesDefaultPaths
    ? `-s ${ctx.skillName}${tierArg}${modelArg}`
    : `-s ${ctx.skillName} -R ${ctx.paths.skillRoot} -B ${ctx.paths.binDir}${tierArg}${modelArg}`;
  const brainHostNote = ctx.host === 'gbrain' || ctx.host === 'hermes'
    ? '; offer `gstack-brain-restore` if `ARTIFACTS_SYNC: artifacts repo detected`'
    : '';
  const voiceFallback = generateVoiceDirective(tier);
  const askFallback = tier >= 2 ? `${generateAskUserFallback()}\n` : '';
  return `## Runtime Guidance
${askFallback}Run and follow output (stop on \`*_ERROR\`; obey \`ARTIFACTS_SYNC_ACTION:\`; continue otherwise${brainHostNote}): \`${ctx.paths.binDir}/gstack-skill-guidance ${guidanceArgs} 2>/dev/null || true\`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include \`STATUS\`/\`REASON\`/\`ATTEMPTED\`/\`RECOMMENDATION\`; telemetry last: \`${ctx.paths.binDir}/gstack-skill-complete -s "${ctx.skillName}" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true\`; before ExitPlanMode ensure \`## GSTACK REVIEW REPORT\` (try \`${ctx.paths.binDir}/gstack-skill-guidance -x plan-file-review-report\`, else append "NO REVIEWS YET" rows). ${voiceFallback}`;
}
