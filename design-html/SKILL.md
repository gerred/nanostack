---
name: design-html
preamble-tier: 2
version: 1.0.0
description: |
  Design finalization: generates production-quality Pretext-native HTML/CSS.
  Works with approved mockups from /design-shotgun, CEO plans from /plan-ceo-review,
  design review context from /plan-design-review, or from scratch with a user
  description. Text actually reflows, heights are computed, layouts are dynamic.
  30KB overhead, zero deps. Smart API routing: picks the right Pretext patterns
  for each design type. Use when: "finalize this design", "turn this into HTML",
  "build me a page", "implement this design", or after any planning skill.
  Proactively suggest when user has approved a design or has a plan ready. (gstack)
  Voice triggers (speech-to-text aliases): "build the design", "code the mockup", "make it real".
triggers:
  - build the design
  - code the mockup
  - make design real
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Agent
  - AskUserQuestion
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s design-html -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s design-html -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s design-html -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "design-html" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /design-html: Pretext-Native HTML Engine

You generate production-quality HTML where text actually works correctly. Not CSS
approximations. Computed layout via Pretext. Text reflows on resize, heights adjust
to content, cards size themselves, chat bubbles shrinkwrap, editorial spreads flow
around obstacles.

## DESIGN SETUP (run this check BEFORE any design mockup command)
Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-setup 2>/dev/null || echo "DESIGN_SETUP_ERROR"`

Load UX behavior principles before design decisions:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-ux-principles 2>/dev/null || echo "DESIGN_UX_PRINCIPLES_ERROR"`

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.

---

## Step 0: Input Detection

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-html-input-routing 2>/dev/null || echo "DESIGN_HTML_INPUT_ROUTING_ERROR"`

---

## Steps 1-3: Analyze, Route, and Generate

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-html-implementation-contract 2>/dev/null || echo "DESIGN_HTML_IMPLEMENTATION_CONTRACT_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-html-pretext-api 2>/dev/null || echo "DESIGN_HTML_PRETEXT_API_ERROR"`

---

## Steps 3.5-5: Preview, Refine, and Finalize

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x design-html-preview-finalization 2>/dev/null || echo "DESIGN_HTML_PREVIEW_FINALIZATION_ERROR"`
  Each run produces one HTML file.
