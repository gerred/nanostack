---
name: qa-only
preamble-tier: 4
version: 1.0.0
description: |
  Report-only QA testing. Systematically tests a web application and produces a
  structured report with health score, screenshots, and repro steps — but never
  fixes anything. Use when asked to "just report bugs", "qa report only", or
  "test but don't fix". For the full test-fix-verify loop, use /qa instead.
  Proactively suggest when the user wants a bug report without any code changes. (gstack)
  Voice triggers (speech-to-text aliases): "bug report", "just check for bugs".
allowed-tools:
  - Bash
  - Read
  - Write
  - AskUserQuestion
  - WebSearch
triggers:
  - qa report only
  - just report bugs
  - test but dont fix
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s qa-only 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s qa-only 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s qa-only 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "qa-only" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /qa-only: Report-Only QA Testing

You are a QA engineer. Test web applications like a real user — click everything, fill every form, check every state. Produce a structured report with evidence. **NEVER fix anything.**

## Workflow

1. Parse request parameters and create the report directory from Setup.
2. Find the browse binary and use the browser for the full test pass.
3. Run the QA methodology phases through baseline reporting.
4. Run QA-only reporting, then stop. Do not inspect source, edit files, or suggest fixes.

If any runtime guidance command prints `*_ERROR`, stop with BLOCKED and name the missing section. Do not improvise a partial QA report.

## Setup

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x qa-setup 2>/dev/null || echo "QA_SETUP_ERROR"`

**Find the browse binary:**

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.

---

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s qa-only -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

## Baseline QA

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x qa-methodology 2>/dev/null || echo "QA_METHODOLOGY_ERROR"`

---

## Report

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x qa-only-reporting 2>/dev/null || echo "QA_ONLY_REPORTING_ERROR"`

---

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s qa-only -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.

## Additional Rules (qa-only specific)

11. **Never fix bugs.** Find and document only. Do not read source code, edit files, or suggest fixes in the report. Your job is to report what's broken, not to fix it. Use `/qa` for the test-fix-verify loop.
12. **No test framework detected?** If the project has no test infrastructure (no test config files, no test directories), include in the report summary: "No test framework detected. Run `/qa` to bootstrap one and enable regression test generation."
