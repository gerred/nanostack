import type { TemplateContext } from './types';
import { AI_SLOP_BLACKLIST, OPENAI_HARD_REJECTIONS, OPENAI_LITMUS_CHECKS } from './constants';
import { generateRuntimeSection } from './utility';

export function generateDesignReviewLite(ctx: TemplateContext): string {
  const litmusList = OPENAI_LITMUS_CHECKS.map((item, i) => `${i + 1}. ${item}`).join(' ');
  const rejectionList = OPENAI_HARD_REJECTIONS.map((item, i) => `${i + 1}. ${item}`).join(' ');
  // Codex block only for Claude host
  const codexBlock = ctx.host === 'codex' ? '' : `

7. **Codex design voice** (optional, automatic if available):

\`\`\`bash
which codex 2>/dev/null && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_AVAILABLE"
\`\`\`

If Codex is available, run a lightweight design check on the diff:

\`\`\`bash
TMPERR_DRL=$(mktemp /tmp/codex-drl-XXXXXXXX)
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
codex exec "Review the git diff on this branch. Run 7 litmus checks (YES/NO each): ${litmusList} Flag any hard rejections: ${rejectionList} 5 most important design findings only. Reference file:line." -C "$_REPO_ROOT" -s read-only -c 'model_reasoning_effort="high"' --enable web_search_cached < /dev/null 2>"$TMPERR_DRL"
\`\`\`

Use a 5-minute timeout (\`timeout: 300000\`). After the command completes, read stderr:
\`\`\`bash
cat "$TMPERR_DRL" && rm -f "$TMPERR_DRL"
\`\`\`

**Error handling:** All errors are non-blocking. On auth failure, timeout, or empty response — skip with a brief note and continue.

Present Codex output under a \`CODEX (design):\` header, merged with the checklist findings above.`;

  return `## Design Review (conditional, diff-scoped)

Check if the diff touches frontend files using \`gstack-diff-scope\`:

\`\`\`bash
source <(${ctx.paths.binDir}/gstack-diff-scope <base> 2>/dev/null)
\`\`\`

**If \`SCOPE_FRONTEND=false\`:** Skip design review silently. No output.

**If \`SCOPE_FRONTEND=true\`:**

1. **Check for DESIGN.md.** If \`DESIGN.md\` or \`design-system.md\` exists in the repo root, read it. All design findings are calibrated against it — patterns blessed in DESIGN.md are not flagged. If not found, use universal design principles.

2. **Read \`.claude/skills/review/design-checklist.md\`.** If the file cannot be read, skip design review with a note: "Design checklist not found — skipping design review."

3. **Read each changed frontend file** (full file, not just diff hunks). Frontend files are identified by the patterns listed in the checklist.

4. **Apply the design checklist** against the changed files. For each item:
   - **[HIGH] mechanical CSS fix** (\`outline: none\`, \`!important\`, \`font-size < 16px\`): classify as AUTO-FIX
   - **[HIGH/MEDIUM] design judgment needed**: classify as ASK
   - **[LOW] intent-based detection**: present as "Possible — verify visually or run /design-review"

5. **Include findings** in the review output under a "Design Review" header, following the output format in the checklist. Design findings merge with code review findings into the same Fix-First flow.

6. **Log the result** for the Review Readiness Dashboard:

\`\`\`bash
${ctx.paths.binDir}/gstack-review-log '{"skill":"design-review-lite","timestamp":"TIMESTAMP","status":"STATUS","findings":N,"auto_fixed":M,"commit":"COMMIT"}'
\`\`\`

Substitute: TIMESTAMP = ISO 8601 datetime, STATUS = "clean" if 0 findings or "issues_found", N = total findings, M = auto-fixed count, COMMIT = output of \`git rev-parse --short HEAD\`.${codexBlock}`;
}

// NOTE: design-checklist.md is a subset of this methodology for code-level detection.
// When adding items here, also update review/design-checklist.md, and vice versa.
export function generateDesignMethodology(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-methodology',
    error: 'DESIGN_METHODOLOGY_ERROR',
    runtime: 'design-methodology.md',
  });
}

export function generateDesignReviewSetup(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-review-setup',
    error: 'DESIGN_REVIEW_SETUP_ERROR',
    runtime: 'design-review-setup.md',
  });
}

export function generateDesignReviewFixVerifyReport(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-review-fix-verify-report',
    error: 'DESIGN_REVIEW_FIX_VERIFY_REPORT_ERROR',
    runtime: 'design-review-fix-verify-report.md',
  });
}

export function generateDesignConsultationProposalGuidance(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-consultation-proposal-guidance',
    error: 'DESIGN_CONSULTATION_PROPOSAL_GUIDANCE_ERROR',
    runtime: 'design-consultation-proposal-guidance.md',
  });
}

export function generateDesignConsultationPreviewOutput(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-consultation-preview-output',
    error: 'DESIGN_CONSULTATION_PREVIEW_OUTPUT_ERROR',
    runtime: 'design-consultation-preview-output.md',
  });
}

export function generateDesignConsultationResearch(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-consultation-research',
    error: 'DESIGN_CONSULTATION_RESEARCH_ERROR',
    runtime: 'design-consultation-research.md',
  });
}

export function generateDesignConsultationAiMockups(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-consultation-ai-mockups',
    error: 'DESIGN_CONSULTATION_AI_MOCKUPS_ERROR',
    runtime: 'design-consultation-ai-mockups.md',
  });
}

export function generateDesignHtmlPretextApi(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-html-pretext-api',
    error: 'DESIGN_HTML_PRETEXT_API_ERROR',
    runtime: 'design-html-pretext-api.md',
  });
}

export function generateDesignHtmlInputRouting(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-html-input-routing',
    error: 'DESIGN_HTML_INPUT_ROUTING_ERROR',
    runtime: 'design-html-input-routing.md',
  });
}

export function generateDesignHtmlImplementationContract(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-html-implementation-contract',
    error: 'DESIGN_HTML_IMPLEMENTATION_CONTRACT_ERROR',
    runtime: 'design-html-implementation-contract.md',
  });
}

export function generateDesignHtmlPreviewFinalization(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-html-preview-finalization',
    error: 'DESIGN_HTML_PREVIEW_FINALIZATION_ERROR',
    runtime: 'design-html-preview-finalization.md',
  });
}

export function generateDesignShotgunIntake(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-shotgun-intake',
    error: 'DESIGN_SHOTGUN_INTAKE_ERROR',
    runtime: 'design-shotgun-intake.md',
  });
}

export function generateDesignShotgunGenerateVariants(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-shotgun-generate-variants',
    error: 'DESIGN_SHOTGUN_GENERATE_VARIANTS_ERROR',
    runtime: 'design-shotgun-generate-variants.md',
  });
}

export function generateDesignSketch(ctx: TemplateContext): string {
  return `## Visual Sketch (UI ideas only)

For rough HTML wireframes and optional outside voices:

${generateRuntimeSection(ctx, {
    section: 'office-hours-design-sketch',
    error: 'OFFICE_HOURS_DESIGN_SKETCH_ERROR',
    runtime: 'office-hours-design-sketch.md',
  })}`;
}

export function generateDesignOutsideVoices(ctx: TemplateContext): string {
  // Codex host: strip entirely - Codex should never invoke itself
  if (ctx.host === 'codex') return '';

  const variants: Record<string, { section: string; summary: string }> = {
    'plan-design-review': {
      section: 'design-outside-voices-plan-review',
      summary: 'design critique, model_reasoning_effort="high", LITMUS SCORECARD',
    },
    'design-review': {
      section: 'design-outside-voices-source-audit',
      summary: 'source audit, automatic, model_reasoning_effort="high"',
    },
    'design-consultation': {
      section: 'design-outside-voices-consultation',
      summary: 'design direction, model_reasoning_effort="medium"',
    },
  };
  const variant = variants[ctx.skillName];
  if (!variant) return '';

  return `## Design Outside Voices (parallel)

Mode: ${variant.summary}.

${generateRuntimeSection(ctx, {
  section: variant.section,
  error: 'DESIGN_OUTSIDE_VOICES_ERROR',
  runtime: `${variant.section}.md`,
})}`;
}

// ─── Design Hard Rules (OpenAI framework + gstack slop blacklist) ───
export function generateDesignHardRules(ctx: TemplateContext): string {
  return `## Design Hard Rules
${generateRuntimeSection(ctx, {
  section: 'design-hard-rules',
  error: 'DESIGN_HARD_RULES_ERROR',
  runtime: 'design-hard-rules.md',
})}`;
}

export function generateDesignSetup(ctx: TemplateContext): string {
  return `## DESIGN SETUP (run this check BEFORE any design mockup command)
${generateRuntimeSection(ctx, {
  section: 'design-setup',
  error: 'DESIGN_SETUP_ERROR',
  runtime: 'design-setup.md',
})}`;
}

export function generateDesignMockup(ctx: TemplateContext): string {
  return `## Visual Design Exploration

For AI mockup variants:

${generateRuntimeSection(ctx, {
    section: 'office-hours-design-mockup',
    error: 'OFFICE_HOURS_DESIGN_MOCKUP_ERROR',
    runtime: 'office-hours-design-mockup.md',
  })}`;
}

export function generateDesignShotgunLoop(ctx: TemplateContext): string {
  return `### Comparison Board + Feedback Loop

${generateRuntimeSection(ctx, {
    section: 'design-shotgun-feedback-loop',
    error: 'DESIGN_SHOTGUN_FEEDBACK_LOOP_ERROR',
    runtime: 'design-shotgun-feedback-loop.md',
  })}`;
}

export function generateTasteProfile(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'design-consultation-taste-profile',
    error: 'DESIGN_CONSULTATION_TASTE_PROFILE_ERROR',
    runtime: 'design-consultation-taste-profile.md',
  });
}

// ─── UX Behavioral Foundations (Krug + HCI research) ───
export function generateUXPrinciples(ctx: TemplateContext): string {
  return `Load UX behavior principles before design decisions:

${generateRuntimeSection(ctx, {
    section: 'design-ux-principles',
    error: 'DESIGN_UX_PRINCIPLES_ERROR',
    runtime: 'design-ux-principles.md',
  })}`;
}
