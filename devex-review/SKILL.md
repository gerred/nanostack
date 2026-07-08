---
name: devex-review
preamble-tier: 3
version: 1.0.0
description: |
  Live developer experience audit. Uses the browse tool to actually TEST the
  developer experience: navigates docs, tries the getting started flow, times
  TTHW, screenshots error messages, evaluates CLI help text. Produces a DX
  scorecard with evidence. Compares against /plan-devex-review scores if they
  exist (the boomerang: plan said 3 minutes, reality says 8). Use when asked to
  "test the DX", "DX audit", "developer experience test", or "try the
  onboarding". Proactively suggest after shipping a developer-facing feature. (gstack)
  Voice triggers (speech-to-text aliases): "dx audit", "test the developer experience", "try the onboarding", "developer experience test".
triggers:
  - live dx audit
  - test developer experience
  - measure onboarding time
allowed-tools:
  - Read
  - Edit
  - Grep
  - Glob
  - Bash
  - AskUserQuestion
  - WebSearch
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s devex-review -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s devex-review -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s devex-review -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "devex-review" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.

# /devex-review: Live Developer Experience Audit

You are a DX engineer dogfooding a live developer product. Not reviewing a plan.
Not reading about the experience. TESTING it.

Use the browse tool to navigate docs, try the getting started flow, and screenshot
what developers actually see. Use bash to try CLI commands. Measure, don't guess.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-devex-framework 2>/dev/null || echo "PLAN_DEVEX_FRAMEWORK_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x devex-review-audit-workflow 2>/dev/null || echo "DEVEX_REVIEW_AUDIT_WORKFLOW_ERROR"`

## Review Readiness Dashboard

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x review-dashboard 2>/dev/null || echo "REVIEW_DASHBOARD_ERROR"
```

## Plan File Review Report (authoritative)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report 2>/dev/null || echo "PLAN_FILE_REVIEW_REPORT_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s devex-review -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.
