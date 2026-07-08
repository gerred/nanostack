---
name: skillify
version: 1.0.0
description: |
  Codify the most recent successful /scrape flow into a permanent
  browser-skill on disk. Future /scrape calls with the same intent run
  the codified script in ~200ms instead of re-driving the page. Walks
  back through the conversation, synthesizes script.ts + script.test.ts
  + fixture, runs the test in a temp dir, and asks before committing.
  Use when asked to "skillify", "codify", "save this scrape", or
  "make this permanent". (gstack)
allowed-tools:
  - Bash
  - Read
  - Write
  - AskUserQuestion
triggers:
  - skillify
  - codify this scrape
  - save this scrape
  - make this permanent
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s skillify 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s skillify 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s skillify 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "skillify" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /skillify - codify the last scrape into a permanent skill

The productivity multiplier. `/scrape` discovered how to pull the data;
`/skillify` writes it as deterministic Playwright-via-`browse-client` code so
the next `/scrape` call on the same intent runs in ~200ms.

The hot path is the 11-step workflow below. Load each runtime section when you
reach it and follow the printed contract exactly; those sections contain the
feature-preserving detail, exact user prompts, code templates, and failure modes.

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x skillify-provenance-naming 2>/dev/null || echo "SKILLIFY_PROVENANCE_NAMING_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x skillify-artifact-synthesis 2>/dev/null || echo "SKILLIFY_ARTIFACT_SYNTHESIS_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x skillify-stage-approval 2>/dev/null || echo "SKILLIFY_STAGE_APPROVAL_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x skillify-verify-limits 2>/dev/null || echo "SKILLIFY_VERIFY_LIMITS_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s skillify -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.
