import type { TemplateContext } from './types';
import { generateRuntimeSection } from './utility';

export function generateTestBootstrap(ctx: TemplateContext): string {
  return `## Test Framework Bootstrap

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x test-bootstrap 2>/dev/null || echo "TEST_BOOTSTRAP_ERROR"
\`\`\``;
}

export function generateShipEvalSuites(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-eval-suites',
    error: 'SHIP_EVAL_SUITES_ERROR',
    runtime: 'ship-eval-suites.md',
  });
}

export function generateShipTodosWorkflow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-todos-workflow',
    error: 'SHIP_TODOS_WORKFLOW_ERROR',
    runtime: 'ship-todos-workflow.md',
  });
}

export function generateShipWipSquash(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-wip-squash',
    error: 'SHIP_WIP_SQUASH_ERROR',
    runtime: 'ship-wip-squash.md',
  });
}

type CoverageAuditMode = 'plan' | 'ship' | 'review';

function generateTestCoverageAudit(mode: CoverageAuditMode, ctx: TemplateContext): string {
  return `Run the mode-specific Test Coverage Audit guidance:

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x test-coverage-audit -M ${mode} 2>/dev/null || echo "TEST_COVERAGE_AUDIT_ERROR"
\`\`\``;
}

export function generateTestCoverageAuditPlan(ctx: TemplateContext): string {
  return generateTestCoverageAudit('plan', ctx);
}

export function generateTestCoverageAuditShip(ctx: TemplateContext): string {
  return generateTestCoverageAudit('ship', ctx);
}

export function generateTestCoverageAuditReview(ctx: TemplateContext): string {
  return generateTestCoverageAudit('review', ctx);
}
