---
name: setup-deploy
preamble-tier: 2
version: 1.0.0
description: |
  Configure gstack /land-and-deploy by detecting deploy platform, production URL,
  health checks, and status commands, then writing the source-of-truth block to
  CLAUDE.md. Covers Fly.io, Render, Vercel, Netlify, Heroku, GitHub Actions,
  Railway, and custom/manual deploys. Use for "setup deploy", "configure
  deployment", "set up land-and-deploy", or "add deploy config".
triggers:
  - configure deploy
  - setup deployment
  - set deploy platform
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - AskUserQuestion
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s setup-deploy -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s setup-deploy -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s setup-deploy -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "setup-deploy" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /setup-deploy — Configure Deployment for gstack

Detect deployment details and persist them to CLAUDE.md so future
`/land-and-deploy` runs skip detection.

## User-invocable
Run this skill for `/setup-deploy`.

## Instructions

Load the authoritative setup workflow before any setup action:

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-deploy-platform-config 2>/dev/null || echo "SETUP_DEPLOY_PLATFORM_CONFIG_ERROR: no runtime/setup-deploy-platform-config.md"
```
