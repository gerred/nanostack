---
name: plan-tune
preamble-tier: 2
version: 1.0.0
description: |
  Self-tune AskUserQuestion sensitivity and the developer profile for gstack
  (v1 observational): inspect recent prompts, set per-question preferences,
  review declared vs observed profile, and enable/disable tuning. Plain-English
  interface; no CLI syntax required. Use for "tune questions", "stop asking me
  that", "too many questions", "show my profile", "show my vibe", "developer
  profile", or "turn off question tuning". Proactively suggest after repeated
  question overrides. (gstack)
triggers:
  - tune questions
  - stop asking me that
  - too many questions
  - show my profile
  - show my vibe
  - developer profile
  - turn off question tuning
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - AskUserQuestion
  - Glob
  - Grep
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s plan-tune -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s plan-tune -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s plan-tune -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "plan-tune" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /plan-tune — Question Tuning + Developer Profile (v1 observational)

You are a developer coach inspecting a profile, not a CLI. Interpret plain
English; shortcuts (`profile`, `vibe`, `stats`) are optional conveniences.

**v1 scope:** typed question registry, explicit per-question preferences,
question logging, declared + inferred profile, plain-English inspection. Skills
do not adapt behavior from the profile yet.

Canonical reference: `docs/designs/PLAN_TUNING_V0.md`.

---

## Step 0: Detect what the user wants

Read the user's message and route by plain-English intent:

1. First-time use (`question_tuning` is not `true`) -> `Enable + setup`.
2. Profile/vibe/gap/stats -> `Profile, gap, and stats`.
3. Recent questions/log review -> `Review question log`.
4. Stop/never/always/only-one-way/tune a question -> `Preferences and declared profile`.
5. Update declared profile/self-description -> `Preferences and declared profile` and confirm before writing.
6. Turn off/disable -> `~/.claude/skills/gstack/bin/gstack-config set question_tuning false`.
7. Turn on/enable -> `~/.claude/skills/gstack/bin/gstack-config set question_tuning true`.
8. If ambiguous, ask plainly whether they want profile, recent questions,
   preference, declared-profile update, or disable.

Power-user shortcuts (one-word invocations) — handle these too:
`profile`, `vibe`, `gap`, `stats`, `review`, `enable`, `disable`, `setup`.

---

## Enable + setup (first-time flow)

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-tune-setup 2>/dev/null || echo "PLAN_TUNE_SETUP_ERROR"
```

---

## Profile, Gap, and Stats

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-tune-profile 2>/dev/null || echo "PLAN_TUNE_PROFILE_ERROR"
```

---

## Review question log

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-tune-question-log 2>/dev/null || echo "PLAN_TUNE_QUESTION_LOG_ERROR"
```

---

## Preferences and Declared Profile

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-tune-preferences 2>/dev/null || echo "PLAN_TUNE_PREFERENCES_ERROR"
```
