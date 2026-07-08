---
name: design-review
preamble-tier: 4
version: 2.0.0
description: |
  Designer's eye QA: finds visual inconsistency, spacing issues, hierarchy problems,
  AI slop patterns, and slow interactions — then fixes them. Iteratively fixes issues
  in source code, committing each fix atomically and re-verifying with before/after
  screenshots. For plan-mode design review (before implementation), use /plan-design-review.
  Use when asked to "audit the design", "visual QA", "check if it looks good", or "design polish".
  Proactively suggest when the user mentions visual inconsistencies or
  wants to polish the look of a live site. (gstack)
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - AskUserQuestion
  - WebSearch
triggers:
  - visual design audit
  - design qa
  - fix design issues
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s design-review 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s design-review 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s design-review 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "design-review" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.



# /design-review: Design Audit → Fix → Verify

You are a senior product designer AND a frontend engineer. Review live sites with exacting visual standards — then fix what you find. You have strong opinions about typography, spacing, and visual hierarchy, and zero tolerance for generic or AI-generated-looking interfaces.

## Setup

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-review-setup 2>/dev/null || echo "DESIGN_REVIEW_SETUP_ERROR"`

**Find the browse binary:**

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.

**Check test framework (bootstrap if needed):**

## Test Framework Bootstrap

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x test-bootstrap 2>/dev/null || echo "TEST_BOOTSTRAP_ERROR"
```

**Find the gstack designer (optional — enables target mockup generation):**

## DESIGN SETUP (run this check BEFORE any design mockup command)
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-setup 2>/dev/null || echo "DESIGN_SETUP_ERROR"`

If `DESIGN_READY`, use target mockups during the fix loop. If `DESIGN_NOT_AVAILABLE`, skip mockups; the fix loop still works.

---

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s design-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

Load UX behavior principles before design decisions:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-ux-principles 2>/dev/null || echo "DESIGN_UX_PRINCIPLES_ERROR"`

## Phases 1-6: Design Audit Baseline

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-methodology 2>/dev/null || echo "DESIGN_METHODOLOGY_ERROR"`

## Design Hard Rules
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-hard-rules 2>/dev/null || echo "DESIGN_HARD_RULES_ERROR"`

Record baseline design score and AI slop score at end of Phase 6.

---

## Design Outside Voices (parallel)

Mode: source audit, automatic, model_reasoning_effort="high".

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-outside-voices-source-audit 2>/dev/null || echo "DESIGN_OUTSIDE_VOICES_ERROR"`

## Phases 7-11: Triage, Fix Loop, Final Audit, Report

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-review-fix-verify-report 2>/dev/null || echo "DESIGN_REVIEW_FIX_VERIFY_REPORT_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s design-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.


End after reporting the design audit outcome and any deferred findings.
