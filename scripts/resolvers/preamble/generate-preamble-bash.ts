import type { TemplateContext } from '../types';
import { getHostConfig } from '../../../hosts/index';

export function generatePreambleBash(ctx: TemplateContext): string {
  const hostConfig = getHostConfig(ctx.host);
  const runtimeRoot = hostConfig.usesEnvVars
    ? `_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
GSTACK_ROOT="$HOME/${hostConfig.globalRoot}"
[ -n "$_ROOT" ] && [ -d "$_ROOT/${ctx.paths.localSkillRoot}" ] && GSTACK_ROOT="$_ROOT/${ctx.paths.localSkillRoot}"
GSTACK_BIN="$GSTACK_ROOT/bin"
GSTACK_BROWSE="$GSTACK_ROOT/browse/dist"
GSTACK_DESIGN="$GSTACK_ROOT/design/dist"
`
    : '';
  const tier = ctx.preambleTier ?? 4;
  const model = ctx.model ?? 'claude';
  const startArgs = [
    `-s ${ctx.skillName}`,
    ...(model !== 'claude' ? [`-m ${model}`] : []),
    ...(tier !== 4 ? [`-t ${tier}`] : []),
    ...(ctx.host === 'gbrain' || ctx.host === 'hermes' ? ['-b'] : []),
  ].join(' ');
  const startCommand = `${ctx.paths.binDir}/gstack-skill-start ${startArgs}`;
  const fallbackCommand = hostConfig.usesEnvVars
    ? `${startCommand} 2>/dev/null || true`
    : `${startCommand} 2>/dev/null || ${ctx.paths.localSkillRoot}/bin/gstack-skill-start ${startArgs} 2>/dev/null || true`;

  if (runtimeRoot) {
    return `## Preamble (run first)
\`\`\`bash
${runtimeRoot}source <(${fallbackCommand})
\`\`\``;
  }

  return `## Preamble (run first)
Run: \`source <(${fallbackCommand})\``;
}
