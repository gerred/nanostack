---
name: sync-gbrain
preamble-tier: 2
version: 1.0.0
description: |
  Keep gbrain current with this repo's code and refresh agent search
  guidance in CLAUDE.md. Wraps the gstack-gbrain-sync orchestrator with
  state probing, native code-surface registration, capability checks,
  and a verdict block. Re-runnable, idempotent. Use when: "sync gbrain",
  "refresh gbrain", "re-index this repo", "gbrain search isn't finding
  things". (gstack)
triggers:
  - sync gbrain
  - refresh gbrain
  - reindex repo
  - update gbrain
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
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s sync-gbrain -t 2 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s sync-gbrain -t 2 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s sync-gbrain -t 2 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "sync-gbrain" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

# /sync-gbrain - keep gbrain current and teach the agent to use it

Refresh after `/setup-gbrain`: sync this repo into gbrain, sync memory/artifacts,
and keep CLAUDE.md guidance aligned with local capability.

Architecture contract:
- Use gbrain v0.20.0+ native code surfaces: `gbrain sources add`, `gbrain sync --strategy code`, `gbrain reindex-code`, `gbrain code-def`, `gbrain code-refs`, `gbrain code-callers`, `gbrain code-callees`.
- Never use `gbrain import`; never index `~/.gstack/` here (`gstack-gbrain-source-wireup` owns it).
- Code lookup is always local/worktree-scoped, even when artifacts use remote MCP. Never skip code because `~/.claude.json` points `gbrain` at remote HTTP MCP.

Modes:
- default: incremental sync, mtime fast path
- `--full`: full `gbrain reindex-code`
- `--code-only`, `--no-memory`, `--no-brain-sync`: skip named stages
- `--dry-run`: preview only; `--quiet`: suppress per-stage output

Pass all user args unchanged to `~/.claude/skills/gstack/bin/gstack-gbrain-sync.ts`.

## Step 1: State probe

Run the detector before any writes:

```bash
~/.claude/skills/gstack/bin/gstack-gbrain-detect 2>/dev/null
```

If `gbrain_on_path=false` or `gbrain_config_exists=false`, STOP: `/sync-gbrain requires /setup-gbrain to be run first. Run /setup-gbrain to install gbrain, register MCP, and set per-repo trust.`

Also run `gstack-gbrain-repo-policy get`. If it returns `deny`, STOP: `This repo's gbrain trust policy is deny. Run /setup-gbrain --repo to change it before syncing.`

## Step 2: Run the orchestrator

```bash
bun run ~/.claude/skills/gstack/bin/gstack-gbrain-sync.ts <user-args>
```

The orchestrator runs code -> memory -> brain-sync. Stage failures are non-fatal so later stages still run. State: `~/.gstack/.gbrain-sync-state.json` via tmp-file + atomic rename. Lock: `~/.gstack/.sync-gbrain.lock` with 5-minute stale takeover.

## Step 3: Code-index health check

After sync, query the cwd source page count:

```bash
SOURCE_ID=$(grep -o '"source_id":"[^"]*"' ~/.gstack/.gbrain-sync-state.json 2>/dev/null \
  | head -1 | sed 's/.*"source_id":"//;s/".*//')
PAGES=$(gbrain sources list --json 2>/dev/null \
  | jq -r --arg id "$SOURCE_ID" '.sources[] | select(.id==$id) | .page_count' 2>/dev/null \
  || echo 0)
echo "cwd source: $SOURCE_ID, page_count: $PAGES"
```

If `PAGES` is 0/empty, the user did not pass `--no-code`, and mode was not `--full`, AskUserQuestion:
`D1 - This repo has 0 indexed pages in gbrain. Run a full code reindex now?`
ELI10: semantic code search returns nothing until full indexing completes (~25-35 minutes on a large Mac repo). Recommendation A: code search is unusable until indexed. Note: options differ in kind, not coverage - no completeness score. Options: A) Run /sync-gbrain --full now (recommended), B) Skip - I'll run it later.

If A, run `bun run ~/.claude/skills/gstack/bin/gstack-gbrain-sync.ts --full --code-only`.
If B, continue with empty-corpus state recorded.

## Step 4: Refresh `## GBrain Search Guidance` block in CLAUDE.md

Load the runtime contract for capability checks, exact block content,
append/replace/remove behavior, atomic write, and missing/unwritable CLAUDE.md:

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x sync-gbrain-guidance-block 2>/dev/null || echo "SYNC_GBRAIN_GUIDANCE_BLOCK_ERROR: no runtime/sync-gbrain-guidance-block.md"
```

## Step 5: Verdict block

Print `/setup-gbrain`-style `[OK]`, `[FIX]`, `[WARN]`, `[ERR]` rows. Use `gbrain doctor --json --fast` for information only; Step 4 is gated by capability check, not doctor.

```text
gbrain status: GREEN

  CLI ............. OK   <gbrain version>
  Engine .......... OK   <pglite|supabase>
  Capability ...... OK   write+search round-trip
  CWD source ...... OK   <gstack-code-{repo_slug}> (page_count=<N>)
  ~/.gstack source. OK   <gstack-brain-{user}> (page_count=<N>) - managed by /setup-gbrain
  Memory sync ..... OK   <artifacts_sync_mode>
  CLAUDE.md ....... OK   ## GBrain Search Guidance present
  Last sync ....... OK   <last_sync from state file>

Run `/sync-gbrain` again any time gbrain feels off; safe and idempotent.
```

If status is not GREEN, surface one-line next actions, e.g. `Capability ...... ERR  capability check failed; CLAUDE.md guidance block REMOVED - run /setup-gbrain to repair`.

## Operational notes

Concurrency: `~/.gstack/.sync-gbrain.lock` protects state and CLAUDE.md mutation, exits 2 when active, and clears stale locks after 5 minutes.

Cross-machine: `## GBrain Search Guidance` travels through repo CLAUDE.md, not `~/.gstack/.brain-allowlist`. If local capability is missing, remove only that guidance block and leave GBrain Configuration intact.

Completion Status:
- **DONE** — all stages green, guidance present, verdict GREEN.
- **DONE_WITH_CONCERNS** — sync ran but at least one stage or capability check failed.
- **BLOCKED** — lock held, gbrain missing, or repo policy is `deny`.
- **NEEDS_CONTEXT** — setup missing or doctor reports a user-decision state.
