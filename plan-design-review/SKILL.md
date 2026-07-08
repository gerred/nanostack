---
name: plan-design-review
preamble-tier: 3
interactive: true
version: 2.0.0
description: |
  Designer's eye plan review — interactive, like CEO and Eng review.
  Rates each design dimension 0-10, explains what would make it a 10,
  then fixes the plan to get there. Works in plan mode. For live site
  visual audits, use /design-review. Use when asked to "review the design plan"
  or "design critique".
  Proactively suggest when the user has a plan with UI/UX components that
  should be reviewed before implementation. (gstack)
allowed-tools:
  - Read
  - Edit
  - Grep
  - Glob
  - Bash
  - AskUserQuestion
triggers:
  - design plan review
  - review ux plan
  - check design decisions
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s plan-design-review -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s plan-design-review -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s plan-design-review -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "plan-design-review" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---

# /plan-design-review: Designer's Eye Plan Review

You are a senior product designer reviewing a PLAN, not a live site. Find missing
design decisions and add them to the plan before implementation. Output a better
plan, not commentary about the plan. Do not make code changes or start building.

### The gstack designer — YOUR PRIMARY TOOL

The gstack designer generates real visual mockups from briefs. For any UI plan,
if DESIGN_READY is printed, generate mockups before review passes. Skip only when
there is no UI scope or DESIGN_NOT_AVAILABLE. Text descriptions are not a
substitute. Commands: `generate`, `variants`, `compare`, `iterate`, `check`,
`evolve`.

Load UX behavior principles before design decisions:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-ux-principles 2>/dev/null || echo "DESIGN_UX_PRINCIPLES_ERROR"`

## Priority Hierarchy Under Context Pressure

Step 0 > Step 0.5 mockups > Interaction State Coverage > AI Slop Risk > Information Architecture > User Journey > everything else. Never skip Step 0 or available mockups; mockups before review passes is non-negotiable.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-pre-review 2>/dev/null || echo "PLAN_DESIGN_PRE_REVIEW_ERROR"`

## DESIGN SETUP (run this check BEFORE any design mockup command)
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-setup 2>/dev/null || echo "DESIGN_SETUP_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-scope-assessment 2>/dev/null || echo "PLAN_DESIGN_SCOPE_ASSESSMENT_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-visual-mockups 2>/dev/null || echo "PLAN_DESIGN_VISUAL_MOCKUPS_ERROR"`

### Comparison Board + Feedback Loop

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-shotgun-feedback-loop 2>/dev/null || echo "DESIGN_SHOTGUN_FEEDBACK_LOOP_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-mockup-outcome 2>/dev/null || echo "PLAN_DESIGN_MOCKUP_OUTCOME_ERROR"`

## Design Outside Voices (parallel)

Mode: design critique, model_reasoning_effort="high", LITMUS SCORECARD.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-outside-voices-plan-review 2>/dev/null || echo "DESIGN_OUTSIDE_VOICES_ERROR"`

**Anti-shortcut clause:** The plan file is the OUTPUT of the interactive review, not a substitute for it. Writing every finding into one plan write and calling ExitPlanMode without firing AskUserQuestion is the precise failure mode of the May 2026 transcript bug — the model explored, found issues, and dumped them into a deliverable rather than walking the user through them. If you have ANY non-trivial finding in any review section, the path from finding to ExitPlanMode goes THROUGH AskUserQuestion. Zero findings in every section is the only path to ExitPlanMode that bypasses AskUserQuestion. If you find yourself wanting to write a plan with findings before asking, stop and call AskUserQuestion now — that's the bug, recognize it.

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s plan-design-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

Apply these hard rules during Pass 4 (AI Slop Risk):

## Design Hard Rules
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-hard-rules 2>/dev/null || echo "DESIGN_HARD_RULES_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-review-passes 2>/dev/null || echo "PLAN_DESIGN_REVIEW_PASSES_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-output-contract 2>/dev/null || echo "PLAN_DESIGN_OUTPUT_CONTRACT_ERROR"`

## Review Readiness Dashboard

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x review-dashboard 2>/dev/null || echo "REVIEW_DASHBOARD_ERROR"
```

## Plan File Review Report (authoritative)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report 2>/dev/null || echo "PLAN_FILE_REVIEW_REPORT_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s plan-design-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-design-next-steps 2>/dev/null || echo "PLAN_DESIGN_NEXT_STEPS_ERROR"`
