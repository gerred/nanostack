---
name: setup-gbrain
preamble-tier: 2
version: 1.0.0
description: |
  Set up gbrain for this coding agent: install CLI, initialize PGLite,
  Supabase, or remote MCP, register Claude Code MCP, configure artifact sync,
  and capture per-remote trust policy. Use for "setup gbrain", "connect
  gbrain", "start gbrain", "install gbrain", or "configure gbrain". (gstack)
triggers:
  - setup gbrain
  - install gbrain
  - connect gbrain
  - start gbrain
  - configure gbrain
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
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s setup-gbrain -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s setup-gbrain -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s setup-gbrain -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "setup-gbrain" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /setup-gbrain — Coding-Agent Onboarding for gbrain

Set up gbrain (https://github.com/garrytan/gbrain) so this local coding agent
can use a persistent knowledge base through CLI and MCP.

**Scope honesty:** Step 5a uses `claude mcp add`, so MCP registration targets
Claude Code. Other hosts get CLI on PATH and can register `gbrain serve`.

**Audience:** local Mac. Cloud agents need shared Postgres/Supabase.

## Flow controls

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-flow-controls 2>/dev/null || echo "SETUP_GBRAIN_FLOW_CONTROLS_ERROR"`

## Step 1: Detect current state

```bash
~/.claude/skills/gstack/bin/gstack-gbrain-detect
```

Capture: `gbrain_on_path`, `gbrain_version`, `gbrain_config_exists`,
`gbrain_engine`, `gbrain_doctor_ok`, `gstack_brain_sync_mode`,
`gstack_brain_git`.

Skip completed downstream steps, report a one-line detected-state summary, and
branch on shortcut flags.

---

## Step 2: Pick a path (AskUserQuestion)

Use the Step 2 rules from Flow controls.

---

## Step 3: Install gbrain CLI (if missing)

**SKIP on Path 4 (Remote MCP)** and jump to Step 4 Path 4.

For Paths 1, 2a, 2b, 3, switch — only if `gbrain_on_path=false`:

```bash
~/.claude/skills/gstack/bin/gstack-gbrain-install
```

Installer runs D5 detect-first and D19 PATH-shadow validation. On D19 exit 3,
show full output and STOP; PATH must be fixed first.

---

## Step 4: Initialize the brain

Use the path-specific runtime. Paths 1, 2b, 3, switch, and local doctor:
Local doctor: SKIP entirely on Path 4 (Remote MCP).

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-local-init 2>/dev/null || echo "SETUP_GBRAIN_LOCAL_INIT_ERROR"`

### Path 2a (Supabase, auto-provision — D7)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-supabase-auto-provision 2>/dev/null || echo "SETUP_GBRAIN_SUPABASE_AUTO_PROVISION_ERROR"`

### Path 4 (Remote gbrain MCP — HTTP transport with bearer token)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-remote-mcp 2>/dev/null || echo "SETUP_GBRAIN_REMOTE_MCP_ERROR"`

---

## Step 5a: Register gbrain as Claude Code MCP (D18)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-mcp-registration 2>/dev/null || echo "SETUP_GBRAIN_MCP_REGISTRATION_ERROR"`

---

## Step 6: Per-remote policy (D3 triad, gated repo import)

Use the Step 6 repo policy rules from Flow controls.

---

## Step 7-7.5: Artifacts sync and transcript ingest

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-sync-ingest 2>/dev/null || echo "SETUP_GBRAIN_SYNC_INGEST_ERROR"`

---

## Step 8: Persist `## GBrain Configuration` in CLAUDE.md

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x setup-gbrain-finalization 2>/dev/null || echo "SETUP_GBRAIN_FINALIZATION_ERROR"`

---

Telemetry and Important Rules are in Flow controls and apply to every path.
