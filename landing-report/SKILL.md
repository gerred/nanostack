---
name: landing-report
version: 0.1.0
description: |
  Read-only version queue dashboard for workspace-aware /ship. Shows open PR
  VERSION claims, active sibling Conductor worktrees, and the slot /ship would
  pick next. No mutations. Use for "landing report", "version queue", "show me
  open PRs", or "which version comes next". (gstack)
triggers:
  - landing report
  - version queue
  - ship queue
  - what version comes next
  - show open PR versions
allowed-tools:
  - Bash
  - Read
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
# /landing-report — Version Queue Dashboard

## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s landing-report 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s landing-report 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s landing-report 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "landing-report" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

---

## Purpose

Show, without mutating anything, which VERSION slots are claimed by open PRs,
which sibling worktrees may ship soon, and which micro/patch/minor/major slot
`/ship` would choose. The executable below uses the same
`bin/gstack-next-version` allocator as `/ship`.

---

## Step 1: Run the report

```bash
_LR_BIN="$HOME/.claude/skills/gstack/bin/gstack-landing-report"
[ -x "$_LR_BIN" ] || _LR_BIN="./bin/gstack-landing-report"
"$_LR_BIN"
```

The command prints the full dashboard. Relay it as-is. If it exits nonzero,
report `BLOCKED — landing report failed` with the stderr summary.

Expected report content: repo, base branch/version, host, online/offline status,
open PR VERSION claims with collisions, sibling worktrees with `★ active`, all
four `/ship` bump outcomes, offline fallback when queue awareness is unavailable,
and exactly one next action.

---

## Plan Mode

PLAN MODE EXCEPTION — ALWAYS RUN. Entirely read-only: no file writes, no git
mutations, no remote mutations. Safe in plan mode.
