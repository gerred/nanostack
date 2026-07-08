import type { TemplateContext } from './types';

type RuntimeSectionOptions = {
  section: string;
  error: string;
  runtime: string;
};

export function generateRuntimeSection(ctx: TemplateContext, options: RuntimeSectionOptions): string {
  return `Run: \`${ctx.paths.binDir}/gstack-skill-guidance -x ${options.section} 2>/dev/null || echo "${options.error}"\``;
}

export function generateSlugEval(ctx: TemplateContext): string {
  return `eval "$(${ctx.paths.binDir}/gstack-slug 2>/dev/null)"`;
}

export function generateSlugSetup(ctx: TemplateContext): string {
  return `eval "$(${ctx.paths.binDir}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG`;
}

export function generateBaseBranchDetect(ctx: TemplateContext): string {
  return `## Step 0: Detect platform and base branch
Run: \`BASE_BRANCH="$(${ctx.paths.binDir}/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"\`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, \`origin/HEAD\`, \`origin/main\`, \`origin/master\`, \`main\`.

---`;
}

export function generateGstackUpgradeFlow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'gstack-upgrade-flow',
    error: 'GSTACK_UPGRADE_FLOW_ERROR',
    runtime: 'gstack-upgrade-flow.md',
  });
}

export function generateOpenGstackBrowserUserGuide(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'open-gstack-browser-user-guide',
    error: 'OPEN_GSTACK_BROWSER_USER_GUIDE_ERROR',
    runtime: 'open-gstack-browser-user-guide.md',
  });
}

export function generateDeployBootstrap(_ctx: TemplateContext): string {
  return `\`\`\`bash
# Check for persisted deploy config in CLAUDE.md
DEPLOY_CONFIG=$(grep -A 20 "## Deploy Configuration" CLAUDE.md 2>/dev/null || echo "NO_CONFIG")
echo "$DEPLOY_CONFIG"

# If config exists, parse it
if [ "$DEPLOY_CONFIG" != "NO_CONFIG" ]; then
  PROD_URL=$(echo "$DEPLOY_CONFIG" | grep -i "production.*url" | head -1 | sed 's/.*: *//')
  PLATFORM=$(echo "$DEPLOY_CONFIG" | grep -i "platform" | head -1 | sed 's/.*: *//')
  echo "PERSISTED_PLATFORM:$PLATFORM"
  echo "PERSISTED_URL:$PROD_URL"
fi

# Auto-detect platform from config files
[ -f fly.toml ] && echo "PLATFORM:fly"
[ -f render.yaml ] && echo "PLATFORM:render"
([ -f vercel.json ] || [ -d .vercel ]) && echo "PLATFORM:vercel"
[ -f netlify.toml ] && echo "PLATFORM:netlify"
[ -f Procfile ] && echo "PLATFORM:heroku"
([ -f railway.json ] || [ -f railway.toml ]) && echo "PLATFORM:railway"

# Detect deploy workflows
for f in $(find .github/workflows -maxdepth 1 \\( -name '*.yml' -o -name '*.yaml' \\) 2>/dev/null); do
  [ -f "$f" ] && grep -qiE "deploy|release|production|cd" "$f" 2>/dev/null && echo "DEPLOY_WORKFLOW:$f"
  [ -f "$f" ] && grep -qiE "staging" "$f" 2>/dev/null && echo "STAGING_WORKFLOW:$f"
done
\`\`\`

If \`PERSISTED_PLATFORM\` and \`PERSISTED_URL\` were found in CLAUDE.md, use them directly
and skip manual detection. If no persisted config exists, use the auto-detected platform
to guide deploy verification. If nothing is detected, ask the user via AskUserQuestion
in the decision tree below.

If you want to persist deploy settings for future runs, suggest the user run \`/setup-deploy\`.`;
}

export function generateLandDeployFirstRun(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'land-deploy-first-run',
    error: 'LAND_DEPLOY_FIRST_RUN_ERROR',
    runtime: 'land-deploy-first-run.md',
  });
}

export function generateLandDeployReadinessGate(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'land-deploy-readiness-gate',
    error: 'LAND_DEPLOY_READINESS_GATE_ERROR',
    runtime: 'land-deploy-readiness-gate.md',
  });
}

export function generateLandDeployVersionDrift(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'land-deploy-version-drift',
    error: 'LAND_DEPLOY_VERSION_DRIFT_ERROR',
    runtime: 'land-deploy-version-drift.md',
  });
}

export function generateLandDeployMerge(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'land-deploy-merge',
    error: 'LAND_DEPLOY_MERGE_ERROR',
    runtime: 'land-deploy-merge.md',
  });
}

export function generateLandDeployExecution(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'land-deploy-execution',
    error: 'LAND_DEPLOY_EXECUTION_ERROR',
    runtime: 'land-deploy-execution.md',
  });
}

export function generateOfficeHoursResourcePool(ctx: TemplateContext): string {
  return `Load Founder Resources before selecting resources:

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x office-hours-resources 2>/dev/null || echo "OFFICE_HOURS_RESOURCES_ERROR"
\`\`\`

Use output pool plus selection/dedup rules.`;
}

export function generateOfficeHoursContextGathering(ctx: TemplateContext): string {
  return `Load Phase 1 context before the goal AskUserQuestion:

${generateRuntimeSection(ctx, {
    section: 'office-hours-context-gathering',
    error: 'OFFICE_HOURS_CONTEXT_GATHERING_ERROR',
    runtime: 'office-hours-context-gathering.md',
  })}`;
}

export function generateOfficeHoursStartupDiagnostic(ctx: TemplateContext): string {
  return `On Startup mode, load Phase 2A operating principles before output:

${generateRuntimeSection(ctx, {
    section: 'office-hours-startup-diagnostic',
    error: 'OFFICE_HOURS_STARTUP_DIAGNOSTIC_ERROR',
    runtime: 'office-hours-startup-diagnostic.md',
  })}`;
}

export function generateOfficeHoursBuilderMode(ctx: TemplateContext): string {
  return `On Builder mode, load Phase 2B operating principles before output:

${generateRuntimeSection(ctx, {
    section: 'office-hours-builder-mode',
    error: 'OFFICE_HOURS_BUILDER_MODE_ERROR',
    runtime: 'office-hours-builder-mode.md',
  })}`;
}

export function generateOfficeHoursDiscovery(ctx: TemplateContext): string {
  return `After Phase 2 captures the problem:

${generateRuntimeSection(ctx, {
    section: 'office-hours-discovery',
    error: 'OFFICE_HOURS_DISCOVERY_ERROR',
    runtime: 'office-hours-discovery.md',
  })}`;
}

export function generateOfficeHoursPremiseChallenge(ctx: TemplateContext): string {
  return `Before proposing solutions, load Phase 3 premise challenge:

${generateRuntimeSection(ctx, {
    section: 'office-hours-premise-challenge',
    error: 'OFFICE_HOURS_PREMISE_CHALLENGE_ERROR',
    runtime: 'office-hours-premise-challenge.md',
  })}`;
}

export function generateOfficeHoursAlternatives(ctx: TemplateContext): string {
  return `## Phase 4: Alternatives Generation

Before generating approaches:

${generateRuntimeSection(ctx, {
    section: 'office-hours-alternatives',
    error: 'OFFICE_HOURS_ALTERNATIVES_ERROR',
    runtime: 'office-hours-alternatives.md',
  })}`;
}

export function generateOfficeHoursFounderSignals(ctx: TemplateContext): string {
  return `## Phase 4.5: Founder Signal Synthesis

Before Phase 5:

${generateRuntimeSection(ctx, {
    section: 'office-hours-founder-signals',
    error: 'OFFICE_HOURS_FOUNDER_SIGNALS_ERROR',
    runtime: 'office-hours-founder-signals.md',
  })}`;
}

export function generateOfficeHoursDesignDocTemplates(ctx: TemplateContext): string {
  return `Load design-doc templates before writing Phase 5:

${generateRuntimeSection(ctx, {
    section: 'office-hours-design-doc-templates',
    error: 'OFFICE_HOURS_DESIGN_DOC_TEMPLATES_ERROR',
    runtime: 'office-hours-design-doc-templates.md',
  })}`;
}

export function generateOfficeHoursClosing(ctx: TemplateContext): string {
  return `## Phase 6: Handoff

${generateRuntimeSection(ctx, {
    section: 'office-hours-closing',
    error: 'OFFICE_HOURS_CLOSING_ERROR',
    runtime: 'office-hours-closing.md',
  })}`;
}

export function generatePlanCeoReviewSections(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-ceo-review-sections',
    error: 'PLAN_CEO_REVIEW_SECTIONS_ERROR',
    runtime: 'plan-ceo-review-sections.md',
  });
}

export function generatePlanCeoPrinciples(ctx: TemplateContext): string {
  return `Load the CEO review principles before Step 0:

${generateRuntimeSection(ctx, {
    section: 'plan-ceo-principles',
    error: 'PLAN_CEO_PRINCIPLES_ERROR',
    runtime: 'plan-ceo-principles.md',
  })}`;
}

export function generatePlanCeoPreReview(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-ceo-pre-review',
    error: 'PLAN_CEO_PRE_REVIEW_ERROR',
    runtime: 'plan-ceo-pre-review.md',
  });
}

export function generatePlanCeoContextScan(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-ceo-context-scan',
    error: 'PLAN_CEO_CONTEXT_SCAN_ERROR',
    runtime: 'plan-ceo-context-scan.md',
  });
}

export function generatePlanCeoScopeChallenge(ctx: TemplateContext): string {
  return `Before Step 0D-POST, load this before expansion proposals; lead with felt experience, then close with effort/impact:

${generateRuntimeSection(ctx, {
    section: 'plan-ceo-scope-challenge',
    error: 'PLAN_CEO_SCOPE_CHALLENGE_ERROR',
    runtime: 'plan-ceo-scope-challenge.md',
  })}`;
}

export function generatePlanCeoPersistPlan(ctx: TemplateContext): string {
  return `For EXPANSION and SELECTIVE EXPANSION only, after opt-in/cherry-pick:

${generateRuntimeSection(ctx, {
    section: 'plan-ceo-persist-plan',
    error: 'PLAN_CEO_PERSIST_PLAN_ERROR',
    runtime: 'plan-ceo-persist-plan.md',
  })}`;
}

export function generatePlanCeoModeSelection(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-ceo-mode-selection',
    error: 'PLAN_CEO_MODE_SELECTION_ERROR',
    runtime: 'plan-ceo-mode-selection.md',
  });
}

export function generatePlanCeoOutputNextSteps(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-ceo-output-next-steps',
    error: 'PLAN_CEO_OUTPUT_NEXT_STEPS_ERROR',
    runtime: 'plan-ceo-output-next-steps.md',
  });
}

export function generatePlanDevexPreReview(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-devex-pre-review',
    error: 'PLAN_DEVEX_PRE_REVIEW_ERROR',
    runtime: 'plan-devex-pre-review.md',
  });
}

export function generatePlanDevexInvestigation(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-devex-investigation',
    error: 'PLAN_DEVEX_INVESTIGATION_ERROR',
    runtime: 'plan-devex-investigation.md',
  });
}

export function generatePlanDevexRatingQuestions(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-devex-rating-questions',
    error: 'PLAN_DEVEX_RATING_QUESTIONS_ERROR',
    runtime: 'plan-devex-rating-questions.md',
  });
}

export function generatePlanDevexReviewPasses(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-devex-review-passes',
    error: 'PLAN_DEVEX_REVIEW_PASSES_ERROR',
    runtime: 'plan-devex-review-passes.md',
  });
}

export function generatePlanDevexOutputNextSteps(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-devex-output-next-steps',
    error: 'PLAN_DEVEX_OUTPUT_NEXT_STEPS_ERROR',
    runtime: 'plan-devex-output-next-steps.md',
  });
}

export function generatePlanDesignVisualMockups(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-visual-mockups',
    error: 'PLAN_DESIGN_VISUAL_MOCKUPS_ERROR',
    runtime: 'plan-design-visual-mockups.md',
  });
}

export function generatePlanDesignPreReview(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-pre-review',
    error: 'PLAN_DESIGN_PRE_REVIEW_ERROR',
    runtime: 'plan-design-pre-review.md',
  });
}

export function generatePlanDesignScopeAssessment(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-scope-assessment',
    error: 'PLAN_DESIGN_SCOPE_ASSESSMENT_ERROR',
    runtime: 'plan-design-scope-assessment.md',
  });
}

export function generatePlanDesignMockupOutcome(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-mockup-outcome',
    error: 'PLAN_DESIGN_MOCKUP_OUTCOME_ERROR',
    runtime: 'plan-design-mockup-outcome.md',
  });
}

export function generatePlanDesignReviewPasses(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-review-passes',
    error: 'PLAN_DESIGN_REVIEW_PASSES_ERROR',
    runtime: 'plan-design-review-passes.md',
  });
}

export function generatePlanDesignOutputContract(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-output-contract',
    error: 'PLAN_DESIGN_OUTPUT_CONTRACT_ERROR',
    runtime: 'plan-design-output-contract.md',
  });
}

export function generatePlanDesignNextSteps(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-design-next-steps',
    error: 'PLAN_DESIGN_NEXT_STEPS_ERROR',
    runtime: 'plan-design-next-steps.md',
  });
}

export function generatePlanEngPreReview(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-eng-pre-review',
    error: 'PLAN_ENG_PRE_REVIEW_ERROR',
    runtime: 'plan-eng-pre-review.md',
  });
}

export function generatePlanEngScopeChallenge(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-eng-scope-challenge',
    error: 'PLAN_ENG_SCOPE_CHALLENGE_ERROR',
    runtime: 'plan-eng-scope-challenge.md',
  });
}

export function generatePlanEngQuestionRules(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-eng-question-rules',
    error: 'PLAN_ENG_QUESTION_RULES_ERROR',
    runtime: 'plan-eng-question-rules.md',
  });
}

export function generatePlanEngReviewSections(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-eng-review-sections',
    error: 'PLAN_ENG_REVIEW_SECTIONS_ERROR',
    runtime: 'plan-eng-review-sections.md',
  });
}

export function generatePlanEngOutputNextSteps(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'plan-eng-output-next-steps',
    error: 'PLAN_ENG_OUTPUT_NEXT_STEPS_ERROR',
    runtime: 'plan-eng-output-next-steps.md',
  });
}

export function generateShipVersionBump(ctx: TemplateContext): string {
  return `## Step 12: Version bump

${generateRuntimeSection(ctx, {
    section: 'ship-version-bump',
    error: 'SHIP_VERSION_BUMP_ERROR',
    runtime: 'ship-version-bump.md',
  })}`;
}

export function generateShipDistributionPipeline(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-distribution-pipeline',
    error: 'SHIP_DISTRIBUTION_PIPELINE_ERROR',
    runtime: 'ship-distribution-pipeline.md',
  });
}

export function generateShipGreptileReview(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-greptile-review',
    error: 'SHIP_GREPTILE_REVIEW_ERROR',
    runtime: 'ship-greptile-review.md',
  });
}

export function generateShipPlanCompletionAudit(ctx: TemplateContext): string {
  return `## Step 8: Plan Completion Audit

${generateRuntimeSection(ctx, {
    section: 'ship-plan-completion-audit',
    error: 'SHIP_PLAN_COMPLETION_AUDIT_ERROR',
    runtime: 'ship-plan-completion-audit.md',
  })}`;
}

export function generateShipCoverageAudit(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-coverage-audit',
    error: 'SHIP_COVERAGE_AUDIT_ERROR',
    runtime: 'ship-coverage-audit.md',
  });
}

export function generateShipPrelandingReview(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-prelanding-review',
    error: 'SHIP_PRELANDING_REVIEW_ERROR',
    runtime: 'ship-prelanding-review.md',
  });
}

export function generateShipBisectableCommits(ctx: TemplateContext): string {
  return `${generateRuntimeSection(ctx, {
    section: 'ship-bisectable-commits',
    error: 'SHIP_BISECTABLE_COMMITS_ERROR',
    runtime: 'ship-bisectable-commits.md',
  })}

Host-specific co-author trailer for the final VERSION/CHANGELOG/TODOS commit:
\`${generateCoAuthorTrailer(ctx)}\`

Substitute this trailer for <HOST_CO_AUTHOR_TRAILER_FROM_LOADER>.`;
}

export function generateShipVerificationGate(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-verification-gate',
    error: 'SHIP_VERIFICATION_GATE_ERROR',
    runtime: 'ship-verification-gate.md',
  });
}

export function generateShipPush(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-push',
    error: 'SHIP_PUSH_ERROR',
    runtime: 'ship-push.md',
  });
}

export function generateShipFinalization(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'ship-finalization',
    error: 'SHIP_FINALIZATION_ERROR',
    runtime: 'ship-finalization.md',
  });
}

export function generateRetroGlobalMode(ctx: TemplateContext): string {
  return `Global Retrospective Mode runtime:

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x retro-global-mode 2>/dev/null || echo "RETRO_GLOBAL_MODE_ERROR"
\`\`\`

Follow output for \`/retro global\` and \`/retro global <window>\`.`;
}

export function generateRetroRepoMode(ctx: TemplateContext): string {
  return `Standard Repo Retrospective Mode runtime:

\`\`\`bash
${ctx.paths.binDir}/gstack-skill-guidance -x retro-repo-mode 2>/dev/null || echo "RETRO_REPO_MODE_ERROR"
\`\`\`

Follow output for \`/retro\`, \`/retro <window>\`, \`/retro compare\`, and \`/retro compare <window>\`.`;
}

export function generateSetupGbrainSupabaseAutoProvision(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-supabase-auto-provision',
    error: 'SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_ERROR',
    runtime: 'setup-gbrain-supabase-auto-provision.md',
  });
}

export function generateSetupGbrainFlowControls(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-flow-controls',
    error: 'SETUP_GBRAIN_FLOW_CONTROLS_ERROR',
    runtime: 'setup-gbrain-flow-controls.md',
  });
}

export function generateSetupGbrainLocalInit(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-local-init',
    error: 'SETUP_GBRAIN_LOCAL_INIT_ERROR',
    runtime: 'setup-gbrain-local-init.md',
  });
}

export function generateSetupGbrainRemoteMcp(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-remote-mcp',
    error: 'SETUP_GBRAIN_REMOTE_MCP_ERROR',
    runtime: 'setup-gbrain-remote-mcp.md',
  });
}

export function generateSetupGbrainMcpRegistration(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-mcp-registration',
    error: 'SETUP_GBRAIN_MCP_REGISTRATION_ERROR',
    runtime: 'setup-gbrain-mcp-registration.md',
  });
}

export function generateSetupGbrainSyncIngest(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-sync-ingest',
    error: 'SETUP_GBRAIN_SYNC_INGEST_ERROR',
    runtime: 'setup-gbrain-sync-ingest.md',
  });
}

export function generateSetupGbrainFinalization(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'setup-gbrain-finalization',
    error: 'SETUP_GBRAIN_FINALIZATION_ERROR',
    runtime: 'setup-gbrain-finalization.md',
  });
}

export function generateAutoplanFinalGate(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'autoplan-final-gate',
    error: 'AUTOPLAN_FINAL_GATE_ERROR',
    runtime: 'autoplan-final-gate.md',
  });
}

export function generateAutoplanIntakePreflight(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'autoplan-intake-preflight',
    error: 'AUTOPLAN_INTAKE_PREFLIGHT_ERROR',
    runtime: 'autoplan-intake-preflight.md',
  });
}

export function generateAutoplanReviewPhases(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'autoplan-review-phases',
    error: 'AUTOPLAN_REVIEW_PHASES_ERROR',
    runtime: 'autoplan-review-phases.md',
  });
}

export function generatePairAgentRemote(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'pair-agent-remote',
    error: 'PAIR_AGENT_REMOTE_ERROR',
    runtime: 'pair-agent-remote.md',
  });
}

export function generatePairAgentReference(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'pair-agent-reference',
    error: 'PAIR_AGENT_REFERENCE_ERROR',
    runtime: 'pair-agent-reference.md',
  });
}

export function generateBenchmarkAnalysisReporting(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'benchmark-analysis-reporting',
    error: 'BENCHMARK_ANALYSIS_REPORTING_ERROR',
    runtime: 'benchmark-analysis-reporting.md',
  });
}

export function generateCanaryMonitoringReporting(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'canary-monitoring-reporting',
    error: 'CANARY_MONITORING_REPORTING_ERROR',
    runtime: 'canary-monitoring-reporting.md',
  });
}

export function generateCsoFalsePositiveVerification(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'cso-false-positive-verification',
    error: 'CSO_FALSE_POSITIVE_VERIFICATION_ERROR',
    runtime: 'cso-false-positive-verification.md',
  });
}

export function generateCsoOwaspStrideData(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'cso-owasp-stride-data',
    error: 'CSO_OWASP_STRIDE_DATA_ERROR',
    runtime: 'cso-owasp-stride-data.md',
  });
}

export function generateCsoInfraSupplyChain(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'cso-infra-supply-chain',
    error: 'CSO_INFRA_SUPPLY_CHAIN_ERROR',
    runtime: 'cso-infra-supply-chain.md',
  });
}

export function generateCsoAiSkillSupplyChain(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'cso-ai-skill-supply-chain',
    error: 'CSO_AI_SKILL_SUPPLY_CHAIN_ERROR',
    runtime: 'cso-ai-skill-supply-chain.md',
  });
}

export function generateCsoReportSave(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'cso-report-save',
    error: 'CSO_REPORT_SAVE_ERROR',
    runtime: 'cso-report-save.md',
  });
}

export function generateQaFixLoop(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'qa-fix-loop',
    error: 'QA_FIX_LOOP_ERROR',
    runtime: 'qa-fix-loop.md',
  });
}

export function generateQaSetup(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'qa-setup',
    error: 'QA_SETUP_ERROR',
    runtime: 'qa-setup.md',
  });
}

export function generateQaTriage(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'qa-triage',
    error: 'QA_TRIAGE_ERROR',
    runtime: 'qa-triage.md',
  });
}

export function generateQaFinalReporting(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'qa-final-reporting',
    error: 'QA_FINAL_REPORTING_ERROR',
    runtime: 'qa-final-reporting.md',
  });
}

export function generateQaOnlyReporting(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'qa-only-reporting',
    error: 'QA_ONLY_REPORTING_ERROR',
    runtime: 'qa-only-reporting.md',
  });
}

export function generateContextSaveFlow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'context-save-flow',
    error: 'CONTEXT_SAVE_FLOW_ERROR',
    runtime: 'context-save-flow.md',
  });
}

export function generateContextSaveListFlow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'context-save-list-flow',
    error: 'CONTEXT_SAVE_LIST_FLOW_ERROR',
    runtime: 'context-save-list-flow.md',
  });
}

export function generateContextRestoreFlow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'context-restore-flow',
    error: 'CONTEXT_RESTORE_FLOW_ERROR',
    runtime: 'context-restore-flow.md',
  });
}

export function generateDocumentReleaseFinalization(ctx: TemplateContext): string {
  return `Use this co-author trailer if you create the docs commit:

\`\`\`text
${generateCoAuthorTrailer(ctx)}
\`\`\`

${generateRuntimeSection(ctx, {
    section: 'document-release-finalization',
    error: 'DOCUMENT_RELEASE_FINALIZATION_ERROR',
    runtime: 'document-release-finalization.md',
  })}`;
}

export function generateDocumentReleaseAudit(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'document-release-audit-workflow',
    error: 'DOCUMENT_RELEASE_AUDIT_ERROR',
    runtime: 'document-release-audit-workflow.md',
  });
}

export function generateDocumentReleaseMaintenance(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'document-release-maintenance',
    error: 'DOCUMENT_RELEASE_MAINTENANCE_ERROR',
    runtime: 'document-release-maintenance.md',
  });
}

export function generateSkillifyProvenanceNaming(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'skillify-provenance-naming',
    error: 'SKILLIFY_PROVENANCE_NAMING_ERROR',
    runtime: 'skillify-provenance-naming.md',
  });
}

export function generateSkillifyArtifactSynthesis(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'skillify-artifact-synthesis',
    error: 'SKILLIFY_ARTIFACT_SYNTHESIS_ERROR',
    runtime: 'skillify-artifact-synthesis.md',
  });
}

export function generateSkillifyStageApproval(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'skillify-stage-approval',
    error: 'SKILLIFY_STAGE_APPROVAL_ERROR',
    runtime: 'skillify-stage-approval.md',
  });
}

export function generateSkillifyVerifyLimits(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'skillify-verify-limits',
    error: 'SKILLIFY_VERIFY_LIMITS_ERROR',
    runtime: 'skillify-verify-limits.md',
  });
}

export function generateScrapePrototypeFlow(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'scrape-prototype-flow',
    error: 'SCRAPE_PROTOTYPE_FLOW_ERROR',
    runtime: 'scrape-prototype-flow.md',
  });
}

export function generateQAMethodology(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'qa-methodology',
    error: 'QA_METHODOLOGY_ERROR',
    runtime: 'qa-methodology.md',
  });
}

export function generateHealthScoringReporting(ctx: TemplateContext): string {
  return generateRuntimeSection(ctx, {
    section: 'health-scoring-reporting',
    error: 'HEALTH_SCORING_REPORTING_ERROR',
    runtime: 'health-scoring-reporting.md',
  });
}

export function generateCoAuthorTrailer(ctx: TemplateContext): string {
  const { getHostConfig } = require('../../hosts/index');
  const hostConfig = getHostConfig(ctx.host);
  return hostConfig.coAuthorTrailer || 'Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>';
}

export function generateChangelogWorkflow(ctx: TemplateContext): string {
  return `## Step 13: CHANGELOG (auto-generate)

${generateRuntimeSection(ctx, {
  section: 'ship-changelog-workflow',
  error: 'SHIP_CHANGELOG_WORKFLOW_ERROR',
  runtime: 'ship-changelog-workflow.md',
})}`;
}
