---
name: scrape
version: 1.0.0
description: |
  Pull data from a web page as JSON. Match existing browser-skills for ~200ms
  runs; otherwise prototype with $B and suggest /skillify. Read-only; route
  mutating flows to /automate. Use for "scrape", "get data from", "pull",
  "extract from", or "what's on" a page. (gstack)
allowed-tools:
  - Bash
  - Read
  - AskUserQuestion
triggers:
  - scrape this page
  - get data from
  - pull from
  - extract from
  - what is on
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s scrape 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s scrape 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s scrape 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "scrape" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /scrape — pull data from a page

One read-only entry point for web data:

1. **Match path** (~200ms): intent matches an existing browser-skill, so run
   `$B skill run <name>` and emit its JSON.
2. **Prototype path** (~30s): no match, so drive the page with `$B`, return
   JSON, and suggest `/skillify` for future fast runs.

## Step 1 — Determine intent

The text after `/scrape` is the intent. If missing, ask once:

> "What do you want to scrape? Describe it in one line, e.g. 'top stories
> on Hacker News' or 'product names + prices on example.com/products'."

Do not ask more upfront. Prototype first; ask later only if blocked.

## Step 2 — Refuse mutating intents

If the intent implies writes — verbs like *submit*, *post*, *send*, *log
in*, *click X*, *fill the form*, *delete*, *create*, *order*, *book* —
respond:

> "/scrape is read-only. For mutating flows, use /automate (browser-skills
> Phase 2 P0 in TODOS.md — not yet shipped). Until then, use $B click /
> $B fill / $B type directly."

Stop. Do not enter the match or prototype path.

## Step 3 — Match phase

List existing browser-skills:

```bash
$B skill list
```

For each skill, use `$B skill show <name>` and compare `host:`, `triggers:`,
`description:`, and `args:` against the intent.

A confident match means **all three** are true:
- The intent's domain matches the skill's `host` (or one of its hostnames)
- A `triggers:` phrase or `description:` covers the requested data
- The intent does not require args the skill does not declare in `args:`

If matched, parse any `--arg key=value` from the intent (or pass none for
zero-arg skills) and run:

```bash
$B skill run <name> [--arg key=value ...]
```

Emit the JSON the skill prints to stdout. Stop.

If multiple skills fit, prefer narrower tier: project > global > bundled
(`$B skill list` shows tier). If still ambiguous, prototype instead of guessing.

## Step 4 — Prototype phase

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x scrape-prototype-flow 2>/dev/null || echo "SCRAPE_PROTOTYPE_FLOW_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s scrape -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.
