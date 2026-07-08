import type { TemplateContext } from './types';
import { generateRuntimeSection } from './utility';

export function generateDxFramework(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-devex-framework',
    error: 'PLAN_DEVEX_FRAMEWORK_ERROR',
    runtime: 'plan-devex-framework.md',
  });
}

export function generateDevexReviewAuditWorkflow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'devex-review-audit-workflow',
    error: 'DEVEX_REVIEW_AUDIT_WORKFLOW_ERROR',
    runtime: 'devex-review-audit-workflow.md',
  });
}
