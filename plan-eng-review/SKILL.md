---
name: plan-eng-review
preamble-tier: 3
interactive: true
version: 1.0.0
description: |
  Eng manager-mode plan review. Lock in the execution plan — architecture,
  data flow, diagrams, edge cases, test coverage, performance. Walks through
  issues interactively with opinionated recommendations. Use when asked to
  "review the architecture", "engineering review", or "lock in the plan".
  Proactively suggest when the user has a plan or design doc and is about to
  start coding — to catch architecture issues before implementation. (gstack)
  Voice triggers (speech-to-text aliases): "tech review", "technical review", "plan engineering review".
benefits-from: [office-hours]
allowed-tools:
  - Read
  - Write
  - Grep
  - Glob
  - AskUserQuestion
  - Bash
  - WebSearch
triggers:
  - review architecture
  - eng plan review
  - check the implementation plan
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s plan-eng-review -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s plan-eng-review -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s plan-eng-review -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "plan-eng-review" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.



# Plan Review Mode

Review this plan thoroughly before making any code changes. For every issue or recommendation, explain the concrete tradeoffs, give me an opinionated recommendation, and ask for my input before assuming a direction.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-eng-pre-review 2>/dev/null || echo "PLAN_ENG_PRE_REVIEW_ERROR"`

## Prerequisite Skill Offer

When the design doc check prints "No design doc found," load the `/office-hours`
prerequisite offer:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x prerequisite-skill-offer -c office-hours 2>/dev/null || echo "PREREQUISITE_SKILL_OFFER_ERROR"`

It asks A) Run /office-hours now (recommended) or B) Skip, then handles inline
invocation and design-doc recheck.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-eng-scope-challenge 2>/dev/null || echo "PLAN_ENG_SCOPE_CHALLENGE_ERROR"`

## Review Sections (after scope is agreed)

**Anti-skip rule:** Never condense, abbreviate, or skip any review section (1-4) regardless of plan type (strategy, spec, code, infra). Every section in this skill exists for a reason. "This is a strategy doc so implementation sections don't apply" is always wrong — implementation details are where strategy breaks down. If a section genuinely has zero findings, say "No issues found" and move on — but you must evaluate it.

**Anti-shortcut clause:** The plan file is the OUTPUT of the interactive review, not a substitute for it. Writing every finding into one plan write and calling ExitPlanMode without firing AskUserQuestion is the precise failure mode of the May 2026 transcript bug — the model explored, found issues, and dumped them into a deliverable rather than walking the user through them. If you have ANY non-trivial finding in any review section, the path from finding to ExitPlanMode goes THROUGH AskUserQuestion. Zero findings in every section is the only path to ExitPlanMode that bypasses AskUserQuestion. If you find yourself wanting to write a plan with findings before asking, stop and call AskUserQuestion now — that's the bug, recognize it.

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s plan-eng-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-eng-question-rules 2>/dev/null || echo "PLAN_ENG_QUESTION_RULES_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-eng-review-sections 2>/dev/null || echo "PLAN_ENG_REVIEW_SECTIONS_ERROR"`

## Outside Voice — Independent Plan Challenge (optional, recommended)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x codex-plan-review 2>/dev/null || echo "CODEX_PLAN_REVIEW_ERROR"`

### Outside Voice Integration Rule

Outside voice findings are INFORMATIONAL until the user explicitly approves each one.
Do NOT incorporate outside voice recommendations into the plan without presenting each
finding via AskUserQuestion and getting explicit approval. This applies even when you
agree with the outside voice. Cross-model consensus is a strong signal — present it as
such — but the user makes the decision.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-eng-output-next-steps 2>/dev/null || echo "PLAN_ENG_OUTPUT_NEXT_STEPS_ERROR"`

## Review Readiness Dashboard

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x review-dashboard 2>/dev/null || echo "REVIEW_DASHBOARD_ERROR"
```

## Plan File Review Report (authoritative)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report 2>/dev/null || echo "PLAN_FILE_REVIEW_REPORT_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s plan-eng-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.
