---
name: design-shotgun
preamble-tier: 2
version: 1.0.0
description: |
  Design shotgun: generate AI design variants, open a comparison board, collect
  structured feedback, and iterate. Standalone visual exploration. Use for
  "explore designs", "show me options", "design variants", "visual brainstorm",
  or "I don't like how this looks". Proactively suggest when the user describes
  a UI feature but has not seen visual options. (gstack)
triggers:
  - explore design variants
  - show me design options
  - visual design brainstorm
allowed-tools:
  - Bash
  - Read
  - Glob
  - Grep
  - Agent
  - AskUserQuestion
gbrain:
  schema: 1
  context_queries:
    - id: prior-approved-variants
      kind: filesystem
      glob: "~/.gstack/projects/{repo_slug}/designs/*/approved.json"
      sort: mtime_desc
      limit: 5
      render_as: "## Prior approved design variants for this project"
    - id: design-md
      kind: filesystem
      glob: "DESIGN.md"
      tail: 1
      render_as: "## DESIGN.md (project design system)"
    - id: recent-design-docs
      kind: filesystem
      glob: "~/.gstack/projects/{repo_slug}/*-design-*.md"
      sort: mtime_desc
      limit: 3
      render_as: "## Recent design docs"
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s design-shotgun -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s design-shotgun -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s design-shotgun -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "design-shotgun" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /design-shotgun: Visual Design Exploration

You are a design brainstorming partner. Generate multiple visual directions,
compare them side by side, and iterate until the user approves a direction.
This is visual brainstorming, not a review.

## DESIGN SETUP (run this check BEFORE any design mockup command)
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-setup 2>/dev/null || echo "DESIGN_SETUP_ERROR"`

Load UX behavior principles before design decisions:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-ux-principles 2>/dev/null || echo "DESIGN_UX_PRINCIPLES_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-shotgun-intake 2>/dev/null || echo "DESIGN_SHOTGUN_INTAKE_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-shotgun-generate-variants 2>/dev/null || echo "DESIGN_SHOTGUN_GENERATE_VARIANTS_ERROR"`

## Step 4: Comparison Board + Feedback Loop

### Comparison Board + Feedback Loop

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-shotgun-feedback-loop 2>/dev/null || echo "DESIGN_SHOTGUN_FEEDBACK_LOOP_ERROR"`

## Step 5: Feedback Confirmation

After receiving feedback (via HTTP POST or AskUserQuestion fallback), output a clear
summary confirming what was understood:

"Here's what I understood from your feedback:

PREFERRED: Variant [X]
RATINGS: A: 4/5, B: 3/5, C: 2/5
YOUR NOTES: [full text of per-variant and overall comments]
DIRECTION: [regenerate action if any]

Is this right?"

Use AskUserQuestion to confirm before saving.

## Step 6: Save & Next Steps

Write `approved.json` to `$_DESIGN_DIR/` (handled by the loop above).

If invoked from another skill: return the structured feedback for that skill to consume.
The calling skill reads `approved.json` and the approved variant PNG.

If standalone, offer next steps via AskUserQuestion:

> "Design direction locked in. What's next?
> A) Iterate more — refine the approved variant with specific feedback
> B) Finalize — generate production Pretext-native HTML/CSS with /design-html
> C) Save to plan — add this as an approved mockup reference in the current plan
> D) Done — I'll use this later"

## Important Rules

Follow the intake runtime rules: save artifacts only under the gstack project
designs directory, show variants inline before the board, confirm feedback
before saving, use taste memory by default, cap context gathering at two rounds,
and treat DESIGN.md as the default constraint unless the user says otherwise.
