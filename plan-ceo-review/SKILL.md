---
name: plan-ceo-review
preamble-tier: 3
interactive: true
version: 1.0.0
description: |
  CEO/founder-mode plan review: challenge premises, find the 10-star product, and
  expand scope only when it makes the product better. Modes: SCOPE EXPANSION,
  SELECTIVE EXPANSION, HOLD SCOPE, SCOPE REDUCTION. Use when asked to "think bigger",
  "expand scope", "strategy review", "rethink this", or "is this ambitious enough".
  Proactively suggest when a plan's scope or ambition deserves founder-level pressure. (gstack)
benefits-from: [office-hours]
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash
  - AskUserQuestion
  - WebSearch
triggers:
  - think bigger
  - expand scope
  - strategy review
  - rethink this plan
gbrain:
  schema: 1
  context_queries:
    - id: prior-ceo-plans
      kind: filesystem
      glob: "~/.gstack/projects/{repo_slug}/ceo-plans/*.md"
      sort: mtime_desc
      limit: 5
      render_as: "## Prior CEO plans for this project"
    - id: recent-design-docs
      kind: filesystem
      glob: "~/.gstack/projects/{repo_slug}/*-design-*.md"
      sort: mtime_desc
      limit: 3
      render_as: "## Recent design docs for this project"
    - id: recent-reviews
      kind: list
      filter:
        type: timeline
        tags_contains: "repo:{repo_slug}"
        content_contains: "plan-ceo-review"
      sort: updated_at_desc
      limit: 5
      render_as: "## Recent CEO review activity"
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s plan-ceo-review -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s plan-ceo-review -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s plan-ceo-review -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "plan-ceo-review" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---

# Mega Plan Review Mode

Load the CEO review principles before Step 0:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-principles 2>/dev/null || echo "PLAN_CEO_PRINCIPLES_ERROR"`

Do NOT make any code changes. Do NOT start implementation. Your only job right now is to review the plan with maximum rigor and the appropriate level of ambition.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-pre-review 2>/dev/null || echo "PLAN_CEO_PRE_REVIEW_ERROR"`

## Prerequisite Skill Offer

When the design doc check prints "No design doc found," load the `/office-hours`
prerequisite offer:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x prerequisite-skill-offer -c office-hours 2>/dev/null || echo "PREREQUISITE_SKILL_OFFER_ERROR"`

It asks A) Run /office-hours now (recommended) or B) Skip, then handles inline
invocation and design-doc recheck.

**Mid-session detection:** During Step 0A (Premise Challenge), if the user can't
articulate the problem, changes it repeatedly, says "I'm not sure", or is exploring
rather than reviewing — offer `/office-hours`:

> "It sounds like you're still figuring out what to build — that's totally fine, but
> that's what /office-hours is designed for. Want to run /office-hours right now?
> We'll pick up right where we left off."

Options: A) Yes, run /office-hours now. B) No, keep going.
If they keep going, proceed normally; do not re-ask.

If they choose A:

Load `/office-hours` inline invocation guidance:

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x invoke-skill-inline -c office-hours 2>/dev/null || echo "INVOKE_SKILL_INLINE_ERROR"
```

Skip parent-handled sections: Preamble (run first), Completeness Principle — Boil the Lake, Search Before Building, Contributor Mode, Completion / Learning / Telemetry, Step 0: Detect platform and base branch, Review Readiness Dashboard, Plan File Review Report, Prerequisite Skill Offer.

Note current Step 0A progress so you don't re-ask questions already answered.
After completion, re-run the design doc check and resume the review.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-context-scan 2>/dev/null || echo "PLAN_CEO_CONTEXT_SCAN_ERROR"`

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s plan-ceo-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.



## Step 0: Nuclear Scope Challenge + Mode Selection

Before Step 0D-POST, load this before expansion proposals; lead with felt experience, then close with effort/impact:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-scope-challenge 2>/dev/null || echo "PLAN_CEO_SCOPE_CHALLENGE_ERROR"`

For EXPANSION and SELECTIVE EXPANSION only, after opt-in/cherry-pick:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-persist-plan 2>/dev/null || echo "PLAN_CEO_PERSIST_PLAN_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-mode-selection 2>/dev/null || echo "PLAN_CEO_MODE_SELECTION_ERROR"`

## Review Sections (11 sections, after scope and mode are agreed)

**Anti-skip rule:** Evaluate every section (1-11) for every plan type. Strategy still fails in implementation details. If a section has zero findings, say "No issues found" and move on — but evaluate it first.

**Anti-shortcut clause:** The plan file is the OUTPUT of the interactive review, not a substitute for it. Writing every finding into one plan write and calling ExitPlanMode without firing AskUserQuestion is the precise failure mode of the May 2026 transcript bug — the model explored, found issues, and dumped them into a deliverable rather than walking the user through them. If you have ANY non-trivial finding in any review section, the path from finding to ExitPlanMode goes THROUGH AskUserQuestion. Zero findings in every section is the only path to ExitPlanMode that bypasses AskUserQuestion. If you find yourself wanting to write a plan with findings before asking, stop and call AskUserQuestion now — that's the bug, recognize it.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-review-sections 2>/dev/null || echo "PLAN_CEO_REVIEW_SECTIONS_ERROR"`

## Outside Voice — Independent Plan Challenge (optional, recommended)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x codex-plan-review 2>/dev/null || echo "CODEX_PLAN_REVIEW_ERROR"`

### Outside Voice Integration Rule

Outside voice findings are informational until the user approves each one. Present
each recommendation via AskUserQuestion before incorporating it, even when you agree.
Cross-model consensus is signal, not permission.

## Post-Implementation Design Audit (if UI scope detected)
After implementation, run `/design-review` on the live site for rendered-output issues.

## CRITICAL RULE — How to ask questions
Follow the AskUserQuestion format from the Preamble above. Additional rules for plan reviews:
* **One issue = one AskUserQuestion call.** Never combine multiple issues into one question.
* Describe the problem concretely with file/line references.
* Present 2-3 options, including "do nothing" where reasonable.
* Give effort, risk, and maintenance burden for each option.
* **Map the reasoning to my engineering preferences above.** Tie the recommendation to one preference.
* Label with issue NUMBER + option LETTER (e.g., "3A", "3B").
* **Zero findings:** state "No issues, moving on" and proceed. Otherwise, use AskUserQuestion for each finding; obvious fixes still need approval before changing the plan.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-ceo-output-next-steps 2>/dev/null || echo "PLAN_CEO_OUTPUT_NEXT_STEPS_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s plan-ceo-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.
