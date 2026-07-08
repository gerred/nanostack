---
name: context-restore
preamble-tier: 2
version: 1.0.0
description: |
  Restore context saved by /context-save. Defaults to the newest save across
  all branches for Conductor handoffs; also supports title fragments, numbers,
  and `list` redirect. Formerly /checkpoint resume because Claude Code owns
  /checkpoint. Use for "resume", "restore context", "where was I", or
  "pick up where I left off". (gstack)
allowed-tools:
  - Bash
  - Read
  - Glob
  - Grep
  - AskUserQuestion
triggers:
  - resume where i left off
  - restore context
  - where was i
  - pick up where i left off
  - context restore
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s context-restore -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s context-restore -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s context-restore -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "context-restore" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /context-restore — Restore Saved Working Context

Read saved session notes, load the right context, and present it clearly so the
user can resume without losing work.

**HARD GATE:** read only. Do NOT implement code changes.

Default to the most recent saved context across ALL branches. Do NOT filter by
current branch unless the user explicitly asks for a branch-specific match.
This differs from `/context-save list` because restore is for cross-worktree
handoff.

---

## Detect command

Parse the user's input:

- `/context-restore` -> load newest saved context across branches
- `/context-restore <title-fragment-or-number>` -> load that saved context
- `/context-restore list` -> say "Use `/context-save list` — listing lives on
  the save side" and exit. No mode detection.

---

## Restore flow

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x context-restore-flow 2>/dev/null || echo "CONTEXT_RESTORE_FLOW_ERROR"`

---

## Important Rules

- Never modify code; read saved files and present them.
- Search all branches by default; cross-branch resume is the point.
- "Most recent" means filename prefix `YYYYMMDD-HHMMSS`, not filesystem mtime.
- `/context-restore` is a gstack skill, not Claude Code's built-in rewind.
