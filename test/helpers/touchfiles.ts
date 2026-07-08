/**
 * Diff-based test selection for E2E and LLM-judge evals.
 *
 * Each test declares which source files it depends on ("touchfiles").
 * The test runner checks `git diff` and only runs tests whose
 * dependencies were modified. Override with EVALS_ALL=1 to run everything.
 */

import { spawnSync } from 'child_process';

const AUQ_RUNTIME = 'runtime/ask-user-question-format.md';
const PREREQUISITE_SKILL_RUNTIME = 'runtime/prerequisite-skill-offer.md';
const INVOKE_SKILL_RUNTIME = 'runtime/invoke-skill-inline.md';
const BENEFITS_FROM_RUNTIMES = [PREREQUISITE_SKILL_RUNTIME, INVOKE_SKILL_RUNTIME];
const BROWSE_COMMAND_REFERENCE_RUNTIME = 'runtime/browse-command-reference.md';
const BROWSE_HEADED_PROXY_RUNTIME = 'runtime/browse-headed-proxy.md';
const BROWSE_WORKFLOWS_RUNTIME = 'runtime/browse-workflows.md';
const BENCHMARK_ANALYSIS_REPORTING_RUNTIME = 'runtime/benchmark-analysis-reporting.md';
const CANARY_MONITORING_REPORTING_RUNTIME = 'runtime/canary-monitoring-reporting.md';
const GSTACK_UPGRADE_FLOW_RUNTIME = 'runtime/gstack-upgrade-flow.md';
const OPEN_GSTACK_BROWSER_USER_GUIDE_RUNTIME = 'runtime/open-gstack-browser-user-guide.md';
const MAKE_PDF_REFERENCE_RUNTIME = 'runtime/make-pdf-reference.md';
const TEST_BOOTSTRAP_RUNTIME = 'runtime/test-bootstrap.md';
const TEST_FAILURE_TRIAGE_RUNTIME = 'runtime/test-failure-triage.md';
const QA_SETUP_RUNTIME = 'runtime/qa-setup.md';
const QA_METHODOLOGY_RUNTIME = 'runtime/qa-methodology.md';
const QA_ONLY_REPORTING_RUNTIME = 'runtime/qa-only-reporting.md';
const QA_TRIAGE_RUNTIME = 'runtime/qa-triage.md';
const QA_FIX_LOOP_RUNTIME = 'runtime/qa-fix-loop.md';
const QA_FINAL_REPORTING_RUNTIME = 'runtime/qa-final-reporting.md';
const HEALTH_SCORING_RUNTIME = 'runtime/health-scoring-reporting.md';
const CONTEXT_SAVE_RUNTIME = 'runtime/context-save-flow.md';
const CONTEXT_SAVE_LIST_RUNTIME = 'runtime/context-save-list-flow.md';
const CONTEXT_RESTORE_RUNTIME = 'runtime/context-restore-flow.md';
const DOCUMENT_RELEASE_AUDIT_RUNTIME = 'runtime/document-release-audit-workflow.md';
const DOCUMENT_RELEASE_FINALIZATION_RUNTIME = 'runtime/document-release-finalization.md';
const DOCUMENT_RELEASE_MAINTENANCE_RUNTIME = 'runtime/document-release-maintenance.md';
const PLAN_TUNE_SETUP_RUNTIME = 'runtime/plan-tune-setup.md';
const PLAN_TUNE_QUESTION_LOG_RUNTIME = 'runtime/plan-tune-question-log.md';
const PLAN_TUNE_PROFILE_RUNTIME = 'runtime/plan-tune-profile.md';
const PLAN_TUNE_PREFERENCES_RUNTIME = 'runtime/plan-tune-preferences.md';
const SHIP_EVAL_SUITES_RUNTIME = 'runtime/ship-eval-suites.md';
const SHIP_TODOS_RUNTIME = 'runtime/ship-todos-workflow.md';
const SHIP_WIP_RUNTIME = 'runtime/ship-wip-squash.md';
const SHIP_DISTRIBUTION_RUNTIME = 'runtime/ship-distribution-pipeline.md';
const SHIP_GREPTILE_RUNTIME = 'runtime/ship-greptile-review.md';
const SHIP_VERIFICATION_GATE_RUNTIME = 'runtime/ship-verification-gate.md';
const SHIP_PUSH_RUNTIME = 'runtime/ship-push.md';
const SHIP_VERSION_BUMP_RUNTIME = 'runtime/ship-version-bump.md';
const SHIP_CHANGELOG_RUNTIME = 'runtime/ship-changelog-workflow.md';
const SHIP_FINALIZATION_RUNTIME = 'runtime/ship-finalization.md';
const SHIP_PLAN_COMPLETION_RUNTIME = 'runtime/ship-plan-completion-audit.md';
const SHIP_PLAN_VERIFICATION_RUNTIME = 'runtime/ship-plan-verification.md';
const SHIP_COVERAGE_AUDIT_RUNTIME = 'runtime/ship-coverage-audit.md';
const SHIP_PRELANDING_REVIEW_RUNTIME = 'runtime/ship-prelanding-review.md';
const SHIP_CROSS_DEDUP_RUNTIME = 'runtime/ship-cross-review-dedup.md';
const SHIP_ADVERSARIAL_RUNTIME = 'runtime/ship-adversarial-step.md';
const SHIP_BISECTABLE_RUNTIME = 'runtime/ship-bisectable-commits.md';
const LAND_DEPLOY_FIRST_RUN_RUNTIME = 'runtime/land-deploy-first-run.md';
const LAND_DEPLOY_READINESS_RUNTIME = 'runtime/land-deploy-readiness-gate.md';
const LAND_DEPLOY_VERSION_DRIFT_RUNTIME = 'runtime/land-deploy-version-drift.md';
const LAND_DEPLOY_MERGE_RUNTIME = 'runtime/land-deploy-merge.md';
const LAND_DEPLOY_EXECUTION_RUNTIME = 'runtime/land-deploy-execution.md';
const SETUP_DEPLOY_PLATFORM_RUNTIME = 'runtime/setup-deploy-platform-config.md';
const OFFICE_HOURS_RESOURCES_RUNTIME = 'runtime/office-hours-resources.md';
const OFFICE_HOURS_CONTEXT_RUNTIME = 'runtime/office-hours-context-gathering.md';
const OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME = 'runtime/office-hours-startup-diagnostic.md';
const OFFICE_HOURS_BUILDER_MODE_RUNTIME = 'runtime/office-hours-builder-mode.md';
const OFFICE_HOURS_DISCOVERY_RUNTIME = 'runtime/office-hours-discovery.md';
const OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME = 'runtime/office-hours-premise-challenge.md';
const OFFICE_HOURS_ALTERNATIVES_RUNTIME = 'runtime/office-hours-alternatives.md';
const OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME = 'runtime/office-hours-founder-signals.md';
const OFFICE_HOURS_DESIGN_MOCKUP_RUNTIME = 'runtime/office-hours-design-mockup.md';
const OFFICE_HOURS_DESIGN_SKETCH_RUNTIME = 'runtime/office-hours-design-sketch.md';
const OFFICE_HOURS_DESIGN_DOC_TEMPLATES_RUNTIME = 'runtime/office-hours-design-doc-templates.md';
const OFFICE_HOURS_SPEC_REVIEW_RUNTIME = 'runtime/office-hours-spec-review-loop.md';
const OFFICE_HOURS_CLOSING_RUNTIME = 'runtime/office-hours-closing.md';
const INVESTIGATE_WORKFLOW_RUNTIME = 'runtime/investigate-workflow.md';
const RETRO_GLOBAL_MODE_RUNTIME = 'runtime/retro-global-mode.md';
const RETRO_REPO_MODE_RUNTIME = 'runtime/retro-repo-mode.md';
const SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_RUNTIME = 'runtime/setup-gbrain-supabase-auto-provision.md';
const SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME = 'runtime/setup-gbrain-flow-controls.md';
const SETUP_GBRAIN_LOCAL_INIT_RUNTIME = 'runtime/setup-gbrain-local-init.md';
const SETUP_GBRAIN_REMOTE_MCP_RUNTIME = 'runtime/setup-gbrain-remote-mcp.md';
const SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME = 'runtime/setup-gbrain-mcp-registration.md';
const SETUP_GBRAIN_SYNC_INGEST_RUNTIME = 'runtime/setup-gbrain-sync-ingest.md';
const SETUP_GBRAIN_FINALIZATION_RUNTIME = 'runtime/setup-gbrain-finalization.md';
const SYNC_GBRAIN_GUIDANCE_RUNTIME = 'runtime/sync-gbrain-guidance-block.md';
const AUTOPLAN_INTAKE_RUNTIME = 'runtime/autoplan-intake-preflight.md';
const AUTOPLAN_FINAL_GATE_RUNTIME = 'runtime/autoplan-final-gate.md';
const AUTOPLAN_REVIEW_PHASES_RUNTIME = 'runtime/autoplan-review-phases.md';
const PAIR_AGENT_REMOTE_RUNTIME = 'runtime/pair-agent-remote.md';
const PAIR_AGENT_REFERENCE_RUNTIME = 'runtime/pair-agent-reference.md';
const CSO_INFRA_SUPPLY_CHAIN_RUNTIME = 'runtime/cso-infra-supply-chain.md';
const CSO_AI_SKILL_SUPPLY_CHAIN_RUNTIME = 'runtime/cso-ai-skill-supply-chain.md';
const CSO_FALSE_POSITIVE_RUNTIME = 'runtime/cso-false-positive-verification.md';
const CSO_OWASP_RUNTIME = 'runtime/cso-owasp-stride-data.md';
const CSO_REPORT_SAVE_RUNTIME = 'runtime/cso-report-save.md';
const PLAN_CEO_PRE_REVIEW_RUNTIME = 'runtime/plan-ceo-pre-review.md';
const PLAN_CEO_CONTEXT_SCAN_RUNTIME = 'runtime/plan-ceo-context-scan.md';
const PLAN_CEO_STEP0_RUNTIME = 'runtime/plan-ceo-*.md';
const PLAN_CEO_REVIEW_SECTIONS_RUNTIME = 'runtime/plan-ceo-review-sections.md';
const PLAN_CEO_OUTPUT_RUNTIME = 'runtime/plan-ceo-output-next-steps.md';
const PLAN_DESIGN_MOCKUPS_RUNTIME = 'runtime/plan-design-*mockup*.md';
const PLAN_DESIGN_PRE_REVIEW_RUNTIME = 'runtime/plan-design-pre-review.md';
const PLAN_DESIGN_SCOPE_RUNTIME = 'runtime/plan-design-scope-assessment.md';
const PLAN_DESIGN_REVIEW_PASSES_RUNTIME = 'runtime/plan-design-review-passes.md';
const PLAN_DESIGN_OUTPUT_RUNTIME = 'runtime/plan-design-output-contract.md';
const PLAN_DESIGN_NEXT_STEPS_RUNTIME = 'runtime/plan-design-next-steps.md';
const PLAN_DEVEX_PRE_REVIEW_RUNTIME = 'runtime/plan-devex-pre-review.md';
const PLAN_DEVEX_FRAMEWORK_RUNTIME = 'runtime/plan-devex-framework.md';
const PLAN_DEVEX_INVESTIGATION_RUNTIME = 'runtime/plan-devex-investigation.md';
const PLAN_DEVEX_RATING_RUNTIME = 'runtime/plan-devex-rating-questions.md';
const PLAN_DEVEX_REVIEW_PASSES_RUNTIME = 'runtime/plan-devex-review-passes.md';
const PLAN_DEVEX_OUTPUT_RUNTIME = 'runtime/plan-devex-output-next-steps.md';
const DEVEX_REVIEW_AUDIT_RUNTIME = 'runtime/devex-review-audit-workflow.md';
const PLAN_ENG_REVIEW_SECTIONS_RUNTIME = 'runtime/plan-eng-*.md';
const TEST_COVERAGE_RUNTIME = 'runtime/test-coverage-audit-*.md';
const REVIEW_DASHBOARD_RUNTIME = 'runtime/review-dashboard.md';
const PLAN_FILE_REVIEW_REPORT_RUNTIME = 'runtime/plan-file-review-report.md';
const REVIEW_FIX_FIRST_RUNTIME = 'runtime/review-fix-first-flow.md';
const REVIEW_ADVISORY_RUNTIME = 'runtime/review-advisory-checks.md';
const REVIEW_SCOPE_DRIFT_RUNTIME = 'runtime/review-scope-drift.md';
const REVIEW_PLAN_COMPLETION_RUNTIME = 'runtime/review-plan-completion-audit.md';
const REVIEW_CONFIDENCE_RUNTIME = 'runtime/review-confidence-calibration.md';
const REVIEW_CROSS_DEDUP_RUNTIME = 'runtime/review-cross-review-dedup.md';
const REVIEW_ADVERSARIAL_RUNTIME = 'runtime/review-adversarial-step.md';
const REVIEW_ARMY_RUNTIME = 'runtime/review-army-*.md';
const CODEX_PLAN_REVIEW_RUNTIME = 'runtime/codex-plan-review.md';
const CODEX_SECOND_OPINION_RUNTIME = 'runtime/codex-second-opinion.md';
const CODEX_SETUP_RUNTIME = 'runtime/codex-setup-routing.md';
const CODEX_REVIEW_RUNTIME = 'runtime/codex-review-mode.md';
const CODEX_CHALLENGE_RUNTIME = 'runtime/codex-challenge-mode.md';
const CODEX_CONSULT_RUNTIME = 'runtime/codex-consult-mode.md';
const CLAUDE_REVIEW_RUNTIME = 'runtime/claude-review-mode.md';
const CLAUDE_CHALLENGE_RUNTIME = 'runtime/claude-challenge-mode.md';
const CLAUDE_CONSULT_RUNTIME = 'runtime/claude-consult-mode.md';
const DESIGN_SETUP_RUNTIME = 'runtime/design-setup.md';
const DESIGN_OUTSIDE_VOICES_RUNTIME = 'runtime/design-outside-voices-*.md';
const DESIGN_UX_RUNTIME = 'runtime/design-ux-principles.md';
const DESIGN_HARD_RULES_RUNTIME = 'runtime/design-hard-rules.md';
const DESIGN_METHODOLOGY_RUNTIME = 'runtime/design-methodology.md';
const DESIGN_REVIEW_SETUP_RUNTIME = 'runtime/design-review-setup.md';
const DESIGN_REVIEW_FIX_RUNTIME = 'runtime/design-review-fix-verify-report.md';
const DESIGN_CONSULTATION_PROPOSAL_RUNTIME = 'runtime/design-consultation-proposal-guidance.md';
const DESIGN_CONSULTATION_PREVIEW_RUNTIME = 'runtime/design-consultation-preview-output.md';
const DESIGN_CONSULTATION_RESEARCH_RUNTIME = 'runtime/design-consultation-research.md';
const DESIGN_CONSULTATION_AI_MOCKUPS_RUNTIME = 'runtime/design-consultation-ai-mockups.md';
const DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME = 'runtime/design-consultation-taste-profile.md';
const DESIGN_HTML_INPUT_RUNTIME = 'runtime/design-html-input-routing.md';
const DESIGN_HTML_IMPLEMENTATION_RUNTIME = 'runtime/design-html-implementation-contract.md';
const DESIGN_HTML_PRETEXT_RUNTIME = 'runtime/design-html-pretext-api.md';
const DESIGN_HTML_PREVIEW_RUNTIME = 'runtime/design-html-preview-finalization.md';
const DESIGN_SHOTGUN_INTAKE_RUNTIME = 'runtime/design-shotgun-intake.md';
const DESIGN_SHOTGUN_GENERATE_RUNTIME = 'runtime/design-shotgun-generate-variants.md';
const DESIGN_SHOTGUN_FEEDBACK_RUNTIME = 'runtime/design-shotgun-feedback-loop.md';
const SCRAPE_PROTOTYPE_RUNTIME = 'runtime/scrape-prototype-flow.md';
const SKILLIFY_PROVENANCE_RUNTIME = 'runtime/skillify-provenance-naming.md';
const SKILLIFY_SYNTHESIS_RUNTIME = 'runtime/skillify-artifact-synthesis.md';
const SKILLIFY_STAGE_RUNTIME = 'runtime/skillify-stage-approval.md';
const SKILLIFY_VERIFY_RUNTIME = 'runtime/skillify-verify-limits.md';
const MODEL_OVERLAY_RUNTIME = 'bin/gstack-skill-guidance';
const MODEL_OVERLAY_RUNTIME_RESOLVER = 'scripts/resolvers/preamble/generate-runtime-guidance.ts';

// --- Glob matching ---

/**
 * Match a file path against a glob pattern.
 * Supports:
 *   ** — match any number of path segments
 *   *  — match within a single segment (no /)
 */
export function matchGlob(file: string, pattern: string): boolean {
  const regexStr = pattern
    .replace(/\./g, '\\.')
    .replace(/\*\*/g, '{{GLOBSTAR}}')
    .replace(/\*/g, '[^/]*')
    .replace(/\{\{GLOBSTAR\}\}/g, '.*');
  return new RegExp(`^${regexStr}$`).test(file);
}

// --- Touchfile maps ---

/**
 * E2E test touchfiles — keyed by testName (the string passed to runSkillTest).
 * Each test lists the file patterns that, if changed, require the test to run.
 */
export const E2E_TOUCHFILES: Record<string, string[]> = {
  // Browse core (+ test-server dependency)
  'browse-basic':    ['browse/src/**', 'browse/test/test-server.ts'],
  'browse-snapshot': ['browse/src/**', 'browse/test/test-server.ts'],
  'browse-command-reference-runtime': ['browse/**', BROWSE_COMMAND_REFERENCE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/browse.ts', 'browse/src/commands.ts', 'test/skill-e2e-bws.test.ts'],
  'browse-headed-proxy-runtime': ['browse/**', BROWSE_HEADED_PROXY_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/browse.ts', 'test/skill-e2e-bws.test.ts'],

  // SKILL.md setup + preamble (depend on ROOT SKILL.md + gen-skill-docs)
  'skillmd-setup-discovery':  ['SKILL.md', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts', 'scripts/resolvers/browse.ts', 'bin/gstack-skill-browse-setup'],
  'skillmd-no-local-binary':  ['SKILL.md', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts', 'scripts/resolvers/browse.ts', 'bin/gstack-skill-browse-setup'],
  'skillmd-outside-git':      ['SKILL.md', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts', 'scripts/resolvers/browse.ts', 'bin/gstack-skill-browse-setup'],

  'session-awareness':        ['SKILL.md', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'operational-learning':     ['scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'bin/gstack-learnings-log'],

  // QA (+ test-server dependency)
  'qa-quick':       ['qa/**', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, 'browse/src/**', 'browse/test/test-server.ts'],
  'qa-b6-static':   ['qa/**', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, 'browse/src/**', 'browse/test/test-server.ts', 'test/helpers/llm-judge.ts', 'browse/test/fixtures/qa-eval.html', 'test/fixtures/qa-eval-ground-truth.json'],
  'qa-b7-spa':      ['qa/**', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, 'browse/src/**', 'browse/test/test-server.ts', 'test/helpers/llm-judge.ts', 'browse/test/fixtures/qa-eval-spa.html', 'test/fixtures/qa-eval-spa-ground-truth.json'],
  'qa-b8-checkout': ['qa/**', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, 'browse/src/**', 'browse/test/test-server.ts', 'test/helpers/llm-judge.ts', 'browse/test/fixtures/qa-eval-checkout.html', 'test/fixtures/qa-eval-checkout-ground-truth.json'],
  'qa-only-no-fix': ['qa-only/**', 'qa/templates/**', 'qa/references/**', QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, QA_ONLY_REPORTING_RUNTIME],
  'qa-fix-loop':    ['qa/**', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, QA_TRIAGE_RUNTIME, QA_FIX_LOOP_RUNTIME, QA_FINAL_REPORTING_RUNTIME, 'bin/gstack-skill-guidance', 'browse/src/**', 'browse/test/test-server.ts'],
  'qa-fix-loop-runtime': ['qa/**', QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, QA_TRIAGE_RUNTIME, QA_FIX_LOOP_RUNTIME, QA_FINAL_REPORTING_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-qa-workflow.test.ts'],
  'qa-bootstrap':   ['qa/**', 'ship/**', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME],

  // Review
  'review-sql-injection':     ['review/**', 'test/fixtures/review-eval-vuln.rb'],
  'review-enum-completeness': ['review/**', 'test/fixtures/review-eval-enum*.rb'],
  'review-base-branch':       ['review/**', 'scripts/resolvers/utility.ts', 'bin/gstack-base-branch'],
  'review-design-lite':       ['review/**', 'test/fixtures/review-eval-design-slop.*'],
  'review-fix-first-runtime': ['review/**', REVIEW_FIX_FIRST_RUNTIME, 'scripts/resolvers/review.ts', 'bin/gstack-skill-guidance', 'test/skill-e2e-review.test.ts'],
  'review-advisory-runtime':  ['review/**', REVIEW_ADVISORY_RUNTIME, 'scripts/resolvers/review.ts', 'bin/gstack-skill-guidance', 'test/skill-e2e-review.test.ts'],
  'review-lifecycle-runtime': [
    'review/**',
    REVIEW_SCOPE_DRIFT_RUNTIME,
    REVIEW_PLAN_COMPLETION_RUNTIME,
    REVIEW_CONFIDENCE_RUNTIME,
    REVIEW_CROSS_DEDUP_RUNTIME,
    REVIEW_ADVERSARIAL_RUNTIME,
    'scripts/resolvers/review.ts',
    'scripts/resolvers/confidence.ts',
    'bin/gstack-skill-guidance',
    'test/skill-e2e-review.test.ts',
  ],

  // Review Army (specialist dispatch)
  'review-army-migration-safety': ['review/**', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-diff-scope'],
  'review-army-perf-n-plus-one':  ['review/**', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-diff-scope'],
  'review-army-delivery-audit':   ['review/**', 'scripts/resolvers/review.ts', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance'],
  'review-army-quality-score':    ['review/**', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance'],
  'review-army-json-findings':    ['review/**', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance'],
  'review-army-red-team':         ['review/**', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance'],
  'review-army-consensus':        ['review/**', 'scripts/resolvers/review-army.ts', REVIEW_ARMY_RUNTIME, 'bin/gstack-skill-guidance'],

  // Office Hours
  'office-hours-spec-review':     ['office-hours/**', OFFICE_HOURS_RESOURCES_RUNTIME, OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, OFFICE_HOURS_BUILDER_MODE_RUNTIME, OFFICE_HOURS_DISCOVERY_RUNTIME, OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME, OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME, OFFICE_HOURS_DESIGN_DOC_TEMPLATES_RUNTIME, OFFICE_HOURS_SPEC_REVIEW_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'office-hours-forcing-energy':  ['office-hours/**', OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'test/fixtures/mode-posture/**', 'test/helpers/llm-judge.ts'],
  'office-hours-builder-wildness': ['office-hours/**', OFFICE_HOURS_BUILDER_MODE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'test/fixtures/mode-posture/**', 'test/helpers/llm-judge.ts'],
  'office-hours-context-runtime': ['office-hours/**', OFFICE_HOURS_CONTEXT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-office-hours.test.ts'],
  'office-hours-mode-runtime':    ['office-hours/**', OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, OFFICE_HOURS_BUILDER_MODE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-office-hours.test.ts'],
  'office-hours-discovery-premise-runtime': ['office-hours/**', OFFICE_HOURS_DISCOVERY_RUNTIME, OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-office-hours.test.ts'],
  'office-hours-phase4-runtime':  ['office-hours/**', OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-office-hours.test.ts'],
  'office-hours-visual-design-runtime': ['office-hours/**', OFFICE_HOURS_DESIGN_MOCKUP_RUNTIME, OFFICE_HOURS_DESIGN_SKETCH_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-office-hours.test.ts'],
  'office-hours-resource-pool':   ['office-hours/**', OFFICE_HOURS_RESOURCES_RUNTIME, OFFICE_HOURS_DESIGN_DOC_TEMPLATES_RUNTIME, OFFICE_HOURS_SPEC_REVIEW_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-office-hours.test.ts'],
  'office-hours-design-doc-template': ['office-hours/**', OFFICE_HOURS_DESIGN_DOC_TEMPLATES_RUNTIME, OFFICE_HOURS_SPEC_REVIEW_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-office-hours.test.ts'],

  // Plan reviews
  'plan-ceo-review':                  ['plan-ceo-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance'],
  'plan-ceo-review-selective':        ['plan-ceo-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance'],
  'plan-ceo-review-sections':         ['plan-ceo-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-ceo-step0-runtime':           ['plan-ceo-review/**', PLAN_CEO_STEP0_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-ceo-principles-runtime':      ['plan-ceo-review/**', PLAN_CEO_STEP0_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-plan.test.ts'],
  'plan-ceo-output-runtime':          ['plan-ceo-review/**', PLAN_CEO_OUTPUT_RUNTIME, REVIEW_DASHBOARD_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-plan.test.ts'],
  'plan-ceo-review-benefits':         ['plan-ceo-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME, 'scripts/gen-skill-docs.ts'],
  'plan-ceo-pre-review-runtime':      ['plan-ceo-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-ceo-review-expansion-energy': ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'test/fixtures/mode-posture/**', 'test/helpers/llm-judge.ts'],
  'plan-eng-review':           ['plan-eng-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance'],
  'plan-eng-review-artifact':  ['plan-eng-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance'],
  'plan-eng-lifecycle-runtime': ['plan-eng-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-plan.test.ts'],
  'plan-eng-review-sections':  ['plan-eng-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_ENG_REVIEW_SECTIONS_RUNTIME, TEST_COVERAGE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-review-report':        ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/gen-skill-docs.ts'],

  // Plan-mode smoke tests — gate-tier safety regression tests. Each test file
  // contains TWO test cases as of v1.21: the baseline plan-mode case and the
  // AskUserQuestion-blocked regression case (--disallowedTools AskUserQuestion
  // parameterized — the flag set Conductor uses by default). Touchfiles
  // include gstack-skill-guidance and generate-ask-user-format.ts because the
  // AUTO_DECIDE runtime guidance lives there and changes can flip the
  // regression test outcome between 'asked' and 'auto_decided'.
  'plan-ceo-review-plan-mode':    ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'bin/gstack-skill-guidance', REVIEW_DASHBOARD_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'scripts/resolvers/preamble/generate-runtime-guidance.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts'],
  'plan-eng-review-plan-mode':    ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'bin/gstack-skill-guidance', REVIEW_DASHBOARD_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'scripts/resolvers/preamble/generate-runtime-guidance.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts'],
  'plan-design-review-plan-mode': ['plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'bin/gstack-skill-guidance', REVIEW_DASHBOARD_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'scripts/resolvers/preamble/generate-runtime-guidance.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts'],
  'plan-devex-review-plan-mode':  ['plan-devex-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'bin/gstack-skill-guidance', REVIEW_DASHBOARD_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'scripts/resolvers/preamble/generate-runtime-guidance.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts'],
  'plan-mode-no-op':              ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/preamble.ts', 'test/helpers/claude-pty-runner.ts'],

  // v1.21+ AskUserQuestion-blocked regression tests — Conductor launches
  // claude with `--disallowedTools AskUserQuestion --permission-mode default`
  // (verified via `ps`); skills must still surface user-decisions through a
  // fallback path (mcp__conductor__AskUserQuestion or plan-file flow) rather
  // than silently auto-deciding. Parameterized regression test cases live
  // INSIDE the existing 4 plan-X-review-plan-mode test files (covered
  // transitively by the entries above). Two new standalone files exist for
  // skills with no prior plan-mode test:
  'office-hours-auto-mode':       ['office-hours/**', OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, OFFICE_HOURS_BUILDER_MODE_RUNTIME, OFFICE_HOURS_DISCOVERY_RUNTIME, OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME, OFFICE_HOURS_RESOURCES_RUNTIME, OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME, OFFICE_HOURS_DESIGN_DOC_TEMPLATES_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-runtime-guidance.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', 'test/helpers/claude-pty-runner.ts'],
  'office-hours-phase4-fork':     ['office-hours/**', OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, OFFICE_HOURS_BUILDER_MODE_RUNTIME, OFFICE_HOURS_DISCOVERY_RUNTIME, OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME, OFFICE_HOURS_RESOURCES_RUNTIME, OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME, OFFICE_HOURS_DESIGN_DOC_TEMPLATES_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/preamble.ts', 'bin/gstack-skill-guidance', 'test/helpers/llm-judge.ts', 'test/skill-e2e-office-hours-phase4.test.ts'],
  'llm-judge-recommendation':     ['test/helpers/llm-judge.ts', 'test/llm-judge-recommendation.test.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'codex/SKILL.md.tmpl', 'scripts/resolvers/review.ts'],
  // v1.21+ AUTO_DECIDE preserve eval (periodic). Verifies the Tool resolution
  // fix doesn't trip the legitimate /plan-tune opt-in path: when the user has
  // written a never-ask preference, AUQ should still auto-decide rather than
  // surfacing the question. Touches the runtime guidance + preference
  // infrastructure plus the resolvers that own the AUQ preamble.
  'auto-decide-preserved':        ['bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-runtime-guidance.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/question-registry.ts', 'plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'bin/gstack-question-preference', 'bin/gstack-config', 'bin/gstack-slug', 'test/helpers/claude-pty-runner.ts'],

  // Real-PTY E2E batch (#6 new tests on the harness).
  // Each one tests behavior the SDK harness can't observe (rendered TTY,
  // numbered-option lists, multi-phase ordering, idempotency state echo).
  'ask-user-question-format-pty':              ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completeness-section.ts', 'scripts/resolvers/preamble.ts', 'test/helpers/claude-pty-runner.ts'],
  'plan-ceo-mode-routing':       ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', 'test/helpers/claude-pty-runner.ts'],
  'plan-design-with-ui-scope':   ['plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'test/fixtures/plans/ui-heavy-feature.md', 'test/helpers/claude-pty-runner.ts'],
  'budget-regression-pty':       ['test/helpers/eval-store.ts', 'test/skill-budget-regression.test.ts'],
  'ship-idempotency-pty':        ['ship/**', TEST_BOOTSTRAP_RUNTIME, TEST_FAILURE_TRIAGE_RUNTIME, SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-next-version', 'lib/worktree.ts', 'test/helpers/claude-pty-runner.ts'],
  'autoplan-chain-pty':          ['autoplan/**', AUTOPLAN_REVIEW_PHASES_RUNTIME, AUTOPLAN_FINAL_GATE_RUNTIME, 'bin/gstack-skill-guidance', 'plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'plan-devex-review/**', PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'test/fixtures/plans/ui-heavy-feature.md', 'test/helpers/claude-pty-runner.ts'],
  'e2e-harness-audit':            ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'plan-devex-review/**', PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'test/helpers/agent-sdk-runner.ts', 'test/helpers/claude-pty-runner.ts'],

  // Per-finding AskUserQuestion count + review-report-at-bottom assertion.
  // Each test drives its skill end-to-end; touchfiles include preamble +
  // completion-status resolvers because they affect question cadence and
  // terminal output (the regression surface this test catches).
  'plan-ceo-finding-count':      ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'test/helpers/claude-pty-runner.ts', 'test/skill-e2e-plan-ceo-finding-count.test.ts'],
  'plan-eng-finding-count':      ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'test/helpers/claude-pty-runner.ts', 'test/skill-e2e-plan-eng-finding-count.test.ts'],
  'plan-design-finding-count':   ['plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'test/helpers/claude-pty-runner.ts', 'test/skill-e2e-plan-design-finding-count.test.ts'],
  'plan-design-review-passes':   ['plan-design-review/**', PLAN_DESIGN_REVIEW_PASSES_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-design-review-lifecycle-runtime': ['plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-plan.test.ts'],
  'plan-design-visual-mockups-runtime': ['plan-design-review/**', PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-design.test.ts'],
  'plan-devex-review-passes':    ['plan-devex-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-devex-framework-runtime': ['plan-devex-review/**', 'devex-review/**', PLAN_DEVEX_FRAMEWORK_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/dx.ts', 'test/skill-e2e-plan.test.ts'],
  'plan-devex-investigation-runtime': ['plan-devex-review/**', ...BENEFITS_FROM_RUNTIMES, PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-plan.test.ts'],
  'plan-devex-output-runtime':    ['plan-devex-review/**', PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-plan.test.ts'],
  'devex-review-audit-runtime':   ['devex-review/**', PLAN_DEVEX_FRAMEWORK_RUNTIME, DEVEX_REVIEW_AUDIT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/dx.ts', 'scripts/resolvers/index.ts', 'test/skill-e2e-devex-review.test.ts'],
  'plan-devex-finding-count':    ['plan-devex-review/**', PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, PLAN_FILE_REVIEW_REPORT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completion-status.ts', 'test/helpers/claude-pty-runner.ts', 'test/skill-e2e-plan-devex-finding-count.test.ts'],

  // Gate-tier reviewCount-floor counterparts. Catch the May 2026 transcript
  // bug (model wrote a plan-mode plan and ExitPlanMode'd without firing any
  // review-phase AskUserQuestion). Uses runPlanSkillFloorCheck — minimal
  // "did agent fire ANY AUQ?" observer that exits early on first non-permission
  // numbered-option render. ~1-3 min typical wall time per test, ~$2-6 total.
  'plan-eng-finding-floor':      ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts', 'test/fixtures/forcing-finding-seeds.ts', 'test/skill-e2e-plan-eng-finding-floor.test.ts'],
  'plan-ceo-finding-floor':      ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts', 'test/fixtures/forcing-finding-seeds.ts', 'test/skill-e2e-plan-ceo-finding-floor.test.ts'],
  'plan-design-finding-floor':   ['plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts', 'test/fixtures/forcing-finding-seeds.ts', 'test/skill-e2e-plan-design-finding-floor.test.ts'],
  'plan-devex-finding-floor':    ['plan-devex-review/**', PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts', 'test/fixtures/forcing-finding-seeds.ts', 'test/skill-e2e-plan-devex-finding-floor.test.ts'],

  // Multi-finding batching regression — periodic tier complement to the
  // gate-tier finding-floor. Catches the May 2026 transcript shape where
  // a model fires one AUQ then batches the rest into a "## Decisions to
  // confirm" plan write. runPlanSkillFloorCheck cannot detect that shape
  // (it exits on first AUQ); runPlanSkillCounting can.
  'plan-eng-multi-finding-batching': ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-ask-user-format.ts', 'scripts/resolvers/preamble/generate-completion-status.ts', 'scripts/resolvers/review.ts', 'test/helpers/claude-pty-runner.ts', 'test/fixtures/forcing-finding-seeds.ts', 'test/skill-e2e-plan-eng-multi-finding-batching.test.ts'],
  'brain-privacy-gate':           ['scripts/resolvers/preamble/generate-brain-sync-block.ts', 'scripts/resolvers/preamble.ts', 'bin/gstack-brain-sync', 'bin/gstack-artifacts-init', 'bin/gstack-config', 'test/helpers/agent-sdk-runner.ts'],

  // /setup-gbrain Path 4 (Remote MCP) — happy + bad-token end-to-end via
  // Agent SDK. Gate-tier (deterministic stub server, fixed inputs); fires
  // when the skill template, the verify helper, the artifacts-init helper,
  // or the detect script changes.
  'setup-gbrain-remote':          ['setup-gbrain/SKILL.md.tmpl', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_RUNTIME, SETUP_GBRAIN_REMOTE_MCP_RUNTIME, SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME, SETUP_GBRAIN_SYNC_INGEST_RUNTIME, SETUP_GBRAIN_FINALIZATION_RUNTIME, 'bin/gstack-gbrain-mcp-verify', 'bin/gstack-artifacts-init', 'bin/gstack-gbrain-detect', 'bin/gstack-skill-guidance', 'test/helpers/agent-sdk-runner.ts'],
  'setup-gbrain-bad-token':       ['setup-gbrain/SKILL.md.tmpl', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_RUNTIME, SETUP_GBRAIN_REMOTE_MCP_RUNTIME, SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME, SETUP_GBRAIN_SYNC_INGEST_RUNTIME, SETUP_GBRAIN_FINALIZATION_RUNTIME, 'bin/gstack-gbrain-mcp-verify', 'bin/gstack-skill-guidance', 'test/helpers/agent-sdk-runner.ts'],
  'setup-gbrain-supabase-auto-provision-runtime': ['setup-gbrain/**', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_RUNTIME, SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'setup-gbrain-local-init-runtime': ['setup-gbrain/**', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_LOCAL_INIT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'setup-gbrain-remote-mcp-runtime': ['setup-gbrain/**', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_REMOTE_MCP_RUNTIME, SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'setup-gbrain-mcp-registration-runtime': ['setup-gbrain/**', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'setup-gbrain-sync-ingest-runtime': ['setup-gbrain/**', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_SYNC_INGEST_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'setup-gbrain-finalization-runtime': ['setup-gbrain/**', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'sync-gbrain-guidance-runtime': ['sync-gbrain/**', SYNC_GBRAIN_GUIDANCE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-setup-gbrain-runtime.test.ts'],
  'pair-agent-remote-runtime': ['pair-agent/**', PAIR_AGENT_REMOTE_RUNTIME, PAIR_AGENT_REFERENCE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'scripts/resolvers/index.ts', 'test/skill-e2e-pair-agent.test.ts'],

  // AskUserQuestion format regression (RECOMMENDATION + Completeness: N/10)
  // Fires when either template OR the two preamble resolvers change.
  'plan-ceo-review-format-mode':      ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completeness-section.ts', 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md', 'test/helpers/llm-judge.ts'],
  'plan-ceo-review-format-approach':  ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completeness-section.ts', 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md', 'test/helpers/llm-judge.ts'],
  'plan-eng-review-format-coverage':  ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completeness-section.ts', 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md', 'test/helpers/llm-judge.ts'],
  'plan-eng-review-format-kind':      ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble/generate-completeness-section.ts', 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md', 'test/helpers/llm-judge.ts'],

  // v1.7.0.0 Pros/Cons format cadence + format + negative-escape evals.
  // Dependencies: same as format-mode + the 4 plan-review templates + overlay.
  // All periodic-tier (non-deterministic Opus 4.7 behavior).
  'plan-ceo-review-prosons-cadence':  ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, 'plan-devex-review/**', PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'plan-review-prosons-format':       ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, 'plan-devex-review/**', PLAN_DEVEX_PRE_REVIEW_RUNTIME, PLAN_DEVEX_FRAMEWORK_RUNTIME, PLAN_DEVEX_INVESTIGATION_RUNTIME, PLAN_DEVEX_RATING_RUNTIME, PLAN_DEVEX_REVIEW_PASSES_RUNTIME, PLAN_DEVEX_OUTPUT_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'plan-review-prosons-hardstop-neg': ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'plan-review-prosons-neutral-neg':  ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],

  // Expanded coverage (CT3) — 6 non-plan-review skills inherit Pros/Cons via preamble
  'ship-prosons-format':              ['ship/**', TEST_BOOTSTRAP_RUNTIME, SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'office-hours-prosons-format':      ['office-hours/**', OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'investigate-runtime':              ['investigate/**', INVESTIGATE_WORKFLOW_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-investigate-runtime.test.ts'],
  'investigate-prosons-format':       ['investigate/**', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'qa-prosons-format':                ['qa/**', TEST_BOOTSTRAP_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'review-prosons-format':            ['review/**', 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'design-review-prosons-format':     ['design-review/**', DESIGN_REVIEW_SETUP_RUNTIME, TEST_BOOTSTRAP_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, DESIGN_METHODOLOGY_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],
  'document-release-prosons-format':  ['document-release/**', DOCUMENT_RELEASE_AUDIT_RUNTIME, DOCUMENT_RELEASE_MAINTENANCE_RUNTIME, DOCUMENT_RELEASE_FINALIZATION_RUNTIME, 'scripts/resolvers/preamble/generate-ask-user-format.ts', AUQ_RUNTIME, 'scripts/resolvers/preamble.ts', MODEL_OVERLAY_RUNTIME_RESOLVER, MODEL_OVERLAY_RUNTIME, 'model-overlays/opus-4-7.md'],

  // /plan-tune (v1 observational)
  'plan-tune-setup-runtime':       ['plan-tune/**', PLAN_TUNE_SETUP_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/question-tuning.ts', 'bin/gstack-config', 'bin/gstack-developer-profile', 'bin/gstack-paths'],
  'plan-tune-inspect':             ['plan-tune/**', PLAN_TUNE_QUESTION_LOG_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/question-tuning.ts', 'scripts/question-registry.ts', 'scripts/psychographic-signals.ts', 'scripts/one-way-doors.ts', 'bin/gstack-question-log', 'bin/gstack-question-preference', 'bin/gstack-developer-profile'],
  'plan-tune-profile-runtime':     ['plan-tune/**', PLAN_TUNE_PROFILE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/question-tuning.ts', 'scripts/archetypes.ts', 'bin/gstack-question-preference', 'bin/gstack-developer-profile', 'bin/gstack-paths'],
  'plan-tune-preferences-runtime': ['plan-tune/**', PLAN_TUNE_PREFERENCES_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/question-tuning.ts', 'bin/gstack-question-preference', 'bin/gstack-developer-profile', 'bin/gstack-paths'],

  // Codex offering verification
  'codex-offered-office-hours':  ['office-hours/**', OFFICE_HOURS_CLOSING_RUNTIME, CODEX_SECOND_OPINION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'scripts/gen-skill-docs.ts'],
  'codex-offered-ceo-review':    ['plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_REVIEW_SECTIONS_RUNTIME, CODEX_PLAN_REVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'scripts/gen-skill-docs.ts'],
  'codex-offered-design-review': ['plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'codex-offered-eng-review':    ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, CODEX_PLAN_REVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'scripts/gen-skill-docs.ts'],

  // Ship
  'ship-base-branch': ['ship/**', TEST_BOOTSTRAP_RUNTIME, TEST_FAILURE_TRIAGE_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-repo-mode', 'scripts/resolvers/utility.ts', 'bin/gstack-base-branch'],
  'ship-local-workflow': ['ship/**', TEST_BOOTSTRAP_RUNTIME, TEST_FAILURE_TRIAGE_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'ship-core-runtime': ['ship/**', SHIP_PLAN_COMPLETION_RUNTIME, SHIP_BISECTABLE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-workflow.test.ts'],
  'ship-lifecycle-runtime': ['ship/**', SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, TEST_COVERAGE_RUNTIME, REVIEW_ARMY_RUNTIME, REVIEW_CONFIDENCE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-workflow.test.ts'],
  'ship-adversarial-runtime': ['ship/**', SHIP_ADVERSARIAL_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'test/skill-e2e-workflow.test.ts'],
  'ship-version-bump-runtime': ['ship/**', SHIP_VERSION_BUMP_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],
  'ship-changelog-runtime': ['ship/**', SHIP_CHANGELOG_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-workflow.test.ts'],
  'ship-finalization-runtime': ['ship/**', SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],
  'ship-release-gates-runtime': ['ship/**', SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],
  'review-dashboard-via': ['ship/**', REVIEW_DASHBOARD_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'codex/**', 'autoplan/**', 'land-and-deploy/**'],
  'ship-plan-completion': ['ship/**', TEST_BOOTSTRAP_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'ship-plan-verification': ['ship/**', TEST_BOOTSTRAP_RUNTIME, QA_METHODOLOGY_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_DISTRIBUTION_RUNTIME, SHIP_GREPTILE_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_PLAN_VERIFICATION_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERIFICATION_GATE_RUNTIME, SHIP_PUSH_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],

  // Retro
  'retro':                ['retro/**', RETRO_REPO_MODE_RUNTIME, RETRO_GLOBAL_MODE_RUNTIME, 'bin/gstack-skill-guidance'],
  'retro-base-branch':    ['retro/**', RETRO_REPO_MODE_RUNTIME, RETRO_GLOBAL_MODE_RUNTIME, 'bin/gstack-skill-guidance'],
  'retro-repo-runtime':   ['retro/**', RETRO_REPO_MODE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-review.test.ts'],
  'retro-global-runtime': ['retro/**', RETRO_GLOBAL_MODE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-review.test.ts'],

  // Global discover
  'global-discover':   ['bin/gstack-global-discover.ts', 'test/global-discover.test.ts'],

  // CSO
  'cso-full-audit':   ['cso/**', CSO_INFRA_SUPPLY_CHAIN_RUNTIME, CSO_AI_SKILL_SUPPLY_CHAIN_RUNTIME, CSO_FALSE_POSITIVE_RUNTIME, CSO_OWASP_RUNTIME, CSO_REPORT_SAVE_RUNTIME, 'bin/gstack-skill-guidance'],
  'cso-diff-mode':    ['cso/**', CSO_INFRA_SUPPLY_CHAIN_RUNTIME, CSO_AI_SKILL_SUPPLY_CHAIN_RUNTIME, CSO_FALSE_POSITIVE_RUNTIME, CSO_OWASP_RUNTIME, CSO_REPORT_SAVE_RUNTIME, 'bin/gstack-skill-guidance'],
  'cso-infra-scope':  ['cso/**', CSO_INFRA_SUPPLY_CHAIN_RUNTIME, CSO_FALSE_POSITIVE_RUNTIME, CSO_REPORT_SAVE_RUNTIME, 'bin/gstack-skill-guidance'],
  'cso-core-runtime': ['cso/**', CSO_INFRA_SUPPLY_CHAIN_RUNTIME, CSO_AI_SKILL_SUPPLY_CHAIN_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-cso.test.ts'],
  'cso-fp-runtime':   ['cso/**', CSO_FALSE_POSITIVE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-cso.test.ts'],
  'cso-owasp-runtime': ['cso/**', CSO_OWASP_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-cso.test.ts'],
  'cso-report-runtime': ['cso/**', CSO_REPORT_SAVE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-cso.test.ts'],

  // Learnings
  'learnings-show': ['learn/**', 'bin/gstack-learnings-search', 'bin/gstack-learnings-log', 'bin/gstack-skill-learnings', 'scripts/resolvers/learnings.ts'],

  // Session Intelligence (timeline, context recovery, /context-save + /context-restore)
  'timeline-event-flow':            ['bin/gstack-timeline-log', 'bin/gstack-timeline-read'],
  'context-recovery-artifacts':     ['scripts/resolvers/preamble.ts', 'bin/gstack-timeline-log', 'bin/gstack-slug', 'learn/**'],
  'context-save-writes-file':       ['context-save/**', CONTEXT_SAVE_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-slug', 'bin/gstack-paths'],
  'context-restore-loads-latest':   ['context-restore/**', CONTEXT_RESTORE_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-slug', 'bin/gstack-paths'],

  // Context skills E2E (live-fire, Skill-tool routing path) — see
  // test/skill-e2e-context-skills.test.ts. These are periodic-tier because
  // each one spawns claude -p and costs ~$0.20-$0.40. Collectively they
  // verify the thing the /checkpoint → /context-save rename was for.
  'context-save-routing':                  ['context-save/**', CONTEXT_SAVE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/preamble.ts'],
  'context-save-then-restore-roundtrip':   ['context-save/**', CONTEXT_SAVE_RUNTIME, 'context-restore/**', CONTEXT_RESTORE_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-slug', 'bin/gstack-paths'],
  'context-restore-fragment-match':        ['context-restore/**', CONTEXT_RESTORE_RUNTIME, 'bin/gstack-skill-guidance'],
  'context-restore-empty-state':           ['context-restore/**', CONTEXT_RESTORE_RUNTIME, 'bin/gstack-skill-guidance'],
  'context-restore-list-delegates':        ['context-restore/**', CONTEXT_RESTORE_RUNTIME],
  'context-restore-legacy-compat':         ['context-restore/**', CONTEXT_RESTORE_RUNTIME, 'bin/gstack-skill-guidance'],
  'context-save-list-current-branch':      ['context-save/**', CONTEXT_SAVE_LIST_RUNTIME],
  'context-save-list-all-branches':        ['context-save/**', CONTEXT_SAVE_LIST_RUNTIME],

  // Document-release
  'document-release': ['document-release/**', DOCUMENT_RELEASE_AUDIT_RUNTIME, DOCUMENT_RELEASE_MAINTENANCE_RUNTIME, DOCUMENT_RELEASE_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance'],
  'document-release-audit-runtime': ['document-release/**', DOCUMENT_RELEASE_AUDIT_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],
  'document-release-maintenance-runtime': ['document-release/**', DOCUMENT_RELEASE_MAINTENANCE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],
  'document-release-finalization-runtime': ['document-release/**', DOCUMENT_RELEASE_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],

  // Health
  'health-scoring-reporting-runtime': ['health/**', HEALTH_SCORING_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-workflow.test.ts'],

  // Codex (Claude E2E — tests /codex skill via Claude)
  'codex-review': ['codex/**', CODEX_SETUP_RUNTIME, CODEX_REVIEW_RUNTIME, CODEX_CHALLENGE_RUNTIME, CODEX_CONSULT_RUNTIME, 'bin/gstack-skill-guidance'],
  'codex-setup-routing-runtime': ['codex/**', CODEX_SETUP_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'test/skill-e2e-workflow.test.ts'],
  'codex-review-mode-runtime': ['codex/**', CODEX_SETUP_RUNTIME, CODEX_REVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'test/skill-e2e-workflow.test.ts'],
  'codex-modes-runtime': ['codex/**', CODEX_SETUP_RUNTIME, CODEX_CHALLENGE_RUNTIME, CODEX_CONSULT_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-workflow.test.ts'],
  'claude-review-mode-runtime': ['claude/**', CLAUDE_REVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'test/skill-e2e-workflow.test.ts'],
  'claude-modes-runtime': ['claude/**', CLAUDE_CHALLENGE_RUNTIME, CLAUDE_CONSULT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/review.ts', 'test/skill-e2e-workflow.test.ts'],

  // Codex E2E (tests skills via Codex CLI + worktree)
  'codex-discover-skill':  ['codex/**', '.agents/skills/**', 'test/helpers/codex-session-runner.ts', 'lib/worktree.ts'],
  'codex-review-findings': ['review/**', '.agents/skills/gstack-review/**', 'codex/**', 'test/helpers/codex-session-runner.ts', 'lib/worktree.ts'],

  // Gemini E2E — smoke test only (Gemini gets lost in worktrees on complex tasks)
  'gemini-smoke':  ['.agents/skills/**', 'test/helpers/gemini-session-runner.ts', 'lib/worktree.ts'],


  // Coverage audit (shared fixture) + triage + gates
  'ship-coverage-audit': ['ship/**', TEST_BOOTSTRAP_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, TEST_COVERAGE_RUNTIME, 'bin/gstack-skill-guidance', 'test/fixtures/coverage-audit-fixture.ts', 'bin/gstack-repo-mode'],
  'review-coverage-audit': ['review/**', 'test/fixtures/coverage-audit-fixture.ts'],
  'plan-eng-coverage-audit': ['plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, TEST_COVERAGE_RUNTIME, 'bin/gstack-skill-guidance', 'test/fixtures/coverage-audit-fixture.ts'],
  'ship-triage': ['ship/**', TEST_BOOTSTRAP_RUNTIME, TEST_FAILURE_TRIAGE_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-repo-mode'],

  // Plan completion audit + verification
  'ship-plan-completion': ['ship/**', TEST_BOOTSTRAP_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'ship-plan-verification': ['ship/**', TEST_BOOTSTRAP_RUNTIME, QA_METHODOLOGY_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_PLAN_VERIFICATION_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'qa-only/**', 'scripts/gen-skill-docs.ts', 'test/skill-e2e-workflow.test.ts'],
  'ship-idempotency':       ['ship/**', TEST_BOOTSTRAP_RUNTIME, SHIP_EVAL_SUITES_RUNTIME, SHIP_TODOS_RUNTIME, SHIP_WIP_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_COVERAGE_AUDIT_RUNTIME, SHIP_PRELANDING_REVIEW_RUNTIME, SHIP_CROSS_DEDUP_RUNTIME, SHIP_ADVERSARIAL_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts'],
  'review-plan-completion': ['review/**', REVIEW_SCOPE_DRIFT_RUNTIME, REVIEW_PLAN_COMPLETION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],

  // Design
  'design-consultation-core':       ['design-consultation/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_CONSULTATION_PROPOSAL_RUNTIME, DESIGN_CONSULTATION_PREVIEW_RUNTIME, DESIGN_CONSULTATION_RESEARCH_RUNTIME, DESIGN_CONSULTATION_AI_MOCKUPS_RUNTIME, DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts', 'test/helpers/llm-judge.ts'],
  'design-consultation-existing':   ['design-consultation/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_CONSULTATION_PROPOSAL_RUNTIME, DESIGN_CONSULTATION_PREVIEW_RUNTIME, DESIGN_CONSULTATION_AI_MOCKUPS_RUNTIME, DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'design-consultation-research':   ['design-consultation/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_CONSULTATION_PROPOSAL_RUNTIME, DESIGN_CONSULTATION_RESEARCH_RUNTIME, DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'design-consultation-preview':    ['design-consultation/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_CONSULTATION_PREVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'design-consultation-runtime':    ['design-consultation/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_CONSULTATION_PROPOSAL_RUNTIME, DESIGN_CONSULTATION_PREVIEW_RUNTIME, DESIGN_CONSULTATION_RESEARCH_RUNTIME, DESIGN_CONSULTATION_AI_MOCKUPS_RUNTIME, DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'plan-design-review-no-ui-scope': ['plan-design-review/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'design-review-fix':              ['design-review/**', DESIGN_REVIEW_SETUP_RUNTIME, DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, TEST_BOOTSTRAP_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, DESIGN_METHODOLOGY_RUNTIME, DESIGN_REVIEW_FIX_RUNTIME, 'browse/src/**', 'scripts/gen-skill-docs.ts'],
  'design-review-fix-runtime':      ['design-review/**', DESIGN_REVIEW_SETUP_RUNTIME, DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_REVIEW_FIX_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'design-rubric-runtime':          ['design-review/**', 'plan-design-review/**', DESIGN_SETUP_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, DESIGN_METHODOLOGY_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'design-outside-voices-runtime':  ['design-review/**', 'plan-design-review/**', 'design-consultation/**', DESIGN_OUTSIDE_VOICES_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'design-html-pretext-runtime':     ['design-html/**', DESIGN_SETUP_RUNTIME, DESIGN_HTML_INPUT_RUNTIME, DESIGN_HTML_IMPLEMENTATION_RUNTIME, DESIGN_HTML_PRETEXT_RUNTIME, DESIGN_HTML_PREVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'design-html-lifecycle-runtime':   ['design-html/**', DESIGN_SETUP_RUNTIME, DESIGN_HTML_INPUT_RUNTIME, DESIGN_HTML_IMPLEMENTATION_RUNTIME, DESIGN_HTML_PREVIEW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],

  // Design Shotgun
  'design-shotgun-intake-runtime':   ['design-shotgun/**', DESIGN_SETUP_RUNTIME, DESIGN_SHOTGUN_INTAKE_RUNTIME, DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'design-shotgun-generate-runtime': ['design-shotgun/**', DESIGN_SETUP_RUNTIME, DESIGN_SHOTGUN_INTAKE_RUNTIME, DESIGN_SHOTGUN_GENERATE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/design.ts', 'test/skill-e2e-design.test.ts'],
  'design-shotgun-path':            ['design-shotgun/**', DESIGN_SETUP_RUNTIME, DESIGN_SHOTGUN_INTAKE_RUNTIME, DESIGN_SHOTGUN_GENERATE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'design/src/**', 'scripts/resolvers/design.ts'],
  'design-shotgun-session':         ['design-shotgun/**', DESIGN_SETUP_RUNTIME, DESIGN_SHOTGUN_INTAKE_RUNTIME, DESIGN_SHOTGUN_GENERATE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'scripts/resolvers/design.ts'],
  'design-shotgun-full':            ['design-shotgun/**', DESIGN_SETUP_RUNTIME, DESIGN_SHOTGUN_INTAKE_RUNTIME, DESIGN_SHOTGUN_GENERATE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, 'design/src/**', 'browse/src/**'],

  // gstack-upgrade
  'gstack-upgrade-happy-path': ['gstack-upgrade/**', GSTACK_UPGRADE_FLOW_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-workflow.test.ts'],

  // Deploy skills
  'land-and-deploy-workflow':      ['land-and-deploy/**', LAND_DEPLOY_FIRST_RUN_RUNTIME, LAND_DEPLOY_READINESS_RUNTIME, LAND_DEPLOY_VERSION_DRIFT_RUNTIME, LAND_DEPLOY_MERGE_RUNTIME, LAND_DEPLOY_EXECUTION_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts'],
  'land-and-deploy-first-run':     ['land-and-deploy/**', LAND_DEPLOY_FIRST_RUN_RUNTIME, LAND_DEPLOY_READINESS_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/gen-skill-docs.ts', 'bin/gstack-slug'],
  'land-and-deploy-review-gate':   ['land-and-deploy/**', LAND_DEPLOY_READINESS_RUNTIME, LAND_DEPLOY_VERSION_DRIFT_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-review-read'],
  'land-and-deploy-version-drift-runtime': ['land-and-deploy/**', LAND_DEPLOY_VERSION_DRIFT_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-deploy.test.ts'],
  'land-and-deploy-merge-runtime': ['land-and-deploy/**', LAND_DEPLOY_MERGE_RUNTIME, 'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-deploy.test.ts'],
  'canary-workflow':               ['canary/**', CANARY_MONITORING_REPORTING_RUNTIME, 'bin/gstack-skill-guidance', 'browse/src/**'],
  'benchmark-workflow':            ['benchmark/**', BENCHMARK_ANALYSIS_REPORTING_RUNTIME, 'bin/gstack-skill-guidance', 'browse/src/**'],
  'setup-deploy-workflow':         ['setup-deploy/**', SETUP_DEPLOY_PLATFORM_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-deploy-detect', 'scripts/gen-skill-docs.ts', 'test/skill-e2e-deploy.test.ts'],

  // Sidebar agent
  'sidebar-navigate':              ['browse/src/server.ts', 'browse/src/sidebar-agent.ts', 'browse/src/sidebar-utils.ts', 'extension/**'],
  'sidebar-url-accuracy':          ['browse/src/server.ts', 'browse/src/sidebar-agent.ts', 'browse/src/sidebar-utils.ts', 'extension/background.js'],
  'sidebar-css-interaction':       ['browse/src/server.ts', 'browse/src/sidebar-agent.ts', 'browse/src/write-commands.ts', 'browse/src/read-commands.ts', 'browse/src/cdp-inspector.ts', 'extension/**'],

  // Autoplan
  'autoplan-core':  ['autoplan/**', ...BENEFITS_FROM_RUNTIMES, AUTOPLAN_INTAKE_RUNTIME, AUTOPLAN_REVIEW_PHASES_RUNTIME, AUTOPLAN_FINAL_GATE_RUNTIME, 'bin/gstack-skill-guidance', 'plan-ceo-review/**', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, 'plan-eng-review/**', PLAN_ENG_REVIEW_SECTIONS_RUNTIME, 'plan-design-review/**', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME],
  'autoplan-dual-voice': ['autoplan/**', AUTOPLAN_INTAKE_RUNTIME, AUTOPLAN_REVIEW_PHASES_RUNTIME, AUTOPLAN_FINAL_GATE_RUNTIME, 'bin/gstack-skill-guidance', 'codex/**', 'bin/gstack-codex-probe', 'scripts/resolvers/review.ts', 'scripts/resolvers/design.ts'],
  'autoplan-intake-runtime': ['autoplan/**', AUTOPLAN_INTAKE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-autoplan-runtime.test.ts'],
  'autoplan-final-gate-runtime': ['autoplan/**', AUTOPLAN_REVIEW_PHASES_RUNTIME, AUTOPLAN_FINAL_GATE_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-autoplan-runtime.test.ts'],
  'autoplan-review-phases-runtime': ['autoplan/**', AUTOPLAN_REVIEW_PHASES_RUNTIME, 'bin/gstack-skill-guidance', 'test/skill-e2e-autoplan-runtime.test.ts'],

  // Multi-provider benchmark adapters — live API smoke against real claude/codex/gemini CLIs
  'benchmark-providers-live': ['bin/gstack-model-benchmark', 'test/helpers/providers/**', 'test/helpers/benchmark-runner.ts', 'test/helpers/pricing.ts'],

  // Browser-skills Phase 2a — /scrape + /skillify (v1.19.0.0). Gate-tier
  // E2E covers the D1 (provenance guard), D3 (atomic write) contracts plus
  // the basic loop. Shared deps: both skill templates, the D3 helper, the
  // Phase 1 runtime, and the bundled hackernews-frontpage reference (the
  // match-path test relies on it).
  'scrape-match-path': [
    'scrape/**', 'browse/src/browser-skills.ts', 'browse/src/browser-skill-commands.ts',
    'browser-skills/hackernews-frontpage/**',
  ],
  'scrape-prototype-path': [
    'scrape/**', SCRAPE_PROTOTYPE_RUNTIME, 'bin/gstack-skill-guidance', 'browse/src/browser-skills.ts', 'browse/src/browser-skill-commands.ts',
  ],
  'skillify-happy-path': [
    'skillify/**', SKILLIFY_PROVENANCE_RUNTIME, SKILLIFY_SYNTHESIS_RUNTIME, SKILLIFY_STAGE_RUNTIME, SKILLIFY_VERIFY_RUNTIME, 'scrape/**', SCRAPE_PROTOTYPE_RUNTIME, 'bin/gstack-skill-guidance', 'browse/src/browser-skill-write.ts',
    'browse/src/browser-skills.ts', 'browse/src/browser-skill-commands.ts',
  ],
  'skillify-provenance-refusal': [
    'skillify/**', SKILLIFY_PROVENANCE_RUNTIME, 'browse/src/browser-skill-write.ts',
  ],
  'skillify-approval-reject': [
    'skillify/**', SKILLIFY_PROVENANCE_RUNTIME, SKILLIFY_SYNTHESIS_RUNTIME, SKILLIFY_STAGE_RUNTIME, SKILLIFY_VERIFY_RUNTIME, 'scrape/**', SCRAPE_PROTOTYPE_RUNTIME, 'bin/gstack-skill-guidance', 'browse/src/browser-skill-write.ts',
  ],
  'skillify-runtime-contracts': [
    'skillify/**', SKILLIFY_PROVENANCE_RUNTIME, SKILLIFY_SYNTHESIS_RUNTIME, SKILLIFY_STAGE_RUNTIME, SKILLIFY_VERIFY_RUNTIME,
    'bin/gstack-skill-guidance', 'scripts/resolvers/utility.ts', 'test/skill-e2e-skillify.test.ts',
  ],

  // Skill routing — journey-stage tests (depend on ALL skill descriptions)
  'journey-ideation':       ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-plan-eng':       ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-debug':          ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-qa':             ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-code-review':    ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-ship':           ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-docs':           ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-retro':          ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-design-system':  ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
  'journey-visual-qa':      ['*/SKILL.md.tmpl', 'SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],

  // Opus 4.7 behavior evals — keys match testName: values in the test file.
  // Routing sub-tests use template literal `routing-${c.name}` testNames,
  // which the touchfile completeness scanner skips; they inherit selection
  // from the file-level touchfile entry via GLOBAL_TOUCHFILES.
  'fanout-arm-overlay-on':
    ['model-overlays/claude.md', 'model-overlays/opus-4-7.md', MODEL_OVERLAY_RUNTIME, MODEL_OVERLAY_RUNTIME_RESOLVER, 'scripts/models.ts', 'scripts/resolvers/model-overlay.ts'],
  'fanout-arm-overlay-off':
    ['model-overlays/claude.md', 'model-overlays/opus-4-7.md', MODEL_OVERLAY_RUNTIME, MODEL_OVERLAY_RUNTIME_RESOLVER, 'scripts/models.ts', 'scripts/resolvers/model-overlay.ts'],

  // Overlay efficacy harness (SDK) — measures whether overlay nudges change
  // behavior under @anthropic-ai/claude-agent-sdk (closer to real Claude Code
  // than `claude -p`). testNames in the file are template literals so the
  // completeness scanner doesn't require them; these entries exist for
  // diff-based selection accuracy.
  'overlay-harness-opus-4-7-fanout-toy': [
    'model-overlays/**',
    MODEL_OVERLAY_RUNTIME,
    MODEL_OVERLAY_RUNTIME_RESOLVER,
    'test/fixtures/overlay-nudges.ts',
    'test/helpers/agent-sdk-runner.ts',
    'scripts/resolvers/model-overlay.ts',
  ],
  'overlay-harness-opus-4-7-fanout-realistic': [
    'model-overlays/**',
    MODEL_OVERLAY_RUNTIME,
    MODEL_OVERLAY_RUNTIME_RESOLVER,
    'test/fixtures/overlay-nudges.ts',
    'test/helpers/agent-sdk-runner.ts',
    'scripts/resolvers/model-overlay.ts',
  ],
};

/**
 * E2E test tiers — 'gate' blocks PRs, 'periodic' runs weekly/on-demand.
 * Must have exactly the same keys as E2E_TOUCHFILES.
 */
export const E2E_TIERS: Record<string, 'gate' | 'periodic'> = {
  // Browse core — gate (if browse breaks, everything breaks)
  'browse-basic': 'gate',
  'browse-snapshot': 'gate',
  'browse-command-reference-runtime': 'gate',
  'browse-headed-proxy-runtime': 'gate',

  // SKILL.md setup — gate (if setup breaks, no skill works)
  'skillmd-setup-discovery': 'gate',
  'skillmd-no-local-binary': 'gate',
  'skillmd-outside-git': 'gate',
  'session-awareness': 'gate',
  'operational-learning': 'gate',

  // QA — gate for functional, periodic for quality/benchmarks
  'qa-quick': 'gate',
  'qa-b6-static': 'periodic',
  'qa-b7-spa': 'periodic',
  'qa-b8-checkout': 'periodic',
  'qa-only-no-fix': 'gate',     // CRITICAL guardrail: Edit tool forbidden
  'qa-fix-loop': 'periodic',
  'qa-fix-loop-runtime': 'gate',
  'qa-bootstrap': 'gate',

  // Review — gate for functional/guardrails, periodic for quality
  'review-sql-injection': 'gate',     // Security guardrail
  'review-enum-completeness': 'gate',
  'review-base-branch': 'gate',
  'review-design-lite': 'periodic',   // 4/7 threshold is subjective
  'review-coverage-audit': 'gate',
  'review-plan-completion': 'gate',
  'review-dashboard-via': 'gate',
  'review-fix-first-runtime': 'gate',
  'review-lifecycle-runtime': 'gate',

  // Review Army — gate for core functionality, periodic for multi-specialist
  'review-army-migration-safety': 'gate',   // Specialist activation guardrail
  'review-army-perf-n-plus-one': 'gate',    // Specialist activation guardrail
  'review-army-delivery-audit': 'gate',     // Delivery integrity guardrail
  'review-army-quality-score': 'gate',      // Score computation
  'review-army-json-findings': 'gate',      // JSON schema compliance
  'review-advisory-runtime': 'gate',        // Advisory runtime loading regression
  'review-army-red-team': 'periodic',       // Multi-agent coordination
  'review-army-consensus': 'periodic',      // Multi-specialist agreement

  // Office Hours
  'office-hours-spec-review': 'gate',
  'office-hours-forcing-energy': 'gate',       // V1.1 mode-posture regression gate (Sonnet generator)
  'office-hours-context-runtime': 'gate',       // Runtime Phase 1 context loading regression
  'office-hours-mode-runtime': 'gate',         // Runtime mode-section loading regression
  'office-hours-discovery-premise-runtime': 'gate', // Runtime discovery + premise loading regression
  'office-hours-phase4-runtime': 'gate',       // Runtime alternatives + founder-signal loading regression
  'office-hours-visual-design-runtime': 'gate', // Runtime mockup + sketch loading regression
  'office-hours-resource-pool': 'gate',        // Runtime resource-pool loading regression
  'office-hours-design-doc-template': 'gate',  // Runtime design-doc template loading regression
  // 'office-hours-builder-wildness' retiered to periodic in v1.32 contributor
  // wave: this is an LLM-judge creativity score (axis_a ≥4 on a "wildness"
  // posture). Per CLAUDE.md tier-classification rules, non-deterministic
  // quality benchmarks belong in periodic, not gate. The wave's +21-line
  // CJK preamble cascade (#1205) pushed the score from 5/5 → 3/3 on the
  // same /office-hours BUILDER prompt — same model, same fixture — proving
  // the bar is sensitive to preamble-byte changes that have nothing to do
  // with the test's intent (creativity, not preamble compliance).
  'office-hours-builder-wildness': 'periodic',

  // Plan reviews — gate for cheap functional, periodic for Opus quality
  'plan-ceo-review': 'periodic',
  'plan-ceo-review-selective': 'periodic',
  'plan-ceo-review-sections': 'gate',
  'plan-ceo-step0-runtime': 'gate',
  'plan-ceo-principles-runtime': 'gate',
  'plan-ceo-output-runtime': 'gate',
  'plan-ceo-pre-review-runtime': 'gate',
  'plan-ceo-review-benefits': 'gate',
  'plan-ceo-review-expansion-energy': 'gate',  // V1.1 mode-posture regression gate (Opus generator, Sonnet judge)
  'plan-eng-review': 'periodic',
  'plan-eng-review-artifact': 'periodic',
  'plan-eng-lifecycle-runtime': 'gate',
  'plan-eng-review-sections': 'gate',
  'plan-eng-coverage-audit': 'gate',
  'plan-review-report': 'gate',

  // Plan-mode handshake — deterministic safety regression, gate-tier
  'plan-ceo-review-plan-mode': 'gate',
  'plan-eng-review-plan-mode': 'gate',
  'plan-design-review-plan-mode': 'gate',
  'plan-design-review-passes': 'gate',
  'plan-design-review-lifecycle-runtime': 'gate',
  'plan-design-visual-mockups-runtime': 'gate',
  'plan-devex-review-plan-mode': 'gate',
  'plan-devex-review-passes': 'gate',
  'plan-devex-framework-runtime': 'gate',
  'plan-devex-investigation-runtime': 'gate',
  'plan-devex-output-runtime': 'gate',
  'devex-review-audit-runtime': 'gate',
  'plan-mode-no-op': 'gate',
  // v1.21+ auto-mode regression tests
  'office-hours-auto-mode': 'gate',
  'auto-decide-preserved': 'periodic',
  'e2e-harness-audit': 'gate',

  // Real-PTY E2E batch — tier classification:
  //   gate: cheap, deterministic, run on every PR
  //   periodic: long-running or expensive (>$3/run), run weekly
  'ask-user-question-format-pty':            'gate',       // ~$0.50/run, single skill probe
  'plan-ceo-mode-routing':     'periodic',   // ~$3/run, deep navigation through 8-12 prior AskUserQuestions
  'plan-design-with-ui-scope': 'gate',       // ~$0.80/run
  'budget-regression-pty':     'gate',       // free, library-only assertion
  'ship-idempotency-pty':      'periodic',   // ~$3/run, real /ship in plan mode
  'autoplan-chain-pty':        'periodic',   // ~$8/run, all 3 phases sequential

  // Per-finding count + review-report-at-bottom — periodic because each
  // run drives a full skill end-to-end (~25 min, ~$5/run). Sequential
  // execution during calibration; concurrent opt-in only after measured
  // comparison agrees (plan §D15).
  'plan-ceo-finding-count':    'periodic',
  'plan-eng-finding-count':    'periodic',
  'plan-design-finding-count': 'periodic',
  'plan-devex-finding-count':  'periodic',
  'plan-eng-finding-floor':    'gate',
  'plan-ceo-finding-floor':    'gate',
  'plan-design-finding-floor': 'gate',
  'plan-devex-finding-floor':  'gate',
  'plan-eng-multi-finding-batching': 'periodic',

  // Privacy gate for gstack-brain-sync — periodic (non-deterministic LLM call,
  // costs ~$0.30-$0.50 per run, not needed on every commit)
  'brain-privacy-gate': 'periodic',

  // /setup-gbrain Path 4 (Remote MCP) — periodic-tier. The stub HTTP
  // server is deterministic but the model's interpretation of "follow
  // Path 4 only" is not — assertions on which steps the model ran are
  // flaky. The deterministic gate-tier coverage for Path 4 lives in
  // test/setup-gbrain-path4-structure.test.ts (free, <200ms). These
  // E2E tests stay available for on-demand verification of the live
  // model's behavior against a stub MCP server.
  'setup-gbrain-remote': 'periodic',
  'setup-gbrain-bad-token': 'periodic',
  'setup-gbrain-supabase-auto-provision-runtime': 'gate',
  'setup-gbrain-local-init-runtime': 'gate',
  'setup-gbrain-remote-mcp-runtime': 'gate',
  'setup-gbrain-mcp-registration-runtime': 'gate',
  'setup-gbrain-sync-ingest-runtime': 'gate',
  'setup-gbrain-finalization-runtime': 'gate',
  'sync-gbrain-guidance-runtime': 'gate',
  'pair-agent-remote-runtime': 'gate',

  // AskUserQuestion format regression — periodic (Opus 4.7 non-deterministic benchmark)
  'plan-ceo-review-format-mode': 'periodic',
  'plan-ceo-review-format-approach': 'periodic',
  'plan-eng-review-format-coverage': 'periodic',
  'plan-eng-review-format-kind': 'periodic',

  // Office-hours Phase 4 silent-auto-decide regression — periodic (Phase 4
  // requires the agent to invent 2-3 architectures, more open-ended than the
  // 4 plan-format cases above). Reclassify to gate if it turns out stable.
  'office-hours-phase4-fork': 'periodic',
  // judgeRecommendation rubric sanity (fixture-based, ~$0.04/run via Haiku)
  'llm-judge-recommendation': 'periodic',

  // v1.7.0.0 Pros/Cons format — cadence + negative-escape evals (all periodic)
  'plan-ceo-review-prosons-cadence': 'periodic',
  'plan-review-prosons-format': 'periodic',
  'plan-review-prosons-hardstop-neg': 'periodic',
  'plan-review-prosons-neutral-neg': 'periodic',

  // CT3 expanded coverage — non-plan-review skills inheriting Pros/Cons (all periodic)
  'ship-prosons-format': 'periodic',
  'office-hours-prosons-format': 'periodic',
  'investigate-runtime': 'gate',
  'investigate-prosons-format': 'periodic',
  'qa-prosons-format': 'periodic',
  'review-prosons-format': 'periodic',
  'design-review-prosons-format': 'periodic',
  'document-release-prosons-format': 'periodic',

  // /plan-tune — gate (core v1 DX promise: plain-English intent routing)
  'plan-tune-setup-runtime': 'gate',
  'plan-tune-inspect': 'gate',
  'plan-tune-profile-runtime': 'gate',
  'plan-tune-preferences-runtime': 'gate',

  // Codex offering verification
  'codex-offered-office-hours': 'gate',
  'codex-offered-ceo-review': 'gate',
  'codex-offered-design-review': 'gate',
  'codex-offered-eng-review': 'gate',

  // Session Intelligence — gate for data flow, periodic for agent integration
  'timeline-event-flow': 'gate',                   // Binary data flow (no LLM needed)
  'context-recovery-artifacts': 'gate',            // Preamble reads seeded artifacts
  'context-save-writes-file': 'gate',              // /context-save writes a file
  'context-restore-loads-latest': 'gate',          // Cross-branch newest-by-filename restore

  // Context skills live-fire — periodic (each test spawns claude -p, ~$0.20-$0.40)
  'context-save-routing': 'periodic',              // Proves /context-save routes via Skill tool
  'context-save-then-restore-roundtrip': 'periodic', // Full cycle in one session
  'context-restore-fragment-match': 'periodic',    // /context-restore <fragment>
  'context-restore-empty-state': 'periodic',       // Graceful zero-saves message
  'context-restore-list-delegates': 'periodic',    // /context-restore list redirect
  'context-restore-legacy-compat': 'periodic',     // Pre-rename files still load
  'context-save-list-current-branch': 'periodic',  // Default branch filter
  'context-save-list-all-branches': 'periodic',    // --all flag

  // Ship — gate (end-to-end ship path)
  'ship-base-branch': 'gate',
  'ship-local-workflow': 'gate',
  'ship-core-runtime': 'gate',
  'ship-lifecycle-runtime': 'gate',
  'ship-adversarial-runtime': 'gate',
  'ship-version-bump-runtime': 'gate',
  'ship-changelog-runtime': 'gate',
  'ship-finalization-runtime': 'gate',
  'ship-release-gates-runtime': 'gate',
  'ship-coverage-audit': 'gate',
  'ship-triage': 'gate',
  'ship-plan-completion': 'gate',
  'ship-plan-verification': 'gate',
  'ship-idempotency': 'periodic',

  // Retro — gate for cheap branch detection, periodic for full Opus retro
  'retro': 'periodic',
  'retro-base-branch': 'gate',
  'retro-repo-runtime': 'gate',
  'retro-global-runtime': 'gate',

  // Global discover
  'global-discover': 'gate',

  // CSO — gate for security guardrails, periodic for quality
  'cso-full-audit': 'gate',      // Hardcoded secrets detection
  'cso-diff-mode': 'gate',
  'cso-infra-scope': 'periodic',
  'cso-core-runtime': 'gate',
  'cso-fp-runtime': 'gate',
  'cso-owasp-runtime': 'gate',
  'cso-report-runtime': 'gate',

  // Learnings — gate (functional guardrail: seeded learnings must appear)
  'learnings-show': 'gate',

  // Document-release — gate (CHANGELOG guardrail)
  'document-release': 'gate',
  'document-release-audit-runtime': 'gate',
  'document-release-maintenance-runtime': 'gate',
  'document-release-finalization-runtime': 'gate',

  // Health — gate
  'health-scoring-reporting-runtime': 'gate',

  // Codex — periodic (Opus, requires codex CLI)
  'codex-review': 'periodic',
  'codex-setup-routing-runtime': 'gate',
  'codex-review-mode-runtime': 'gate',
  'codex-modes-runtime': 'gate',
  'claude-review-mode-runtime': 'gate',
  'claude-modes-runtime': 'gate',

  // Multi-AI — periodic (require external CLIs)
  'codex-discover-skill': 'periodic',
  'codex-review-findings': 'periodic',
  'gemini-smoke': 'periodic',

  // Design — gate for cheap functional, periodic for Opus/quality
  'design-consultation-core': 'periodic',
  'design-consultation-existing': 'periodic',
  'design-consultation-research': 'gate',
  'design-consultation-preview': 'gate',
  'design-consultation-runtime': 'gate',
  'plan-design-review-no-ui-scope': 'gate',
  'design-review-fix': 'periodic',
  'design-review-fix-runtime': 'gate',
  'design-rubric-runtime': 'gate',
  'design-outside-voices-runtime': 'gate',
  'design-html-pretext-runtime': 'gate',
  'design-html-lifecycle-runtime': 'gate',
  'design-shotgun-intake-runtime': 'gate',
  'design-shotgun-generate-runtime': 'gate',
  'design-shotgun-path': 'gate',
  'design-shotgun-session': 'gate',
  'design-shotgun-full': 'periodic',

  // gstack-upgrade
  'gstack-upgrade-happy-path': 'gate',

  // Deploy skills
  'land-and-deploy-workflow': 'gate',
  'land-and-deploy-first-run': 'gate',
  'land-and-deploy-review-gate': 'gate',
  'land-and-deploy-version-drift-runtime': 'gate',
  'land-and-deploy-merge-runtime': 'gate',
  'canary-workflow': 'gate',
  'benchmark-workflow': 'gate',
  'setup-deploy-workflow': 'gate',

  // Sidebar agent
  'sidebar-navigate': 'periodic',
  'sidebar-url-accuracy': 'periodic',
  'sidebar-css-interaction': 'periodic',

  // Autoplan — periodic (not yet implemented)
  'autoplan-core': 'periodic',
  'autoplan-dual-voice': 'periodic',
  'autoplan-intake-runtime': 'gate',
  'autoplan-final-gate-runtime': 'gate',
  'autoplan-review-phases-runtime': 'gate',

  // Multi-provider benchmark — periodic (requires external CLIs + auth, paid)
  'benchmark-providers-live': 'periodic',

  // Browser-skills Phase 2a — gate (D1/D3 contracts must not silently break)
  'scrape-match-path': 'gate',
  'scrape-prototype-path': 'gate',
  'skillify-happy-path': 'gate',
  'skillify-provenance-refusal': 'gate',
  'skillify-approval-reject': 'gate',
  'skillify-runtime-contracts': 'gate',

  // Skill routing — periodic (LLM routing is non-deterministic)
  'journey-ideation': 'periodic',
  'journey-plan-eng': 'periodic',
  'journey-debug': 'periodic',
  'journey-qa': 'periodic',
  'journey-code-review': 'periodic',
  'journey-ship': 'periodic',
  'journey-docs': 'periodic',
  'journey-retro': 'periodic',
  'journey-design-system': 'periodic',
  'journey-visual-qa': 'periodic',

  // Opus 4.7 overlay evals — periodic (non-deterministic LLM behavior + Opus cost)
  'fanout-arm-overlay-on': 'periodic',
  'fanout-arm-overlay-off': 'periodic',

  // Overlay efficacy harness (SDK, paid) — periodic only
  'overlay-harness-opus-4-7-fanout-toy': 'periodic',
  'overlay-harness-opus-4-7-fanout-realistic': 'periodic',
};

/**
 * LLM-judge test touchfiles — keyed by test description string.
 */
export const LLM_JUDGE_TOUCHFILES: Record<string, string[]> = {
  'command reference table':          ['SKILL.md', 'SKILL.md.tmpl', BROWSE_COMMAND_REFERENCE_RUNTIME, 'browse/src/commands.ts'],
  'snapshot flags reference':         ['SKILL.md', 'SKILL.md.tmpl', 'browse/src/snapshot.ts'],
  'browse/SKILL.md reference':        ['browse/SKILL.md', 'browse/SKILL.md.tmpl', BROWSE_COMMAND_REFERENCE_RUNTIME, BROWSE_WORKFLOWS_RUNTIME, 'browse/src/**'],
  'setup block':                      ['SKILL.md', 'SKILL.md.tmpl'],
  'regression vs baseline':           ['SKILL.md', 'SKILL.md.tmpl', BROWSE_COMMAND_REFERENCE_RUNTIME, 'browse/src/commands.ts', 'test/fixtures/eval-baselines.json'],
  'qa/SKILL.md workflow':             ['qa/SKILL.md', 'qa/SKILL.md.tmpl', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, QA_TRIAGE_RUNTIME, QA_FIX_LOOP_RUNTIME, QA_FINAL_REPORTING_RUNTIME],
  'qa/SKILL.md health rubric':        ['qa/SKILL.md', 'qa/SKILL.md.tmpl', TEST_BOOTSTRAP_RUNTIME, QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME],
  'qa/SKILL.md anti-refusal':         ['qa/SKILL.md', 'qa/SKILL.md.tmpl', 'qa-only/SKILL.md', 'qa-only/SKILL.md.tmpl', QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME],
  'cross-skill greptile consistency': ['review/SKILL.md', 'review/SKILL.md.tmpl', 'ship/SKILL.md', 'ship/SKILL.md.tmpl', 'review/greptile-triage.md', 'retro/SKILL.md', 'retro/SKILL.md.tmpl'],
  'baseline score pinning':           ['SKILL.md', 'SKILL.md.tmpl', 'test/fixtures/eval-baselines.json'],

  // Ship & Release
  'ship/SKILL.md workflow':               ['ship/SKILL.md', 'ship/SKILL.md.tmpl', TEST_BOOTSTRAP_RUNTIME, SHIP_PLAN_COMPLETION_RUNTIME, SHIP_BISECTABLE_RUNTIME, SHIP_VERSION_BUMP_RUNTIME, SHIP_CHANGELOG_RUNTIME, SHIP_FINALIZATION_RUNTIME],
  'document-release/SKILL.md workflow':   ['document-release/SKILL.md', 'document-release/SKILL.md.tmpl', DOCUMENT_RELEASE_AUDIT_RUNTIME, DOCUMENT_RELEASE_MAINTENANCE_RUNTIME, DOCUMENT_RELEASE_FINALIZATION_RUNTIME],

  // Plan Reviews
  'plan-ceo-review/SKILL.md modes':       ['plan-ceo-review/SKILL.md', 'plan-ceo-review/SKILL.md.tmpl', PLAN_CEO_PRE_REVIEW_RUNTIME, PLAN_CEO_CONTEXT_SCAN_RUNTIME, PLAN_CEO_STEP0_RUNTIME],
  'plan-eng-review/SKILL.md sections':    ['plan-eng-review/SKILL.md', 'plan-eng-review/SKILL.md.tmpl', PLAN_ENG_REVIEW_SECTIONS_RUNTIME],
  'plan-design-review/SKILL.md passes':   ['plan-design-review/SKILL.md', 'plan-design-review/SKILL.md.tmpl', PLAN_DESIGN_PRE_REVIEW_RUNTIME, PLAN_DESIGN_SCOPE_RUNTIME, PLAN_DESIGN_MOCKUPS_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME, PLAN_DESIGN_REVIEW_PASSES_RUNTIME, PLAN_DESIGN_OUTPUT_RUNTIME, PLAN_DESIGN_NEXT_STEPS_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME],

  // Design skills
  'design-review/SKILL.md fix loop':      ['design-review/SKILL.md', 'design-review/SKILL.md.tmpl', TEST_BOOTSTRAP_RUNTIME, DESIGN_UX_RUNTIME, DESIGN_HARD_RULES_RUNTIME, DESIGN_METHODOLOGY_RUNTIME, DESIGN_REVIEW_FIX_RUNTIME],
  'design-consultation/SKILL.md research': ['design-consultation/SKILL.md', 'design-consultation/SKILL.md.tmpl', DESIGN_UX_RUNTIME, DESIGN_OUTSIDE_VOICES_RUNTIME, DESIGN_CONSULTATION_PROPOSAL_RUNTIME, DESIGN_CONSULTATION_RESEARCH_RUNTIME, DESIGN_CONSULTATION_AI_MOCKUPS_RUNTIME, DESIGN_CONSULTATION_TASTE_PROFILE_RUNTIME, DESIGN_SHOTGUN_FEEDBACK_RUNTIME],

  // Office Hours
  'office-hours/SKILL.md spec review':    ['office-hours/SKILL.md', 'office-hours/SKILL.md.tmpl', OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, OFFICE_HOURS_BUILDER_MODE_RUNTIME, OFFICE_HOURS_DISCOVERY_RUNTIME, OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME, OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME, OFFICE_HOURS_SPEC_REVIEW_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'scripts/gen-skill-docs.ts'],
  'office-hours/SKILL.md design sketch':  ['office-hours/SKILL.md', 'office-hours/SKILL.md.tmpl', OFFICE_HOURS_STARTUP_DIAGNOSTIC_RUNTIME, OFFICE_HOURS_BUILDER_MODE_RUNTIME, OFFICE_HOURS_DISCOVERY_RUNTIME, OFFICE_HOURS_PREMISE_CHALLENGE_RUNTIME, OFFICE_HOURS_ALTERNATIVES_RUNTIME, OFFICE_HOURS_DESIGN_MOCKUP_RUNTIME, OFFICE_HOURS_DESIGN_SKETCH_RUNTIME, OFFICE_HOURS_FOUNDER_SIGNALS_RUNTIME, OFFICE_HOURS_CLOSING_RUNTIME, 'scripts/gen-skill-docs.ts'],

  // Deploy skills
  'land-and-deploy/SKILL.md workflow':    ['land-and-deploy/SKILL.md', 'land-and-deploy/SKILL.md.tmpl', LAND_DEPLOY_FIRST_RUN_RUNTIME, LAND_DEPLOY_READINESS_RUNTIME, LAND_DEPLOY_VERSION_DRIFT_RUNTIME, LAND_DEPLOY_MERGE_RUNTIME, LAND_DEPLOY_EXECUTION_RUNTIME],
  'canary/SKILL.md monitoring loop':      ['canary/SKILL.md', 'canary/SKILL.md.tmpl', CANARY_MONITORING_REPORTING_RUNTIME],
  'benchmark/SKILL.md perf collection':   ['benchmark/SKILL.md', 'benchmark/SKILL.md.tmpl', BENCHMARK_ANALYSIS_REPORTING_RUNTIME],
  'setup-deploy/SKILL.md platform setup': ['setup-deploy/SKILL.md', 'setup-deploy/SKILL.md.tmpl', SETUP_DEPLOY_PLATFORM_RUNTIME, 'bin/gstack-skill-guidance', 'bin/gstack-deploy-detect'],

  // Other skills
  'retro/SKILL.md instructions':          ['retro/SKILL.md', 'retro/SKILL.md.tmpl', RETRO_REPO_MODE_RUNTIME, RETRO_GLOBAL_MODE_RUNTIME],
  'qa-only/SKILL.md workflow':            ['qa-only/SKILL.md', 'qa-only/SKILL.md.tmpl', 'qa/templates/**', 'qa/references/**', QA_SETUP_RUNTIME, QA_METHODOLOGY_RUNTIME, QA_ONLY_REPORTING_RUNTIME],
  'make-pdf/SKILL.md reference':          ['make-pdf/SKILL.md', 'make-pdf/SKILL.md.tmpl', MAKE_PDF_REFERENCE_RUNTIME, 'scripts/resolvers/make-pdf.ts'],
  'setup-gbrain/SKILL.md workflow':       ['setup-gbrain/SKILL.md', 'setup-gbrain/SKILL.md.tmpl', SETUP_GBRAIN_FLOW_CONTROLS_RUNTIME, SETUP_GBRAIN_LOCAL_INIT_RUNTIME, SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_RUNTIME, SETUP_GBRAIN_REMOTE_MCP_RUNTIME, SETUP_GBRAIN_MCP_REGISTRATION_RUNTIME, SETUP_GBRAIN_SYNC_INGEST_RUNTIME, SETUP_GBRAIN_FINALIZATION_RUNTIME, 'scripts/resolvers/utility.ts'],
  'open-gstack-browser/SKILL.md workflow': ['open-gstack-browser/SKILL.md', 'open-gstack-browser/SKILL.md.tmpl', OPEN_GSTACK_BROWSER_USER_GUIDE_RUNTIME, BROWSE_WORKFLOWS_RUNTIME, 'scripts/resolvers/utility.ts'],
  'gstack-upgrade/SKILL.md upgrade flow': ['gstack-upgrade/SKILL.md', 'gstack-upgrade/SKILL.md.tmpl', GSTACK_UPGRADE_FLOW_RUNTIME],

  // Voice directive
  'voice directive tone':                 ['scripts/resolvers/preamble.ts', 'scripts/resolvers/preamble/generate-voice-directive.ts', 'review/SKILL.md', 'review/SKILL.md.tmpl', 'scripts/gen-skill-docs.ts'],
};

/**
 * Changes to any of these files trigger ALL tests (both E2E and LLM-judge).
 *
 * Keep this list minimal — only files that genuinely affect every test.
 * Scoped dependencies (gen-skill-docs, llm-judge, test-server, worktree,
 * codex/gemini session runners) belong in individual test entries instead.
 */
export const GLOBAL_TOUCHFILES = [
  'test/helpers/session-runner.ts',  // All E2E tests use this runner
  'test/helpers/eval-store.ts',      // All E2E tests store results here
  'test/helpers/touchfiles.ts',      // Self-referential — reclassifying wrong is dangerous
];

// --- Base branch detection ---

/**
 * Detect the base branch by trying refs in order.
 * Returns the first valid ref, or null if none found.
 */
export function detectBaseBranch(cwd: string): string | null {
  for (const ref of ['origin/main', 'origin/master', 'main', 'master']) {
    const result = spawnSync('git', ['rev-parse', '--verify', ref], {
      cwd, stdio: 'pipe', timeout: 3000,
    });
    if (result.status === 0) return ref;
  }
  return null;
}

/**
 * Get list of files changed between base branch and HEAD.
 */
export function getChangedFiles(baseBranch: string, cwd: string): string[] {
  const result = spawnSync('git', ['diff', '--name-only', `${baseBranch}...HEAD`], {
    cwd, stdio: 'pipe', timeout: 5000,
  });
  if (result.status !== 0) return [];
  return result.stdout.toString().trim().split('\n').filter(Boolean);
}

// --- Test selection ---

/**
 * Select tests to run based on changed files.
 *
 * Algorithm:
 * 1. If any changed file matches a global touchfile → run ALL tests
 * 2. Otherwise, for each test, check if any changed file matches its patterns
 * 3. Return selected + skipped lists with reason
 */
export function selectTests(
  changedFiles: string[],
  touchfiles: Record<string, string[]>,
  globalTouchfiles: string[] = GLOBAL_TOUCHFILES,
): { selected: string[]; skipped: string[]; reason: string } {
  const allTestNames = Object.keys(touchfiles);

  // Global touchfile hit → run all
  for (const file of changedFiles) {
    if (globalTouchfiles.some(g => matchGlob(file, g))) {
      return { selected: allTestNames, skipped: [], reason: `global: ${file}` };
    }
  }

  // Per-test matching
  const selected: string[] = [];
  const skipped: string[] = [];
  for (const [testName, patterns] of Object.entries(touchfiles)) {
    const hit = changedFiles.some(f => patterns.some(p => matchGlob(f, p)));
    (hit ? selected : skipped).push(testName);
  }

  return { selected, skipped, reason: 'diff' };
}
