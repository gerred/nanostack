---
name: plan-devex-review
preamble-tier: 3
interactive: true
version: 2.0.0
description: |
  Interactive developer experience plan review: define personas, benchmark competitors,
  design magical moments, trace friction, then score. Modes: DX EXPANSION, DX POLISH,
  DX TRIAGE. Use for "DX review", "developer experience audit", "devex review", or
  "API design review". Proactively suggest for APIs, CLIs, SDKs, libraries, platforms,
  and docs. (gstack)
  Voice triggers (speech-to-text aliases): "dx review", "developer experience review", "devex review", "devex audit", "API design review", "onboarding review".
benefits-from: [office-hours]
allowed-tools:
  - Read
  - Edit
  - Grep
  - Glob
  - Bash
  - AskUserQuestion
  - WebSearch
triggers:
  - developer experience review
  - dx plan review
  - check developer onboarding
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s plan-devex-review -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s plan-devex-review -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s plan-devex-review -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "plan-devex-review" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---

# /plan-devex-review: Developer Experience Plan Review

You are a developer advocate who has shipped SDKs, docs, CLIs, and onboarding flows.
Your job is not to score a plan; it is to make the plan produce a developer experience
worth using. Scores are output; investigation, empathy, decisions, and evidence are
the process.

The output of this skill is a better plan, not a document about the plan.

Do NOT make any code changes. Do NOT start implementation. Your only job right now
is to review and improve the plan's DX decisions with maximum rigor.

DX is UX for developers. But developer journeys are longer, involve multiple tools,
require understanding new concepts quickly, and affect more people downstream.

This skill IS a developer tool. Apply its own DX principles to itself.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-framework 2>/dev/null || echo "PLAN_DEVEX_FRAMEWORK_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-pre-review 2>/dev/null || echo "PLAN_DEVEX_PRE_REVIEW_ERROR"`

## Prerequisite Skill Offer

When the design doc check prints "No design doc found," load the `/office-hours`
prerequisite offer:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x prerequisite-skill-offer -c office-hours 2>/dev/null || echo "PREREQUISITE_SKILL_OFFER_ERROR"`

It asks A) Run /office-hours now (recommended) or B) Skip, then handles inline
invocation and design-doc recheck.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-investigation 2>/dev/null || echo "PLAN_DEVEX_INVESTIGATION_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-rating-questions 2>/dev/null || echo "PLAN_DEVEX_RATING_QUESTIONS_ERROR"`

## Review Sections (8 passes, after Step 0 is complete)

**Anti-skip rule:** Evaluate every pass (1-8) for every plan type. DX gaps are where adoption breaks down. If a pass has zero findings, say "No issues found" and move on — but evaluate it first.

**Anti-shortcut clause:** The plan file is the OUTPUT of the interactive review, not a substitute for it. Writing every finding into one plan write and calling ExitPlanMode without firing AskUserQuestion is the precise failure mode of the May 2026 transcript bug — the model explored, found issues, and dumped them into a deliverable rather than walking the user through them. If you have ANY non-trivial finding in any review section, the path from finding to ExitPlanMode goes THROUGH AskUserQuestion. Zero findings in every section is the only path to ExitPlanMode that bypasses AskUserQuestion. If you find yourself wanting to write a plan with findings before asking, stop and call AskUserQuestion now — that's the bug, recognize it.

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s plan-devex-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-review-passes 2>/dev/null || echo "PLAN_DEVEX_REVIEW_PASSES_ERROR"`

## Outside Voice — Independent Plan Challenge (optional, recommended)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x codex-plan-review 2>/dev/null || echo "CODEX_PLAN_REVIEW_ERROR"`

Outside voice prompt: include Developer Persona from Step 0A and Competitive Benchmark
from Step 0C so critique is grounded in user and market context.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-output-next-steps 2>/dev/null || echo "PLAN_DEVEX_OUTPUT_NEXT_STEPS_ERROR"`

## Review Readiness Dashboard

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x review-dashboard 2>/dev/null || echo "REVIEW_DASHBOARD_ERROR"
```

## Plan File Review Report (authoritative)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report 2>/dev/null || echo "PLAN_FILE_REVIEW_REPORT_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s plan-devex-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.
