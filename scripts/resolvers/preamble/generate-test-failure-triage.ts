
import type { TemplateContext } from '../types';

export function generateTestFailureTriage(ctx: TemplateContext): string {
  return `Load the detailed Test Failure Ownership Triage workflow:

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x test-failure-triage 2>/dev/null || echo "TEST_FAILURE_TRIAGE_ERROR"
\`\`\``;
}
