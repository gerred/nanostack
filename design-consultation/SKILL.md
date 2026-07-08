---
name: design-consultation
preamble-tier: 3
version: 1.0.0
description: |
  Design consultation: understand the product, optionally research the landscape,
  propose a complete system (aesthetic, typography, color, layout, spacing, motion),
  generate previews, and write DESIGN.md as the design source of truth. For existing
  sites, use /plan-design-review to infer the system instead.
  Use when asked to "design system", "brand guidelines", or "create DESIGN.md".
  Proactively suggest when starting a new project's UI with no existing
  design system or DESIGN.md. (gstack)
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
  - design system
  - create a brand
  - design from scratch
gbrain:
  schema: 1
  context_queries:
    - id: existing-design-md
      kind: filesystem
      glob: "DESIGN.md"
      tail: 1
      render_as: "## Existing DESIGN.md (if any)"
    - id: prior-design-decisions
      kind: filesystem
      glob: "~/.gstack/projects/{repo_slug}/*-design-*.md"
      sort: mtime_desc
      limit: 3
      render_as: "## Prior design decisions for this project"
    - id: brand-guidelines
      kind: list
      filter:
        type: ceo-plan
        tags_contains: "repo:{repo_slug}"
        content_contains: "brand"
      sort: updated_at_desc
      limit: 3
      render_as: "## Brand-related notes from CEO plans"
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s design-consultation -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s design-consultation -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s design-consultation -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "design-consultation" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /design-consultation: design system, built together

Act as a senior product designer. Listen, research when requested, propose a
coherent system, explain why it fits, and invite adjustment. This is a
consultation, not a form.

## Phase 0: Pre-checks

```bash
ls DESIGN.md design-system.md 2>/dev/null || echo "NO_DESIGN_FILE"
```

- If DESIGN.md exists, read it and ask whether to update, start fresh, or cancel.
- If no DESIGN.md: continue.

```bash
cat README.md 2>/dev/null | head -50
cat package.json 2>/dev/null | head -20
ls src/ app/ pages/ components/ 2>/dev/null | head -30
```

```bash
setopt +o nomatch 2>/dev/null || true  # zsh compat
eval "$(~/.claude/skills/gstack/bin/gstack-slug 2>/dev/null)"
ls ~/.gstack/projects/$SLUG/*office-hours* 2>/dev/null | head -5
ls .context/*office-hours* .context/attachments/*office-hours* 2>/dev/null | head -5
```

Read office-hours output if present; treat it as pre-filled product context.

If the codebase is empty and purpose is unclear, say: *"I don't have a clear picture of what you're building yet. Want to explore first with `/office-hours`? Once we know the product direction, we can set up the design system."*

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.

## DESIGN SETUP (run this check BEFORE any design mockup command)
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-setup 2>/dev/null || echo "DESIGN_SETUP_ERROR"`

Browse is optional for visual research. If `DESIGN_READY`, Phase 5 uses AI
mockups; if `DESIGN_NOT_AVAILABLE`, use the HTML preview fallback.



Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s design-consultation -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

## Phase 1: Product Context

Ask one Q1 covering missing product context. Pre-fill from README/office-hours:
product, user, space, project type, and whether to research the landscape or use
design knowledge. Explicitly say the user can drop into chat; this is not a
rigid form.

Before moving on, ask: *"What's the one thing you want someone to remember after
they see this product for the first time?"* Capture one sentence and make every
later design decision serve it.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-consultation-taste-profile 2>/dev/null || echo "DESIGN_CONSULTATION_TASTE_PROFILE_ERROR"`

If present, use taste profile as demonstrated preference, not a hard constraint.
Depart when the product demands it and explain why.

## Phase 2: Research (only if user said yes)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-consultation-research 2>/dev/null || echo "DESIGN_CONSULTATION_RESEARCH_ERROR"`

## Design Outside Voices (parallel)

Mode: design direction, model_reasoning_effort="medium".

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-outside-voices-consultation 2>/dev/null || echo "DESIGN_OUTSIDE_VOICES_ERROR"`

## Phase 3: The Complete Proposal

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-consultation-proposal-guidance 2>/dev/null || echo "DESIGN_CONSULTATION_PROPOSAL_GUIDANCE_ERROR"`

## Phase 5: Design System Preview (default ON)

Preview the proposed system. Use Path A if `DESIGN_READY`; otherwise Path B.

### Path A: AI mockups

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-consultation-ai-mockups 2>/dev/null || echo "DESIGN_CONSULTATION_AI_MOCKUPS_ERROR"`

### Comparison Board + Feedback Loop

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-shotgun-feedback-loop 2>/dev/null || echo "DESIGN_SHOTGUN_FEEDBACK_LOOP_ERROR"`

### Path B: HTML preview page

```bash
PREVIEW_FILE="/tmp/design-consultation-preview-$(date +%s).html"
```

Write a polished self-contained preview HTML to `$PREVIEW_FILE`, then open it:

```bash
open "$PREVIEW_FILE"
```

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-consultation-preview-output 2>/dev/null || echo "DESIGN_CONSULTATION_PREVIEW_OUTPUT_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s design-consultation -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.



## Important Rules

1. Propose; do not present menus. Let the user adjust.
2. Every recommendation needs a rationale.
3. Coherence beats individually "optimal" mismatches.
4. Never recommend blacklisted or overused fonts as primary unless requested; then explain the tradeoff.
5. The preview page must be beautiful.
6. Treat normal chat as design-partner conversation.
7. Accept the user's final choice; never block DESIGN.md because you disagree.
8. No AI slop. Recommendations, preview, and DESIGN.md must show the taste you propose.
